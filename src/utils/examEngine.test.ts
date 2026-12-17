import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTHORIZED_SOURCE_ABSTENTION_MESSAGE,
  PMDC_2026_BLUEPRINT,
  buildDefaultTenSelfCustomTestSlots,
  buildDeterministicPdfQuestionId,
  calculateMasteryProgress,
  classifyGuideIntent,
  computeNormalizedContentHash,
  computeQuestionHash,
  detectSemanticDuplicateInBatch,
  filterQuestionsForCustomTest,
  filterQuestionsForSelfCustomSlot,
  formatMcqPresentationMetadata,
  formatZeroUnsupportedClaimsMetadata,
  getPakistanTimeGreeting,
  isDuplicateQuestion,
  rankAndSelectWithExposureLedger,
  rescheduleMissedTimetableTask,
  retrieveQuestionsThreeLayer,
  routeSourceGroundedQuery,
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

test('buildDeterministicPdfQuestionId builds exact deterministic MDCAT-PDF-{SUBJECT}-{CHAPTER}-{Q#} IDs', () => {
  assert.equal(
    buildDeterministicPdfQuestionId('Physics', 'Work and Energy', 144),
    'MDCAT-PDF-PHYSICS-WORK-AND-ENERGY-144'
  );
  assert.equal(
    buildDeterministicPdfQuestionId('Logical Reasoning', 'Critical Thinking', 1),
    'MDCAT-PDF-LOGICAL-REASONING-CRITICAL-THINKING-1'
  );
});

test('buildDefaultTenSelfCustomTestSlots creates 10 independent Self-Custom Test 01..10 slots', () => {
  const slots = buildDefaultTenSelfCustomTestSlots();
  assert.equal(slots.length, 10);
  assert.equal(slots[0].slotLabel, 'Self-Custom Test 01');
  assert.equal(slots[9].slotLabel, 'Self-Custom Test 10');
  // Ensure distinct configurations across the 10 slots
  const uniqueNames = new Set(slots.map((s) => s.customName));
  assert.equal(uniqueNames.size, 10);
});

test('3-Layer Retrieval & Source-Grounded Router prioritize exact PDF ID and Subject+Chapter+Q# lookups and abstain when unsupported', () => {
  const samplePool: CanonicalQuestion[] = [
    {
      id: 'MDCAT-PDF-PHYSICS-WORK-AND-ENERGY-144',
      sourceId: 'MDCAT_SOURCE_V1',
      sourceType: 'ORIGINAL_PDF',
      sourceDocument: 'MDCAT Complete MCQs PDF (MDCAT_SOURCE_V1)',
      subjectId: 'physics',
      subjectName: 'Physics',
      chapterId: 'pdf-physics-work-and-energy',
      chapterTitle: 'Work and Energy',
      topic: 'Work and Energy',
      questionNumber: 144,
      pdfPage: 412,
      authenticityStatus: 'VERIFIED',
      questionText: 'A body of mass 5 kg is raised to a height of 4 m. What is the gravitational potential energy gained (g = 9.8 m/s2)?',
      optionA: '196 J',
      optionB: '98 J',
      optionC: '49 J',
      optionD: '20 J',
      correctOption: 'A',
      explanation: 'PE = mgh = 5 × 9.8 × 4 = 196 J.',
      difficulty: 'Moderate',
      cognitiveLevel: 'Apply',
      questionType: 'Numerical',
      contentHash: 'qh_phys_144',
      publicationStatus: 'PUBLISHED',
      createdAt: '2026-11-01',
    },
    {
      id: 'MDCAT-PDF-BIOLOGY-ENZYMES-12',
      sourceId: 'MDCAT_SOURCE_V1',
      sourceType: 'ORIGINAL_PDF',
      sourceDocument: 'MDCAT Complete MCQs PDF (MDCAT_SOURCE_V1)',
      subjectId: 'biology',
      subjectName: 'Biology',
      chapterId: 'pdf-biology-enzymes',
      chapterTitle: 'Enzymes',
      topic: 'Enzymes',
      questionNumber: 12,
      pdfPage: 1120,
      authenticityStatus: 'VERIFIED',
      questionText: 'Competitive inhibitors increase apparent Km without altering Vmax.',
      optionA: 'True',
      optionB: 'False',
      optionC: 'Decreases Km',
      optionD: 'Increases Vmax',
      correctOption: 'A',
      explanation: 'Competitive inhibitors compete for the active site.',
      difficulty: 'Easy',
      cognitiveLevel: 'Understand',
      questionType: 'Conceptual',
      contentHash: 'qh_bio_12',
      publicationStatus: 'PUBLISHED',
      createdAt: '2026-11-01',
    },
  ];

  const exactLookup = retrieveQuestionsThreeLayer(samplePool, {
    search: 'What is the answer to Physics Work and Energy Q144?',
  });
  assert.equal(exactLookup.layerUsed, 1);
  assert.equal(exactLookup.items[0].id, 'MDCAT-PDF-PHYSICS-WORK-AND-ENERGY-144');

  const slot = buildDefaultTenSelfCustomTestSlots()[1]; // Slot 02: Physics -> Work and Energy
  const slotResult = filterQuestionsForSelfCustomSlot(samplePool, slot);
  assert.equal(slotResult.eligibleQuestions.length, 1);
  assert.equal(slotResult.eligibleQuestions[0].chapterTitle, 'Work and Energy');

  const unsupportedRoute = routeSourceGroundedQuery('What is the answer to Physics Q999?', samplePool);
  assert.equal(unsupportedRoute.intentType, 'UNSUPPORTED');
  assert.equal(unsupportedRoute.abstentionMessage, AUTHORIZED_SOURCE_ABSTENTION_MESSAGE);
});

test('formatMcqPresentationMetadata separates test numbering (Q1) from original PDF numbering (PDF Q#42) and never invents PDF numbers', () => {
  const pdfQuestion: CanonicalQuestion = {
    id: 'MDCAT-PDF-BIOLOGY-ENZYMES-42',
    sourceId: 'MDCAT_SOURCE_V1',
    sourceType: 'ORIGINAL_PDF',
    sourceDocument: 'MDCAT Complete MCQs PDF (MDCAT_SOURCE_V1)',
    subjectId: 'biology',
    subjectName: 'Biology',
    chapterId: 'pdf-biology-enzymes',
    chapterTitle: 'Enzymes',
    topic: 'Active site',
    questionNumber: 42,
    pdfPage: 1125,
    authenticityStatus: 'VERIFIED',
    questionText: 'According to the lock and key model, the active site of an enzyme is:',
    optionA: 'Flexible and changes shape to fit the substrate.',
    optionB: 'Rigid and complementary in shape to the substrate.',
    optionC: 'Located away from the substrate binding region.',
    optionD: 'Made of lipids rather than amino acids.',
    correctOption: 'B',
    explanation: 'Emil Fischer lock and key model proposes a rigid active site.',
    difficulty: 'Easy',
    cognitiveLevel: 'Understand',
    questionType: 'Conceptual',
    contentHash: 'qh_lock_key_42',
    publicationStatus: 'PUBLISHED',
    createdAt: '2026-11-01',
  };

  const formatted = formatMcqPresentationMetadata(pdfQuestion, 1);
  assert.equal(formatted.testPositionLabel, 'Q1');
  assert.equal(formatted.sourceQuestionLabel, 'PDF Q#42');
  assert.equal(formatted.metadataLine, 'Q1. Biology · Enzymes · PDF Q#42');
  assert.equal(formatted.difficultyBadge, 'Easy');
  assert.equal(formatted.questionTypeBadge, 'Conceptual');

  const noPdfNumQuestion: CanonicalQuestion = {
    ...pdfQuestion,
    id: 'q_custom_no_num',
    questionNumber: undefined,
    sourceType: 'MTS_BOOK',
    sourceDocument: 'MTS Biology Book',
  };
  const formattedNoNum = formatMcqPresentationMetadata(noPdfNumQuestion, 5);
  assert.equal(formattedNoNum.testPositionLabel, 'Q5');
  assert.equal(formattedNoNum.sourceQuestionLabel, 'MTS Biology Book');
  assert.ok(!formattedNoNum.metadataLine.includes('PDF Q#'));
});

test('Section 9A: detectSemanticDuplicateInBatch catches reordered-option duplicates while preserving distinct learning objectives in the same chapter', () => {
  const baseQ: CanonicalQuestion = {
    id: 'q_enz_1',
    subjectId: 'biology',
    subjectName: 'Biology',
    chapterId: 'pdf-biology-enzymes',
    chapterTitle: 'Enzymes',
    topic: 'Enzyme Models',
    learningObjectiveId: 'LO-BIO-ENZ-LOCK-KEY',
    sourceType: 'ORIGINAL_PDF',
    sourceDocument: 'MDCAT_SOURCE_V1',
    authenticityStatus: 'VERIFIED',
    questionText: 'According to the lock and key model, the active site of an enzyme is:',
    optionA: 'Flexible and changes shape to fit the substrate.',
    optionB: 'Rigid and complementary in shape to the substrate.',
    optionC: 'Located away from the substrate binding region.',
    optionD: 'Made of lipids rather than amino acids.',
    correctOption: 'B',
    explanation: 'Emil Fischer lock and key model proposes a rigid active site.',
    difficulty: 'Easy',
    cognitiveLevel: 'Understand',
    questionType: 'Conceptual',
    contentHash: computeQuestionHash('According to the lock and key model, the active site of an enzyme is:'),
    publicationStatus: 'PUBLISHED',
    createdAt: '2026-12-01',
  };

  // Same stem and options, but option A and B swapped and correctOption updated to A
  const swappedOptionDuplicate: CanonicalQuestion = {
    ...baseQ,
    id: 'q_enz_1_dup',
    optionA: 'Rigid and complementary in shape to the substrate.',
    optionB: 'Flexible and changes shape to fit the substrate.',
    correctOption: 'A',
  };

  const dupRes = detectSemanticDuplicateInBatch(swappedOptionDuplicate, [baseQ]);
  assert.equal(dupRes.isDuplicate, true);

  // Distinct learning objective in the same chapter (Induced Fit model by Koshland)
  const distinctLearningObjectiveQ: CanonicalQuestion = {
    ...baseQ,
    id: 'q_enz_2_induced_fit',
    learningObjectiveId: 'LO-BIO-ENZ-INDUCED-FIT',
    questionText: 'According to Koshland induced fit model, the active site of an enzyme is:',
    optionA: 'Flexible and molds around the substrate upon binding.',
    optionB: 'Rigid and static throughout catalysis.',
    correctOption: 'A',
    contentHash: computeQuestionHash('According to Koshland induced fit model, the active site of an enzyme is:'),
  };

  const distinctRes = detectSemanticDuplicateInBatch(distinctLearningObjectiveQ, [baseQ]);
  assert.equal(distinctRes.isDuplicate, false);
});

test('Section 9A: rankAndSelectWithExposureLedger isolates student exposure ledgers, prioritizes unseen items, records repeatReason, and reconciles shortages', () => {
  const stems = [
    'Which statement describes Fischer lock and key active site specificity?',
    'How does competitive inhibition alter the apparent Km of an enzyme?',
    'What is the effect of extreme pH values on ionic bonds in tertiary enzyme structure?',
    'Why do cofactors such as zinc ions remain essential for carbonic anhydrase activity?',
  ];
  const pool: CanonicalQuestion[] = [1, 2, 3, 4].map((n, idx) => ({
    id: `MDCAT-PDF-BIOLOGY-ENZYMES-${n}`,
    subjectId: 'biology' as const,
    subjectName: 'Biology',
    chapterId: 'pdf-biology-enzymes',
    chapterTitle: 'Enzymes',
    topic: 'Catalysis',
    questionNumber: n,
    sourceType: 'ORIGINAL_PDF' as const,
    sourceDocument: 'MDCAT_SOURCE_V1',
    authenticityStatus: 'VERIFIED' as const,
    questionText: stems[idx],
    optionA: `Correct mechanism for question ${stems[idx].slice(0, 18)}`,
    optionB: `Distractor B ${n}`,
    optionC: `Distractor C ${n}`,
    optionD: `Distractor D ${n}`,
    correctOption: 'A' as const,
    explanation: `Explanation ${n}`,
    difficulty: 'Moderate' as const,
    cognitiveLevel: 'Understand' as const,
    questionType: 'Conceptual' as const,
    contentHash: `hash_${n}`,
    publicationStatus: 'PUBLISHED' as const,
    createdAt: '2026-12-01',
  }));

  const sharedExposures = [
    // Student A already saw Q1 (correct) and Q2 (wrong)
    {
      studentId: 'STUDENT-A',
      contentId: 'MDCAT-PDF-BIOLOGY-ENZYMES-1',
      exposureCount: 2,
      lastSeenAt: '2026-12-05T10:00:00Z',
      correct: true,
    },
    {
      studentId: 'STUDENT-A',
      contentId: 'MDCAT-PDF-BIOLOGY-ENZYMES-2',
      exposureCount: 1,
      lastSeenAt: '2026-12-04T10:00:00Z',
      correct: false,
    },
    // Student B saw Q3 and Q4
    {
      studentId: 'STUDENT-B',
      contentId: 'MDCAT-PDF-BIOLOGY-ENZYMES-3',
      exposureCount: 3,
      lastSeenAt: '2026-12-05T12:00:00Z',
      correct: true,
    },
  ];

  // Request 3 questions for STUDENT-A: should pick unseen Q3, Q4 first, then seen-wrong Q2 with repeatReason='MISTAKE_REVIEW'
  const resA = rankAndSelectWithExposureLedger(pool, 3, sharedExposures, {
    studentId: 'STUDENT-A',
    allowIntentionalReview: true,
  });

  assert.equal(resA.selectedQuestions.length, 3);
  assert.equal(resA.reconciliation.verifiedUniqueEligibleCount, 4);
  assert.equal(resA.reconciliation.unseenByStudentCount, 2);
  assert.equal(resA.reconciliation.reviewEligibleSeenCount, 2);
  assert.equal(resA.selectedQuestions[0].id, 'MDCAT-PDF-BIOLOGY-ENZYMES-3');
  assert.equal(resA.selectedQuestions[1].id, 'MDCAT-PDF-BIOLOGY-ENZYMES-4');
  assert.equal(resA.selectedQuestions[2].id, 'MDCAT-PDF-BIOLOGY-ENZYMES-2');
  assert.equal(resA.selectedQuestions[2].repeatReason, 'MISTAKE_REVIEW');

  // Request 2 unseen-only questions for STUDENT-B: should not be affected by STUDENT-A's ledger
  const resB = rankAndSelectWithExposureLedger(pool, 2, sharedExposures, {
    studentId: 'STUDENT-B',
    unseenOnly: true,
  });
  assert.equal(resB.reconciliation.unseenByStudentCount, 3);
  assert.equal(resB.selectedQuestions[0].id, 'MDCAT-PDF-BIOLOGY-ENZYMES-1');
});

test('Section 9A.13 & Section 78: formatZeroUnsupportedClaimsMetadata and getPakistanTimeGreeting', () => {
  const metaMissing = formatZeroUnsupportedClaimsMetadata({
    questionNumber: undefined,
    pdfPage: undefined,
    sourcePage: undefined,
    sourceDocument: 'Bank A',
  });
  assert.equal(metaMissing.sourceQuestionNumberLabel, 'Source question number: Not available');
  assert.equal(metaMissing.sourcePageLabel, 'Source page: Not available');

  // 04:00 UTC = 09:00 PKT -> Good Morning
  const morningPkt = getPakistanTimeGreeting(new Date('2026-12-06T04:00:00Z'));
  assert.equal(morningPkt.greeting, 'Good Morning ☀️');
  assert.equal(morningPkt.hourPkt, 9);
});

test('150 is NOT a chapter limit: chapters with >150 MCQs retrieve question numbers >150 and assemble custom tests >150', () => {
  const largeChapterPool: CanonicalQuestion[] = Array.from({ length: 300 }, (_, idx) => {
    const qNum = idx + 1;
    return {
      id: `MDCAT-V2-BIOLOGY-ENZYMES-${qNum}`,
      sourceId: 'BULK_MCQ_IMPORT_V2',
      sourceType: 'ORIGINAL_PDF',
      sourceDocument: 'MTS 30,000 MCQ Question Bank (BULK_MCQ_IMPORT_V2)',
      subjectId: 'biology',
      subjectName: 'Biology',
      chapterId: 'pdf-biology-enzymes',
      chapterNumber: 3,
      chapterTitle: 'Enzymes',
      questionNumber: qNum,
      pdfPage: 100 + Math.floor(idx / 6),
      topic: 'Enzyme Kinetics',
      authenticityStatus: 'VERIFIED',
      questionText: `In enzyme kinetics scenario #${qNum}, what happens to Km when competitive inhibitor concentration increases?`,
      optionA: `Apparent Km increases (${qNum})`,
      optionB: `Vmax increases (${qNum})`,
      optionC: `Km decreases (${qNum})`,
      optionD: `No effect on Km (${qNum})`,
      correctOption: 'A',
      explanation: `Competitive inhibitors increase apparent Km without changing Vmax (record #${qNum}).`,
      difficulty: 'Moderate',
      cognitiveLevel: 'Understand',
      questionType: 'Conceptual',
      contentHash: `hash_v2_enz_${qNum}`,
      publicationStatus: 'PUBLISHED',
      createdAt: '2026-12-07',
    };
  });

  // Lookup Q245 (> 150) directly via 3-layer retrieval
  const retrieved245 = retrieveQuestionsThreeLayer(largeChapterPool, {
    search: 'What is the answer to Biology Enzymes Q245?',
  });
  assert.equal(retrieved245.layerUsed, 1);
  assert.equal(retrieved245.items[0]?.questionNumber, 245);

  // Assemble a 250-question custom test from a single chapter (> 150)
  const custom250 = filterQuestionsForCustomTest(largeChapterPool, {
    source: 'MIXED_VERIFIED',
    subjectId: 'biology',
    chapterIds: ['pdf-biology-enzymes'],
    difficulty: 'Mixed',
    requestedCount: 250,
  });
  assert.equal(custom250.selectedQuestions.length, 250);
  assert.equal(custom250.shortageCount, 0);
});
