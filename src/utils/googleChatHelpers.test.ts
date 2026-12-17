import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GOOGLE_CHAT_SCOPES,
  buildChatConsoleConfigUrl,
  buildConfirmationSpec,
  classifyChatApiError,
  extractResourceId,
  formatSpaceTypeLabel,
  formatStudyShareTemplate,
  validateMemberTarget,
  validateMessageInput,
  validateNewSpaceInput,
} from './googleChatHelpers';

describe('googleChatHelpers', () => {
  it('registers all 25 user-level Google Chat OAuth scopes and excludes app-only scopes', () => {
    assert.equal(GOOGLE_CHAT_SCOPES.length, 25);
    assert.ok(GOOGLE_CHAT_SCOPES.includes('https://www.googleapis.com/auth/chat.spaces'));
    assert.ok(GOOGLE_CHAT_SCOPES.includes('https://www.googleapis.com/auth/chat.messages'));
    assert.ok(GOOGLE_CHAT_SCOPES.includes('https://www.googleapis.com/auth/chat.memberships'));
    assert.ok(GOOGLE_CHAT_SCOPES.includes('https://www.googleapis.com/auth/chat.users.spacesettings'));
    assert.equal(
      GOOGLE_CHAT_SCOPES.some((s) => s.includes('chat.app.') || s.endsWith('chat.import')),
      false
    );
  });

  it('classifies HTTP 404 Chat app not found error with Cloud Console link', () => {
    const body = JSON.stringify({
      error: {
        code: 404,
        message:
          'Google Chat app not found. To create a Chat app, you must turn on the Chat API and configure the app in the Google Cloud console.',
      },
    });
    const result = classifyChatApiError(404, body, 'nice-bridge-gxctm');
    assert.equal(result.kind, 'CHAT_APP_NOT_CONFIGURED');
    assert.equal(
      result.consoleUrl,
      'https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=nice-bridge-gxctm'
    );
    assert.equal(result.requiresReauth, false);
  });

  it('classifies HTTP 401 as requiring re-authentication', () => {
    const result = classifyChatApiError(401, '{"error":{"message":"Invalid Credentials"}}', 'nice-bridge-gxctm');
    assert.equal(result.kind, 'UNAUTHORIZED');
    assert.equal(result.requiresReauth, true);
  });

  it('classifies HTTP 403 Workspace restriction cleanly', () => {
    const result = classifyChatApiError(
      403,
      '{"error":{"message":"User does not belong to a Google Workspace domain."}}',
      'nice-bridge-gxctm'
    );
    assert.equal(result.kind, 'FORBIDDEN_WORKSPACE');
    assert.equal(result.isConsumerAccountHint, true);
  });

  it('validates space names, messages, and member targets accurately', () => {
    assert.equal(validateNewSpaceInput({ displayName: '' }).valid, false);
    assert.equal(validateNewSpaceInput({ displayName: 'A' }).valid, false);
    assert.equal(validateNewSpaceInput({ displayName: 'MDCAT Biology 2026', description: 'Study cohort' }).valid, true);

    assert.equal(validateMessageInput('   ').valid, false);
    assert.equal(validateMessageInput('Review Chapter 21 Biotechnology MCQs').valid, true);

    assert.deepEqual(validateMemberTarget('student@school.edu'), {
      valid: true,
      normalized: 'users/student@school.edu',
    });
    assert.deepEqual(validateMemberTarget('users/123456789'), {
      valid: true,
      normalized: 'users/123456789',
    });
    assert.equal(validateMemberTarget('not-an-email').valid, false);
  });

  it('builds explicit confirmation specs for mutating and destructive actions', () => {
    const sendSpec = buildConfirmationSpec({
      type: 'SEND_MESSAGE',
      spaceName: 'spaces/AAA',
      spaceDisplayName: 'Biology Cohort',
      text: 'Reminder: FLP 05 starts at 9:00 AM.',
    });
    assert.equal(sendSpec.destructive, false);
    assert.match(sendSpec.summary, /Biology Cohort/);
    assert.ok(sendSpec.details.some((d) => d.value.includes('FLP 05')));

    const deleteSpec = buildConfirmationSpec({
      type: 'DELETE_SPACE',
      spaceName: 'spaces/AAA',
      spaceDisplayName: 'Old Revision Room',
    });
    assert.equal(deleteSpec.destructive, true);
    assert.match(deleteSpec.summary, /Old Revision Room/);
  });

  it('extracts resource IDs and formats space labels and study templates', () => {
    assert.equal(extractResourceId('spaces/AAA/messages/BBB'), 'BBB');
    assert.equal(formatSpaceTypeLabel('DIRECT_MESSAGE'), 'Direct Message');
    assert.equal(
      buildChatConsoleConfigUrl('nice-bridge-gxctm'),
      'https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=nice-bridge-gxctm'
    );
    const tpl = formatStudyShareTemplate({
      mode: 'student',
      senderName: 'Ayesha Khan',
      senderId: 'MTS-2026-001',
    });
    assert.match(tpl, /Ayesha Khan/);
    assert.match(tpl, /MTS-2026-001/);
  });

  it('suppresses raw HTTP 400 and Google Chat turned off diagnostics in student mode while preserving admin details', async () => {
    const { formatStudentSafeChatError } = await import('./googleChatHelpers');
    const classified = classifyChatApiError(
      400,
      '{"error":{"message":"Google Chat is turned off. To use Chat API, turn on Google Chat."}}',
      'nice-bridge-gxctm'
    );
    const studentSafe = formatStudentSafeChatError(classified, 'student');
    assert.ok(!studentSafe.title.includes('HTTP 400'));
    assert.ok(!studentSafe.message.includes('Google Chat is turned off'));

    const adminSafe = formatStudentSafeChatError(classified, 'admin');
    assert.ok(adminSafe.title.includes('HTTP 400'));
  });
});
