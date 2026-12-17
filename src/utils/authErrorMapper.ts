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

export function canAssignRole(actorRole: CanonicalMtsRole, targetRole: CanonicalMtsRole): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole === 'admin') {
    return targetRole !== 'super_admin';
  }
  return false;
}

export function getRoleDisplayLabel(role: CanonicalMtsRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'admin':
      return 'Admin';
    case 'teacher':
      return 'Teacher';
    case 'staff':
      return 'Staff';
    default:
      return 'Student';
  }
}

export function getDashboardTitleForRole(role: CanonicalMtsRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin Dashboard';
    case 'admin':
      return 'Admin Dashboard';
    case 'teacher':
      return 'Teacher Dashboard';
    case 'staff':
      return 'Staff Dashboard';
    default:
      return 'Student Dashboard';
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
      return 'Incorrect email/ID or password. Please try again.';
    case 'auth/user-disabled':
      return 'Your MTS account is currently disabled. Please contact MTS administration.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    case 'auth/missing-email':
      return 'Please enter your registered email address.';
    case 'auth/too-many-requests':
      return 'Too many failed login attempts. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return 'Network connection failed. Please check your internet connection and try again.';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
    case 'auth/internal-error':
      // Log technical diagnostic for administrators without exposing internal Firebase details to students
      console.error('[MTS Auth Configuration Error]', { code });
      return 'Authentication service is temporarily unavailable. Please try again later.';
    case 'auth/weak-password':
      return 'Password is too weak. Please choose at least 8 characters with letters and numbers.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'permission-denied':
      console.error('[MTS Auth Profile Permission Error]', { code });
      return 'Unable to verify your MTS account permissions right now. Please contact MTS administration.';
    default:
      break;
  }

  if (/auth\/invalid-credential|auth\/wrong-password|auth\/user-not-found/i.test(rawMessage)) {
    return 'Incorrect email/ID or password. Please try again.';
  }
  if (/auth\/user-disabled/i.test(rawMessage)) {
    return 'Your MTS account is currently disabled. Please contact MTS administration.';
  }
  if (
    /auth\/unauthorized-domain|auth\/operation-not-allowed|auth\/configuration-not-found|password_login_disabled/i.test(
      rawMessage
    )
  ) {
    console.error('[MTS Auth Configuration Error]', { code: code || 'provider_config_error' });
    return 'Authentication service is temporarily unavailable. Please try again later.';
  }
  if (/auth\/too-many-requests/i.test(rawMessage)) {
    return 'Too many failed login attempts. Please wait a few minutes or reset your password.';
  }
  if (/auth\/network-request-failed/i.test(rawMessage)) {
    return 'Network connection failed. Please check your internet connection and try again.';
  }

  if (
    rawMessage &&
    !rawMessage.startsWith('{') &&
    !/unexpected token|json|firebase|sign-in method|authorized domain/i.test(rawMessage)
  ) {
    return rawMessage;
  }

  return fallbackMessage || 'Incorrect email/ID or password. Please try again.';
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
