/**
 * Shared canonical student identity normalization and internal authentication/deletion diagnostic codes.
 * Used identically by Express backend (`server.ts`) and browser auth/admin services (`src/services/mtsAuthService.ts`).
 */

export type MtsAuthDiagnosticCode =
  | 'ACCOUNT_NOT_FOUND'
  | 'AUTH_IDENTITY_NOT_FOUND'
  | 'STUDENT_ID_MAPPING_MISSING'
  | 'UID_MISMATCH'
  | 'PROFILE_MISSING'
  | 'ACCOUNT_SUSPENDED'
  | 'AUTHENTICATION_FAILED'
  | 'DELETION_INCOMPLETE'
  | 'DELETION_SUCCESSFUL';

export const STANDARD_INVALID_STUDENT_LOGIN_MESSAGE =
  'Invalid Student ID or password. Accounts must be provisioned by MDCAT TESTING SERVICE Admin.';

export const STANDARD_DELETION_SUCCESS_MESSAGE =
  'Student account permanently deleted successfully.';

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
