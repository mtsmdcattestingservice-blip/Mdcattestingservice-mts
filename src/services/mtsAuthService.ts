import {
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  isStaffOrAdminRole,
  mapAuthErrorToUserMessage,
  normalizeAccountStatus,
  normalizeMtsRole,
  safeParseJsonResponse,
  type AccountLifecycleStatus,
  type CanonicalMtsRole,
} from '../utils/authErrorMapper';
import type { StudentAccount } from '../types/mts';

export interface MtsUserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: CanonicalMtsRole;
  status: AccountLifecycleStatus;
  studentId?: string;
  phone?: string;
  authProvider: 'firebase' | 'backend_legacy';
  emailVerified: boolean;
}

export interface ManagedFirestoreUserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: CanonicalMtsRole;
  status: AccountLifecycleStatus;
  studentId?: string;
  phone?: string;
  createdAt?: string;
  updatedAt?: string;
}

const googleSignInProvider = new GoogleAuthProvider();
googleSignInProvider.setCustomParameters({ prompt: 'select_account' });

function isBootstrapSuperAdmin(user: User): boolean {
  return (
    Boolean(user.email) &&
    user.email!.trim().toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
    user.emailVerified === true
  );
}

export function buildStudentAccountFromProfile(profile: MtsUserProfile): StudentAccount {
  const safeStudentId =
    profile.studentId?.trim() ||
    `MTS-FB-${profile.uid.slice(0, 8).toUpperCase()}`;

  return {
    id: `fb_${profile.uid}`,
    studentId: safeStudentId,
    name: profile.displayName || profile.email.split('@')[0] || 'MTS Student',
    email: profile.email,
    phone: profile.phone || '',
    profilePhoto: '',
    accountStatus: profile.status === 'active' ? 'ACTIVE' : 'SUSPENDED',
    accessIdStatus: profile.status === 'active' ? 'ACTIVE' : 'SUSPENDED',
    subscriptionStatus: profile.status === 'active' ? 'ACTIVE' : 'PENDING',
    role: 'STUDENT',
    planName: 'MTS MDCAT Mastery',
    startDate: new Date().toISOString().slice(0, 10),
    expiryDate: '2027-12-31',
    studyStreak: 1,
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
    completedSectionIds: [],
    bookmarkedSectionIds: [],
    bookmarkedQuestionIds: [],
    uploadedDocuments: [],
  };
}

/**
 * Resolves the authoritative MTS role & profile from Firestore `users/{uid}`.
 * Never trusts browser-supplied roles and prevents client-side self-escalation.
 */
export async function resolveFirestoreUserProfile(user: User): Promise<MtsUserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const bootstrapOwner = isBootstrapSuperAdmin(user);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    // Bootstrap owner still resolves if rules or first-time doc are being initialized
    if (bootstrapOwner) {
      return {
        uid: user.uid,
        email: user.email || BOOTSTRAP_SUPER_ADMIN_EMAIL,
        displayName: user.displayName || 'MTS Super Admin',
        role: 'super_admin',
        status: 'active',
        authProvider: 'firebase',
        emailVerified: true,
      };
    }
    handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
  }

  if (snap.exists()) {
    const data = snap.data() as Record<string, unknown>;
    const storedRole = normalizeMtsRole(typeof data.role === 'string' ? data.role : 'student');
    const resolvedRole: CanonicalMtsRole = bootstrapOwner ? 'super_admin' : storedRole;
    const resolvedStatus = normalizeAccountStatus(
      typeof data.status === 'string' ? data.status : 'active'
    );

    if (bootstrapOwner && storedRole !== 'super_admin') {
      try {
        await updateDoc(userRef, {
          role: 'super_admin',
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking: role already guaranteed via verified bootstrap owner claim
      }
    }

    return {
      uid: user.uid,
      email: (typeof data.email === 'string' && data.email) || user.email || '',
      displayName:
        (typeof data.displayName === 'string' && data.displayName) ||
        user.displayName ||
        (user.email ? user.email.split('@')[0] : 'MTS User'),
      role: resolvedRole,
      status: bootstrapOwner ? 'active' : resolvedStatus,
      studentId: typeof data.studentId === 'string' && data.studentId ? data.studentId : undefined,
      phone: typeof data.phone === 'string' && data.phone ? data.phone : undefined,
      authProvider: 'firebase',
      emailVerified: Boolean(user.emailVerified),
    };
  }

  // First-time Firebase Auth login: strictly create `student` role unless verified bootstrap Super Admin
  const initialRole: CanonicalMtsRole = bootstrapOwner ? 'super_admin' : 'student';
  const cleanEmail = (user.email || '').trim().toLowerCase();
  const cleanName = (user.displayName || cleanEmail.split('@')[0] || 'MTS Student').slice(0, 120);

  if (user.emailVerified) {
    try {
      await setDoc(userRef, {
        uid: user.uid,
        email: cleanEmail,
        displayName: cleanName,
        role: initialRole,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('[MTS Auth] Deferred profile creation:', err);
    }
  }

  return {
    uid: user.uid,
    email: cleanEmail,
    displayName: cleanName,
    role: initialRole,
    status: 'active',
    authProvider: 'firebase',
    emailVerified: Boolean(user.emailVerified),
  };
}

/**
 * Syncs a verified Firebase ID token with the Express server (when running full-stack on Cloud Run / dev)
 * to establish an HttpOnly server session cookie for backend admin/student APIs.
 * Silently no-ops on static Vercel deployments where `/api/*` returns 404.
 */
export async function syncFirebaseSessionWithBackend(user: User): Promise<{
  backendReachable: boolean;
  studentAccount?: StudentAccount | null;
}> {
  try {
    const idToken = await user.getIdToken();
    const resp = await fetch('/api/auth/firebase-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        email: user.email || '',
        uid: user.uid,
        displayName: user.displayName || '',
      }),
    });
    const parsed = await safeParseJsonResponse<{ student?: StudentAccount | null }>(resp);
    if (!parsed.isJson) {
      return { backendReachable: false, studentAccount: null };
    }
    return {
      backendReachable: true,
      studentAccount: parsed.ok ? parsed.data?.student || null : null,
    };
  } catch {
    return { backendReachable: false, studentAccount: null };
  }
}

export async function loginStudentWithCredentials(
  rawIdentifier: string,
  rawPassword: string
): Promise<{
  profile: MtsUserProfile;
  studentAccount: StudentAccount;
}> {
  const identifier = rawIdentifier.trim();
  const password = rawPassword;

  if (!identifier || !password.trim()) {
    throw new Error('Please enter both your email (or Student ID) and password.');
  }

  const isEmailIdentifier = identifier.includes('@');

  // 1. Primary Production Auth Path: Firebase Authentication (works identically on Vercel & Cloud Run)
  if (isEmailIdentifier) {
    try {
      const cred = await signInWithEmailAndPassword(auth, identifier.toLowerCase(), password);
      const profile = await resolveFirestoreUserProfile(cred.user);

      if (profile.status !== 'active') {
        await signOut(auth);
        throw new Error(
          `Your MTS account is currently ${profile.status.toUpperCase()}. Contact MTS Support on WhatsApp (03013634695).`
        );
      }

      const backendSync = await syncFirebaseSessionWithBackend(cred.user);
      const studentAccount = backendSync.studentAccount || buildStudentAccountFromProfile(profile);
      return { profile, studentAccount };
    } catch (fbError) {
      const fbCode = (fbError as { code?: string })?.code || '';
      // Only fall back to legacy Express MTS-ID/email password store when backend is actually reachable
      // AND Firebase reported user-not-found / invalid-credential (preserving legacy provisioned accounts)
      if (
        fbCode === 'auth/user-not-found' ||
        fbCode === 'auth/invalid-credential' ||
        fbCode === 'auth/operation-not-allowed'
      ) {
        const legacyResult = await tryLegacyStudentBackendLogin(identifier, password);
        if (legacyResult.status === 'AUTHENTICATED') {
          return {
            profile: legacyResult.profile,
            studentAccount: legacyResult.studentAccount,
          };
        }
        if (legacyResult.status === 'BACKEND_DENIED' && legacyResult.message) {
          throw new Error(legacyResult.message);
        }
      }
      throw new Error(mapAuthErrorToUserMessage(fbError));
    }
  }

  // 2. Non-email Student ID login (e.g. MTS-2026-001) via Express backend when available
  const legacyResult = await tryLegacyStudentBackendLogin(identifier, password);
  if (legacyResult.status === 'AUTHENTICATED') {
    return {
      profile: legacyResult.profile,
      studentAccount: legacyResult.studentAccount,
    };
  }
  if (legacyResult.status === 'BACKEND_DENIED') {
    throw new Error(legacyResult.message || 'Invalid Student ID or password.');
  }

  // Static Vercel deployment does not run Express `/api/auth/student-login`
  throw new Error(
    'Please sign in with your registered Email address and password (or Google Sign-In). Student ID-only sign-in requires the live MTS API server.'
  );
}

async function tryLegacyStudentBackendLogin(
  identifier: string,
  password: string
): Promise<
  | { status: 'AUTHENTICATED'; profile: MtsUserProfile; studentAccount: StudentAccount }
  | { status: 'BACKEND_DENIED'; message: string }
  | { status: 'BACKEND_UNAVAILABLE' }
> {
  try {
    const resp = await fetch('/api/auth/student-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const parsed = await safeParseJsonResponse<{ student?: StudentAccount; error?: string }>(resp);
    if (!parsed.isJson) {
      return { status: 'BACKEND_UNAVAILABLE' };
    }
    if (!parsed.ok || !parsed.data?.student) {
      return {
        status: 'BACKEND_DENIED',
        message: parsed.data?.error || 'Invalid Student ID or password.',
      };
    }
    const stu = parsed.data.student;
    return {
      status: 'AUTHENTICATED',
      studentAccount: stu,
      profile: {
        uid: stu.id || stu.studentId,
        email: stu.email,
        displayName: stu.name,
        role: 'student',
        status: stu.accountStatus === 'ACTIVE' ? 'active' : 'suspended',
        studentId: stu.studentId,
        phone: stu.phone,
        authProvider: 'backend_legacy',
        emailVerified: true,
      },
    };
  } catch {
    return { status: 'BACKEND_UNAVAILABLE' };
  }
}

export async function loginWithGoogleAccount(
  requiredScope: 'student' | 'staff_or_admin'
): Promise<{
  profile: MtsUserProfile;
  studentAccount?: StudentAccount;
}> {
  try {
    const result = await signInWithPopup(auth, googleSignInProvider);
    const profile = await resolveFirestoreUserProfile(result.user);

    if (profile.status !== 'active') {
      await signOut(auth);
      throw new Error(
        `Your MTS account is currently ${profile.status.toUpperCase()}. Contact MTS Administration.`
      );
    }

    if (requiredScope === 'staff_or_admin' && !isStaffOrAdminRole(profile.role)) {
      await signOut(auth);
      throw new Error(
        'Access denied: This Google account does not have Staff, Teacher, or Administrator privileges. Students should sign in via the Student Portal.'
      );
    }

    const backendSync = await syncFirebaseSessionWithBackend(result.user);
    return {
      profile,
      studentAccount:
        profile.role === 'student'
          ? backendSync.studentAccount || buildStudentAccountFromProfile(profile)
          : undefined,
    };
  } catch (err) {
    throw new Error(mapAuthErrorToUserMessage(err));
  }
}

export async function loginStaffOrAdminWithCredentials(
  rawEmail: string,
  rawPassword: string
): Promise<{ profile: MtsUserProfile }> {
  const email = rawEmail.trim().toLowerCase();
  const password = rawPassword;

  if (!email || !password.trim()) {
    throw new Error('Staff or Administrator email and password are required.');
  }

  // 1. Primary Production Auth Path: Firebase Authentication + Firestore role verification
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const profile = await resolveFirestoreUserProfile(cred.user);

    if (profile.status !== 'active') {
      await signOut(auth);
      throw new Error(`Access denied: Account status is ${profile.status.toUpperCase()}.`);
    }

    if (!isStaffOrAdminRole(profile.role)) {
      await signOut(auth);
      throw new Error(
        'Access denied: This account is registered as a Student and cannot access Staff/Teacher or Admin portals.'
      );
    }

    await syncFirebaseSessionWithBackend(cred.user);
    return { profile };
  } catch (fbError) {
    const fbCode = (fbError as { code?: string })?.code || '';
    // Preserve compatibility with full-stack Express Admin credentials when backend is reachable
    if (
      fbCode === 'auth/user-not-found' ||
      fbCode === 'auth/invalid-credential' ||
      fbCode === 'auth/operation-not-allowed'
    ) {
      const legacyAdmin = await tryLegacyAdminBackendLogin(email, password);
      if (legacyAdmin.status === 'AUTHENTICATED') {
        return { profile: legacyAdmin.profile };
      }
      if (legacyAdmin.status === 'BACKEND_DENIED') {
        throw new Error(legacyAdmin.message);
      }
    }
    throw new Error(mapAuthErrorToUserMessage(fbError));
  }
}

async function tryLegacyAdminBackendLogin(
  email: string,
  password: string
): Promise<
  | { status: 'AUTHENTICATED'; profile: MtsUserProfile }
  | { status: 'BACKEND_DENIED'; message: string }
  | { status: 'BACKEND_UNAVAILABLE' }
> {
  try {
    const resp = await fetch('/api/auth/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const parsed = await safeParseJsonResponse<{
      admin?: { email: string; role: string; displayName?: string };
      error?: string;
    }>(resp);
    if (!parsed.isJson) {
      return { status: 'BACKEND_UNAVAILABLE' };
    }
    if (!parsed.ok || !parsed.data?.admin) {
      return {
        status: 'BACKEND_DENIED',
        message: parsed.data?.error || 'Invalid administrator or staff credentials.',
      };
    }
    return {
      status: 'AUTHENTICATED',
      profile: {
        uid: `legacy_admin_${parsed.data.admin.email}`,
        email: parsed.data.admin.email,
        displayName: parsed.data.admin.displayName || 'MTS Administrator',
        role: normalizeMtsRole(parsed.data.admin.role),
        status: 'active',
        authProvider: 'backend_legacy',
        emailVerified: true,
      },
    };
  } catch {
    return { status: 'BACKEND_UNAVAILABLE' };
  }
}

export async function requestPasswordReset(rawEmail: string): Promise<string> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('Please enter a valid registered email address to receive a password reset link.');
  }
  try {
    await sendPasswordResetEmail(auth, email);
    return `If an MTS Firebase account exists for ${email}, a password reset link has been sent to your inbox (check Spam/Junk if needed).`;
  } catch (err) {
    throw new Error(mapAuthErrorToUserMessage(err, 'Unable to send password reset email.'));
  }
}

export async function logoutMtsSession(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore if already signed out of Firebase
  }
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // Static Vercel deployment has no Express backend
  }
}

/**
 * Admin-only Firestore user directory listing (protected by firestore.rules `isAdmin()`).
 */
export async function listFirestoreUsersForAdmin(): Promise<ManagedFirestoreUserRecord[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(200));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      return {
        uid: docSnap.id,
        email: typeof data.email === 'string' ? data.email : '',
        displayName: typeof data.displayName === 'string' ? data.displayName : 'MTS User',
        role: normalizeMtsRole(typeof data.role === 'string' ? data.role : 'student'),
        status: normalizeAccountStatus(typeof data.status === 'string' ? data.status : 'active'),
        studentId: typeof data.studentId === 'string' ? data.studentId : undefined,
        phone: typeof data.phone === 'string' ? data.phone : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Admin-only Firestore user role/status update (protected by firestore.rules `isAdmin()`).
 */
export async function updateFirestoreUserRoleAndStatus(
  targetUid: string,
  updates: { role: CanonicalMtsRole; status: AccountLifecycleStatus; studentId?: string }
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    const payload: Record<string, unknown> = {
      role: updates.role,
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.studentId === 'string' && updates.studentId.trim()) {
      payload.studentId = updates.studentId.trim().slice(0, 40);
    }
    await updateDoc(doc(db, 'users', targetUid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
