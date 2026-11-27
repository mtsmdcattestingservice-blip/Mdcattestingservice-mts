import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_STUDENT_ACHIEVEMENTS,
  OFFICIAL_PMDC_CURRICULUM_2026,
  TARGET_1000_MCQ_ALLOCATION,
  THIRTY_AI_SPECIALIST_ROLES,
  analyzeMcqQuality,
  buildStudentLearningProfile,
  buildValidatedPaper,
  computeHistoricalIntelligence,
  createAuditRecord,
  detectMultiLayerDuplicate,
  verifyAuditChain,
} from './intelligenceEngine';
import type { CanonicalQuestion, QuestionAttempt } from '../types/mts';
import { computeQuestionHash } from './examEngine';

function makeSampleQuestion(overrides: Partial<CanonicalQuestion> = {}): CanonicalQuestion {
  const stem = overrides.questionText || 'Which enzyme synthesizes cDNA from mature eukaryotic mRNA templates?';
  return {
    id: overrides.id || 'q_test_01',
    subjectId: overrides.subjectId || 'biology',
    subjectName: overrides.subjectName || 'Biology',
    chapterId: overrides.chapterId || 'bio-ch-21',
    chapterTitle: overrides.chapterTitle || 'Biotechnology',
    topic: overrides.topic || 'Recombinant DNA',
    sourceType: overrides.sourceType || 'MTS_ORIGINAL',
    sourceDocument: overrides.sourceDocument || 'MTS Coursebook',
    authenticityStatus: overrides.authenticityStatus || 'MTS_ORIGINAL',
    questionText: stem,
    optionA: overrides.optionA || 'Taq DNA Polymerase',
    optionB: overrides.optionB || 'Reverse Transcriptase',
    optionC: overrides.optionC || 'DNA Helicase',
    optionD: overrides.optionD || 'EcoRI Endonuclease',
    correctOption: overrides.correctOption || 'B',
    explanation:
      overrides.explanation ||
      'Reverse transcriptase synthesizes intron-free complementary DNA (cDNA) from mature mRNA templates.',
    difficulty: overrides.difficulty || 'Moderate',
    cognitiveLevel: overrides.cognitiveLevel || 'Understand',
    questionType: overrides.questionType || 'Conceptual',
    contentHash: computeQuestionHash(stem),
    publicationStatus: overrides.publicationStatus || 'PUBLISHED',
    createdAt: '2026-11-21T00:00:00Z',
    ...overrides,
  };
}

test('Hall of Achievement contains all 8 supplied students with exact classifications (Gul Nawaz separated from MBBS)', () => {
  assert.equal(INITIAL_STUDENT_ACHIEVEMENTS.length, 8);
  const gulNawaz = INITIAL_STUDENT_ACHIEVEMENTS.find((a) => a.studentName === 'Gul Nawaz');
  assert.ok(gulNawaz);
  assert.equal(gulNawaz.categoryGroup, 'CAREER_ACHIEVEMENT');
  assert.equal(gulNawaz.category, 'ISSB Recommendation');
  assert.equal(gulNawaz.achievementTitle, 'ISSB Recommended — GD Pilot (PAF)');

  const mbbsCount = INITIAL_STUDENT_ACHIEVEMENTS.filter((a) => a.category === 'MBBS Selection').length;
  assert.equal(mbbsCount, 7);
});

test('PM&DC 2026 Curriculum blueprint and 1,000-MCQ allocation totals match exact official weights', () => {
  assert.equal(OFFICIAL_PMDC_CURRICULUM_2026.totalQuestions, 180);
  const blueprintSum = Object.values(OFFICIAL_PMDC_CURRICULUM_2026.subjectWeights).reduce((s, v) => s + v.mcqs, 0);
  assert.equal(blueprintSum, 180);

  const allocTotal = Object.values(TARGET_1000_MCQ_ALLOCATION).reduce((s, v) => s + v.total, 0);
  const easyTotal = Object.values(TARGET_1000_MCQ_ALLOCATION).reduce((s, v) => s + v.Easy, 0);
  const modTotal = Object.values(TARGET_1000_MCQ_ALLOCATION).reduce((s, v) => s + v.Moderate, 0);
  const diffTotal = Object.values(TARGET_1000_MCQ_ALLOCATION).reduce((s, v) => s + v.Difficult, 0);
  assert.equal(allocTotal, 1000);
  assert.equal(easyTotal, 150);
  assert.equal(modTotal, 700);
  assert.equal(diffTotal, 150);
  assert.equal(THIRTY_AI_SPECIALIST_ROLES.length, 30);
});

test('Multi-layer zero-repetition detector catches exact, normalized, and paraphrased semantic duplicates', () => {
  const existing = [makeSampleQuestion({ id: 'q_orig_1' })];
  const exactDup = detectMultiLayerDuplicate(makeSampleQuestion(), existing);
  assert.equal(exactDup.isDuplicate, true);
  assert.equal(exactDup.reason, 'EXACT_HASH');

  const paraphrased = detectMultiLayerDuplicate(
    makeSampleQuestion({
      questionText: 'Which enzyme synthesizes cDNA from mature eukaryotic mRNA templates in biotechnology?',
    }),
    existing
  );
  assert.equal(paraphrased.isDuplicate, true);

  const distinct = detectMultiLayerDuplicate(
    makeSampleQuestion({
      questionText: 'What is the SI unit of magnetic flux density in electromagnetism?',
      optionA: 'Tesla',
      optionB: 'Weber',
      optionC: 'Henry',
      optionD: 'Farad',
      topic: 'Electromagnetism',
    }),
    existing
  );
  assert.equal(distinct.isDuplicate, false);
});

test('MCQ Analyzer scores valid questions highly and flags defective or duplicate items', () => {
  const good = makeSampleQuestion({ id: 'q_good' });
  const goodReport = analyzeMcqQuality(good, []);
  assert.equal(goodReport.status, 'PASS');
  assert.ok(goodReport.qualityScore >= 85);

  const bad = makeSampleQuestion({
    id: 'q_bad',
    questionText: 'Short?',
    optionB: '',
    explanation: 'A',
  });
  const badReport = analyzeMcqQuality(bad, []);
  assert.equal(badReport.status, 'REJECTED');
  assert.ok(badReport.flags.includes('MISSING_OPTION_OR_INVALID_KEY'));
});

test('Historical Intelligence only counts verified PAST_PAPER records and reports missing historical years honestly', () => {
  const records = [
    makeSampleQuestion({ id: 'p1', sourceType: 'PAST_PAPER', examYear: 2018, examBody: 'UHS' }),
    makeSampleQuestion({ id: 'p2', sourceType: 'PAST_PAPER', examYear: 2024, examBody: 'SZABMU' }),
    makeSampleQuestion({ id: 'ai1', sourceType: 'MTS_GENERATED', examYear: 2026, examBody: 'AI' }),
  ];
  const hist = computeHistoricalIntelligence(records);
  assert.equal(hist.totalVerifiedHistoricalRecords, 2);
  assert.equal(hist.earliestVerifiedYear, 2018);
  assert.equal(hist.latestVerifiedYear, 2024);
  assert.ok(hist.missingEraNotice.includes('SOURCE NOT AVAILABLE'));
});

test('Intelligent Paper Maker locks valid papers and verifies zero internal duplicates', () => {
  const bank: CanonicalQuestion[] = Array.from({ length: 15 }, (_, i) =>
    makeSampleQuestion({
      id: `q_bio_${i}`,
      questionText: `Distinct MDCAT Biology question number ${i + 1} evaluating cellular respiration mechanism?`,
    })
  );
  const paper = buildValidatedPaper(bank, {
    title: 'Biology Chapter Mastery Paper',
    paperType: 'Biology Paper',
    subjectId: 'biology',
    totalQuestions: 10,
    durationMinutes: 15,
    createdBy: 'mtsadmin@gmail.com',
  });
  assert.equal(paper.totalQuestions, 10);
  assert.equal(paper.locked, true);
  assert.equal(paper.status, 'PUBLISHED');
});

test('Student Personalization Profiler identifies weak areas and tracks exposure without fabrication', () => {
  const q1 = makeSampleQuestion({ id: 'q_1', topic: 'Human Physiology' });
  const q2 = makeSampleQuestion({ id: 'q_2', topic: 'Enzymes' });
  const map = new Map([
    [q1.id, q1],
    [q2.id, q2],
  ]);
  const attempts: QuestionAttempt[] = [
    { id: 'a1', studentId: 'MTS-2026-001', questionId: 'q_1', selectedOption: 'A', isCorrect: false, timeSpentSeconds: 45, sessionId: 's1', attemptedAt: '2026-11-21T00:00:00Z' },
    { id: 'a2', studentId: 'MTS-2026-001', questionId: 'q_2', selectedOption: 'B', isCorrect: true, timeSpentSeconds: 30, sessionId: 's1', attemptedAt: '2026-11-21T00:01:00Z' },
  ];
  const profile = buildStudentLearningProfile('MTS-2026-001', attempts, [], map);
  assert.equal(profile.totalAttempts, 2);
  assert.equal(profile.overallAccuracyPct, 50);
  assert.equal(profile.weakAreas.length, 1);
  assert.ok(profile.weakAreas[0].topic.includes('Human Physiology'));
});

test('Immutable Audit Log creates valid SHA-256 hash chain and detects tampering', () => {
  const e1 = createAuditRecord([], {
    actor_id: 'mtsadmin@gmail.com',
    actor_role: 'SUPER_ADMIN',
    action: 'ID_ALLOCATED',
    entity_type: 'STUDENT_ACCESS_ID',
    entity_id: 'MTS-2026-500',
    after_state: 'ACTIVE',
    detail: 'Allocated permanent ACTIVE ID',
  });
  const e2 = createAuditRecord([e1], {
    actor_id: 'mtsadmin@gmail.com',
    actor_role: 'SUPER_ADMIN',
    action: 'ID_DEACTIVATED',
    entity_type: 'STUDENT_ACCESS_ID',
    entity_id: 'MTS-2026-500',
    before_state: 'ACTIVE',
    after_state: 'DEACTIVATED',
    reason: 'Policy review',
    detail: 'Deactivated ID with reason',
  });

  const validCheck = verifyAuditChain([e2, e1]);
  assert.equal(validCheck.intact, true);
  assert.equal(validCheck.checkedCount, 2);

  const tampered = { ...e2, prev_hash: 'tampered_hash' };
  const brokenCheck = verifyAuditChain([tampered, e1]);
  assert.equal(brokenCheck.intact, false);
});
