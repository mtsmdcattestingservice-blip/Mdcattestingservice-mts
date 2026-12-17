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
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { auth } from '../services/firebase';
import { useMtsAuth } from '../context/AuthContext';
import {
  listBackendUsersForAdmin,
  listFirestoreUsersForAdmin,
  requestPasswordReset,
  updateFirestoreUserRoleAndStatus,
  type ManagedFirestoreUserRecord,
  type MtsUserProfile,
} from '../services/mtsAuthService';
import {
  canAssignRole,
  getDashboardTitleForRole,
  getDefaultRouteForRole,
  getRoleDisplayLabel,
  isSuperAdminRole,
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
      ? `Open ${getDashboardTitleForRole(user.role)}`
      : defaultRoute === 'staff'
        ? `Open ${getDashboardTitleForRole(user.role)}`
        : 'Open Student Dashboard';

  return (
    <div className="min-h-screen bg-[#0B1324] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#101B33] border border-rose-800/70 rounded-xl p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-rose-950 border border-rose-700 flex items-center justify-center text-rose-300 shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white">Access Denied</h1>
            <p className="text-xs text-slate-400">
              Signed in as {user.email} ({getRoleDisplayLabel(user.role)})
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Your current MTS account role (<strong>{getRoleDisplayLabel(user.role)}</strong>) does not have permission to access the{' '}
          <strong>{attemptedArea}</strong>. Access is enforced through verified MTS authorization controls.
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
  const { signInStaffOrAdmin } = useMtsAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError('Please enter both your MTS email/ID and password.');
      return;
    }
    setSubmitting(true);
    try {
      const profile = await signInStaffOrAdmin(email, password);
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect email/ID or password. Please try again.');
    } finally {
      setSubmitting(false);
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
        text: err instanceof Error ? err.message : 'Unable to send password reset email right now.',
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
                {mode === 'staff' ? 'MTS Staff Login' : 'MTS Administration Login'}
              </h1>
              <p className="text-xs text-slate-400">
                Sign in with your authorized MTS account credentials
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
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
              {mode === 'staff' ? 'Staff Email / Staff ID' : 'Administrator Email / ID'}
            </label>
            <input
              id="staff-adm-email"
              type="text"
              autoComplete="username"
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
                  if (email.includes('@')) setResetEmail(email);
                  setResetStatus(null);
                }}
                className="text-[11px] font-semibold text-teal-400 hover:underline cursor-pointer"
              >
                {showReset ? 'Hide Reset' : 'Forgot Password'}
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
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            {submitting ? 'Signing In…' : 'Sign In'}
          </button>
        </form>

        {showReset && (
          <form
            onSubmit={handlePasswordReset}
            className="rounded-lg border border-slate-700 bg-slate-900/70 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <KeyRound className="w-3.5 h-3.5 text-teal-400" />
              Reset MTS Password
            </div>
            <input
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="Enter your registered MTS email"
              className="w-full px-3 py-2 text-xs rounded-md border border-slate-700 bg-slate-950 text-white"
            />
            <button
              type="submit"
              disabled={resetLoading}
              className="w-full py-2 rounded-md bg-[#0D47C9] hover:bg-[#0A3BA8] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {resetLoading ? 'Sending Reset Link…' : 'Send Password Reset Link'}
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
          <span>Your role is verified automatically on sign-in.</span>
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
}> = ({ onAuthenticated, onExitPublic }) => {
  const { signInStudent, registerStudent } = useMtsAuth();
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      setError(err instanceof Error ? err.message : 'Incorrect email/ID or password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { profile } = await registerStudent({
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
      });
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register student account. Please try again.');
    } finally {
      setSubmitting(false);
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
        text: err instanceof Error ? err.message : 'Unable to send password reset email right now.',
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
              <h1 className="text-base font-bold">
                {authTab === 'login' ? 'MTS Student Login' : 'Create MTS Student Account'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {authTab === 'login'
                  ? 'Sign in with your MTS Student account'
                  : 'Register once to receive your permanent MTS Student ID'}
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

        <div className="grid grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setAuthTab('login');
              setError(null);
            }}
            className={`py-2 rounded-md transition-colors cursor-pointer ${
              authTab === 'login'
                ? 'bg-white dark:bg-[#162445] text-[#071A3D] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('register');
              setError(null);
              setShowReset(false);
            }}
            className={`py-2 rounded-md transition-colors cursor-pointer ${
              authTab === 'register'
                ? 'bg-white dark:bg-[#162445] text-[#071A3D] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            New Student Register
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

        {authTab === 'login' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="route-stu-id" className="block text-xs font-medium mb-1">
                Student Email / Student ID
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
                  {showReset ? 'Hide Reset' : 'Forgot Password'}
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
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0D47C9] hover:bg-[#0A3BA8] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              {submitting ? 'Signing In…' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div>
              <label htmlFor="route-reg-name" className="block text-xs font-medium mb-1">
                Full Name
              </label>
              <input
                id="route-reg-name"
                type="text"
                autoComplete="name"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="route-reg-email" className="block text-xs font-medium mb-1">
                Email Address
              </label>
              <input
                id="route-reg-email"
                type="email"
                autoComplete="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="student@example.com"
                className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="route-reg-phone" className="block text-xs font-medium mb-1">
                WhatsApp Phone Number
              </label>
              <input
                id="route-reg-phone"
                type="tel"
                autoComplete="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="03XXXXXXXXX"
                className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="route-reg-pass" className="block text-xs font-medium mb-1">
                Create Password (minimum 8 characters)
              </label>
              <input
                id="route-reg-pass"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Choose a strong password"
                className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              {submitting ? 'Creating Account…' : 'Create Student Account'}
            </button>
          </form>
        )}

        {authTab === 'login' && showReset && (
          <form
            onSubmit={handleReset}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-bold">Reset Student Password</div>
            <input
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="Enter your registered MTS email"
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

        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Need account help?</span>
          <a
            href={OFFICIAL_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            WhatsApp Support: {OFFICIAL_WHATSAPP_NUMBER}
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
  const dashboardHeading =
    user.role === 'teacher'
      ? 'Teacher Dashboard'
      : user.role === 'staff'
        ? 'Staff Dashboard'
        : 'Staff & Teacher Workspace';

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
                {dashboardHeading}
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
                <span>{getDashboardTitleForRole(user.role)}</span>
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
              <h1 className="text-xl font-bold text-white">MTS {dashboardHeading}</h1>
              <p className="text-xs text-slate-400 mt-1">
                Authorized academic tools for verified MTS Teachers and Staff. System configuration and role administration remain restricted to authorized Administrators.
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

  const actorIsSuperAdmin = isSuperAdminRole(currentAdmin.role);
  const canQueryLiveFirestore =
    currentAdmin.authProvider === 'firebase' && Boolean(auth.currentUser);
  const [directorySource, setDirectorySource] = useState<'firestore' | 'mts_database'>(
    canQueryLiveFirestore ? 'firestore' : 'mts_database'
  );

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const useFirestore =
        currentAdmin.authProvider === 'firebase' && Boolean(auth.currentUser);
      const list = useFirestore
        ? await listFirestoreUsersForAdmin()
        : await listBackendUsersForAdmin();
      setDirectorySource(useFirestore ? 'firestore' : 'mts_database');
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
          : 'Unable to load MTS user directory. Verify your MTS Administrator session is active.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, [currentAdmin.uid, currentAdmin.authProvider]);

  const handleSave = async (u: ManagedFirestoreUserRecord) => {
    const draft = drafts[u.uid];
    if (!draft) return;
    if (!canAssignRole(currentAdmin.role, draft.role) || (u.role === 'super_admin' && !actorIsSuperAdmin)) {
      setError('Only a Super Admin can assign or modify Super Admin privileges.');
      return;
    }
    setSavingUid(u.uid);
    setStatusMsg(null);
    setError(null);
    try {
      if (directorySource === 'firestore' && auth.currentUser) {
        await updateFirestoreUserRoleAndStatus(u.uid, {
          role: draft.role,
          status: draft.status,
          studentId: draft.studentId || undefined,
        });
        setStatusMsg(`Updated role (${draft.role}) and status (${draft.status}) in Firestore.`);
      } else {
        const resp = await fetch(`/api/admin/students/${encodeURIComponent(u.uid)}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            accountStatus: draft.status === 'active' ? 'ACTIVE' : 'SUSPENDED',
          }),
        });
        if (!resp.ok) {
          const data = await resp.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to update account status.');
        }
        setStatusMsg(`Updated student account status (${draft.status}) in MTS Database.`);
      }
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user account.');
    } finally {
      setSavingUid(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">MTS User Accounts & Role Management</h2>
          <p className="text-xs text-slate-400 mt-1">
            {directorySource === 'firestore' ? (
              <>
                Live Firestore <code className="text-teal-300">users/&#123;uid&#125;</code> directory enforced by production Firestore Security Rules.
              </>
            ) : (
              <>
                Authenticated MTS Student &amp; Account Directory served via verified administrator session (Firestore rules remain protected; zero unauthenticated reads).
              </>
            )}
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
                    Loading MTS user profiles…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                    No Firestore user profiles recorded yet. Profiles synchronize automatically when verified MTS accounts sign in.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const draft = drafts[u.uid] || {
                    role: u.role,
                    status: u.status,
                    studentId: u.studentId || '',
                  };
                  const lockedSuperAdminRow = u.role === 'super_admin' && !actorIsSuperAdmin;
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
                          disabled={lockedSuperAdminRow}
                          value={draft.studentId}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, studentId: e.target.value },
                            }))
                          }
                          placeholder="MTS-2026-..."
                          className="w-32 px-2 py-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-tabular text-white disabled:opacity-50"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          disabled={lockedSuperAdminRow}
                          value={draft.role}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, role: e.target.value as CanonicalMtsRole },
                            }))
                          }
                          className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-xs text-white disabled:opacity-50"
                        >
                          <option value="student">student</option>
                          <option value="teacher">teacher</option>
                          <option value="staff">staff</option>
                          <option value="admin">admin</option>
                          {actorIsSuperAdmin && <option value="super_admin">super_admin</option>}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          disabled={lockedSuperAdminRow}
                          value={draft.status}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, status: e.target.value as AccountLifecycleStatus },
                            }))
                          }
                          className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-xs text-white disabled:opacity-50"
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
                          disabled={savingUid === u.uid || lockedSuperAdminRow}
                          onClick={() => void handleSave(u)}
                          className="px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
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
