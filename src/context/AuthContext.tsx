import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../services/firebase';
import {
  buildStudentAccountFromProfile,
  loginStaffOrAdminWithCredentials,
  loginStudentWithCredentials,
  logoutMtsSession,
  registerStudentWithCredentials,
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
  registerStudent: (input: { name: string; email: string; phone: string; password: string }) => Promise<{
    profile: MtsUserProfile;
    studentAccount: StudentAccount;
  }>;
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

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;

      if (fbUser) {
        try {
          const profile = await resolveFirestoreUserProfile(fbUser);
          if (!active) return;

          if (profile.status !== 'active') {
            setUser(null);
            setStudentAccount(null);
            setAuthError('Your MTS account is currently disabled. Please contact MTS administration.');
            setStatus('UNAUTHENTICATED');
            return;
          }

          const backendSync = await syncFirebaseSessionWithBackend(fbUser);
          if (!active) return;

          setUser(profile);
          setStudentAccount(
            normalizeStudentAccount(
              backendSync.studentAccount || buildStudentAccountFromProfile(profile)
            )
          );
          setAuthError(null);
          setStatus('AUTHENTICATED');
          return;
        } catch (err) {
          console.error('[MTS Auth] Profile resolution error:', err);
          if (!active) return;
          setUser(null);
          setStudentAccount(null);
          setStatus('UNAUTHENTICATED');
          return;
        }
      }

      // No active Firebase session — check if an HttpOnly Express server session cookie exists (Cloud Run / dev)
      try {
        const resp = await fetch('/api/auth/me');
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
    const { profile, studentAccount: stu } = await loginStudentWithCredentials(identifier, password);
    setUser(profile);
    setStudentAccount(normalizeStudentAccount(stu));
    setStatus('AUTHENTICATED');
    return profile;
  }, []);

  const registerStudent = useCallback(
    async (input: { name: string; email: string; phone: string; password: string }) => {
      setAuthError(null);
      clearStudentBrowserCache();
      const { profile, studentAccount: stu } = await registerStudentWithCredentials(input);
      const normalized = normalizeStudentAccount(stu)!;
      setUser(profile);
      setStudentAccount(normalized);
      setStatus('AUTHENTICATED');
      return { profile, studentAccount: normalized };
    },
    []
  );

  const signInStaffOrAdmin = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    clearStudentBrowserCache();
    const { profile } = await loginStaffOrAdminWithCredentials(email, password);
    if (!isStaffOrAdminRole(profile.role)) {
      throw new Error('Access denied: Staff, Teacher, or Administrator privileges required.');
    }
    setUser(profile);
    setStudentAccount(isAdminRole(profile.role) ? null : buildStudentAccountFromProfile(profile));
    setStatus('AUTHENTICATED');
    return profile;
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
        registerStudent,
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
