import React, { Component, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useMtsAuth } from '../context/AuthContext';
import {
  listFirestoreUsersForAdmin,
  requestPasswordReset,
  updateFirestoreUserRoleAndStatus,
  type ManagedFirestoreUserRecord,
  type MtsUserProfile,
} from '../services/mtsAuthService';
import {
  getDefaultRouteForRole,
  getRoleDisplayLabel,
  type AccountLifecycleStatus,
  type CanonicalMtsRole,
} from '../utils/authErrorMapper';
import {
  OFFICIAL_MTS_CLASSROOM_CODE,
  OFFICIAL_MTS_CLASSROOM_NAME,
  OFFICIAL_MTS_CLASSROOM_URL,
  OFFICIAL_MTS_WHATSAPP_CHANNEL_URL,
} from '../services/googleClassroomAuth';
import { GoogleClassroomWorkspace } from './GoogleClassroomWorkspace';
import { OFFICIAL_MTS_LOGO_PATH, OFFICIAL_WHATSAPP_NUMBER, OFFICIAL_WHATSAPP_URL } from './NotesReaderModal';

export class AuthErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'An unexpected application error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#071A3D] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#101B33] border border-slate-700 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="text-base font-bold">MTS Session Recovery</h1>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Something interrupted the current session view. You can safely reload the page to restore your MTS workspace.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-lg bg-[#0D47C9] hover:bg-[#0A3BA8] text-white text-xs font-semibold cursor-pointer"
            >
              Reload MTS Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AuthLoadingScreen: React.FC<{ subtitle?: string }> = ({
  subtitle = 'Verifying your session and role permissions securely...',
}) => (
  <div
    className="min-h-screen bg-[#071A3D] text-white flex items-center justify-center p-6"
    role="status"
    aria-live="polite"
  >
    <div className="max-w-sm w-full bg-[#101B33] border border-slate-800 rounded-xl p-7 text-center space-y-4">
      <div className="flex justify-center">
        <img
          src={OFFICIAL_MTS_LOGO_PATH}
          alt="MDCAT TESTING SERVICE Official Crest"
          className="w-12 h-12 rounded-xl object-contain bg-white border border-amber-300/60 p-1"
        />
      </div>
      <div className="w-7 h-7 mx-auto border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
      <div className="space-y-1">
        <h1 className="text-base font-bold text-white">Checking your MTS account…</h1>
        <p className="text-xs text-slate-400">{subtitle}</p>
      </div>
    </div>
  </div>
);

export const AccessDeniedScreen: React.FC<{
  user: MtsUserProfile;
  attemptedArea: 'Admin Control Center' | 'Staff & Teacher Portal';
  onGoToAuthorizedPortal: () => void;
  onGoPublic: () => void;
  onLogout: () => Promise<void>;
}> = ({ user, attemptedArea, onGoToAuthorizedPortal, onGoPublic, onLogout }) => {
  const defaultRoute = getDefaultRouteForRole(user.role);
  const portalLabel =
    defaultRoute === 'admin'
      ? 'Open Admin Control Center'
      : defaultRoute === 'staff'
        ? 'Open Staff & Teacher Portal'
        : 'Open Student Portal';

  return (
    <div className="min-h-screen bg-[#0B1324] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#101B33] border border-rose-800/70 rounded-xl p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-rose-950 border border-rose-700 flex items-center justify-center text-rose-300 shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white">Role Access Restricted</h1>
            <p className="text-xs text-slate-400">
              Signed in as {user.email} ({getRoleDisplayLabel(user.role)})
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Your current account role (<strong>{getRoleDisplayLabel(user.role)}</strong>) does not have permission to access the{' '}
          <strong>{attemptedArea}</strong>. Access is enforced through verified MTS role controls.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onGoToAuthorizedPortal}
            className="w-full py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            {portalLabel}
          </button>
          <button
            type="button"
            onClick={onGoPublic}
            className="w-full py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            Return to Public Website
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full py-2 rounded-lg text-rose-300 hover:bg-rose-950/60 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out & Switch Account
          </button>
        </div>
      </div>
    </div>
  );
};

export const StaffAdminLoginView: React.FC<{
  mode: 'admin' | 'staff';
  onAuthenticated: (profile: MtsUserProfile) => void;
  onExit: () => void;
}> = ({ mode, onAuthenticated, onExit }) => {
  const { signInStaffOrAdmin, signInGoogle } = useMtsAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError('Please enter both your Staff/Administrator email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const profile = await signInStaffOrAdmin(email, password);
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      const profile = await signInGoogle('staff_or_admin');
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetStatus(null);
    setResetLoading(true);
    try {
      const message = await requestPasswordReset(resetEmail || email);
      setResetStatus({ ok: true, text: message });
    } catch (err) {
      setResetStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to send password reset email.',
      });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1324] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#101B33] border border-slate-800 rounded-xl p-7 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MDCAT TESTING SERVICE Official Crest"
              className="w-10 h-10 rounded-lg object-contain bg-white border border-amber-300/60 p-0.5 shrink-0"
            />
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white">
                {mode === 'staff' ? 'MTS Staff & Teacher Sign In' : 'MTS Admin & Staff Control Center'}
              </h1>
              <p className="text-xs text-slate-400">
                Verified Firebase Role Authentication · Staff, Teachers & Admins
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Public
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-950/70 border border-rose-800 text-xs text-rose-200 leading-relaxed"
          >
            {error}
          </div>
        )}

        <form onSubmit={handlePasswordSignIn} className="space-y-4">
          <div>
            <label htmlFor="staff-adm-email" className="block text-xs font-medium text-slate-300 mb-1">
              Staff / Teacher / Admin Email
            </label>
            <input
              id="staff-adm-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white focus:outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="staff-adm-pass" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowReset((p) => !p);
                  setResetEmail(email);
                  setResetStatus(null);
                }}
                className="text-[11px] font-semibold text-teal-400 hover:underline cursor-pointer"
              >
                {showReset ? 'Hide Reset' : 'Forgot Password?'}
              </button>
            </div>
            <input
              id="staff-adm-pass"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white focus:outline-none focus:border-teal-400"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || googleSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            {submitting ? 'Verifying Credentials…' : 'Sign In with Email & Password'}
          </button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-800" />
          </div>
          <div className="relative flex justify-center text-[11px]">
            <span className="bg-[#101B33] px-2.5 text-slate-400">or continue with verified Google account</span>
          </div>
        </div>

        <button
          type="button"
          disabled={submitting || googleSubmitting}
          onClick={handleGoogleSignIn}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 text-xs font-bold transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4 text-[#0D47C9]" />
          {googleSubmitting ? 'Connecting Google Account…' : 'Sign In with Google (Staff / Admin)'}
        </button>

        {showReset && (
          <form
            onSubmit={handlePasswordReset}
            className="rounded-lg border border-slate-700 bg-slate-900/70 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <KeyRound className="w-3.5 h-3.5 text-teal-400" />
              Firebase Password Reset
            </div>
            <input
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="Enter registered staff/admin email"
              className="w-full px-3 py-2 text-xs rounded-md border border-slate-700 bg-slate-950 text-white"
            />
            <button
              type="submit"
              disabled={resetLoading}
              className="w-full py-2 rounded-md bg-[#0D47C9] hover:bg-[#0A3BA8] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {resetLoading ? 'Sending Reset Email…' : 'Send Password Reset Link'}
            </button>
            {resetStatus && (
              <div
                className={`p-2.5 rounded-md text-xs ${
                  resetStatus.ok
                    ? 'bg-emerald-950/60 border border-emerald-700 text-emerald-200'
                    : 'bg-rose-950/60 border border-rose-700 text-rose-200'
                }`}
              >
                {resetStatus.text}
              </div>
            )}
          </form>
        )}

        <div className="border-t border-slate-800 pt-3 flex items-center justify-between text-[11px] text-slate-400">
          <span>Students must sign in via the Student Portal.</span>
          <a
            href={OFFICIAL_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-400 hover:underline font-medium"
          >
            Support: {OFFICIAL_WHATSAPP_NUMBER}
          </a>
        </div>
      </div>
    </div>
  );
};

export const StudentRouteSignInView: React.FC<{
  onAuthenticated: (profile: MtsUserProfile) => void;
  onExitPublic: () => void;
  onOpenStaffLogin: () => void;
}> = ({ onAuthenticated, onExitPublic, onOpenStaffLogin }) => {
  const { signInStudent, signInGoogle } = useMtsAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const profile = await signInStudent(identifier, password);
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const profile = await signInGoogle('student');
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetStatus(null);
    setResetLoading(true);
    try {
      const msg = await requestPasswordReset(resetEmail || (identifier.includes('@') ? identifier : ''));
      setResetStatus({ ok: true, text: msg });
    } catch (err) {
      setResetStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Password reset failed.',
      });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#071A3D] text-slate-900 dark:text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white dark:bg-[#101B33] border border-slate-200 dark:border-slate-800 rounded-xl p-7 space-y-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MDCAT TESTING SERVICE Official Crest"
              className="w-9 h-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
            <div>
              <h1 className="text-base font-bold">MTS Student Portal Sign In</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sign in with your MTS Email, Student ID, or Google account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExitPublic}
            className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            Home
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="route-stu-id" className="block text-xs font-medium mb-1">
              Registered Email or MTS Student ID
            </label>
            <input
              id="route-stu-id"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="student@email.com or MTS-2026-001"
              className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="route-stu-pass" className="block text-xs font-medium">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowReset((p) => !p);
                  if (identifier.includes('@')) setResetEmail(identifier);
                  setResetStatus(null);
                }}
                className="text-[11px] font-semibold text-[#0D47C9] dark:text-teal-400 hover:underline cursor-pointer"
              >
                {showReset ? 'Hide Reset' : 'Forgot Password?'}
              </button>
            </div>
            <input
              id="route-stu-pass"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0D47C9] hover:bg-[#0A3BA8] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            {submitting ? 'Signing In…' : 'Sign In to Student Portal'}
          </button>
        </form>

        <button
          type="button"
          disabled={submitting || googleLoading}
          onClick={handleGoogle}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
        >
          <Mail className="w-3.5 h-3.5 text-[#0D47C9] dark:text-teal-400" />
          {googleLoading ? 'Connecting Google…' : 'Continue with Google'}
        </button>

        {showReset && (
          <form
            onSubmit={handleReset}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-bold">Reset Student Password</div>
            <input
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="Enter your registered email address"
              className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={resetLoading}
              className="w-full py-1.5 rounded-md bg-[#0D47C9] text-white text-xs font-semibold cursor-pointer"
            >
              {resetLoading ? 'Sending Reset Link…' : 'Send Password Reset Email'}
            </button>
            {resetStatus && (
              <div
                className={`p-2 rounded text-xs ${
                  resetStatus.ok
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {resetStatus.text}
              </div>
            )}
          </form>
        )}

        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onOpenStaffLogin}
            className="font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0D47C9] cursor-pointer"
          >
            Staff / Teacher / Admin Login →
          </button>
          <a
            href={OFFICIAL_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            WhatsApp Support
          </a>
        </div>
      </div>
    </div>
  );
};

export const StaffTeacherPortal: React.FC<{
  user: MtsUserProfile;
  onOpenStudentPortal: () => void;
  onOpenAdminPortal?: () => void;
  onExitPublic: () => void;
  onLogout: () => Promise<void>;
}> = ({ user, onOpenStudentPortal, onOpenAdminPortal, onExitPublic, onLogout }) => {
  const [activeTab, setActiveTab] = useState<'classroom' | 'overview'>('classroom');

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#0B1324] text-slate-100">
      <aside className="w-full lg:w-64 bg-[#101B33] border-b lg:border-b-0 lg:border-r border-slate-800 p-4 flex flex-col justify-between gap-4 shrink-0">
        <div className="space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-800 pb-4">
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MDCAT TESTING SERVICE Official Crest"
              className="w-9 h-9 rounded-lg object-contain bg-white border border-amber-300/60 p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">MDCAT TESTING SERVICE</div>
              <div className="text-[10px] text-teal-400 font-mono-tabular uppercase">
                {getRoleDisplayLabel(user.role)} Portal
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3 space-y-1">
            <div className="text-xs font-semibold text-white truncate">{user.displayName}</div>
            <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
          </div>

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveTab('classroom')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                activeTab === 'classroom'
                  ? 'bg-teal-600 text-white font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Google Classroom ({OFFICIAL_MTS_CLASSROOM_NAME})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-teal-600 text-white font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Teaching & Channel Links</span>
            </button>
            <button
              type="button"
              onClick={onOpenStudentPortal}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Preview Student Learning View</span>
            </button>
            {onOpenAdminPortal && (
              <button
                type="button"
                onClick={onOpenAdminPortal}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-amber-300 hover:bg-slate-800 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Control Center</span>
              </button>
            )}
          </nav>
        </div>

        <div className="space-y-1.5 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onExitPublic}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Public Website
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-300 hover:text-white hover:bg-rose-950/60 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 lg:p-8 overflow-y-auto space-y-6">
        {activeTab === 'classroom' ? (
          <GoogleClassroomWorkspace
            mode="teacher"
            userDisplayName={user.displayName}
            userIdentifier={user.email}
            themeVariant="dark"
          />
        ) : (
          <div className="space-y-6 max-w-4xl">
            <div>
              <h1 className="text-xl font-bold text-white">MTS Staff & Teacher Workspace</h1>
              <p className="text-xs text-slate-400 mt-1">
                Authorized academic tools for verified MTS Teachers and Staff. System configuration and role administration remain restricted to Super Administrators.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-teal-400 text-xs font-bold">
                  <BookOpen className="w-4 h-4" />
                  Official MTS Google Classroom
                </div>
                <div className="text-sm font-bold text-white">{OFFICIAL_MTS_CLASSROOM_NAME}</div>
                <p className="text-xs text-slate-400">
                  Class Join Code: <span className="font-mono-tabular font-bold text-white">{OFFICIAL_MTS_CLASSROOM_CODE}</span> (Course enrollment code only — never a login password).
                </p>
                <a
                  href={OFFICIAL_MTS_CLASSROOM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold"
                >
                  Open Google Classroom
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                  <MessageCircle className="w-4 h-4" />
                  Official MTS WhatsApp Channel
                </div>
                <div className="text-sm font-bold text-white">MDCAT Testing Service Broadcast Channel</div>
                <p className="text-xs text-slate-400">
                  Share verified MDCAT syllabus updates, chapter notes announcements, and official test schedules.
                </p>
                <a
                  href={OFFICIAL_MTS_WHATSAPP_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  Open WhatsApp Channel
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export const FirestoreUserRoleManager: React.FC<{ currentAdmin: MtsUserProfile }> = ({ currentAdmin }) => {
  const [users, setUsers] = useState<ManagedFirestoreUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { role: CanonicalMtsRole; status: AccountLifecycleStatus; studentId: string }>
  >({});

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listFirestoreUsersForAdmin();
      setUsers(list);
      const nextDrafts: Record<
        string,
        { role: CanonicalMtsRole; status: AccountLifecycleStatus; studentId: string }
      > = {};
      for (const u of list) {
        nextDrafts[u.uid] = {
          role: u.role,
          status: u.status,
          studentId: u.studentId || '',
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load Firestore user directory. Verify you are signed in with a verified Firebase Admin account.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const handleSave = async (uid: string) => {
    const draft = drafts[uid];
    if (!draft) return;
    setSavingUid(uid);
    setStatusMsg(null);
    setError(null);
    try {
      await updateFirestoreUserRoleAndStatus(uid, {
        role: draft.role,
        status: draft.status,
        studentId: draft.studentId || undefined,
      });
      setStatusMsg(`Updated role (${draft.role}) and status (${draft.status}) in Firestore.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user role in Firestore.');
    } finally {
      setSavingUid(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Firebase Authentication & Role Management</h2>
          <p className="text-xs text-slate-400 mt-1">
            Live Firestore <code className="text-teal-300">users/&#123;uid&#125;</code> directory enforced by production Firestore Security Rules. Assign <code className="text-teal-300">teacher</code>, <code className="text-teal-300">staff</code>, <code className="text-teal-300">admin</code>, or <code className="text-teal-300">student</code> roles here.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadUsers()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Directory
        </button>
      </div>

      {currentAdmin.authProvider === 'backend_legacy' && (
        <div className="p-3.5 rounded-lg bg-amber-950/60 border border-amber-700 text-xs text-amber-200">
          You are currently signed in through the legacy server admin session. Sign in with your verified Firebase Admin Google/Email account to manage live Firestore user roles directly.
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-700 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="bg-[#101B33] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Student ID</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                    Loading Firestore user profiles…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                    No Firestore user profiles recorded yet. Profiles are automatically created when verified Firebase users sign in.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const draft = drafts[u.uid] || {
                    role: u.role,
                    status: u.status,
                    studentId: u.studentId || '',
                  };
                  return (
                    <tr key={u.uid} className="hover:bg-slate-900/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{u.displayName}</div>
                        <div className="text-[11px] text-slate-400">{u.email}</div>
                        <div className="text-[10px] font-mono-tabular text-slate-500">{u.uid}</div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={draft.studentId}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, studentId: e.target.value },
                            }))
                          }
                          placeholder="MTS-2026-..."
                          className="w-32 px-2 py-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-tabular text-white"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={draft.role}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, role: e.target.value as CanonicalMtsRole },
                            }))
                          }
                          className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-xs text-white"
                        >
                          <option value="student">student</option>
                          <option value="teacher">teacher</option>
                          <option value="staff">staff</option>
                          <option value="admin">admin</option>
                          <option value="super_admin">super_admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, status: e.target.value as AccountLifecycleStatus },
                            }))
                          }
                          className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-xs text-white"
                        >
                          <option value="active">active</option>
                          <option value="pending">pending</option>
                          <option value="suspended">suspended</option>
                          <option value="disabled">disabled</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={savingUid === u.uid}
                          onClick={() => void handleSave(u.uid)}
                          className="px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          {savingUid === u.uid ? 'Saving…' : 'Save Role'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
