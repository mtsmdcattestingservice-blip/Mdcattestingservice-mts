import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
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
import {
  MtsAuthDiagnosticError,
  STANDARD_DELETION_INCOMPLETE_MESSAGE,
  STANDARD_DELETION_SUCCESS_MESSAGE,
  STANDARD_INACTIVE_ACCOUNT_MESSAGE,
  STANDARD_INVALID_STUDENT_LOGIN_MESSAGE,
  STANDARD_SYSTEM_VERIFY_FAILURE_MESSAGE,
  buildCanonicalStudentAuthEmail,
  extractCanonicalFirebaseUid,
  isValidNormalizedStudentId,
  normalizeEmail,
  normalizeStudentId,
  normalizeStudentPassword,
  type MtsAuthDiagnosticCode,
} from '../utils/studentIdentity';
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

export interface VerifiedStudentDeletionResult {
  deleted: true;
  verified: true;
  code: 'DELETION_SUCCESSFUL';
  message: string;
  deletedStudent: {
    id: string;
    studentId: string;
    name?: string;
    email?: string;
  };
}

function isBootstrapSuperAdmin(user: User): boolean {
  return (
    Boolean(user.email) &&
    user.email!.trim().toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
    user.emailVerified === true
  );
}

/**
 * Secondary Firebase Auth instance dedicated strictly to Admin student provisioning
 * so creating a student's Firebase Email/Password identity never signs out the active Admin.
 */
function getSecondaryProvisioningAuth() {
  const appName = 'mts-admin-student-provisioner';
  const existing = getApps().find((a) => a.name === appName);
  const secondaryApp = existing || initializeApp(auth.app.options, appName);
  return getAuth(secondaryApp);
}

export function buildStudentAccountFromProfile(profile: MtsUserProfile): StudentAccount {
  const safeStudentId =
    profile.studentId?.trim() ||
    `MTS-FB-${profile.uid.slice(0, 8).toUpperCase()}`;

  return {
    id: profile.uid,
    studentId: normalizeStudentId(safeStudentId),
    name: profile.displayName || profile.email.split('@')[0] || 'MTS Student',
    email: normalizeEmail(profile.email),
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
 * Resolves the authoritative MTS role & profile from Firestore `users/{uid}` and verifies
 * deletion tombstones + permanent Student ID -> UID mapping consistency.
 *
 * CRITICAL SECURITY INVARIANT (Issue 1 & Issue 2):
 * - NEVER auto-creates or resurrects a deleted or unprovisioned student profile on login.
 * - Only the verified bootstrap Super Admin may bootstrap its own `super_admin` record.
 */
export async function resolveFirestoreUserProfile(user: User): Promise<MtsUserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const bootstrapOwner = isBootstrapSuperAdmin(user);

  // Step 1: Check permanent deletion tombstone first (blocks deleted Firebase Auth users immediately)
  if (!bootstrapOwner) {
    try {
      const deletedSnap = await getDoc(doc(db, 'deletedStudents', user.uid));
      if (deletedSnap.exists()) {
        throw new MtsAuthDiagnosticError(
          'ACCOUNT_NOT_FOUND',
          STANDARD_INVALID_STUDENT_LOGIN_MESSAGE,
          { uid: user.uid, reason: 'tombstoned_in_firestore' }
        );
      }
    } catch (err) {
      if (err instanceof MtsAuthDiagnosticError) throw err;
      // Non-blocking if tombstone check fails due to offline/transient state; profile check below still enforces existence
    }
  }

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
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
    const storedStudentId =
      typeof data.studentId === 'string' && data.studentId.trim()
        ? normalizeStudentId(data.studentId)
        : undefined;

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

    // Verify canonical Student ID -> UID mapping consistency for student accounts
    if (!bootstrapOwner && resolvedRole === 'student' && storedStudentId && isValidNormalizedStudentId(storedStudentId)) {
      try {
        const mappingSnap = await getDoc(doc(db, 'studentAccounts', storedStudentId));
        if (mappingSnap.exists()) {
          const mapData = mappingSnap.data() as Record<string, unknown>;
          if (typeof mapData.uid === 'string' && mapData.uid !== user.uid) {
            throw new MtsAuthDiagnosticError(
              'UID_MISMATCH',
              STANDARD_SYSTEM_VERIFY_FAILURE_MESSAGE,
              { studentId: storedStudentId, expectedUid: user.uid, mappedUid: mapData.uid }
            );
          }
          if (typeof mapData.status === 'string' && mapData.status !== 'active') {
            throw new MtsAuthDiagnosticError(
              mapData.status === 'archived' ? 'ACCOUNT_ARCHIVED' : 'ACCOUNT_SUSPENDED',
              STANDARD_INACTIVE_ACCOUNT_MESSAGE,
              { studentId: storedStudentId, status: mapData.status }
            );
          }
        }
      } catch (err) {
        if (err instanceof MtsAuthDiagnosticError) throw err;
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
      studentId: storedStudentId,
      phone: typeof data.phone === 'string' && data.phone ? data.phone : undefined,
      authProvider: 'firebase',
      emailVerified: Boolean(user.emailVerified),
    };
  }

  // Only verified bootstrap Super Admin may self-bootstrap a missing users/{uid} document
  if (bootstrapOwner) {
    const cleanEmail = normalizeEmail(user.email || BOOTSTRAP_SUPER_ADMIN_EMAIL);
    const cleanName = (user.displayName || 'MTS Super Admin').slice(0, 120);
    try {
      await setDoc(userRef, {
        uid: user.uid,
        email: cleanEmail,
        displayName: cleanName,
        role: 'super_admin',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('[MTS Auth] Deferred bootstrap Super Admin profile creation:', err);
    }
    return {
      uid: user.uid,
      email: cleanEmail,
      displayName: cleanName,
      role: 'super_admin',
      status: 'active',
      authProvider: 'firebase',
      emailVerified: true,
    };
  }

  // CRITICAL: Do NOT auto-create missing student profiles (prevents deleted students from recreating accounts)
  throw new MtsAuthDiagnosticError(
    'PROFILE_NOT_FOUND',
    STANDARD_INVALID_STUDENT_LOGIN_MESSAGE,
    { uid: user.uid }
  );
}

/**
 * Syncs a verified Firebase ID token with the Express server (when running full-stack)
 * to establish an HttpOnly server session cookie for backend admin/student APIs.
 * Explicitly distinguishes backend-denied (deleted/suspended) vs unreachable static deployments.
 */
export async function syncFirebaseSessionWithBackend(user: User): Promise<{
  backendReachable: boolean;
  denied?: boolean;
  deniedCode?: MtsAuthDiagnosticCode;
  deniedMessage?: string;
  studentAccount?: StudentAccount | null;
}> {
  try {
    const idToken = await user.getIdToken();
    const resp = await fetch('/api/auth/firebase-session', {
      method: 'POST',
      credentials: 'same-origin',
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
    const parsed = await safeParseJsonResponse<{
      student?: StudentAccount | null;
      error?: string;
      code?: MtsAuthDiagnosticCode;
    }>(resp);
    if (!parsed.isJson) {
      return { backendReachable: false, studentAccount: null };
    }
    if (!parsed.ok) {
      // Distinguish permanent lockout (deleted/suspended/archived) from transient/unmatched backend cache on serverless cold starts
      const isInactive =
        parsed.data?.code === 'ACCOUNT_SUSPENDED' || parsed.data?.code === 'ACCOUNT_ARCHIVED';
      return {
        backendReachable: true,
        denied: isInactive,
        deniedCode: parsed.data?.code,
        deniedMessage: parsed.data?.error,
        studentAccount: null,
      };
    }
    return {
      backendReachable: true,
      studentAccount: parsed.data?.student || null,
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
  const password = normalizeStudentPassword(rawPassword);

  if (!identifier || !password) {
    throw new Error('Please enter both your Student Email / Student ID and password.');
  }

  const isEmailIdentifier = identifier.includes('@');

  // 1. Email + Password Login Path (supports both Firebase Auth real-email accounts & Express accounts)
  if (isEmailIdentifier) {
    const cleanEmail = normalizeEmail(identifier);
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      let profile: MtsUserProfile;
      try {
        profile = await resolveFirestoreUserProfile(cred.user);
      } catch (profileErr) {
        await signOut(auth).catch(() => undefined);
        throw profileErr;
      }

      if (profile.status !== 'active') {
        await signOut(auth).catch(() => undefined);
        throw new MtsAuthDiagnosticError(
          'ACCOUNT_SUSPENDED',
          STANDARD_INACTIVE_ACCOUNT_MESSAGE
        );
      }

      const backendSync = await syncFirebaseSessionWithBackend(cred.user);
      if (backendSync.denied) {
        await signOut(auth).catch(() => undefined);
        throw new MtsAuthDiagnosticError(
          backendSync.deniedCode || 'ACCOUNT_SUSPENDED',
          backendSync.deniedMessage || STANDARD_INACTIVE_ACCOUNT_MESSAGE
        );
      }

      // Also attempt to load persistent Firestore `students/{uid}` profile when backend is cold/stateless
      let studentAccount = backendSync.studentAccount || null;
      if (!studentAccount) {
        studentAccount = await fetchFirestoreStudentProfileByUid(cred.user.uid, profile);
      }
      return { profile, studentAccount };
    } catch (fbError) {
      // Never fall back to legacy login if Firestore explicitly blocked a deleted/suspended/archived/mismatched account
      if (fbError instanceof MtsAuthDiagnosticError) {
        if (
          fbError.code === 'ACCOUNT_NOT_FOUND' ||
          fbError.code === 'ACCOUNT_SUSPENDED' ||
          fbError.code === 'ACCOUNT_ARCHIVED' ||
          fbError.code === 'UID_MISMATCH' ||
          fbError.code === 'MAPPING_NOT_FOUND'
        ) {
          throw fbError;
        }
        // For PROFILE_NOT_FOUND on a legacy Express-only student whose Firebase user exists without a Firestore doc,
        // still allow Express check ONLY if the account is actively provisioned there (and not deleted)
        const legacyResult = await tryLegacyStudentBackendLogin(cleanEmail, password);
        if (legacyResult.status === 'AUTHENTICATED') {
          return {
            profile: legacyResult.profile,
            studentAccount: legacyResult.studentAccount,
          };
        }
        throw fbError;
      }

      const fbCode = (fbError as { code?: string })?.code || '';
      if (
        fbCode === 'auth/user-not-found' ||
        fbCode === 'auth/invalid-credential' ||
        fbCode === 'auth/operation-not-allowed' ||
        fbCode === 'auth/unauthorized-domain' ||
        fbCode === 'auth/configuration-not-found' ||
        fbCode === 'auth/internal-error' ||
        fbCode === 'auth/network-request-failed'
      ) {
        const legacyResult = await tryLegacyStudentBackendLogin(cleanEmail, password);
        if (legacyResult.status === 'AUTHENTICATED') {
          return {
            profile: legacyResult.profile,
            studentAccount: legacyResult.studentAccount,
          };
        }
        if (legacyResult.status === 'BACKEND_DENIED' && legacyResult.message) {
          throw new MtsAuthDiagnosticError(
            legacyResult.code || 'INVALID_CREDENTIALS',
            legacyResult.message
          );
        }
      }
      throw new Error(mapAuthErrorToUserMessage(fbError));
    }
  }

  // 2. Canonical Permanent Student ID + Password Login
  const normalizedSid = normalizeStudentId(identifier);
  if (!isValidNormalizedStudentId(normalizedSid)) {
    throw new MtsAuthDiagnosticError('INVALID_CREDENTIALS', STANDARD_INVALID_STUDENT_LOGIN_MESSAGE);
  }

  // Step 2A: Authoritative Express backend Student ID -> Mapping -> UID -> Password Hash verification
  const legacyResult = await tryLegacyStudentBackendLogin(normalizedSid, password);
  if (legacyResult.status === 'AUTHENTICATED') {
    return {
      profile: legacyResult.profile,
      studentAccount: legacyResult.studentAccount,
    };
  }

  // CRITICAL: Do NOT mask structural, mapping, UID mismatch, or account status failures behind "Invalid Student ID or password"
  if (
    legacyResult.status === 'BACKEND_DENIED' &&
    legacyResult.code &&
    legacyResult.code !== 'ACCOUNT_NOT_FOUND' &&
    legacyResult.code !== 'INVALID_CREDENTIALS'
  ) {
    throw new MtsAuthDiagnosticError(
      legacyResult.code,
      legacyResult.message || STANDARD_SYSTEM_VERIFY_FAILURE_MESSAGE
    );
  }

  // Step 2B: Deterministic Firebase Auth Canonical Alias Login (`{normalizedSid}@mtsmastery.pk`)
  // Runs when Express is cold/unavailable, when account lives in Firestore (serverless cold start),
  // or if password was updated in Firebase Auth. Never auto-creates a new account.
  const canonicalAuthEmail = buildCanonicalStudentAuthEmail(normalizedSid);
  if (
    canonicalAuthEmail &&
    (legacyResult.status === 'BACKEND_UNAVAILABLE' ||
      legacyResult.code === 'ACCOUNT_NOT_FOUND' ||
      legacyResult.code === 'INVALID_CREDENTIALS')
  ) {
    try {
      const cred = await signInWithEmailAndPassword(auth, canonicalAuthEmail, password);
      let profile: MtsUserProfile;
      try {
        profile = await resolveFirestoreUserProfile(cred.user);
      } catch (profileErr) {
        await signOut(auth).catch(() => undefined);
        throw profileErr;
      }

      if (profile.status !== 'active') {
        await signOut(auth).catch(() => undefined);
        throw new MtsAuthDiagnosticError(
          'ACCOUNT_SUSPENDED',
          STANDARD_INACTIVE_ACCOUNT_MESSAGE
        );
      }

      const backendSync = await syncFirebaseSessionWithBackend(cred.user);
      if (backendSync.denied) {
        await signOut(auth).catch(() => undefined);
        throw new MtsAuthDiagnosticError(
          backendSync.deniedCode || 'ACCOUNT_SUSPENDED',
          backendSync.deniedMessage || STANDARD_INACTIVE_ACCOUNT_MESSAGE
        );
      }

      const studentAccount =
        backendSync.studentAccount ||
        (await fetchFirestoreStudentProfileByUid(cred.user.uid, profile));
      return { profile, studentAccount };
    } catch (fbFallbackErr) {
      if (fbFallbackErr instanceof MtsAuthDiagnosticError) {
        await signOut(auth).catch(() => undefined);
        // Propagate real structural/status diagnostics — NEVER swallow into "Invalid Student ID or password"
        if (
          fbFallbackErr.code === 'ACCOUNT_SUSPENDED' ||
          fbFallbackErr.code === 'ACCOUNT_ARCHIVED' ||
          fbFallbackErr.code === 'UID_MISMATCH' ||
          fbFallbackErr.code === 'MAPPING_NOT_FOUND' ||
          fbFallbackErr.code === 'PROFILE_NOT_FOUND' ||
          fbFallbackErr.code === 'AUTH_SERVICE_ERROR' ||
          fbFallbackErr.code === 'DATABASE_ERROR'
        ) {
          throw fbFallbackErr;
        }
      } else {
        const fbCode = (fbFallbackErr as { code?: string })?.code || '';
        // If backend was unreachable AND Firebase itself had a service/network failure, do NOT blame the student's password
        if (
          legacyResult.status === 'BACKEND_UNAVAILABLE' &&
          (fbCode === 'auth/network-request-failed' ||
            fbCode === 'auth/internal-error' ||
            fbCode === 'auth/configuration-not-found')
        ) {
          throw new MtsAuthDiagnosticError(
            'AUTH_SERVICE_ERROR',
            STANDARD_SYSTEM_VERIFY_FAILURE_MESSAGE,
            { fbCode }
          );
        }
      }
    }
  }

  if (legacyResult.status === 'BACKEND_DENIED') {
    throw new MtsAuthDiagnosticError(
      legacyResult.code || 'INVALID_CREDENTIALS',
      legacyResult.message || STANDARD_INVALID_STUDENT_LOGIN_MESSAGE
    );
  }

  throw new MtsAuthDiagnosticError('ACCOUNT_NOT_FOUND', STANDARD_INVALID_STUDENT_LOGIN_MESSAGE);
}

export async function fetchFirestoreStudentProfileByUid(
  uid: string,
  profile: MtsUserProfile
): Promise<StudentAccount> {
  try {
    const snap = await getDoc(doc(db, 'students', uid));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      const status = String(data.status || 'active').toLowerCase();
      return {
        id: uid,
        studentId: normalizeStudentId(
          (typeof data.studentId === 'string' && data.studentId) ||
            profile.studentId ||
            `MTS-FB-${uid.slice(0, 8)}`
        ),
        name: (typeof data.name === 'string' && data.name) || profile.displayName,
        email: normalizeEmail((typeof data.email === 'string' && data.email) || profile.email),
        phone: typeof data.phone === 'string' ? data.phone : profile.phone || '',
        profilePhoto: '',
        accountStatus: status === 'active' ? 'ACTIVE' : status === 'archived' ? 'ARCHIVED' : 'SUSPENDED',
        accessIdStatus:
          data.accessIdStatus === 'DEACTIVATED' || data.accessIdStatus === 'SUSPENDED'
            ? data.accessIdStatus
            : 'ACTIVE',
        subscriptionStatus:
          data.subscriptionStatus === 'EXPIRED' || data.subscriptionStatus === 'PENDING'
            ? data.subscriptionStatus
            : 'ACTIVE',
        role: 'STUDENT',
        planName: (typeof data.planName === 'string' && data.planName) || 'MTS MDCAT Mastery',
        startDate: new Date().toISOString().slice(0, 10),
        expiryDate: (typeof data.expiryDate === 'string' && data.expiryDate) || '2027-12-31',
        studyStreak: 1,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        completedSectionIds: [],
        bookmarkedSectionIds: [],
        bookmarkedQuestionIds: [],
        uploadedDocuments: [],
      };
    }
  } catch {
    // Fall back to canonical user profile builder
  }
  return buildStudentAccountFromProfile(profile);
}

async function tryLegacyStudentBackendLogin(
  identifier: string,
  password: string
): Promise<
  | { status: 'AUTHENTICATED'; profile: MtsUserProfile; studentAccount: StudentAccount }
  | { status: 'BACKEND_DENIED'; message: string; code?: MtsAuthDiagnosticCode }
  | { status: 'BACKEND_UNAVAILABLE' }
> {
  try {
    const resp = await fetch('/api/auth/student-login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const parsed = await safeParseJsonResponse<{
      student?: StudentAccount;
      uid?: string;
      error?: string;
      code?: MtsAuthDiagnosticCode;
    }>(resp);
    if (!parsed.isJson) {
      return { status: 'BACKEND_UNAVAILABLE' };
    }
    if (!parsed.ok || !parsed.data?.student) {
      return {
        status: 'BACKEND_DENIED',
        code: parsed.data?.code,
        message: parsed.data?.error || STANDARD_INVALID_STUDENT_LOGIN_MESSAGE,
      };
    }
    const stu = parsed.data.student;
    return {
      status: 'AUTHENTICATED',
      studentAccount: stu,
      profile: {
        uid: parsed.data.uid || stu.id || stu.studentId,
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

export async function loginStaffOrAdminWithCredentials(
  rawEmail: string,
  rawPassword: string
): Promise<{ profile: MtsUserProfile }> {
  const email = normalizeEmail(rawEmail);
  const password = rawPassword;

  if (!email || !password.trim()) {
    throw new Error('Please enter both your MTS email/ID and password.');
  }

  // 1. Primary Production Auth Path: Firebase Email/Password Authentication + Firestore Role Verification
  if (email.includes('@')) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const profile = await resolveFirestoreUserProfile(cred.user);

      if (profile.status !== 'active') {
        await signOut(auth);
        throw new Error('Your MTS account is currently disabled. Please contact MTS administration.');
      }

      if (!isStaffOrAdminRole(profile.role)) {
        await signOut(auth);
        throw new Error(
          'Access denied: This account is registered as a Student and cannot access Staff, Teacher, or Admin portals.'
        );
      }

      await syncFirebaseSessionWithBackend(cred.user);
      return { profile };
    } catch (fbError) {
      const fbCode = (fbError as { code?: string })?.code || '';
      if (
        fbCode === 'auth/user-not-found' ||
        fbCode === 'auth/invalid-credential' ||
        fbCode === 'auth/operation-not-allowed' ||
        fbCode === 'auth/unauthorized-domain' ||
        fbCode === 'auth/configuration-not-found' ||
        fbCode === 'auth/internal-error' ||
        fbCode === 'auth/network-request-failed'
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

  // 2. Non-email Staff ID fallback when Express backend is reachable
  const legacyAdmin = await tryLegacyAdminBackendLogin(email, password);
  if (legacyAdmin.status === 'AUTHENTICATED') {
    return { profile: legacyAdmin.profile };
  }
  if (legacyAdmin.status === 'BACKEND_DENIED') {
    throw new Error(legacyAdmin.message);
  }
  throw new Error('Please enter your registered MTS Staff/Administrator email address and password.');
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
      credentials: 'same-origin',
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
        message: parsed.data?.error || 'Incorrect email/ID or password. Please try again.',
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
  const email = normalizeEmail(rawEmail);
  if (!email || !email.includes('@')) {
    throw new Error('Please enter a valid registered email address to receive a password reset link.');
  }
  try {
    await sendPasswordResetEmail(auth, email);
    return `If an MTS account exists for ${email}, a password reset link has been sent to your email address.`;
  } catch (err) {
    throw new Error(mapAuthErrorToUserMessage(err, 'Unable to send password reset email right now.'));
  }
}

export async function logoutMtsSession(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore if already signed out of Firebase
  }
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // Static Vercel deployment may not expose Express backend
  }
}

/**
 * Admin-only Firestore + Firebase Auth Student Provisioning Sync.
 * Runs when an authenticated Firebase Admin provisions a student so the account has:
 * 1) Real Firebase Email/Password Auth identity (created via secondary app so Admin stays signed in),
 * 2) Persistent `users/{uid}`, `students/{uid}`, and `studentAccounts/{normalizedStudentId}` docs,
 * 3) Verified 3-way consistency before returning the canonical UID.
 */
export async function provisionFirestoreStudentAccount(params: {
  name: string;
  studentId: string;
  email: string;
  phone?: string;
  password: string;
  planName?: string;
  expiryDate?: string;
}): Promise<{ synced: boolean; uid?: string; error?: string }> {
  if (!auth.currentUser) {
    return { synced: false };
  }
  const normalizedSid = normalizeStudentId(params.studentId);
  const canonicalAuthEmail = buildCanonicalStudentAuthEmail(normalizedSid);
  const cleanEmail = normalizeEmail(params.email) || canonicalAuthEmail;
  const cleanPassword = normalizeStudentPassword(params.password);
  const cleanName = params.name.trim().slice(0, 120);
  if (!isValidNormalizedStudentId(normalizedSid)) {
    throw new Error('Student ID contains unsupported characters. Use letters, digits, hyphens, or underscores (3–40 chars).');
  }
  if (!cleanPassword || cleanPassword.length < 6) {
    throw new Error('Student password must be at least 6 characters so Firebase Authentication can store it permanently.');
  }

  // Prevent duplicate active Student ID mapping in Firestore
  const existingMapSnap = await getDoc(doc(db, 'studentAccounts', normalizedSid));
  if (existingMapSnap.exists()) {
    throw new Error(`A student with Student ID ${normalizedSid} already exists.`);
  }

  // Provision real Firebase Auth identity using the deterministic permanent Student ID internal alias
  // so Student ID login ALWAYS resolves to the exact same permanent Firebase Auth UID (even when a custom contact email is stored)
  let firebaseUid = '';
  let createdFreshAuthUser = false;
  let secondaryUser: User | null = null;
  const secondaryAuth = getSecondaryProvisioningAuth();
  try {
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, canonicalAuthEmail, cleanPassword);
      firebaseUid = cred.user.uid;
      secondaryUser = cred.user;
      createdFreshAuthUser = true;
      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // Non-blocking displayName sync
      }
    } catch (fbErr) {
      const code = (fbErr as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        // Attempt safe recovery ONLY if this Auth identity was half-provisioned earlier (missing Firestore docs) and not deleted
        try {
          const existingCred = await signInWithEmailAndPassword(secondaryAuth, canonicalAuthEmail, cleanPassword);
          const candidateUid = existingCred.user.uid;
          const [tombSnap, existingUserSnap] = await Promise.all([
            getDoc(doc(db, 'deletedStudents', candidateUid)),
            getDoc(doc(db, 'users', candidateUid)),
          ]);
          if (tombSnap.exists()) {
            throw new Error(
              `Student ID ${normalizedSid} was previously deleted. Please allocate a new permanent Student ID.`
            );
          }
          if (existingUserSnap.exists()) {
            throw new Error(
              `A student authentication identity for Student ID ${normalizedSid} already exists.`
            );
          }
          firebaseUid = candidateUid;
          secondaryUser = existingCred.user;
        } catch (recoverErr) {
          if (recoverErr instanceof Error && recoverErr.message.includes('Student ID')) {
            throw recoverErr;
          }
          throw new Error(
            `A student authentication identity for Student ID ${normalizedSid} already exists. Use a different Student ID or verify the existing account.`
          );
        }
      } else if (code === 'auth/weak-password') {
        throw new Error('Student password must be at least 6 characters for Firebase Authentication.');
      } else if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/configuration-not-found' ||
        code === 'auth/unauthorized-domain'
      ) {
        console.warn('[MTS Admin Provisioning] Secondary Firebase Auth provider unavailable:', code);
        return { synced: false };
      } else {
        throw new Error(mapAuthErrorToUserMessage(fbErr, 'Unable to create Firebase Authentication identity for student.'));
      }
    }

    // Atomically commit users/{uid}, students/{uid}, and studentAccounts/{normalizedSid}
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', firebaseUid);
    const studentRef = doc(db, 'students', firebaseUid);
    const mappingRef = doc(db, 'studentAccounts', normalizedSid);

    batch.set(userRef, {
      uid: firebaseUid,
      email: cleanEmail,
      displayName: cleanName,
      role: 'student',
      status: 'active',
      studentId: normalizedSid,
      phone: (params.phone || '').trim().slice(0, 32),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(studentRef, {
      uid: firebaseUid,
      studentId: normalizedSid,
      name: cleanName,
      email: cleanEmail,
      phone: (params.phone || '').trim().slice(0, 32),
      status: 'active',
      accessIdStatus: 'ACTIVE',
      subscriptionStatus: 'ACTIVE',
      planName: (params.planName || 'MTS MDCAT Mastery').slice(0, 120),
      expiryDate: (params.expiryDate || '2027-11-01').slice(0, 32),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(mappingRef, {
      studentId: normalizedSid,
      uid: firebaseUid,
      email: cleanEmail,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (commitErr) {
      // Roll back newly created Firebase Auth identity so zero orphaned Auth users remain if Firestore write fails
      if (createdFreshAuthUser && secondaryUser) {
        await secondaryUser.delete().catch(() => undefined);
      }
      throw new Error(
        `Firestore student profile write failed (${commitErr instanceof Error ? commitErr.message : 'permission or network error'}). No orphaned account was left behind.`
      );
    }

    // Mandatory 3-way post-provisioning verification
    const [vUser, vStudent, vMapping] = await Promise.all([
      getDoc(userRef),
      getDoc(studentRef),
      getDoc(mappingRef),
    ]);
    const mapUid = vMapping.exists() ? (vMapping.data() as Record<string, unknown>).uid : null;
    if (!vUser.exists() || !vStudent.exists() || !vMapping.exists() || mapUid !== firebaseUid) {
      throw new Error('Firestore post-provisioning verification failed. Please retry.');
    }

    return { synced: true, uid: firebaseUid };
  } finally {
    await signOut(secondaryAuth).catch(() => undefined);
  }
}

/**
 * Admin-only Firestore status sync when Admin suspends/reactivates/deactivates a student.
 */
export async function syncFirestoreStudentStatus(params: {
  uid: string;
  studentId: string;
  status: 'active' | 'suspended' | 'archived';
  accessIdStatus?: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
}): Promise<void> {
  if (!auth.currentUser) return;
  const canonicalUid = extractCanonicalFirebaseUid(params.uid);
  const normalizedSid = normalizeStudentId(params.studentId);
  try {
    const userRef = doc(db, 'users', canonicalUid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await updateDoc(userRef, {
        status: params.status === 'archived' ? 'suspended' : params.status,
        updatedAt: serverTimestamp(),
      });
    }
    const studentRef = doc(db, 'students', canonicalUid);
    const studentSnap = await getDoc(studentRef);
    if (studentSnap.exists()) {
      await updateDoc(studentRef, {
        status: params.status,
        accessIdStatus:
          params.accessIdStatus || (params.status === 'active' ? 'ACTIVE' : 'SUSPENDED'),
        updatedAt: serverTimestamp(),
      });
    }
    if (isValidNormalizedStudentId(normalizedSid)) {
      const mappingRef = doc(db, 'studentAccounts', normalizedSid);
      const mappingSnap = await getDoc(mappingRef);
      if (mappingSnap.exists()) {
        await updateDoc(mappingRef, {
          status: params.status,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    console.warn('[MTS Admin] Non-fatal Firestore status sync notice:', err);
  }
}

/**
 * Admin-only Verified Permanent Student Deletion across BOTH Express backend AND Firestore.
 * Verifies actual removal before returning `DELETION_SUCCESSFUL` and never falsely claims success.
 */
export async function deleteStudentAccountPermanently(params: {
  id: string;
  studentId?: string;
  name?: string;
  email?: string;
  adminEmail: string;
}): Promise<VerifiedStudentDeletionResult> {
  const canonicalUid = extractCanonicalFirebaseUid(params.id);
  const normalizedSid = normalizeStudentId(params.studentId);
  let backendDeleted = false;
  let backendReachable = false;

  // Step 1: Execute verified Express backend deletion
  try {
    const resp = await fetch(`/api/admin/students/${encodeURIComponent(params.id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        confirmStudentId: normalizedSid || undefined,
        expectedUid: params.id,
      }),
    });
    const parsed = await safeParseJsonResponse<{
      deleted?: boolean;
      verified?: boolean;
      code?: MtsAuthDiagnosticCode;
      error?: string;
      message?: string;
    }>(resp);

    if (parsed.isJson) {
      backendReachable = true;
      if (parsed.ok && parsed.data?.deleted && parsed.data?.verified !== false) {
        backendDeleted = true;
      } else if (resp.status === 404 && auth.currentUser) {
        // Student may exist solely in Firestore (e.g., cold serverless instance); continue to Firestore deletion & verification
        backendDeleted = false;
      } else {
        throw new MtsAuthDiagnosticError(
          parsed.data?.code || 'DELETION_INCOMPLETE',
          parsed.data?.error || STANDARD_DELETION_INCOMPLETE_MESSAGE
        );
      }
    }
  } catch (err) {
    if (err instanceof MtsAuthDiagnosticError) throw err;
    if (!auth.currentUser) {
      throw new MtsAuthDiagnosticError(
        'DELETION_INCOMPLETE',
        STANDARD_DELETION_INCOMPLETE_MESSAGE
      );
    }
  }

  // Step 2: Execute verified Firestore deletion & immutable deletion tombstone when Firebase Admin is signed in
  let firestoreVerified = false;
  if (auth.currentUser) {
    const uidCandidates = Array.from(new Set([canonicalUid, params.id].filter((v) => /^[a-zA-Z0-9_-]{1,128}$/.test(v))));
    for (const targetUid of uidCandidates) {
      const userRef = doc(db, 'users', targetUid);
      const studentRef = doc(db, 'students', targetUid);
      const [uSnap, sSnap] = await Promise.all([getDoc(userRef), getDoc(studentRef)]);
      if (uSnap.exists()) {
        const uData = uSnap.data() as Record<string, unknown>;
        if (uData.role === 'super_admin' || uData.role === 'admin') {
          throw new MtsAuthDiagnosticError(
            'INVALID_CREDENTIALS',
            'Administrator accounts cannot be deleted from Student Management.'
          );
        }
        await deleteDoc(userRef);
      }
      if (sSnap.exists()) {
        await deleteDoc(studentRef);
      }
    }

    if (isValidNormalizedStudentId(normalizedSid)) {
      const mapRef = doc(db, 'studentAccounts', normalizedSid);
      const mapSnap = await getDoc(mapRef);
      if (mapSnap.exists()) {
        await deleteDoc(mapRef);
      }
    }

    // Record immutable deletion tombstone so deleted Firebase Auth credentials can NEVER log back in or recreate a profile
    const tombstoneUid = uidCandidates[0] || canonicalUid;
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(tombstoneUid)) {
      const tombstoneRef = doc(db, 'deletedStudents', tombstoneUid);
      const existingTomb = await getDoc(tombstoneRef);
      if (!existingTomb.exists()) {
        await setDoc(tombstoneRef, {
          uid: tombstoneUid,
          studentId: isValidNormalizedStudentId(normalizedSid)
            ? normalizedSid
            : `DEL-${tombstoneUid.slice(0, 12).toUpperCase()}`,
          deletedBy: normalizeEmail(params.adminEmail || auth.currentUser.email || 'admin@mts.pk'),
          deletedAt: serverTimestamp(),
        });
      }
    }

    // Post-deletion Firestore verification (confirm all active records are genuinely gone)
    const verifyChecks: Promise<boolean>[] = [];
    for (const targetUid of uidCandidates) {
      verifyChecks.push(getDoc(doc(db, 'users', targetUid)).then((s) => !s.exists()));
      verifyChecks.push(getDoc(doc(db, 'students', targetUid)).then((s) => !s.exists()));
    }
    if (isValidNormalizedStudentId(normalizedSid)) {
      verifyChecks.push(getDoc(doc(db, 'studentAccounts', normalizedSid)).then((s) => !s.exists()));
    }
    const results = await Promise.all(verifyChecks);
    if (!results.every(Boolean)) {
      throw new MtsAuthDiagnosticError(
        'DELETION_INCOMPLETE',
        STANDARD_DELETION_INCOMPLETE_MESSAGE
      );
    }
    firestoreVerified = true;
  }

  if (!backendDeleted && !firestoreVerified) {
    throw new MtsAuthDiagnosticError(
      'DELETION_INCOMPLETE',
      backendReachable
        ? STANDARD_DELETION_INCOMPLETE_MESSAGE
        : STANDARD_DELETION_INCOMPLETE_MESSAGE
    );
  }

  return {
    deleted: true,
    verified: true,
    code: 'DELETION_SUCCESSFUL',
    message: STANDARD_DELETION_SUCCESS_MESSAGE,
    deletedStudent: {
      id: params.id,
      studentId: normalizedSid || params.studentId || params.id,
      name: params.name,
      email: params.email,
    },
  };
}

/**
 * Reconciles backend student list with Firestore persistent `students` and `deletedStudents`
 * when a verified Firebase Admin is signed in (prevents deleted students from reappearing
 * and prevents newly provisioned students from disappearing across stateless serverless containers).
 */
export async function reconcileAdminStudentListWithFirestore(
  backendStudents: StudentAccount[]
): Promise<StudentAccount[]> {
  if (!auth.currentUser) return backendStudents;
  try {
    const [deletedSnap, studentsSnap] = await Promise.all([
      getDocs(query(collection(db, 'deletedStudents'), limit(500))),
      getDocs(query(collection(db, 'students'), limit(500))),
    ]);

    const deletedUids = new Set<string>();
    const deletedSids = new Set<string>();
    for (const d of deletedSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      deletedUids.add(d.id);
      deletedUids.add(`fb_${d.id}`);
      if (typeof data.studentId === 'string' && data.studentId) {
        deletedSids.add(normalizeStudentId(data.studentId));
      }
    }

    // 1. Filter out any student permanently tombstoned in Firestore
    const filteredBackend = backendStudents.filter((s) => {
      const normSid = normalizeStudentId(s.studentId);
      return (
        !deletedUids.has(s.id) &&
        !deletedUids.has(extractCanonicalFirebaseUid(s.id)) &&
        !deletedSids.has(normSid)
      );
    });

    // 2. Include any Firestore-persisted active students missing from a cold backend instance
    const knownSids = new Set(filteredBackend.map((s) => normalizeStudentId(s.studentId)));
    const knownUids = new Set(filteredBackend.map((s) => extractCanonicalFirebaseUid(s.id)));
    const merged: StudentAccount[] = [...filteredBackend];

    for (const docSnap of studentsSnap.docs) {
      const data = docSnap.data() as Record<string, unknown>;
      const uid = docSnap.id;
      const normSid = normalizeStudentId(typeof data.studentId === 'string' ? data.studentId : '');
      if (deletedUids.has(uid) || (normSid && deletedSids.has(normSid))) continue;
      if (knownUids.has(uid) || (normSid && knownSids.has(normSid))) continue;
      const status = String(data.status || 'active').toLowerCase();
      merged.unshift({
        id: uid,
        studentId: normSid || `MTS-FB-${uid.slice(0, 8).toUpperCase()}`,
        name: typeof data.name === 'string' ? data.name : 'MTS Student',
        email: normalizeEmail(typeof data.email === 'string' ? data.email : ''),
        phone: typeof data.phone === 'string' ? data.phone : '',
        profilePhoto: '',
        accountStatus: status === 'active' ? 'ACTIVE' : status === 'archived' ? 'ARCHIVED' : 'SUSPENDED',
        accessIdStatus:
          data.accessIdStatus === 'DEACTIVATED' || data.accessIdStatus === 'SUSPENDED'
            ? data.accessIdStatus
            : 'ACTIVE',
        subscriptionStatus:
          data.subscriptionStatus === 'EXPIRED' || data.subscriptionStatus === 'PENDING'
            ? data.subscriptionStatus
            : 'ACTIVE',
        role: 'STUDENT',
        planName: (typeof data.planName === 'string' && data.planName) || 'MTS MDCAT Mastery',
        startDate: new Date().toISOString().slice(0, 10),
        expiryDate: (typeof data.expiryDate === 'string' && data.expiryDate) || '2027-11-01',
        studyStreak: 1,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        completedSectionIds: [],
        bookmarkedSectionIds: [],
        bookmarkedQuestionIds: [],
        uploadedDocuments: [],
      });
    }

    return merged;
  } catch {
    return backendStudents;
  }
}

/**
 * Admin-only Firestore user directory listing (protected by firestore.rules `isAdmin()`).
 * Strictly requires an active Firebase Auth user to prevent unauthenticated `list /users` permission errors.
 */
export async function listFirestoreUsersForAdmin(): Promise<ManagedFirestoreUserRecord[]> {
  if (!auth.currentUser) {
    throw new Error('FIREBASE_AUTH_REQUIRED');
  }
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
 * Admin-only MTS backend student & user directory listing (protected by signed HttpOnly session cookie).
 */
export async function listBackendUsersForAdmin(): Promise<ManagedFirestoreUserRecord[]> {
  const resp = await fetch('/api/admin/overview', { credentials: 'same-origin' });
  const parsed = await safeParseJsonResponse<{ students?: StudentAccount[]; error?: string }>(resp);
  if (!parsed.isJson || !parsed.ok) {
    throw new Error(parsed.data?.error || 'Unable to load MTS student directory. Please sign in again.');
  }
  return (parsed.data?.students || []).map((stu) => ({
    uid: stu.id || stu.studentId,
    email: stu.email,
    displayName: stu.name,
    role: 'student' as CanonicalMtsRole,
    status: stu.accountStatus === 'ACTIVE' ? 'active' : 'suspended',
    studentId: stu.studentId,
    phone: stu.phone || undefined,
    createdAt: stu.createdAt,
  }));
}

/**
 * Admin-only Firestore user role/status update (protected by firestore.rules `isAdmin()` / `isSuperAdmin()`).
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
      payload.studentId = normalizeStudentId(updates.studentId).slice(0, 40);
    }
    await updateDoc(doc(db, 'users', targetUid), payload);
    if (updates.studentId && updates.role === 'student') {
      await syncFirestoreStudentStatus({
        uid: targetUid,
        studentId: updates.studentId,
        status: updates.status === 'active' ? 'active' : 'suspended',
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
