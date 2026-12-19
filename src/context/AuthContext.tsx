import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../services/firebase';
import {
  buildStudentAccountFromProfile,
  fetchFirestoreStudentProfileByUid,
  loginStaffOrAdminWithCredentials,
  loginStudentWithCredentials,
  logoutMtsSession,
  resolveFirestoreUserProfile,
  syncFirebaseSessionWithBackend,
  type MtsUserProfile,
} from '../services/mtsAuthService';
import {
  isAdminRole,
  isStaffOrAdminRole,
  normalizeMtsRole,
  safeParseJsonResponse,
} from '../utils/authErrorMapper';
import type { StudentAccount } from '../types/mts';

export type AuthStatus = 'LOADING' | 'AUTHENTICATED' | 'UNAUTHENTICATED';

interface AuthContextValue {
  status: AuthStatus;
  user: MtsUserProfile | null;
  studentAccount: StudentAccount | null;
  authError: string | null;
  signInStudent: (identifier: string, password: string) => Promise<MtsUserProfile>;
  signInStaffOrAdmin: (email: string, password: string) => Promise<MtsUserProfile>;
  updateStudentAccount: (updated: StudentAccount) => void;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeStudentAccount(stu: StudentAccount | null): StudentAccount | null {
  if (!stu) return null;
  return {
    ...stu,
    completedSectionIds: Array.isArray(stu.completedSectionIds) ? stu.completedSectionIds : [],
    bookmarkedSectionIds: Array.isArray(stu.bookmarkedSectionIds) ? stu.bookmarkedSectionIds : [],
    bookmarkedQuestionIds: Array.isArray(stu.bookmarkedQuestionIds) ? stu.bookmarkedQuestionIds : [],
    uploadedDocuments: Array.isArray(stu.uploadedDocuments) ? stu.uploadedDocuments : [],
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('LOADING');
  const [user, setUser] = useState<MtsUserProfile | null>(null);
  const [studentAccount, setStudentAccount] = useState<StudentAccount | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const signInInProgressRef = useRef(false);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active || signInInProgressRef.current) return;

      if (fbUser) {
        try {
          const profile = await resolveFirestoreUserProfile(fbUser);
          if (!active || signInInProgressRef.current) return;

          if (profile.status !== 'active') {
            await logoutMtsSession();
            if (!active) return;
            setUser(null);
            setStudentAccount(null);
            setAuthError('Your account is currently inactive. Please contact MDCAT Testing Service.');
            setStatus('UNAUTHENTICATED');
            return;
          }

          const backendSync = await syncFirebaseSessionWithBackend(fbUser);
          if (!active || signInInProgressRef.current) return;

          if (backendSync.denied) {
            await logoutMtsSession();
            if (!active) return;
            setUser(null);
            setStudentAccount(null);
            setAuthError(
              backendSync.deniedMessage ||
                'Your account is currently inactive. Please contact MDCAT Testing Service.'
            );
            setStatus('UNAUTHENTICATED');
            return;
          }

          const resolvedStudentAccount =
            profile.role === 'student'
              ? backendSync.studentAccount ||
                (await fetchFirestoreStudentProfileByUid(fbUser.uid, profile))
              : backendSync.studentAccount || buildStudentAccountFromProfile(profile);

          if (!active || signInInProgressRef.current) return;
          setUser(profile);
          setStudentAccount(normalizeStudentAccount(resolvedStudentAccount));
          setAuthError(null);
          setStatus('AUTHENTICATED');
          return;
        } catch (err) {
          if (signInInProgressRef.current) return;
          console.error('[MTS Auth] Profile resolution error:', err);
          await logoutMtsSession();
          if (!active) return;
          setUser(null);
          setStudentAccount(null);
          setStatus('UNAUTHENTICATED');
          return;
        }
      }

      // No active Firebase session — check if an HttpOnly Express server session cookie exists (Cloud Run / dev)
      try {
        const resp = await fetch('/api/auth/me', { credentials: 'same-origin' });
        const parsed = await safeParseJsonResponse<{
          authenticated?: boolean;
          role?: string;
          admin?: { email: string; role: string; displayName?: string };
          student?: StudentAccount;
        }>(resp);

        if (!active) return;

        if (parsed.isJson && parsed.ok && parsed.data?.authenticated) {
          if (parsed.data.admin) {
            setUser({
              uid: `legacy_admin_${parsed.data.admin.email}`,
              email: parsed.data.admin.email,
              displayName: parsed.data.admin.displayName || 'MTS Administrator',
              role: normalizeMtsRole(parsed.data.admin.role),
              status: 'active',
              authProvider: 'backend_legacy',
              emailVerified: true,
            });
            setStudentAccount(null);
            setStatus('AUTHENTICATED');
            return;
          }
          if (parsed.data.student && parsed.data.student.accountStatus === 'ACTIVE') {
            const stu = normalizeStudentAccount(parsed.data.student)!;
            setUser({
              uid: stu.id || stu.studentId,
              email: stu.email,
              displayName: stu.name,
              role: 'student',
              status: 'active',
              studentId: stu.studentId,
              phone: stu.phone,
              authProvider: 'backend_legacy',
              emailVerified: true,
            });
            setStudentAccount(stu);
            setStatus('AUTHENTICATED');
            return;
          }
        }
      } catch {
        // Ignore when static Vercel deployment has no Express backend
      }

      if (!active) return;
      setUser(null);
      setStudentAccount(null);
      setStatus('UNAUTHENTICATED');
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const clearStudentBrowserCache = () => {
    try {
      localStorage.removeItem('mts_active_student_session');
      localStorage.removeItem('mts_bookmarked_notes');
      for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
        const key = sessionStorage.key(i);
        if (key && key.toLowerCase().startsWith('mts')) {
          sessionStorage.removeItem(key);
        }
      }
    } catch {
      // ignore storage errors
    }
  };

  const signInStudent = useCallback(async (identifier: string, password: string) => {
    setAuthError(null);
    clearStudentBrowserCache();
    signInInProgressRef.current = true;
    try {
      const { profile, studentAccount: stu } = await loginStudentWithCredentials(identifier, password);
      setUser(profile);
      setStudentAccount(normalizeStudentAccount(stu));
      setStatus('AUTHENTICATED');
      return profile;
    } finally {
      signInInProgressRef.current = false;
    }
  }, []);

  const signInStaffOrAdmin = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    clearStudentBrowserCache();
    signInInProgressRef.current = true;
    try {
      const { profile } = await loginStaffOrAdminWithCredentials(email, password);
      if (!isStaffOrAdminRole(profile.role)) {
        throw new Error('Access denied: Staff, Teacher, or Administrator privileges required.');
      }
      setUser(profile);
      setStudentAccount(isAdminRole(profile.role) ? null : buildStudentAccountFromProfile(profile));
      setStatus('AUTHENTICATED');
      return profile;
    } finally {
      signInInProgressRef.current = false;
    }
  }, []);

  const updateStudentAccount = useCallback((updated: StudentAccount) => {
    setStudentAccount(normalizeStudentAccount(updated));
  }, []);

  const logout = useCallback(async () => {
    await logoutMtsSession();
    clearStudentBrowserCache();
    setUser(null);
    setStudentAccount(null);
    setAuthError(null);
    setStatus('UNAUTHENTICATED');
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        studentAccount,
        authError,
        signInStudent,
        signInStaffOrAdmin,
        updateStudentAccount,
        logout,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useMtsAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useMtsAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
