export type CanonicalMtsRole = 'student' | 'teacher' | 'staff' | 'admin' | 'super_admin';

export type AccountLifecycleStatus = 'active' | 'pending' | 'suspended' | 'disabled';

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'mtsmdcattestingservice@gmail.com';

export function normalizeMtsRole(rawRole?: string | null): CanonicalMtsRole {
  const cleaned = (rawRole || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (cleaned === 'super_admin' || cleaned === 'superadmin') return 'super_admin';
  if (cleaned === 'admin' || cleaned === 'administrator') return 'admin';
  if (cleaned === 'teacher' || cleaned === 'faculty' || cleaned === 'instructor') return 'teacher';
  if (cleaned === 'staff' || cleaned === 'moderator' || cleaned === 'academic_staff') return 'staff';
  return 'student';
}

export function normalizeAccountStatus(rawStatus?: string | null): AccountLifecycleStatus {
  const cleaned = (rawStatus || 'active').trim().toLowerCase();
  if (cleaned === 'suspended' || cleaned === 'deactivated' || cleaned === 'archived') return 'suspended';
  if (cleaned === 'disabled') return 'disabled';
  if (cleaned === 'pending' || cleaned === 'pending_approval') return 'pending';
  return 'active';
}

export function isStaffOrAdminRole(role?: CanonicalMtsRole | null): boolean {
  return role === 'teacher' || role === 'staff' || role === 'admin' || role === 'super_admin';
}

export function isAdminRole(role?: CanonicalMtsRole | null): boolean {
  return role === 'admin' || role === 'super_admin';
}

export function isSuperAdminRole(role?: CanonicalMtsRole | null): boolean {
  return role === 'super_admin';
}

export function getRoleDisplayLabel(role: CanonicalMtsRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'admin':
      return 'Administrator';
    case 'teacher':
      return 'Teacher';
    case 'staff':
      return 'Staff';
    default:
      return 'Student';
  }
}

export function canAccessRouteForRole(
  targetRoute: 'public' | 'student' | 'staff' | 'admin',
  role: CanonicalMtsRole | null
): boolean {
  if (targetRoute === 'public') return true;
  if (!role) return false;
  if (targetRoute === 'student') {
    return role === 'student' || isStaffOrAdminRole(role);
  }
  if (targetRoute === 'staff') {
    return isStaffOrAdminRole(role);
  }
  if (targetRoute === 'admin') {
    return isAdminRole(role);
  }
  return false;
}

export function getDefaultRouteForRole(role: CanonicalMtsRole): 'student' | 'staff' | 'admin' {
  if (role === 'admin' || role === 'super_admin') return 'admin';
  if (role === 'teacher' || role === 'staff') return 'staff';
  return 'student';
}

export function mapAuthErrorToUserMessage(error: unknown, fallbackMessage?: string): string {
  const errObj = error as { code?: string; message?: string } | null | undefined;
  const code = typeof errObj?.code === 'string' ? errObj.code.toLowerCase() : '';
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please verify your credentials or use Forgot Password.';
    case 'auth/user-disabled':
      return 'This MTS account has been disabled or suspended. Contact MTS Administration on WhatsApp (03013634695).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    case 'auth/missing-email':
      return 'Please enter your registered email address.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful login attempts. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return 'Network request failed. Please check your internet connection and try again.';
    case 'auth/unauthorized-domain':
      return `This domain (${typeof window !== 'undefined' ? window.location.hostname : 'current domain'}) is not authorized in Firebase Authentication. Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication yet. Enable Email/Password and Google under Firebase Console → Authentication → Sign-in method.';
    case 'auth/configuration-not-found':
      return 'Firebase Authentication is not configured for this project. Verify Firebase Auth setup in Firebase Console.';
    case 'auth/popup-blocked':
      return 'The Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Sign in with your original method.';
    case 'auth/weak-password':
      return 'Password is too weak. Please choose at least 8 characters with letters and numbers.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'permission-denied':
      return 'Permission denied while verifying your MTS account profile. Contact MTS Administration if this persists.';
    default:
      break;
  }

  // Handle plain message matches if error was wrapped
  if (/auth\/invalid-credential|auth\/wrong-password|auth\/user-not-found/i.test(rawMessage)) {
    return 'Incorrect email or password. Please verify your credentials or use Forgot Password.';
  }
  if (/auth\/unauthorized-domain/i.test(rawMessage)) {
    return 'This domain is not yet authorized in Firebase Authentication. Add this domain under Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (/auth\/operation-not-allowed/i.test(rawMessage)) {
    return 'Email/Password sign-in is not yet enabled in Firebase Authentication. Enable it under Firebase Console → Authentication → Sign-in method.';
  }
  if (/auth\/too-many-requests/i.test(rawMessage)) {
    return 'Too many login attempts. Please wait a few minutes or use Forgot Password.';
  }
  if (/auth\/network-request-failed/i.test(rawMessage)) {
    return 'Network error while contacting Firebase Authentication. Please check your connection.';
  }

  if (rawMessage && !rawMessage.startsWith('{') && !/unexpected token|json/i.test(rawMessage)) {
    return rawMessage;
  }

  return fallbackMessage || 'Authentication failed. Please check your credentials and try again.';
}

export async function safeParseJsonResponse<T = Record<string, unknown>>(
  resp: Response
): Promise<{ ok: boolean; status: number; isJson: boolean; data: T | null }> {
  const contentType = resp.headers.get('content-type') || '';
  const isJson = contentType.toLowerCase().includes('application/json');
  if (!isJson) {
    return { ok: resp.ok, status: resp.status, isJson: false, data: null };
  }
  try {
    const data = (await resp.json()) as T;
    return { ok: resp.ok, status: resp.status, isJson: true, data };
  } catch {
    return { ok: false, status: resp.status, isJson: false, data: null };
  }
}
