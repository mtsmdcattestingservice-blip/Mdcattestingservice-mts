/**
 * Shared canonical student identity normalization, internal authentication/deletion diagnostic codes,
 * audit action constants, and account health classifications.
 * Used identically by Express backend (`server.ts`) and browser auth/admin services (`src/services/mtsAuthService.ts`).
 */

export type MtsAuthDiagnosticCode =
  | 'ACCOUNT_NOT_FOUND'
  | 'MAPPING_NOT_FOUND'
  | 'AUTH_IDENTITY_NOT_FOUND'
  | 'UID_MISMATCH'
  | 'PROFILE_NOT_FOUND'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_ARCHIVED'
  | 'INVALID_CREDENTIALS'
  | 'AUTH_SERVICE_FAILURE'
  | 'DATABASE_FAILURE'
  | 'DELETION_INCOMPLETE'
  | 'DELETION_SUCCESSFUL';

export type MtsAuthAuditAction =
  | 'STUDENT_PROVISIONED'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILURE'
  | 'ACCOUNT_HEALTH_ERROR'
  | 'ACCOUNT_REPAIRED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_REACTIVATED'
  | 'ACCOUNT_DELETED'
  | 'DELETE_FAILURE'
  | 'UID_MISMATCH'
  | 'MAPPING_MISSING'
  | 'PROFILE_MISSING';

export type AccountHealthClassification =
  | 'HEALTHY'
  | 'WARNING'
  | 'REPAIR REQUIRED'
  | 'CRITICAL';

export const STANDARD_INVALID_STUDENT_LOGIN_MESSAGE = 'Invalid Student ID or password.';

export const STANDARD_INACTIVE_ACCOUNT_MESSAGE =
  'Your account is currently inactive. Please contact MDCAT Testing Service.';

export const STANDARD_SYSTEM_VERIFY_FAILURE_MESSAGE =
  'We could not verify your account right now. Please contact MDCAT Testing Service.';

export const STANDARD_DELETION_SUCCESS_MESSAGE =
  'Student account permanently deleted successfully.';

export const STANDARD_DELETION_INCOMPLETE_MESSAGE =
  'Delete incomplete — repair required.';

export function normalizeStudentId(raw: string | undefined | null): string {
  return String(raw || '')
    .trim()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function normalizeEmail(raw: string | undefined | null): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidNormalizedStudentId(normalizedId: string): boolean {
  return /^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(normalizedId);
}

/**
 * Strips any legacy `fb_` prefix when resolving a raw Firebase Auth UID while preserving non-Firebase UIDs.
 */
export function extractCanonicalFirebaseUid(rawUid: string | undefined | null): string {
  const trimmed = String(rawUid || '').trim();
  if (trimmed.startsWith('fb_') && trimmed.length > 3) {
    return trimmed.slice(3);
  }
  return trimmed;
}

export class MtsAuthDiagnosticError extends Error {
  public readonly code: MtsAuthDiagnosticCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: MtsAuthDiagnosticCode,
    userMessage: string,
    details?: Record<string, unknown>
  ) {
    super(userMessage);
    this.name = 'MtsAuthDiagnosticError';
    this.code = code;
    this.details = details;
  }
}

export interface StudentIdMappingRecord {
  studentId: string;
  uid: string;
  email: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
}

export interface DeletedStudentTombstoneRecord {
  studentId: string;
  uid: string;
  email: string;
  deletedAt: string;
  deletedBy: string;
}
