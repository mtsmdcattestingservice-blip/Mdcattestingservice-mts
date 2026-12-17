import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessRouteForRole,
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

test('Route guards strictly separate Student, Teacher/Staff, and Admin/Super Admin roles', () => {
  // Unauthenticated blocked from all protected routes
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

  // Admin / Super Admin allowed all routes
  assert.equal(canAccessRouteForRole('admin', 'admin'), true);
  assert.equal(canAccessRouteForRole('admin', 'super_admin'), true);
  assert.equal(isAdminRole('teacher'), false);
  assert.equal(isStaffOrAdminRole('teacher'), true);
  assert.equal(isStaffOrAdminRole('student'), false);

  assert.equal(getDefaultRouteForRole('student'), 'student');
  assert.equal(getDefaultRouteForRole('teacher'), 'staff');
  assert.equal(getDefaultRouteForRole('staff'), 'staff');
  assert.equal(getDefaultRouteForRole('admin'), 'admin');
  assert.equal(getDefaultRouteForRole('super_admin'), 'admin');
});

test('Account status normalization detects suspended, disabled, pending, and active states', () => {
  assert.equal(normalizeAccountStatus('ACTIVE'), 'active');
  assert.equal(normalizeAccountStatus('SUSPENDED'), 'suspended');
  assert.equal(normalizeAccountStatus('DEACTIVATED'), 'suspended');
  assert.equal(normalizeAccountStatus('disabled'), 'disabled');
  assert.equal(normalizeAccountStatus('PENDING_APPROVAL'), 'pending');
});

test('Firebase Auth error codes map cleanly to human-readable messages without stack traces', () => {
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/invalid-credential' }), /Incorrect email or password/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/wrong-password' }), /Incorrect email or password/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/user-not-found' }), /Incorrect email or password/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/user-disabled' }), /disabled or suspended/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/invalid-email' }), /valid email/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/too-many-requests' }), /Too many/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/network-request-failed' }), /Network/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/unauthorized-domain' }), /Authorized domains/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/operation-not-allowed' }), /Sign-in method/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/configuration-not-found' }), /not configured/i);
  assert.match(mapAuthErrorToUserMessage({ code: 'auth/popup-blocked' }), /popup was blocked/i);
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
