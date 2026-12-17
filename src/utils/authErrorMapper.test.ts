import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  canAccessRouteForRole,
  canAssignRole,
  getDashboardTitleForRole,
  getDefaultRouteForRole,
  isAdminRole,
  isStaffOrAdminRole,
  mapAuthErrorToUserMessage,
  normalizeAccountStatus,
  normalizeMtsRole,
  safeParseJsonResponse,
} from './authErrorMapper.ts';

test('Role normalization maps canonical roles and defaults unknown values safely to student', () => {
  assert.equal(normalizeMtsRole('student'), 'student');
  assert.equal(normalizeMtsRole('STUDENT'), 'student');
  assert.equal(normalizeMtsRole('teacher'), 'teacher');
  assert.equal(normalizeMtsRole('faculty'), 'teacher');
  assert.equal(normalizeMtsRole('staff'), 'staff');
  assert.equal(normalizeMtsRole('admin'), 'admin');
  assert.equal(normalizeMtsRole('SUPER_ADMIN'), 'super_admin');
  assert.equal(normalizeMtsRole('super-admin'), 'super_admin');
  assert.equal(normalizeMtsRole('hacker_root'), 'student');
  assert.equal(normalizeMtsRole(''), 'student');
  assert.equal(normalizeMtsRole(null), 'student');
});

test('Route guards strictly separate Student, Teacher/Staff, Admin, and Super Admin roles', () => {
  assert.equal(canAccessRouteForRole('public', null), true);
  assert.equal(canAccessRouteForRole('student', null), false);
  assert.equal(canAccessRouteForRole('staff', null), false);
  assert.equal(canAccessRouteForRole('admin', null), false);

  // Student blocked from Staff and Admin routes
  assert.equal(canAccessRouteForRole('student', 'student'), true);
  assert.equal(canAccessRouteForRole('staff', 'student'), false);
  assert.equal(canAccessRouteForRole('admin', 'student'), false);

  // Teacher / Staff allowed Staff route, blocked from Admin route
  assert.equal(canAccessRouteForRole('staff', 'teacher'), true);
  assert.equal(canAccessRouteForRole('admin', 'teacher'), false);
  assert.equal(canAccessRouteForRole('staff', 'staff'), true);
  assert.equal(canAccessRouteForRole('admin', 'staff'), false);

  // Admin vs Super Admin separation
  assert.equal(canAccessRouteForRole('admin', 'admin'), true);
  assert.equal(canAccessRouteForRole('admin', 'super_admin'), true);
  assert.equal(canAssignRole('admin', 'teacher'), true);
  assert.equal(canAssignRole('admin', 'super_admin'), false);
  assert.equal(canAssignRole('super_admin', 'super_admin'), true);
  assert.equal(canAssignRole('student', 'admin'), false);

  assert.equal(isAdminRole('teacher'), false);
  assert.equal(isStaffOrAdminRole('teacher'), true);
  assert.equal(isStaffOrAdminRole('student'), false);

  assert.equal(getDefaultRouteForRole('student'), 'student');
  assert.equal(getDefaultRouteForRole('teacher'), 'staff');
  assert.equal(getDefaultRouteForRole('staff'), 'staff');
  assert.equal(getDefaultRouteForRole('admin'), 'admin');
  assert.equal(getDefaultRouteForRole('super_admin'), 'admin');

  assert.equal(getDashboardTitleForRole('student'), 'Student Dashboard');
  assert.equal(getDashboardTitleForRole('teacher'), 'Teacher Dashboard');
  assert.equal(getDashboardTitleForRole('staff'), 'Staff Dashboard');
  assert.equal(getDashboardTitleForRole('admin'), 'Admin Dashboard');
  assert.equal(getDashboardTitleForRole('super_admin'), 'Super Admin Dashboard');
});

test('Account status normalization detects suspended, disabled, pending, and active states', () => {
  assert.equal(normalizeAccountStatus('ACTIVE'), 'active');
  assert.equal(normalizeAccountStatus('SUSPENDED'), 'suspended');
  assert.equal(normalizeAccountStatus('DEACTIVATED'), 'suspended');
  assert.equal(normalizeAccountStatus('disabled'), 'disabled');
  assert.equal(normalizeAccountStatus('PENDING_APPROVAL'), 'pending');
});

test('Auth errors map to exact sanitized user-facing messages with zero internal Firebase leaks', () => {
  assert.equal(
    mapAuthErrorToUserMessage({ code: 'auth/invalid-credential' }),
    'Incorrect email/ID or password. Please try again.'
  );
  assert.equal(
    mapAuthErrorToUserMessage({ code: 'auth/wrong-password' }),
    'Incorrect email/ID or password. Please try again.'
  );
  assert.equal(
    mapAuthErrorToUserMessage({ code: 'auth/user-not-found' }),
    'Incorrect email/ID or password. Please try again.'
  );
  assert.equal(
    mapAuthErrorToUserMessage({ code: 'auth/user-disabled' }),
    'Your MTS account is currently disabled. Please contact MTS administration.'
  );
  // Configuration errors must never expose Firebase Console details to students
  for (const cfgCode of ['auth/operation-not-allowed', 'auth/unauthorized-domain', 'auth/configuration-not-found']) {
    const msg = mapAuthErrorToUserMessage({ code: cfgCode });
    assert.equal(msg, 'Authentication service is temporarily unavailable. Please try again later.');
    assert.doesNotMatch(msg, /firebase|console|sign-in method|google/i);
  }
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/invalid-email' }), /valid email/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/too-many-requests' }), /Too many/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/network-request-failed' }), /Network/i);
});

test('TEST 10-12: Login UI contains NO Google Sign-In while Google Classroom and WhatsApp remain intact', () => {
  const loginFiles = [
    'src/components/PublicWebsite.tsx',
    'src/components/AuthGateViews.tsx',
    'src/context/AuthContext.tsx',
    'src/services/mtsAuthService.ts',
  ];
  for (const rel of loginFiles) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.doesNotMatch(src, /Continue with Google|Sign [Ii]n with Google|signInGoogle|loginWithGoogleAccount|GoogleAuthProvider|signInWithPopup/, `Unexpected Google Sign-In reference in ${rel}`);
  }

  const classroomSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/googleClassroomAuth.ts'), 'utf8');
  assert.match(classroomSrc, /MTS MATRIAL DATA/);
  assert.match(classroomSrc, /572jfz6n/);
  assert.match(classroomSrc, /https:\/\/classroom\.google\.com\/c\/OTAzNzc5NDgyNzQz\?cjc=572jfz6n/);
  assert.match(classroomSrc, /https:\/\/whatsapp\.com\/channel\/0029VbAwC9FEQIav7DPqJq06/);
});

test('safeParseJsonResponse gracefully handles Vercel 404 text/html responses without throwing', async () => {
  const vercel404 = new Response('The page could not be found\nNOT_FOUND', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
  const parsed = await safeParseJsonResponse(vercel404);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.status, 404);
  assert.equal(parsed.isJson, false);
  assert.equal(parsed.data, null);

  const validJson = new Response(JSON.stringify({ authenticated: true }), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
  const parsedOk = await safeParseJsonResponse<{ authenticated: boolean }>(validJson);
  assert.equal(parsedOk.ok, true);
  assert.equal(parsedOk.isJson, true);
  assert.equal(parsedOk.data?.authenticated, true);
});
