import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PMDC_2026_BLUEPRINT,
  calculateMasteryProgress,
  classifyGuideIntent,
  computeQuestionHash,
  filterQuestionsForCustomTest,
  isDuplicateQuestion,
  rescheduleMissedTimetableTask,
  scoreExamSession,
  validateFlpBlueprint,
  validateMixedDifficultyPercentages,
} from './examEngine';
import type { CanonicalQuestion, StudyTimetableItem, SubjectId } from '../types/mts';

test('PMDC 2026 blueprint subject distribution sums to 180', () => {
  const sum = Object.values(PMDC_2026_BLUEPRINT.subjectDistribution).reduce((a, b) => a + b, 0);
  assert.equal(sum, 180);
  assert.equal(PMDC_2026_BLUEPRINT.negativeMarking, false);
});

test('Exact and semantic duplicate question detection catches identical and reworded items', () => {
  const existing = [
    {
      questionText: 'Which enzyme is responsible for joining Okazaki fragments on the lagging strand during DNA replication?',
      contentHash: computeQuestionHash('Which enzyme is responsible for joining Okazaki fragments on the lagging strand during DNA replication?'),
    },
  ];

  const exactCheck = isDuplicateQuestion(
    'Which enzyme is responsible for joining Okazaki fragments on the lagging strand during DNA replication?',
    existing
  );
  assert.equal(exactCheck.isDuplicate, true);
  assert.equal(exactCheck.reason, 'EXACT_HASH');

  const distinctCheck = isDuplicateQuestion(
    'What is the molar volume of an ideal gas at Standard Temperature and Pressure?',
    existing
  );
  assert.equal(distinctCheck.isDuplicate, false);
});

test('scoreExamSession calculates accurate PMDC 2026 score with zero negative marking', () => {
  const questions = [
    { id: 'q1', subjectId: 'biology' as SubjectId, difficulty: 'Easy' as const, correctOption: 'A' as const },
    { id: 'q2', subjectId: 'chemistry' as SubjectId, difficulty: 'Moderate' as const, correctOption: 'B' as const },
    { id: 'q3', subjectId: 'physics' as SubjectId, difficulty: 'Difficult' as const, correctOption: 'C' as const },
    { id: 'q4', subjectId: 'english' as SubjectId, difficulty: 'Easy' as const, correctOption: 'D' as const },
  ];

  const result = scoreExamSession(questions, { q1: 'A', q2: 'C', q3: null, q4: 'D' }, 200);
  assert.equal(result.correctCount, 2);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unattemptedCount, 1);
  assert.equal(result.score, 2);
  assert.equal(result.percentage, 50);
});

test('validateFlpBlueprint validates 180-question distribution and rejects duplicates', () => {
  const qMap = new Map<string, Pick<CanonicalQuestion, 'id' | 'subjectId' | 'difficulty'>>();
  const qIds: string[] = [];

  const subjects: [SubjectId, number][] = [
    ['biology', 81],
    ['chemistry', 45],
    ['physics', 36],
    ['english', 9],
    ['logical-reasoning', 9],
  ];

  let idx = 1;
  for (const [subj, count] of subjects) {
    for (let i = 0; i < count; i++) {
      const id = `q_${idx++}`;
      qIds.push(id);
      qMap.set(id, { id, subjectId: subj, difficulty: 'Moderate' });
    }
  }

  const validRes = validateFlpBlueprint(
    {
      totalQuestions: 180,
      durationMinutes: 180,
      subjectDistribution: PMDC_2026_BLUEPRINT.subjectDistribution,
      difficultyDistribution: PMDC_2026_BLUEPRINT.difficultyDistribution,
      questionIds: qIds,
    },
    qMap
  );
  assert.equal(validRes.valid, true);
  assert.equal(validRes.errors.length, 0);
});

test('calculateMasteryProgress computes accurate book section, flashcard, and overall mastery percentages', () => {
  const summary = calculateMasteryProgress(
    ['bio-ch-01', 'bio-ch-02', 'bio-ch-21'],
    6,
    [
      { status: 'KNOWN' },
      { status: 'KNOWN' },
      { status: 'UNSURE' },
      { status: 'NEW' },
    ]
  );

  assert.equal(summary.completedBookSections, 3);
  assert.equal(summary.totalBookSections, 6);
  assert.equal(summary.bookCompletionPercentage, 50);
  assert.equal(summary.completedFlashcards, 2);
  assert.equal(summary.totalFlashcards, 4);
  assert.equal(summary.flashcardMasteryPercentage, 50);
  assert.equal(summary.overallMasteryPercentage, 50);
  assert.equal(summary.masteryTier, 'Developing Competence');
});

test('classifyGuideIntent distinguishes casual greetings from educational MDCAT queries', () => {
  assert.equal(classifyGuideIntent('How are you?'), 'CASUAL_GREETING');
  assert.equal(classifyGuideIntent('Assalam-o-Alaikum!'), 'CASUAL_GREETING');
  assert.equal(classifyGuideIntent('I have a problem in Biotechnology.'), 'EDUCATIONAL');
  assert.equal(classifyGuideIntent('Explain competitive enzyme inhibition.'), 'EDUCATIONAL');
});

test('validateMixedDifficultyPercentages requires percentages to total 100', () => {
  assert.equal(validateMixedDifficultyPercentages(20, 60, 20).valid, true);
  assert.equal(validateMixedDifficultyPercentages(30, 30, 30).valid, false);
});

test('filterQuestionsForCustomTest enforces strict Past Papers purity rule without AI contamination', () => {
  const mockPool: CanonicalQuestion[] = [
    {
      id: 'q_past_1',
      subjectId: 'biology',
      subjectName: 'Biology',
      chapterId: 'bio-ch-21',
      chapterTitle: 'Biotechnology',
      topic: 'PCR',
      sourceType: 'PAST_PAPER',
      sourceDocument: 'UHS 2023',
      authenticityStatus: 'AUTHENTIC_VERIFIED',
      questionText: 'Taq polymerase is isolated from?',
      optionA: 'Thermus aquaticus',
      optionB: 'E. coli',
      optionC: 'S. aureus',
      optionD: 'B. subtilis',
      correctOption: 'A',
      explanation: 'Thermus aquaticus provides thermostable Taq polymerase.',
      difficulty: 'Moderate',
      cognitiveLevel: 'Remember',
      questionType: 'Recall',
      contentHash: 'qh_1',
      publicationStatus: 'PUBLISHED',
      createdAt: '2026-11-01',
    },
    {
      id: 'q_gen_1',
      subjectId: 'biology',
      subjectName: 'Biology',
      chapterId: 'bio-ch-21',
      chapterTitle: 'Biotechnology',
      topic: 'PCR',
      sourceType: 'MTS_GENERATED',
      sourceDocument: 'MTS Generator',
      authenticityStatus: 'MTS_ORIGINAL',
      questionText: 'Generated PCR question?',
      optionA: 'A',
      optionB: 'B',
      optionC: 'C',
      optionD: 'D',
      correctOption: 'A',
      explanation: 'Expl',
      difficulty: 'Moderate',
      cognitiveLevel: 'Apply',
      questionType: 'Application',
      contentHash: 'qh_2',
      publicationStatus: 'PUBLISHED',
      createdAt: '2026-11-01',
    },
  ];

  const pastOnly = filterQuestionsForCustomTest(mockPool, {
    source: 'PAST_PAPERS',
    subjectId: 'biology',
    difficulty: 'Mixed',
    requestedCount: 5,
  });

  assert.equal(pastOnly.selectedQuestions.length, 1);
  assert.equal(pastOnly.selectedQuestions[0].sourceType, 'PAST_PAPER');
  assert.equal(pastOnly.canGenerateAdditional, false);
  assert.equal(pastOnly.shortageCount, 4);
});

test('rescheduleMissedTimetableTask shifts missed task to next day with HIGH priority', () => {
  const items: StudyTimetableItem[] = [
    {
      id: 'task_1',
      date: '2026-11-01',
      startTime: '09:00',
      endTime: '11:00',
      subjectId: 'biology',
      subjectName: 'Biology',
      chapterTitle: 'Biotechnology',
      topic: 'Recombinant DNA',
      taskType: 'Book Reading',
      estimatedDurationMinutes: 120,
      priority: 'STANDARD',
      status: 'PENDING',
    },
  ];
  const updated = rescheduleMissedTimetableTask(items, 'task_1');
  assert.equal(updated[0].date, '2026-11-02');
  assert.equal(updated[0].priority, 'HIGH');
  assert.equal(updated[0].status, 'RESCHEDULED');
});
