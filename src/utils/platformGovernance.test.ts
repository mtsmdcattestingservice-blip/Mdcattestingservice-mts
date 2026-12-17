import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPTER_MCQ_TARGET,
  UNVERIFIED_SOURCE_FALLBACK_MESSAGE,
  computeChapterCoverageReport,
  evaluateCopyEventThreshold,
  generateNextPermanentStudentId,
  generateUniqueNotesDocumentId,
  isLikelyBotUserAgent,
  parseCsvQuestionsText,
  parseMcqsAndAnswerKey,
  resolveStudentIdentityForApplication,
  sanitizeQuestionsForActiveAttempt,
  summarizeVisitorAnalytics,
  validateChapterContentPurity,
  validateManualTestQuestions,
  validateStudentMutationPermissions,
} from './platformGovernance';

test('Permanent Student ID allocation is monotonic, formatted MTS-2026-000123, and never collides', () => {
  const first = generateNextPermanentStudentId(['MTS-2026-000001'], 1, 2026);
  assert.equal(first.studentId, 'MTS-2026-000002');
  assert.equal(first.nextSequence, 3);
});

test('Repeat application retrieves existing permanent Student ID by ID, email, or normalized phone without creating a duplicate identity', () => {
  const existingStudents = [
    {
      id: 'stu_1',
      studentId: 'MTS-2026-000123',
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      phone: '+92 301-3634695',
    },
  ];

  const byEmail = resolveStudentIdentityForApplication({
    students: existingStudents,
    subscriptions: [],
    email: 'AYESHA@example.com',
    phone: '03000000000',
    currentSequence: 124,
  });
  assert.equal(byEmail.matchedExistingStudent, true);
  assert.equal(byEmail.permanentStudentId, 'MTS-2026-000123');
  assert.equal(byEmail.existingStudentRecordId, 'stu_1');
  assert.equal(byEmail.nextSequence, 124);

  const byPhone = resolveStudentIdentityForApplication({
    students: existingStudents,
    subscriptions: [],
    email: 'other@example.com',
    phone: '03013634695',
    currentSequence: 124,
  });
  assert.equal(byPhone.matchedExistingStudent, true);
  assert.equal(byPhone.permanentStudentId, 'MTS-2026-000123');

  const brandNew = resolveStudentIdentityForApplication({
    students: existingStudents,
    subscriptions: [],
    email: 'newstudent@example.com',
    phone: '03451234567',
    currentSequence: 124,
  });
  assert.equal(brandNew.matchedExistingStudent, false);
  assert.equal(brandNew.permanentStudentId, 'MTS-2026-000124');
  assert.equal(brandNew.nextSequence, 125);
});

test('Immutable Student ID and RBAC guard blocks silent ID edits, deletions, and undocumented suspensions', () => {
  assert.equal(
    validateStudentMutationPermissions({ actorRole: 'SUPER_ADMIN', attemptedStudentIdChange: true }).allowed,
    false
  );
  assert.equal(
    validateStudentMutationPermissions({ actorRole: 'SUPER_ADMIN', attemptedDeletion: true }).allowed,
    false
  );
  assert.equal(
    validateStudentMutationPermissions({ actorRole: 'ADMIN', attemptedSuspension: true, reason: 'Violation' }).allowed,
    false
  );
  assert.equal(
    validateStudentMutationPermissions({ actorRole: 'SUPER_ADMIN', attemptedSuspension: true, reason: 'no' }).allowed,
    false
  );
  assert.equal(
    validateStudentMutationPermissions({
      actorRole: 'SUPER_ADMIN',
      attemptedSuspension: true,
      reason: 'Confirmed exam integrity breach',
    }).allowed,
    true
  );
});

test('Anti-copy threshold gives 3 escalating warnings and locks automatically on the 4th detected event (>3)', () => {
  const e1 = evaluateCopyEventThreshold(0);
  assert.equal(e1.warningLevel, 'WARNING_1');
  assert.equal(e1.locked, false);

  const e2 = evaluateCopyEventThreshold(1);
  assert.equal(e2.warningLevel, 'WARNING_2');
  assert.equal(e2.locked, false);

  const e3 = evaluateCopyEventThreshold(2);
  assert.equal(e3.warningLevel, 'FINAL_WARNING');
  assert.equal(e3.locked, false);

  const e4 = evaluateCopyEventThreshold(3);
  assert.equal(e4.warningLevel, 'LOCKED');
  assert.equal(e4.locked, true);
  assert.ok(e4.studentMessage.includes('YOUR TEST HAS BEEN LOCKED'));
  assert.ok(e4.studentMessage.includes('03013634695'));
});

test('Server answer-visibility protection strips correctOption and explanation in END_OF_TEST mode', () => {
  const sample: any[] = [
    {
      id: 'q1',
      subjectId: 'biology',
      subjectName: 'Biology',
      chapterId: 'ch11',
      chapterTitle: 'Circulation',
      topic: 'Cardiac Cycle',
      questionText: 'Which node acts as the natural pacemaker of the human heart?',
      optionA: 'AV node',
      optionB: 'SA node',
      optionC: 'Purkinje fibers',
      optionD: 'Bundle of His',
      correctOption: 'B',
      correctAnswerText: 'SA node',
      explanation: 'The sinoatrial (SA) node in the right atrium initiates rhythmic impulses.',
      difficulty: 'Easy',
      questionType: 'Conceptual',
      sourceDocument: 'MTS QBank',
    },
  ];

  const hidden = sanitizeQuestionsForActiveAttempt(sample, 'END_OF_TEST');
  assert.equal(hidden[0].correctOption, undefined);
  assert.equal(hidden[0].explanation, undefined);

  const immediate = sanitizeQuestionsForActiveAttempt(sample, 'IMMEDIATE');
  assert.equal(immediate[0].correctOption, 'B');
  assert.ok(immediate[0].explanation?.includes('SA'));
});

test('Chapter coverage dashboard reports real verified counts against 500 target without counting drafts', () => {
  const chapters = [
    {
      subjectId: 'biology' as const,
      subjectName: 'Biology',
      subjectChapterIndex: 11,
      chapterId: 'pdf-biology-11',
      chapterTitle: 'Circulation',
    },
  ];
  const questions = [
    ...Array.from({ length: 170 }, () => ({
      subjectId: 'biology' as const,
      chapterId: 'pdf-biology-11',
      chapterTitle: 'Circulation',
      publicationStatus: 'PUBLISHED' as const,
      verificationStatus: 'VERIFIED' as const,
    })),
    {
      subjectId: 'biology' as const,
      chapterId: 'pdf-biology-11',
      chapterTitle: 'Circulation',
      publicationStatus: 'REVIEW_REQUIRED' as const,
      verificationStatus: 'PENDING_REVIEW' as const,
    },
  ];

  const report = computeChapterCoverageReport(chapters, questions, CHAPTER_MCQ_TARGET);
  assert.equal(report.rows[0].verifiedCount, 170);
  assert.equal(report.rows[0].draftCount, 1);
  assert.equal(report.rows[0].gapCount, 330);
  assert.equal(report.rows[0].status, 'NEEDS_EXPANSION');
});

test('Unique MTS Notes Document ID generator produces MTS-BIO-CH11-2026-000001 and never duplicates', () => {
  const first = generateUniqueNotesDocumentId({
    subjectId: 'biology',
    chapterNumber: 11,
    existingDocumentIds: [],
    currentSequence: 1,
    year: 2026,
  });
  assert.equal(first.documentId, 'MTS-BIO-CH11-2026-000001');

  const second = generateUniqueNotesDocumentId({
    subjectId: 'biology',
    chapterNumber: 11,
    existingDocumentIds: [first.documentId],
    currentSequence: 1,
    year: 2026,
  });
  assert.equal(second.documentId, 'MTS-BIO-CH11-2026-000002');
});

test('Chapter purity guard flags biomolecule/DNA leakage into Biology Chapter 11 Circulation', () => {
  const dirty = validateChapterContentPurity({
    subjectId: 'biology',
    chapterTitle: 'Circulation',
    contentText: 'Amylopectin branches via glycosidic linkage and Central Dogma produces proteins.',
  });
  assert.equal(dirty.pure, false);
  assert.ok(dirty.violations.length >= 2);

  const clean = validateChapterContentPurity({
    subjectId: 'biology',
    chapterTitle: 'Circulation',
    contentText: 'The human heart has four chambers driving pulmonary and systemic double circulation via SA and AV nodes.',
  });
  assert.equal(clean.pure, true);
});

test('FLP & MCQ parser maps separate answer keys accurately and flags missing options/answers without fabricating', () => {
  const rawPaper = `
Q1. What is the pacemaker of the human heart?
A) AV node
B) SA node
C) Mitral valve
D) Tricuspid valve

Q2. Which vessel carries oxygenated blood from lungs to left atrium?
A) Pulmonary artery
B) Pulmonary vein
C) Aorta
`;
  const rawKey = `1-B\n2-B\n3-A`;
  const parsed = parseMcqsAndAnswerKey(rawPaper, rawKey);
  assert.equal(parsed.extracted.length, 2);
  assert.equal(parsed.extracted[0].correctOption, 'B');
  assert.equal(parsed.extracted[0].confidence, 'HIGH');
  assert.equal(parsed.extracted[1].optionD, '');
  assert.equal(parsed.extracted[1].confidence, 'NEEDS_REVIEW');
  assert.deepEqual(parsed.unalignedKeyNumbers, [3]);
});

test('Visitor analytics aggregates real unique, daily, monthly, and registered/anonymous visits and detects bots', () => {
  assert.equal(isLikelyBotUserAgent('Googlebot/2.1'), true);
  assert.equal(isLikelyBotUserAgent('Mozilla/5.0 Chrome/120.0'), false);

  const summary = summarizeVisitorAnalytics(
    [
      {
        id: 'v1',
        visitorHash: 'h1',
        studentId: null,
        isRegistered: false,
        pagePath: '/',
        resourceTag: 'Public Homepage',
        timestamp: '2026-12-14T08:00:00.000Z',
      },
      {
        id: 'v2',
        visitorHash: 'h1',
        studentId: null,
        isRegistered: false,
        pagePath: '/notes',
        resourceTag: 'Biology Ch11 Notes',
        timestamp: '2026-12-14T09:00:00.000Z',
      },
      {
        id: 'v3',
        visitorHash: 'h2',
        studentId: 'MTS-2026-000123',
        isRegistered: true,
        pagePath: '/test-centre',
        resourceTag: 'Biology Ch11 Notes',
        timestamp: '2026-12-13T10:00:00.000Z',
      },
    ],
    '2026-12-14T10:00:00.000Z'
  );
  assert.equal(summary.totalVisitors, 3);
  assert.equal(summary.uniqueVisitors, 2);
  assert.equal(summary.visitorsToday, 1);
  assert.equal(summary.registeredVisits, 1);
  assert.equal(summary.anonymousVisits, 2);
  assert.equal(summary.mostAccessedResources[0].resource, 'Biology Ch11 Notes');
});

test('CSV question bank parser extracts complete rows and flags missing options/answers without fabricating', () => {
  const csv = [
    'Question,OptionA,OptionB,OptionC,OptionD,Answer,Explanation',
    '"Which valve separates left atrium and left ventricle?",Tricuspid,Bicuspid (Mitral),Pulmonary,Aortic,B,"Mitral valve guards the left AV orifice"',
    '"Incomplete row missing option D",Alpha,Beta,Gamma,,A,""',
  ].join('\n');
  const parsed = parseCsvQuestionsText(csv);
  assert.equal(parsed.extracted.length, 2);
  assert.equal(parsed.extracted[0].correctOption, 'B');
  assert.equal(parsed.extracted[0].confidence, 'HIGH');
  assert.equal(parsed.extracted[1].optionD, '');
  assert.equal(parsed.extracted[1].confidence, 'NEEDS_REVIEW');
  assert.equal(parsed.malformedCount, 1);
});

test('Manual test authoring validator enforces all 4 options and valid A-D answer keys', () => {
  assert.equal(validateManualTestQuestions([]).valid, false);
  assert.equal(
    validateManualTestQuestions([
      { questionText: 'Test stem', optionA: '1', optionB: '2', optionC: '', optionD: '4', correctOption: 'A' },
    ]).valid,
    false
  );
  assert.equal(
    validateManualTestQuestions([
      { questionText: 'Test stem', optionA: '1', optionB: '2', optionC: '3', optionD: '4', correctOption: 'C' },
    ]).valid,
    true
  );
});

test('Part 15.3 strict zero-hallucination fallback message matches required wording verbatim', () => {
  assert.equal(
    UNVERIFIED_SOURCE_FALLBACK_MESSAGE,
    'This information could not be verified from the currently approved MTS academic sources. Please contact MTS academic administration.'
  );
});

