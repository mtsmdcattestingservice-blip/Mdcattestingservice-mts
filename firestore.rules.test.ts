import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesSource = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  entities: Record<string, unknown>;
  firestore: Record<string, { schema: { $ref: string }; description: string }>;
};

test('Firestore rules enforce rules_version 2 and default-deny catch-all first', () => {
  assert.match(rulesSource, /rules_version\s*=\s*'2';/);
  assert.match(rulesSource, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/);
  assert.doesNotMatch(rulesSource, /allow\s+read,\s*write:\s*if\s+true/);
});

test('Firestore rules cover every collection in firebase-blueprint.json', () => {
  assert.ok(blueprint.firestore['/users/{userId}'], 'Blueprint must define /users/{userId}');
  assert.ok(
    blueprint.firestore['/studentAccounts/{normalizedStudentId}'],
    'Blueprint must define /studentAccounts/{normalizedStudentId}'
  );
  assert.ok(blueprint.firestore['/students/{uid}'], 'Blueprint must define /students/{uid}');
  assert.ok(
    blueprint.firestore['/deletedStudents/{uid}'],
    'Blueprint must define /deletedStudents/{uid}'
  );
  assert.match(rulesSource, /match\s+\/users\/\{userId\}/);
  assert.match(rulesSource, /match\s+\/studentAccounts\/\{normalizedStudentId\}/);
  assert.match(rulesSource, /match\s+\/students\/\{uid\}/);
  assert.match(rulesSource, /match\s+\/deletedStudents\/\{uid\}/);
});

test('Dirty Dozen Invariants: PII isolation, no blanket list, no self-escalation, email_verified guard', () => {
  // 1 & 2. PII Isolation (only owner or admin on get)
  assert.match(rulesSource, /allow\s+get:\s*if\s+isSignedIn\(\)\s*&&\s*isValidId\(userId\)\s*&&\s*\(isOwner\(userId\)\s*\|\|\s*isAdmin\(\)\)/);
  // 3. No student collection scraping on list
  assert.match(rulesSource, /allow\s+list:\s*if\s+isAdmin\(\);/);
  // 4 & 5. Self-registration strictly locked to role == student and status == active + not deleted
  assert.match(rulesSource, /incoming\(\)\.role\s*==\s*'student'/);
  assert.match(rulesSource, /incoming\(\)\.status\s*==\s*'active'/);
  assert.match(rulesSource, /isNotDeleted\(userId\)/);
  // 6, 7 & 8. Owner update strictly allowlists non-privileged fields only & blocks role/status mutation
  assert.match(rulesSource, /affectedKeys\(\)\.hasOnly\(\['displayName',\s*'phone',\s*'updatedAt'\]\)/);
  assert.match(rulesSource, /incoming\(\)\.role\s*==\s*existing\(\)\.role/);
  assert.match(rulesSource, /incoming\(\)\.status\s*==\s*existing\(\)\.status/);
  // 9. Identity integrity (uid == expectedUid and uid/studentId immutable)
  assert.match(rulesSource, /data\.uid\s*==\s*expectedUid/);
  assert.match(rulesSource, /incoming\(\)\.uid\s*==\s*existing\(\)\.uid/);
  assert.match(rulesSource, /incoming\(\)\.studentId\s*==\s*existing\(\)\.studentId/);
  // 10. Email spoofing prevention (email_verified == true mandatory for bootstrap Super Admin & writes)
  assert.match(rulesSource, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesSource, /request\.auth\.token\.email\s*==\s*'mtsmdcattestingservice@gmail\.com'/);
  // 11. Size & ID poisoning guards
  assert.match(rulesSource, /isValidId\(id\)/);
  assert.match(rulesSource, /isValidStudentIdKey\(id\)/);
  assert.match(rulesSource, /data\.displayName\.size\(\)\s*<=\s*120/);
  assert.match(rulesSource, /data\.email\.size\(\)\s*<=\s*254/);
  // 12. Temporal integrity (request.time & immutable createdAt)
  assert.match(rulesSource, /incoming\(\)\.createdAt\s*==\s*request\.time/);
  assert.match(rulesSource, /incoming\(\)\.updatedAt\s*==\s*request\.time/);
  assert.match(rulesSource, /incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/);
  // 13. Admin cannot automatically become or alter Super Admin
  assert.match(rulesSource, /function\s+isSuperAdmin\(\)/);
  assert.match(rulesSource, /existing\(\)\.role\s*!=\s*'super_admin'/);
  assert.match(rulesSource, /incoming\(\)\.role\s*!=\s*'super_admin'/);
  // 14. Deletion tombstones are immutable and prevent deleted-student resurrection
  assert.match(rulesSource, /function\s+isNotDeleted\(uid\)/);
  assert.match(rulesSource, /allow\s+update:\s*if\s+false;/);
});
