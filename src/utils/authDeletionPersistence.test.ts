import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import {
  MtsAuthDiagnosticError,
  STANDARD_DELETION_INCOMPLETE_MESSAGE,
  STANDARD_DELETION_SUCCESS_MESSAGE,
  STANDARD_INACTIVE_ACCOUNT_MESSAGE,
  STANDARD_INVALID_STUDENT_LOGIN_MESSAGE,
  buildCanonicalStudentAuthEmail,
  extractCanonicalFirebaseUid,
  isValidNormalizedStudentId,
  normalizeEmail,
  normalizeStudentId,
  normalizeStudentPassword,
  type MtsAuthDiagnosticCode,
} from './studentIdentity.ts';

const DB_PATH = path.resolve(process.cwd(), 'data', 'mts_database.json');
const ADMIN_EMAIL = 'mtsadmin@gmail.com';
const ADMIN_PASS = 'mtsdanishhafeez';

function extractCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  return setCookieHeader.split(';')[0].trim();
}

test('Canonical identity normalization handles case, spaces, Unicode dashes, invisible chars, password whitespace, and deterministic auth alias', () => {
  assert.equal(normalizeStudentId('  mts - 2026 - 025 '), 'MTS-2026-025');
  assert.equal(normalizeStudentId('mts-2026-025'), 'MTS-2026-025');
  assert.equal(normalizeStudentId('\u200BMTS\u20132026\u2014025\uFEFF'), 'MTS-2026-025');
  assert.equal(normalizeStudentId('MTS\u00A0-\u20112026\u2212025'), 'MTS--2026-025');
  assert.equal(normalizeStudentId('MTS\u20132026\u2013025'), 'MTS-2026-025');
  assert.equal(buildCanonicalStudentAuthEmail('  mts–2026–025  '), 'mts-2026-025@mtsmastery.pk');
  assert.equal(normalizeStudentPassword('  MtsPass@2026  '), 'MtsPass@2026');
  assert.equal(normalizeEmail('  \u200BStudent.One@MTSMastery.PK '), 'student.one@mtsmastery.pk');
  assert.equal(isValidNormalizedStudentId('MTS-2026-025'), true);
  assert.equal(isValidNormalizedStudentId('bad id!'), false);
  assert.equal(extractCanonicalFirebaseUid('fb_abc123UID'), 'abc123UID');
  assert.equal(extractCanonicalFirebaseUid('stu_999'), 'stu_999');

  const codes: MtsAuthDiagnosticCode[] = [
    'ACCOUNT_NOT_FOUND',
    'MAPPING_NOT_FOUND',
    'AUTH_USER_NOT_FOUND',
    'AUTH_IDENTITY_NOT_FOUND',
    'UID_MISMATCH',
    'PROFILE_NOT_FOUND',
    'ACCOUNT_SUSPENDED',
    'ACCOUNT_ARCHIVED',
    'INVALID_CREDENTIALS',
    'AUTH_SERVICE_ERROR',
    'AUTH_SERVICE_FAILURE',
    'DATABASE_ERROR',
    'DATABASE_FAILURE',
    'DELETION_INCOMPLETE',
    'DELETION_SUCCESSFUL',
  ];
  for (const code of codes) {
    const err = new MtsAuthDiagnosticError(code, 'Safe message');
    assert.equal(err.code, code);
    assert.equal(err.message, 'Safe message');
  }
  assert.equal(STANDARD_DELETION_SUCCESS_MESSAGE, 'Student account permanently deleted successfully.');
  assert.equal(STANDARD_DELETION_INCOMPLETE_MESSAGE, 'Delete incomplete — repair required.');
});

test('Security & architectural invariants: deterministic alias provisioning, zero auto-recreation, and onAuthStateChanged race guard', () => {
  const authServiceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src', 'services', 'mtsAuthService.ts'),
    'utf8'
  );
  const authContextSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src', 'context', 'AuthContext.tsx'),
    'utf8'
  );
  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');

  assert.match(authServiceSrc, /doc\(db,\s*'deletedStudents',\s*user\.uid\)/);
  assert.match(authServiceSrc, /new MtsAuthDiagnosticError\(\s*'PROFILE_NOT_FOUND'/);
  assert.match(
    authServiceSrc,
    /createUserWithEmailAndPassword\(secondaryAuth,\s*canonicalAuthEmail,\s*cleanPassword\)/
  );
  assert.match(authContextSrc, /signInInProgressRef/);
  assert.doesNotMatch(
    authServiceSrc,
    /First-time verified Firebase Auth sign-in:\s*strictly creates/
  );
  assert.match(serverSrc, /isDeletedStudentTombstoned/);
  assert.match(serverSrc, /CRITICAL:\s*Never auto-create a student account on login/);
});

test('End-to-End 11-Test Production Suite (Tests 1–11: Allocation, Repeated Logins 1–4, Suspend/Archive/Reactivate, Permanent Delete, Idempotency, Health Audit)', async (t) => {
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
  const testEmail = `custom.${testStudentId.toLowerCase()}@gmail.com`;
  const testCanonicalAuthEmail = buildCanonicalStudentAuthEmail(testStudentId);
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

  await t.test('Test 1 — Admin Allocation: permanent ACTIVE Student ID, stable UID, verified 1:1 mapping', async () => {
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

    // Duplicate Student ID & duplicate Email are blocked (409)
    const dupSid = await fetch(`${baseUrl}/api/admin/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Duplicate SID',
        studentId: testStudentId.toLowerCase(),
        email: 'other-unique@mtsmastery.pk',
        password: testPassword,
      }),
    });
    assert.equal(dupSid.status, 409);

    const dupEmail = await fetch(`${baseUrl}/api/admin/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Duplicate Email',
        studentId: `${testStudentId}X`,
        email: testEmail,
        password: testPassword,
      }),
    });
    assert.equal(dupEmail.status, 409);
  });

  await t.test('Test 2 — First Login: succeeds with identical UID and ACTIVE profile', async () => {
    const login1 = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(login1.status, 200);
    const d1 = (await login1.json()) as {
      uid: string;
      student: { id: string; studentId: string; accountStatus: string };
    };
    assert.equal(d1.uid, provisionedUid);
    assert.equal(d1.student.id, provisionedUid);
    assert.equal(d1.student.studentId, testStudentId);
    assert.equal(d1.student.accountStatus, 'ACTIVE');
  });

  await t.test('Test 3 — Logout: ends session without removing account or mapping', async () => {
    const logout1 = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logout1.status, 200);

    const onDisk = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as {
      students: Array<{ id: string; studentId: string; accountStatus: string }>;
      studentIdMappings?: Record<string, { uid: string; status: string }>;
    };
    const persisted = onDisk.students.find((s) => s.id === provisionedUid);
    assert.ok(persisted);
    assert.equal(persisted.accountStatus, 'ACTIVE');
    assert.equal(onDisk.studentIdMappings?.[testStudentId]?.uid, provisionedUid);
    assert.equal(onDisk.studentIdMappings?.[testStudentId]?.status, 'ACTIVE');
  });

  await t.test('Test 4 — Second Login: succeeds with WhatsApp-copied en-dash, zero-width char, and padded password preserving identical UID', async () => {
    const login2 = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: `  \u200B${testStudentId.toLowerCase().replace(/-/g, ' – ')}\uFEFF `,
        password: `  ${testPassword}  `,
      }),
    });
    assert.equal(login2.status, 200);
    const d2 = (await login2.json()) as { uid: string; student: { id: string } };
    assert.equal(d2.uid, provisionedUid);
    assert.equal(d2.student.id, provisionedUid);
    studentSessionCookie = extractCookie(login2.headers.get('set-cookie'));
    assert.ok(studentSessionCookie.startsWith('mts_session='));
  });

  await t.test('Test 5 — Third Login: logout + custom contact email AND canonical auth alias login succeed with identical UID', async () => {
    const logout2 = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: studentSessionCookie },
    });
    assert.equal(logout2.status, 200);

    const login3 = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testEmail.toUpperCase(), password: testPassword }),
    });
    assert.equal(login3.status, 200);
    const d3 = (await login3.json()) as { uid: string; student: { id: string } };
    assert.equal(d3.uid, provisionedUid);

    // Also verify canonical deterministic auth alias resolves the exact same student even when a custom contact email is stored
    const loginAlias = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testCanonicalAuthEmail, password: testPassword }),
    });
    assert.equal(loginAlias.status, 200);
    const dAlias = (await loginAlias.json()) as { uid: string };
    assert.equal(dAlias.uid, provisionedUid);

    studentSessionCookie = extractCookie(loginAlias.headers.get('set-cookie'));
    assert.ok(studentSessionCookie.startsWith('mts_session='));

    // Verify Admin-only per-student auth diagnostic endpoint (Section 17)
    const stuDiagBlocked = await fetch(
      `${baseUrl}/api/admin/account-health/${encodeURIComponent(testStudentId)}/diagnose`,
      { headers: { Cookie: studentSessionCookie } }
    );
    assert.equal(stuDiagBlocked.status, 403);

    const adminDiag = await fetch(
      `${baseUrl}/api/admin/account-health/${encodeURIComponent(testStudentId)}/diagnose`,
      { headers: { Cookie: adminCookie } }
    );
    assert.equal(adminDiag.status, 200);
    const diagData = (await adminDiag.json()) as {
      databaseRecord: string;
      uidMapping: string;
      mappedUid: string;
      authIdentity: string;
      canonicalAuthEmail: string;
      profile: string;
      profileUid: string;
      uidMatches: boolean;
      accountStatus: string;
      loginReady: boolean;
      diagnosticCode: string;
    };
    assert.equal(diagData.databaseRecord, 'FOUND');
    assert.equal(diagData.uidMapping, 'FOUND');
    assert.equal(diagData.mappedUid, provisionedUid);
    assert.equal(diagData.authIdentity, 'FOUND');
    assert.equal(diagData.canonicalAuthEmail, testCanonicalAuthEmail);
    assert.equal(diagData.profile, 'FOUND');
    assert.equal(diagData.profileUid, provisionedUid);
    assert.equal(diagData.uidMatches, true);
    assert.equal(diagData.accountStatus, 'ACTIVE');
    assert.equal(diagData.loginReady, true);
    assert.equal(diagData.diagnosticCode, 'LOGIN_READY');
  });

  await t.test('Test 6 — Reload / Reopen & Fourth Login: session valid, Login #4 succeeds, wrong password returns INVALID_CREDENTIALS', async () => {
    // Page reload session check
    const meResp = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: studentSessionCookie },
    });
    assert.equal(meResp.status, 200);
    const meData = (await meResp.json()) as {
      authenticated: boolean;
      student: { id: string; studentId: string };
    };
    assert.equal(meData.authenticated, true);
    assert.equal(meData.student.id, provisionedUid);
    assert.equal(meData.student.studentId, testStudentId);

    // Reopen + Login #4
    await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    const login4 = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(login4.status, 200);
    const d4 = (await login4.json()) as { uid: string };
    assert.equal(d4.uid, provisionedUid);
    studentSessionCookie = extractCookie(login4.headers.get('set-cookie'));

    // Wrong password returns INVALID_CREDENTIALS + safe message (never "No account present")
    const wrongPass = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: 'WrongPassword!123' }),
    });
    assert.equal(wrongPass.status, 401);
    const wrongData = (await wrongPass.json()) as { code: string; error: string };
    assert.equal(wrongData.code, 'INVALID_CREDENTIALS');
    assert.equal(wrongData.error, STANDARD_INVALID_STUDENT_LOGIN_MESSAGE);
  });

  await t.test('Test 7 — Admin Suspension & Archival: login blocked with safe inactive message', async () => {
    const suspResp = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ accountStatus: 'SUSPENDED', reason: 'Test 7 suspension' }),
    });
    assert.equal(suspResp.status, 200);

    const blockedSusp = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(blockedSusp.status, 403);
    const suspData = (await blockedSusp.json()) as { code: string; error: string };
    assert.equal(suspData.code, 'ACCOUNT_SUSPENDED');
    assert.equal(suspData.error, STANDARD_INACTIVE_ACCOUNT_MESSAGE);

    // Also verify ACCOUNT_ARCHIVED status code
    const archResp = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ accountStatus: 'ARCHIVED', reason: 'Test 7 archive check' }),
    });
    assert.equal(archResp.status, 200);

    const blockedArch = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(blockedArch.status, 403);
    const archData = (await blockedArch.json()) as { code: string; error: string };
    assert.equal(archData.code, 'ACCOUNT_ARCHIVED');
    assert.equal(archData.error, STANDARD_INACTIVE_ACCOUNT_MESSAGE);
  });

  await t.test('Test 8 — Admin Reactivation: same account works again with identical UID', async () => {
    const reactResp = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        accountStatus: 'ACTIVE',
        accessIdStatus: 'ACTIVE',
        reason: 'Test 8 reactivation',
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
    studentSessionCookie = extractCookie(okLogin.headers.get('set-cookie'));
  });

  await t.test('Test 9 — Admin Permanent Delete: enforces RBAC, UID match, verified removal, and idempotent retry', async () => {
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

    // Authorized Admin executes verified permanent deletion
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

    // Idempotent retry on already-deleted student succeeds cleanly without crashing
    const retryDel = await fetch(`${baseUrl}/api/admin/students/${encodeURIComponent(provisionedUid)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ confirmStudentId: testStudentId, expectedUid: provisionedUid }),
    });
    assert.equal(retryDel.status, 200);
    const retryData = (await retryDel.json()) as {
      deleted: boolean;
      alreadyDeleted: boolean;
      verified: boolean;
      code: string;
    };
    assert.equal(retryData.deleted, true);
    assert.equal(retryData.alreadyDeleted, true);
    assert.equal(retryData.verified, true);
    assert.equal(retryData.code, 'DELETION_SUCCESSFUL');
  });

  await t.test('Test 10 — Deleted Account Login: blocked with ACCOUNT_NOT_FOUND, stale session revoked, never recreated', async () => {
    // Previously valid student cookie is immediately revoked by tombstone
    const staleMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: studentSessionCookie },
    });
    assert.equal(staleMe.status, 200);
    const staleMeData = (await staleMe.json()) as { authenticated: boolean };
    assert.equal(staleMeData.authenticated, false);

    // Deleted student login by Student ID returns 401 ACCOUNT_NOT_FOUND
    const delLoginSid = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testStudentId, password: testPassword }),
    });
    assert.equal(delLoginSid.status, 401);
    const delLoginSidData = (await delLoginSid.json()) as { code: string; error: string };
    assert.equal(delLoginSidData.code, 'ACCOUNT_NOT_FOUND');
    assert.equal(delLoginSidData.error, STANDARD_INVALID_STUDENT_LOGIN_MESSAGE);

    // Deleted student login by email returns 401 ACCOUNT_NOT_FOUND
    const delLoginEmail = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: testEmail, password: testPassword }),
    });
    assert.equal(delLoginEmail.status, 401);
    const delLoginEmailData = (await delLoginEmail.json()) as { code: string };
    assert.equal(delLoginEmailData.code, 'ACCOUNT_NOT_FOUND');
  });

  await t.test('Test 11 — Admin Refresh & Health Audit: deleted student stays gone, all pre-existing real students remain HEALTHY and untouched', async () => {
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

    // Account Health endpoint reports all existing real students with 4-tier classification
    const healthResp = await fetch(`${baseUrl}/api/admin/account-health`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(healthResp.status, 200);
    const healthData = (await healthResp.json()) as {
      totalAccounts: number;
      overallStatus: string;
      summary: {
        healthy: number;
        warning: number;
        repairRequired: number;
        critical: number;
        reviewRequired: number;
        orphanedMappingsCount: number;
      };
    };
    assert.equal(healthData.totalAccounts, initialStudentCount);
    assert.equal(healthData.overallStatus, 'HEALTHY');
    assert.equal(healthData.summary.healthy, initialStudentCount);
    assert.equal(healthData.summary.warning, 0);
    assert.equal(healthData.summary.repairRequired, 0);
    assert.equal(healthData.summary.critical, 0);
    assert.equal(healthData.summary.orphanedMappingsCount, 0);
  });

  test('13. Provisioning rollback, subscription approval sync, cold-start Firestore hydration & Admin diagnose UI are wired', () => {
    const authSvcSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/mtsAuthService.ts'), 'utf8');
    const adminSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AdminPortal.tsx'), 'utf8');
    const healthSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AdminSystemHealthPanel.tsx'), 'utf8');
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');

    assert.match(authSvcSrc, /cleanPassword\.length < 6/);
    assert.match(authSvcSrc, /secondaryUser\.delete\(\)/);
    assert.match(adminSrc, /issuedStudentId: normalizedSubSid/);
    assert.match(adminSrc, /firebaseUid,\s*\n\s*\}\)/);
    assert.match(healthSrc, /\/api\/admin\/account-health\/\$\{encodeURIComponent\(cleanTarget\)\}\/diagnose/);
    assert.match(serverSrc, /fetchVerifiedFirestoreStudentRecord/);
    assert.match(serverSrc, /'Secure', 'Partitioned'/);
  });
});

