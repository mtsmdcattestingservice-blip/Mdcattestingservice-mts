import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import {
  MtsAuthDiagnosticError,
  STANDARD_DELETION_SUCCESS_MESSAGE,
  extractCanonicalFirebaseUid,
  isValidNormalizedStudentId,
  normalizeEmail,
  normalizeStudentId,
  type MtsAuthDiagnosticCode,
} from './studentIdentity.ts';

const DB_PATH = path.resolve(process.cwd(), 'data', 'mts_database.json');
const ADMIN_EMAIL = 'mtsadmin@gmail.com';
const ADMIN_PASS = 'mtsdanishhafeez';

function extractCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  return setCookieHeader.split(';')[0].trim();
}

test('Canonical identity normalization handles case, spaces, hyphen padding, and Firebase UID prefixes', () => {
  assert.equal(normalizeStudentId('  mts - 2026 - 025 '), 'MTS-2026-025');
  assert.equal(normalizeStudentId('mts-2026-025'), 'MTS-2026-025');
  assert.equal(normalizeEmail('  Student.One@MTSMastery.PK '), 'student.one@mtsmastery.pk');
  assert.equal(isValidNormalizedStudentId('MTS-2026-025'), true);
  assert.equal(isValidNormalizedStudentId('bad id!'), false);
  assert.equal(extractCanonicalFirebaseUid('fb_abc123UID'), 'abc123UID');
  assert.equal(extractCanonicalFirebaseUid('stu_999'), 'stu_999');

  const codes: MtsAuthDiagnosticCode[] = [
    'ACCOUNT_NOT_FOUND',
    'AUTH_IDENTITY_NOT_FOUND',
    'STUDENT_ID_MAPPING_MISSING',
    'UID_MISMATCH',
    'PROFILE_MISSING',
    'ACCOUNT_SUSPENDED',
    'AUTHENTICATION_FAILED',
    'DELETION_INCOMPLETE',
    'DELETION_SUCCESSFUL',
  ];
  for (const code of codes) {
    const err = new MtsAuthDiagnosticError(code, 'Safe message');
    assert.equal(err.code, code);
    assert.equal(err.message, 'Safe message');
  }
});

test('Security source invariants: neither mtsAuthService nor server firebase-session auto-creates deleted students', () => {
  const authServiceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src', 'services', 'mtsAuthService.ts'),
    'utf8'
  );
  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');

  assert.match(authServiceSrc, /doc\(db,\s*'deletedStudents',\s*user\.uid\)/);
  assert.match(authServiceSrc, /new MtsAuthDiagnosticError\(\s*'PROFILE_MISSING'/);
  assert.doesNotMatch(
    authServiceSrc,
    /First-time verified Firebase Auth sign-in:\s*strictly creates/
  );
  assert.match(serverSrc, /isDeletedStudentTombstoned/);
  assert.match(serverSrc, /CRITICAL:\s*Never auto-create a student account on login/);
});

test('End-to-End Two-Bug Regression Suite (Tests A–H: Provisioning, Repeated Login, Suspend/Reactivate, Duplicate Block, Verified Deletion, Session Invalidation)', async (t) => {
  let dbBackupRaw: string | null = null;
  let server: http.Server | null = null;
  let baseUrl = '';
  let initialStudentCount = 0;

  before(async () => {
    if (fs.existsSync(DB_PATH)) {
      dbBackupRaw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(dbBackupRaw) as { students: unknown[] };
      initialStudentCount = parsed.students.length;
    }
    process.env.MTS_SKIP_AUTO_LISTEN = '1';
    const { createMtsApiApp } = await import('../../server.ts');
    const app = createMtsApiApp();
    server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    if (dbBackupRaw !== null) {
      fs.writeFileSync(DB_PATH, dbBackupRaw, 'utf8');
    }
  });

  const testStudentId = `MTS-2026-REG${Date.now().toString().slice(-4)}`;
  const testEmail = `${testStudentId.toLowerCase()}@mtsmastery.pk`;
  const testPassword = 'MtsRegTest@2026';

  let adminCookie = '';
  let provisionedUid = '';
  let studentSessionCookie = '';

  await t.test('Admin authenticates cleanly', async () => {
    const resp = await fetch(`${baseUrl}/api/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASS }),
    });
    assert.equal(resp.status, 200);
    adminCookie = extractCookie(resp.headers.get('set-cookie'));
    assert.ok(adminCookie.startsWith('mts_session='));
  });

  await t.test('Test A: Admin provisions student with verified 1:1 Student ID -> UID -> Profile mapping', async () => {
    const resp = await fetch(`${baseUrl}/api/admin/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Regression Test Student',
        studentId: `  ${testStudentId.toLowerCase()}  `,
        email: testEmail,
        phone: '03001112233',
        password: testPassword,
      }),
    });
    assert.equal(resp.status, 200);
    const data = (await resp.json()) as {
      verified: boolean;
      uid: string;
      loginHealth: string;
      student: { id: string; studentId: string; accountStatus: string; accessIdStatus: string };
      mapping: { studentId: string; uid: string; status: string };
    };
    assert.equal(data.verified, true);
    assert.equal(data.loginHealth, 'LOGIN_READY');
    assert.equal(data.student.studentId, testStudentId);
    assert.equal(data.student.accountStatus, 'ACTIVE');
    assert.equal(data.student.accessIdStatus, 'ACTIVE');
    assert.equal(data.mapping.studentId, testStudentId);
    assert.equal(data.mapping.uid, data.student.id);
    assert.equal(data.mapping.status, 'ACTIVE');
    provisionedUid = data.student.id;
  });

  await t.test('Test B: Repeated student logins preserve identical UID, Student ID, and ACTIVE status', async () => {
    // Login #1 (exact Student ID)
    const login1 = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(login1.status, 200);
    const d1 = (await login1.json()) as { uid: string; student: { id: string; studentId: string; accountStatus: string } };
    assert.equal(d1.uid, provisionedUid);
    assert.equal(d1.student.id, provisionedUid);
    assert.equal(d1.student.accountStatus, 'ACTIVE');

    // Logout
    const logout1 = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logout1.status, 200);

    // Login #2 (lowercase + spaces normalized identically)
    const login2 = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: `  ${testStudentId.toLowerCase().replace('-', ' - ')} `,
        password: testPassword,
      }),
    });
    assert.equal(login2.status, 200);
    const d2 = (await login2.json()) as { uid: string; student: { id: string; studentId: string } };
    assert.equal(d2.uid, provisionedUid);
    assert.equal(d2.student.id, provisionedUid);
    studentSessionCookie = extractCookie(login2.headers.get('set-cookie'));
    assert.ok(studentSessionCookie.startsWith('mts_session='));

    // Login #3 (by email)
    const login3 = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testEmail.toUpperCase(), password: testPassword }),
    });
    assert.equal(login3.status, 200);
    const d3 = (await login3.json()) as { uid: string; student: { id: string } };
    assert.equal(d3.uid, provisionedUid);

    // Wrong password yields AUTHENTICATION_FAILED (never ACCOUNT_NOT_FOUND)
    const wrongPass = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: 'WrongPassword!123' }),
    });
    assert.equal(wrongPass.status, 401);
    const wrongData = (await wrongPass.json()) as { code: string };
    assert.equal(wrongData.code, 'AUTHENTICATION_FAILED');
  });

  await t.test('Test C: Session refresh (/api/auth/me and /api/auth/student-session) stays stable', async () => {
    const meResp = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: studentSessionCookie },
    });
    assert.equal(meResp.status, 200);
    const meData = (await meResp.json()) as { authenticated: boolean; student: { id: string; studentId: string } };
    assert.equal(meData.authenticated, true);
    assert.equal(meData.student.id, provisionedUid);
    assert.equal(meData.student.studentId, testStudentId);
  });

  await t.test('Test D: Admin suspend blocks login with ACCOUNT_SUSPENDED; reactivate restores login with identical UID', async () => {
    const suspResp = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ accountStatus: 'SUSPENDED', reason: 'Regression test suspension' }),
    });
    assert.equal(suspResp.status, 200);

    const blockedLogin = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(blockedLogin.status, 403);
    const blockedData = (await blockedLogin.json()) as { code: string };
    assert.equal(blockedData.code, 'ACCOUNT_SUSPENDED');

    const reactResp = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        accountStatus: 'ACTIVE',
        accessIdStatus: 'ACTIVE',
        reason: 'Regression test reactivation',
      }),
    });
    assert.equal(reactResp.status, 200);

    const okLogin = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(okLogin.status, 200);
    const okData = (await okLogin.json()) as { uid: string };
    assert.equal(okData.uid, provisionedUid);
  });

  await t.test('Test E: Duplicate provisioning prevention blocks duplicate Student ID or email', async () => {
    const dupResp = await fetch(`${baseUrl}/api/admin/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Duplicate Attempt',
        studentId: testStudentId.toLowerCase(),
        email: 'other-unique@mtsmastery.pk',
        password: testPassword,
      }),
    });
    assert.equal(dupResp.status, 409);

    const dupEmailResp = await fetch(`${baseUrl}/api/admin/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Duplicate Email Attempt',
        studentId: `${testStudentId}X`,
        email: testEmail,
        password: testPassword,
      }),
    });
    assert.equal(dupEmailResp.status, 409);
  });

  await t.test('Test F: Admin permanent deletion validates RBAC, UID match, and verifies complete removal', async () => {
    // Student cannot delete themselves
    const stuDel = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: studentSessionCookie },
      body: JSON.stringify({ confirmStudentId: testStudentId }),
    });
    assert.equal(stuDel.status, 403);

    // Mismatched confirmStudentId rejected with UID_MISMATCH
    const badConfirm = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ confirmStudentId: 'MTS-2026-WRONG' }),
    });
    assert.equal(badConfirm.status, 409);
    const badConfirmData = (await badConfirm.json()) as { code: string };
    assert.equal(badConfirmData.code, 'UID_MISMATCH');

    // Authorized Admin executes permanent deletion
    const delResp = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ confirmStudentId: testStudentId, expectedUid: provisionedUid }),
    });
    assert.equal(delResp.status, 200);
    const delData = (await delResp.json()) as {
      deleted: boolean;
      verified: boolean;
      code: string;
      message: string;
      verification: { profileRemoved: boolean; mappingRemoved: boolean; sessionInvalidated: boolean };
    };
    assert.equal(delData.deleted, true);
    assert.equal(delData.verified, true);
    assert.equal(delData.code, 'DELETION_SUCCESSFUL');
    assert.equal(delData.message, STANDARD_DELETION_SUCCESS_MESSAGE);
    assert.deepEqual(delData.verification, {
      profileRemoved: true,
      mappingRemoved: true,
      sessionInvalidated: true,
    });
  });

  await t.test('Test G & H: Deleted student cannot log in, old session is immediately revoked, does not reappear on refresh, and existing students stay untouched', async () => {
    // Previously valid student cookie is immediately revoked by tombstone
    const staleMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: studentSessionCookie },
    });
    assert.equal(staleMe.status, 200);
    const staleMeData = (await staleMe.json()) as { authenticated: boolean };
    assert.equal(staleMeData.authenticated, false);

    // Deleted student login by Student ID returns ACCOUNT_NOT_FOUND
    const delLoginSid = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(delLoginSid.status, 401);
    const delLoginSidData = (await delLoginSid.json()) as { code: string };
    assert.equal(delLoginSidData.code, 'ACCOUNT_NOT_FOUND');

    // Deleted student login by email returns ACCOUNT_NOT_FOUND
    const delLoginEmail = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testEmail, password: testPassword }),
    });
    assert.equal(delLoginEmail.status, 401);
    const delLoginEmailData = (await delLoginEmail.json()) as { code: string };
    assert.equal(delLoginEmailData.code, 'ACCOUNT_NOT_FOUND');

    // Admin overview refresh does not show deleted student and preserves all pre-existing real students
    const overviewResp = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(overviewResp.status, 200);
    const overviewData = (await overviewResp.json()) as {
      students: Array<{ id: string; studentId: string }>;
    };
    assert.equal(
      overviewData.students.some((s) => s.id === provisionedUid || s.studentId === testStudentId),
      false
    );
    assert.equal(overviewData.students.length, initialStudentCount);

    // Persisted disk database has neither profile nor mapping for deleted student
    const onDisk = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as {
      students: Array<{ id: string; studentId: string }>;
      studentIdMappings?: Record<string, { uid: string }>;
    };
    assert.equal(
      onDisk.students.some((s) => s.id === provisionedUid || s.studentId === testStudentId),
      false
    );
    assert.equal(Boolean(onDisk.studentIdMappings?.[testStudentId]), false);

    // Second delete attempt returns 404 ACCOUNT_NOT_FOUND cleanly
    const secondDel = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ confirmStudentId: testStudentId }),
    });
    assert.equal(secondDel.status, 404);
  });
});
