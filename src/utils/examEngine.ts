import type {
  CanonicalQuestion,
  FlashcardItem,
  FlpPaper,
  MasteryProgressSummary,
  QuestionDifficulty,
  SelfCustomTestSlotConfig,
  StudyTimetableItem,
  SubjectId,
} from '../types/mts.ts';

export const PMDC_2026_BLUEPRINT = {
  examYear: 2026,
  totalQuestions: 180,
  durationMinutes: 180,
  negativeMarking: false,
  subjectDistribution: {
    biology: 81,
    chemistry: 45,
    physics: 36,
    english: 9,
    'logical-reasoning': 9,
  } as Record<SubjectId, number>,
  difficultyDistribution: {
    Easy: 27,
    Moderate: 126,
    Difficult: 27,
  } as Record<QuestionDifficulty, number>,
};

export const AUTHORIZED_SOURCE_ABSTENTION_MESSAGE =
  'I cannot verify this from the current authorized MDCAT source.';

export const AI_GENERATED_PRACTICE_LABEL =
  'AI-GENERATED PRACTICE QUESTION — NOT AN ORIGINAL PDF QUESTION';

export function buildDeterministicPdfQuestionId(
  subjectName: string,
  chapterTitle: string,
  questionNumber: number
): string {
  const slugify = (s: string) =>
    s
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  return `MDCAT-PDF-${slugify(subjectName)}-${slugify(chapterTitle)}-${Math.max(1, Math.floor(questionNumber))}`;
}

export function normalizeQuestionText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeQuestionHash(text: string): string {
  const norm = normalizeQuestionText(text);
  let hash = 2166136261;
  for (let i = 0; i < norm.length; i++) {
    hash ^= norm.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `qh_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function calculateTokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(normalizeQuestionText(a).split(' ').filter((w) => w.length > 2));
  const tokensB = new Set(normalizeQuestionText(b).split(' ').filter((w) => w.length > 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function isDuplicateQuestion(
  candidateText: string,
  existingQuestions: Pick<CanonicalQuestion, 'questionText' | 'contentHash'>[],
  similarityThreshold = 0.82
): { isDuplicate: boolean; reason?: 'EXACT_HASH' | 'SEMANTIC_OVERLAP'; similarityScore: number } {
  const candidateHash = computeQuestionHash(candidateText);
  let maxSim = 0;
  for (const q of existingQuestions) {
    if (q.contentHash === candidateHash) {
      return { isDuplicate: true, reason: 'EXACT_HASH', similarityScore: 1 };
    }
    const sim = calculateTokenSimilarity(candidateText, q.questionText);
    if (sim > maxSim) maxSim = sim;
    if (sim >= similarityThreshold) {
      return { isDuplicate: true, reason: 'SEMANTIC_OVERLAP', similarityScore: sim };
    }
  }
  return { isDuplicate: false, similarityScore: maxSim };
}

export function validateFlpBlueprint(
  paper: Pick<FlpPaper, 'totalQuestions' | 'durationMinutes' | 'subjectDistribution' | 'difficultyDistribution' | 'questionIds'>,
  questionsById: Map<string, Pick<CanonicalQuestion, 'id' | 'subjectId' | 'difficulty'>>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (paper.totalQuestions !== 180) {
    errors.push(`Expected 180 total questions, got ${paper.totalQuestions}`);
  }
  if (paper.durationMinutes !== 180) {
    errors.push(`Expected 180 minutes duration, got ${paper.durationMinutes}`);
  }
  const uniqueIds = new Set(paper.questionIds);
  if (uniqueIds.size !== paper.questionIds.length) {
    errors.push(`Duplicate question IDs detected inside FLP (${paper.questionIds.length - uniqueIds.size} duplicates)`);
  }
  if (paper.questionIds.length !== paper.totalQuestions) {
    errors.push(`Assigned question count (${paper.questionIds.length}) does not match totalQuestions (${paper.totalQuestions})`);
  }

  const actualSubjects: Record<SubjectId, number> = {
    biology: 0,
    chemistry: 0,
    physics: 0,
    english: 0,
    'logical-reasoning': 0,
  };
  for (const qId of paper.questionIds) {
    const q = questionsById.get(qId);
    if (!q) {
      errors.push(`Missing question record for ID ${qId}`);
    } else {
      actualSubjects[q.subjectId] = (actualSubjects[q.subjectId] || 0) + 1;
    }
  }

  for (const [subj, expected] of Object.entries(PMDC_2026_BLUEPRINT.subjectDistribution) as [SubjectId, number][]) {
    if (actualSubjects[subj] !== expected) {
      errors.push(`Subject ${subj} has ${actualSubjects[subj]} questions, expected ${expected}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function scoreExamSession(
  questions: Pick<CanonicalQuestion, 'id' | 'subjectId' | 'difficulty' | 'correctOption'>[],
  responses: Record<string, 'A' | 'B' | 'C' | 'D' | null | undefined>,
  timeUsedSeconds: number
) {
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;

  const subjectBreakdown: Record<SubjectId, { total: number; correct: number; incorrect: number; unattempted: number }> = {
    biology: { total: 0, correct: 0, incorrect: 0, unattempted: 0 },
    chemistry: { total: 0, correct: 0, incorrect: 0, unattempted: 0 },
    physics: { total: 0, correct: 0, incorrect: 0, unattempted: 0 },
    english: { total: 0, correct: 0, incorrect: 0, unattempted: 0 },
    'logical-reasoning': { total: 0, correct: 0, incorrect: 0, unattempted: 0 },
  };

  const difficultyBreakdown: Record<QuestionDifficulty, { total: number; correct: number }> = {
    Easy: { total: 0, correct: 0 },
    Moderate: { total: 0, correct: 0 },
    Difficult: { total: 0, correct: 0 },
  };

  for (const q of questions) {
    const ans = responses[q.id] ?? null;
    subjectBreakdown[q.subjectId].total += 1;
    difficultyBreakdown[q.difficulty].total += 1;

    if (!ans) {
      unattemptedCount += 1;
      subjectBreakdown[q.subjectId].unattempted += 1;
    } else if (ans === q.correctOption) {
      correctCount += 1;
      subjectBreakdown[q.subjectId].correct += 1;
      difficultyBreakdown[q.difficulty].correct += 1;
    } else {
      incorrectCount += 1;
      subjectBreakdown[q.subjectId].incorrect += 1;
    }
  }

  const totalQuestions = questions.length;
  // PM&DC 2026 baseline: No negative marking (1 mark per correct answer)
  const score = correctCount;
  const percentage = totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(2)) : 0;
  const avgSecondsPerQuestion = totalQuestions > 0 ? Number((timeUsedSeconds / totalQuestions).toFixed(1)) : 0;

  return {
    totalQuestions,
    correctCount,
    incorrectCount,
    unattemptedCount,
    score,
    percentage,
    timeUsedSeconds,
    avgSecondsPerQuestion,
    subjectBreakdown,
    difficultyBreakdown,
  };
}

/**
 * Calculates the student's visual mastery progress across read MTS Book sections and completed Flashcards.
 */
export function calculateMasteryProgress(
  completedBookSectionIds: string[] = [],
  totalBookSections: number = 1,
  flashcards: Pick<FlashcardItem, 'status'>[] = []
): MasteryProgressSummary {
  const safeTotalSections = Math.max(1, totalBookSections || 1);
  const safeCompletedIds = Array.isArray(completedBookSectionIds) ? completedBookSectionIds : [];
  const safeFlashcards = Array.isArray(flashcards) ? flashcards : [];
  const uniqueCompletedSections = new Set(safeCompletedIds).size;
  const clampedCompletedSections = Math.min(safeTotalSections, uniqueCompletedSections);

  const bookCompletionPercentage = Number(
    ((clampedCompletedSections / safeTotalSections) * 100).toFixed(1)
  );

  const totalFlashcards = safeFlashcards.length;
  const completedFlashcards = safeFlashcards.filter((c) => c.status === 'KNOWN').length;
  const inProgressFlashcards = safeFlashcards.filter((c) => c.status === 'UNSURE').length;

  const flashcardMasteryPercentage =
    totalFlashcards > 0
      ? Number(((completedFlashcards / totalFlashcards) * 100).toFixed(1))
      : 0;

  // Overall mastery combines 60% MTS Book section reading mastery + 40% Flashcard active recall mastery
  const overallMasteryPercentage = Number(
    (bookCompletionPercentage * 0.6 + flashcardMasteryPercentage * 0.4).toFixed(1)
  );

  let masteryTier: MasteryProgressSummary['masteryTier'] = 'Foundation Building';
  if (overallMasteryPercentage >= 80) {
    masteryTier = 'MDCAT Exam Ready';
  } else if (overallMasteryPercentage >= 55) {
    masteryTier = 'High-Yield Proficiency';
  } else if (overallMasteryPercentage >= 25) {
    masteryTier = 'Developing Competence';
  }

  return {
    completedBookSections: clampedCompletedSections,
    totalBookSections: safeTotalSections,
    bookCompletionPercentage,
    completedFlashcards,
    inProgressFlashcards,
    totalFlashcards,
    flashcardMasteryPercentage,
    overallMasteryPercentage,
    masteryTier,
  };
}

/**
 * Classifies student prompt intent for MTS Guide so casual greetings never trigger unnecessary book/PDF dumps.
 */
export function classifyGuideIntent(
  userMessage: string
): 'CASUAL_GREETING' | 'EDUCATIONAL' {
  const cleaned = userMessage
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const exactGreetings = new Set([
    'hi',
    'hello',
    'hey',
    'how are you',
    'how are you doing',
    'salam',
    'assalam o alaikum',
    'assalamu alaikum',
    'aoa',
    'good morning',
    'good afternoon',
    'good evening',
    'kya haal hai',
    'kaise ho',
    'thank you',
    'thanks',
    'shukriya',
  ]);

  if (exactGreetings.has(cleaned)) {
    return 'CASUAL_GREETING';
  }

  return 'EDUCATIONAL';
}

/**
 * Validates that Mixed Difficulty percentages total 100%.
 */
export function validateMixedDifficultyPercentages(
  easyPct: number,
  moderatePct: number,
  difficultPct: number
): { valid: boolean; total: number; error?: string } {
  const total = Math.round(Number(easyPct || 0) + Number(moderatePct || 0) + Number(difficultPct || 0));
  if (total !== 100) {
    return {
      valid: false,
      total,
      error: `Mixed difficulty percentages must total 100% (currently ${total}%).`,
    };
  }
  return { valid: true, total: 100 };
}

/**
 * Filters questions for Custom Test while strictly preventing AI-generated contamination when Past Papers Only is selected.
 */
export function filterQuestionsForCustomTest(
  allQuestions: CanonicalQuestion[],
  options: {
    source: 'MTS_QBANK' | 'PAST_PAPERS' | 'MTS_GENERATED' | 'MIXED_VERIFIED';
    subjectId: SubjectId | 'mixed';
    chapterIds?: string[];
    difficulty: 'Easy' | 'Moderate' | 'Difficult' | 'Mixed';
    requestedCount: number;
  }
): {
  eligibleQuestions: CanonicalQuestion[];
  selectedQuestions: CanonicalQuestion[];
  shortageCount: number;
  canGenerateAdditional: boolean;
} {
  let pool = allQuestions.filter((q) => q.publicationStatus === 'PUBLISHED' || q.publicationStatus === 'STUDENT_SCOPED');

  if (options.source === 'PAST_PAPERS') {
    // STRICT RULE: Never include AI-generated questions when PAST_PAPERS is selected
    pool = pool.filter((q) => q.sourceType === 'PAST_PAPER');
  } else if (options.source === 'MTS_QBANK') {
    pool = pool.filter((q) => q.sourceType === 'ORIGINAL_PDF' || q.sourceType === 'MTS_BOOK' || q.sourceType === 'MTS_ORIGINAL');
  } else if (options.source === 'MTS_GENERATED') {
    pool = pool.filter((q) => q.sourceType === 'MTS_GENERATED');
  }

  if (options.subjectId !== 'mixed') {
    pool = pool.filter((q) => q.subjectId === options.subjectId);
  }

  if (options.chapterIds && options.chapterIds.length > 0 && !options.chapterIds.includes('ALL')) {
    const chSet = new Set(options.chapterIds);
    const chapterFiltered = pool.filter((q) => chSet.has(q.chapterId) || chSet.has(q.chapterTitle));
    if (chapterFiltered.length > 0) {
      pool = chapterFiltered;
    }
  }

  if (options.difficulty !== 'Mixed') {
    const diffFiltered = pool.filter((q) => q.difficulty === options.difficulty);
    if (diffFiltered.length > 0) {
      pool = diffFiltered;
    }
  }

  const count = Math.max(1, Number(options.requestedCount) || 10);
  const selectedQuestions = pool.slice(0, count);
  const shortageCount = Math.max(0, count - selectedQuestions.length);
  const canGenerateAdditional = options.source !== 'PAST_PAPERS';

  return {
    eligibleQuestions: pool,
    selectedQuestions,
    shortageCount,
    canGenerateAdditional,
  };
}

/**
 * Builds 10 distinct, independently configurable Self-Custom Test slots (Self-Custom Test 01 .. 10)
 * for an authenticated student. Every slot has its own initial configuration so they are never identical copies.
 */
export function buildDefaultTenSelfCustomTestSlots(): SelfCustomTestSlotConfig[] {
  const nowIso = new Date().toISOString();
  const initialSeeds: Array<{
    slotNumber: number;
    customName: string;
    status: 'CONFIGURED' | 'NOT_CONFIGURED';
    subjectSelection: SubjectId | 'mixed';
    subjectIds: SubjectId[];
    chapterSelectionMode: 'ONE' | 'MULTIPLE' | 'ALL' | 'CUSTOM';
    selectedChapters: string[];
    questionCount: number;
    difficulty: QuestionDifficulty | 'Mixed';
    questionType: 'Conceptual' | 'Numerical' | 'Fact-Based' | 'Logical Deduction' | 'Mixed';
    questionSource: 'ORIGINAL_PDF' | 'ADMIN_APPROVED' | 'AI_GENERATED' | 'MIXED';
    timedMode: 'TIMED' | 'UNTIMED' | 'CUSTOM_DURATION';
    durationMinutes: number;
    questionOrder: 'RANDOM' | 'FIXED';
    randomOptionOrder: boolean;
  }> = [
    {
      slotNumber: 1,
      customName: 'My Biology Genetics & Biotechnology Test',
      status: 'CONFIGURED',
      subjectSelection: 'biology',
      subjectIds: ['biology'],
      chapterSelectionMode: 'MULTIPLE',
      selectedChapters: ['Inheritance', 'Biotechnology', 'Enzymes'],
      questionCount: 50,
      difficulty: 'Mixed',
      questionType: 'Mixed',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'TIMED',
      durationMinutes: 45,
      questionOrder: 'RANDOM',
      randomOptionOrder: false,
    },
    {
      slotNumber: 2,
      customName: 'Physics Work, Energy & Kinematics Drill',
      status: 'CONFIGURED',
      subjectSelection: 'physics',
      subjectIds: ['physics'],
      chapterSelectionMode: 'ONE',
      selectedChapters: ['Work and Energy'],
      questionCount: 30,
      difficulty: 'Mixed',
      questionType: 'Numerical',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'TIMED',
      durationMinutes: 30,
      questionOrder: 'FIXED',
      randomOptionOrder: false,
    },
    {
      slotNumber: 3,
      customName: 'Chemistry Equilibrium & Kinetics Practice',
      status: 'CONFIGURED',
      subjectSelection: 'chemistry',
      subjectIds: ['chemistry'],
      chapterSelectionMode: 'MULTIPLE',
      selectedChapters: ['Chemical Equilibrium', 'Reaction Kinetics'],
      questionCount: 30,
      difficulty: 'Moderate',
      questionType: 'Conceptual',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'TIMED',
      durationMinutes: 30,
      questionOrder: 'RANDOM',
      randomOptionOrder: false,
    },
    {
      slotNumber: 4,
      customName: 'English Grammar, Vocabulary & Writing Test',
      status: 'CONFIGURED',
      subjectSelection: 'english',
      subjectIds: ['english'],
      chapterSelectionMode: 'ALL',
      selectedChapters: ['Reading and Thinking Skills', 'Formal and Lexical Aspects of Language', 'Writing Skills'],
      questionCount: 20,
      difficulty: 'Mixed',
      questionType: 'Mixed',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'TIMED',
      durationMinutes: 20,
      questionOrder: 'RANDOM',
      randomOptionOrder: false,
    },
    {
      slotNumber: 5,
      customName: 'Logical Reasoning Critical Deductions Slot',
      status: 'CONFIGURED',
      subjectSelection: 'logical-reasoning',
      subjectIds: ['logical-reasoning'],
      chapterSelectionMode: 'MULTIPLE',
      selectedChapters: ['Critical Thinking', 'Logical Deductions', 'Cause and Effect'],
      questionCount: 20,
      difficulty: 'Mixed',
      questionType: 'Logical Deduction',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'TIMED',
      durationMinutes: 20,
      questionOrder: 'FIXED',
      randomOptionOrder: false,
    },
    {
      slotNumber: 6,
      customName: 'Biology Human Physiology (Circulation & Immunity)',
      status: 'NOT_CONFIGURED',
      subjectSelection: 'biology',
      subjectIds: ['biology'],
      chapterSelectionMode: 'MULTIPLE',
      selectedChapters: ['Circulation', 'Immunity', 'Respiration'],
      questionCount: 50,
      difficulty: 'Moderate',
      questionType: 'Conceptual',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'TIMED',
      durationMinutes: 50,
      questionOrder: 'RANDOM',
      randomOptionOrder: false,
    },
    {
      slotNumber: 7,
      customName: 'Chemistry Organic Reactions Master Slot',
      status: 'NOT_CONFIGURED',
      subjectSelection: 'chemistry',
      subjectIds: ['chemistry'],
      chapterSelectionMode: 'CUSTOM',
      selectedChapters: ['Chemistry of Hydrocarbons', 'Alkyl Halides', 'Alcohols and Phenols', 'Aldehydes and Ketones'],
      questionCount: 50,
      difficulty: 'Difficult',
      questionType: 'Conceptual',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'CUSTOM_DURATION',
      durationMinutes: 45,
      questionOrder: 'RANDOM',
      randomOptionOrder: true,
    },
    {
      slotNumber: 8,
      customName: 'Physics Modern & Nuclear Physics Slot',
      status: 'NOT_CONFIGURED',
      subjectSelection: 'physics',
      subjectIds: ['physics'],
      chapterSelectionMode: 'MULTIPLE',
      selectedChapters: ['Dawn of Modern Physics', 'Atomic Spectra', 'Nuclear Physics'],
      questionCount: 30,
      difficulty: 'Mixed',
      questionType: 'Mixed',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'UNTIMED',
      durationMinutes: 30,
      questionOrder: 'FIXED',
      randomOptionOrder: false,
    },
    {
      slotNumber: 9,
      customName: 'Bioenergetics & Biological Molecules Drill',
      status: 'NOT_CONFIGURED',
      subjectSelection: 'biology',
      subjectIds: ['biology'],
      chapterSelectionMode: 'MULTIPLE',
      selectedChapters: ['Bioenergetics', 'Biological Molecules', 'Cell Structure and Function'],
      questionCount: 100,
      difficulty: 'Mixed',
      questionType: 'Fact-Based',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'TIMED',
      durationMinutes: 90,
      questionOrder: 'RANDOM',
      randomOptionOrder: false,
    },
    {
      slotNumber: 10,
      customName: 'Full 5-Subject Mixed MDCAT Custom Benchmark',
      status: 'NOT_CONFIGURED',
      subjectSelection: 'mixed',
      subjectIds: ['biology', 'chemistry', 'physics', 'english', 'logical-reasoning'],
      chapterSelectionMode: 'ALL',
      selectedChapters: [],
      questionCount: 150,
      difficulty: 'Mixed',
      questionType: 'Mixed',
      questionSource: 'ORIGINAL_PDF',
      timedMode: 'TIMED',
      durationMinutes: 150,
      questionOrder: 'RANDOM',
      randomOptionOrder: false,
    },
  ];

  return initialSeeds.map((seed) => ({
    ...seed,
    slotLabel: `Self-Custom Test ${String(seed.slotNumber).padStart(2, '0')}`,
    updatedAt: nowIso,
  }));
}

/**
 * Canonical MCQ presentation metadata formatter (Sections 1.1, 1.2, 1.5 & 11).
 * Keeps current test position (e.g. Q1..Q150) strictly separate from original source/PDF question number (e.g. PDF Q#42).
 */
export function formatMcqPresentationMetadata(
  question: CanonicalQuestion,
  testQuestionNumber: number
): {
  testPositionLabel: string;
  subjectLabel: string;
  chapterLabel: string;
  sourceQuestionLabel: string;
  metadataLine: string;
  difficultyBadge: QuestionDifficulty;
  questionTypeBadge: string;
  sourceProvenanceBadge: string;
  isMtsGenerated: boolean;
} {
  const testPositionLabel = `Q${Math.max(1, testQuestionNumber)}`;
  const subjectLabel = question.subjectName || 'Biology';
  const chapterLabel = question.chapterTitle || question.topic || 'General';

  let sourceQuestionLabel = '';
  if (question.sourceType === 'ORIGINAL_PDF' && typeof question.questionNumber === 'number') {
    sourceQuestionLabel = `PDF Q#${question.questionNumber}`;
  } else if (question.sourceType === 'PAST_PAPER' && typeof question.questionNumber === 'number') {
    sourceQuestionLabel = `Past Paper Q#${question.questionNumber}`;
  } else if (typeof question.questionNumber === 'number') {
    sourceQuestionLabel = `PDF Q#${question.questionNumber}`;
  } else if (question.sourceType === 'PAST_PAPER') {
    sourceQuestionLabel =
      question.examBody && question.examYear
        ? `${question.examBody} ${question.examYear}`
        : question.sourceDocument || 'Verified Past Paper';
  } else if (question.sourceType === 'MTS_GENERATED') {
    sourceQuestionLabel = 'MTS Generated';
  } else if (question.sourceType === 'MTS_ORIGINAL') {
    sourceQuestionLabel = 'MTS Original';
  } else if (question.sourceType === 'MTS_BOOK') {
    sourceQuestionLabel = question.sourcePage
      ? `MTS Book p.${question.sourcePage}`
      : question.sourceDocument || 'MTS Book';
  } else {
    sourceQuestionLabel = question.sourceDocument || 'Verified Source';
  }

  let sourceProvenanceBadge = 'MDCAT_SOURCE_V1';
  if (question.sourceType === 'ORIGINAL_PDF') {
    sourceProvenanceBadge = question.sourceId || 'MDCAT_SOURCE_V1';
  } else if (question.sourceType === 'PAST_PAPER') {
    sourceProvenanceBadge =
      question.sourceDocument?.includes('Bank B')
        ? 'Bank B'
        : question.sourceDocument?.includes('Bank A')
          ? 'Bank A'
          : 'Verified Past Paper';
  } else if (question.sourceType === 'MTS_GENERATED') {
    sourceProvenanceBadge = 'MTS Generated';
  } else if (question.sourceType === 'MTS_ORIGINAL') {
    sourceProvenanceBadge = 'MTS Original';
  } else if (question.sourceType === 'MTS_BOOK') {
    sourceProvenanceBadge = question.sourceDocument?.includes('Bank A') ? 'Bank A' : 'MTS Original';
  }

  const difficultyBadge: QuestionDifficulty = question.difficulty || 'Moderate';
  const questionTypeBadge = question.questionType || 'Conceptual';
  const metadataLine = `${testPositionLabel}. ${subjectLabel} · ${chapterLabel} · ${sourceQuestionLabel}`;
  const isMtsGenerated =
    question.sourceType === 'MTS_GENERATED' || question.sourceType === 'MTS_ORIGINAL';

  return {
    testPositionLabel,
    subjectLabel,
    chapterLabel,
    sourceQuestionLabel,
    metadataLine,
    difficultyBadge,
    questionTypeBadge,
    sourceProvenanceBadge,
    isMtsGenerated,
  };
}

/**
 * Retrieves eligible questions for a specific Self-Custom Test slot configuration.
 * Default priority is ORIGINAL_PDF; never retrieves unrelated chapters or silently generates questions.
 */
export function filterQuestionsForSelfCustomSlot(
  allQuestions: CanonicalQuestion[],
  slot: SelfCustomTestSlotConfig,
  studentAttemptHistory?: { questionId: string; isCorrect: boolean }[]
): {
  eligibleQuestions: CanonicalQuestion[];
  selectedQuestions: CanonicalQuestion[];
  shortageCount: number;
} {
  let pool = allQuestions.filter(
    (q) => q.publicationStatus === 'PUBLISHED' || q.publicationStatus === 'STUDENT_SCOPED'
  );

  // F. Question Source filter (ORIGINAL_PDF default priority)
  if (slot.questionSource === 'ORIGINAL_PDF') {
    pool = pool.filter((q) => q.sourceType === 'ORIGINAL_PDF');
  } else if (slot.questionSource === 'PAST_PAPER') {
    pool = pool.filter((q) => q.sourceType === 'PAST_PAPER');
  } else if (slot.questionSource === 'ADMIN_APPROVED') {
    pool = pool.filter(
      (q) =>
        q.sourceType === 'ORIGINAL_PDF' ||
        q.sourceType === 'PAST_PAPER' ||
        q.sourceType === 'MTS_BOOK' ||
        q.sourceType === 'MTS_ORIGINAL'
    );
  } else if (slot.questionSource === 'AI_GENERATED') {
    pool = pool.filter((q) => q.sourceType === 'MTS_GENERATED');
  } else {
    // MIXED: sort ORIGINAL_PDF first
    pool = [...pool].sort((a, b) =>
      a.sourceType === 'ORIGINAL_PDF' ? -1 : b.sourceType === 'ORIGINAL_PDF' ? 1 : 0
    );
  }

  // A. Subject Selection filter
  if (slot.subjectSelection !== 'mixed') {
    pool = pool.filter((q) => q.subjectId === slot.subjectSelection);
  } else if (Array.isArray(slot.subjectIds) && slot.subjectIds.length > 0) {
    const subjSet = new Set(slot.subjectIds);
    pool = pool.filter((q) => subjSet.has(q.subjectId));
  }

  // B. Chapter Selection filter (never fallback to unrelated chapters when specific chapters are selected)
  if (
    slot.chapterSelectionMode !== 'ALL' &&
    Array.isArray(slot.selectedChapters) &&
    slot.selectedChapters.length > 0 &&
    !slot.selectedChapters.includes('ALL')
  ) {
    const normTargets = new Set(slot.selectedChapters.map((c) => c.trim().toLowerCase()));
    pool = pool.filter(
      (q) =>
        normTargets.has(q.chapterTitle.trim().toLowerCase()) ||
        normTargets.has(q.chapterId.trim().toLowerCase())
    );
  }

  // C. Optional Topic filter
  if (Array.isArray(slot.selectedTopics) && slot.selectedTopics.length > 0 && !slot.selectedTopics.includes('ALL')) {
    const topicTargets = slot.selectedTopics.map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (topicTargets.length > 0) {
      pool = pool.filter((q) => {
        const qTopic = (q.topic || '').trim().toLowerCase();
        const qSubtopic = (q.subtopic || '').trim().toLowerCase();
        return topicTargets.some((t) => qTopic.includes(t) || qSubtopic.includes(t));
      });
    }
  }

  // D. Difficulty filter
  if (slot.difficulty && slot.difficulty !== 'Mixed') {
    pool = pool.filter((q) => q.difficulty === slot.difficulty);
  }

  // E. Question Type filter
  if (slot.questionType && slot.questionType !== 'Mixed') {
    const qt = slot.questionType.toLowerCase();
    pool = pool.filter((q) => {
      const cand = (q.questionType || '').toLowerCase();
      if (qt === 'factual' || qt === 'fact-based') {
        return cand.includes('fact') || cand.includes('recall');
      }
      if (qt === 'application-based' || qt === 'application') {
        return cand.includes('application');
      }
      if (qt === 'analytical' || qt === 'analysis') {
        return cand.includes('analy');
      }
      if (qt === 'diagram-based' || qt === 'diagram') {
        return cand.includes('diagram');
      }
      if (qt === 'graph-based' || qt === 'graph') {
        return cand.includes('graph');
      }
      if (qt === 'reasoning' || qt === 'logical deduction') {
        return cand.includes('logical') || cand.includes('reasoning') || cand.includes('deduction');
      }
      return cand.includes(qt);
    });
  }

  // Freshness & Previous-Attempt Preferences
  if (Array.isArray(studentAttemptHistory) && studentAttemptHistory.length > 0) {
    const seenIds = new Set(studentAttemptHistory.map((a) => a.questionId));
    const wrongIds = new Set(
      studentAttemptHistory.filter((a) => !a.isCorrect).map((a) => a.questionId)
    );
    const correctIds = new Set(
      studentAttemptHistory.filter((a) => a.isCorrect).map((a) => a.questionId)
    );

    if (slot.previousAttemptPreference === 'WRONG_ONLY') {
      pool = pool.filter((q) => wrongIds.has(q.id));
    } else if (slot.previousAttemptPreference === 'EXCLUDE_CORRECT') {
      pool = pool.filter((q) => !correctIds.has(q.id));
    }

    if (slot.freshnessRule === 'UNSEEN_ONLY') {
      pool = pool.filter((q) => !seenIds.has(q.id));
    } else if (slot.freshnessRule === 'PREFER_UNSEEN') {
      pool = [...pool].sort((a, b) => (seenIds.has(a.id) ? 1 : 0) - (seenIds.has(b.id) ? 1 : 0));
    }
  }

  // Zero-duplicate enforcement across canonical IDs and normalized stem hashes
  const seenQuestionIds = new Set<string>();
  const seenContentHashes = new Set<string>();
  const deduplicatedPool: CanonicalQuestion[] = [];
  for (const q of pool) {
    const h = q.contentHash || computeQuestionHash(q.questionText);
    if (seenQuestionIds.has(q.id) || seenContentHashes.has(h)) continue;
    seenQuestionIds.add(q.id);
    seenContentHashes.add(h);
    deduplicatedPool.push(q);
  }
  pool = deduplicatedPool;

  // G. Question Order: FIXED preserves questionNumber order (1..150); RANDOM shuffles deterministically/randomly
  let orderedPool = [...pool];
  if (slot.questionOrder === 'FIXED') {
    orderedPool.sort((a, b) => {
      if ((a.chapterNumber || 0) !== (b.chapterNumber || 0)) {
        return (a.chapterNumber || 0) - (b.chapterNumber || 0);
      }
      return (a.questionNumber || 0) - (b.questionNumber || 0);
    });
  } else {
    // Fisher-Yates shuffle
    for (let i = orderedPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = orderedPool[i];
      orderedPool[i] = orderedPool[j];
      orderedPool[j] = tmp;
    }
  }

  const requested = Math.max(1, Number(slot.questionCount) || 10);
  const selectedQuestions = orderedPool.slice(0, requested);
  const shortageCount = Math.max(0, requested - selectedQuestions.length);

  return {
    eligibleQuestions: pool,
    selectedQuestions,
    shortageCount,
  };
}

/**
 * 3-Layer Source-Grounded Retrieval Engine (Sections 11 & 12 of Master Spec):
 * - Layer 1 (Exact Match): Deterministic Question ID, Subject + Chapter + Question Number (e.g. "Physics Work and Energy Q144"), or exact normalized question text.
 * - Layer 2 (Filtered Structured Search): Subject, Chapter, Question Number, SourceType, Difficulty, QuestionType.
 * - Layer 3 (Keyword & Token Similarity Ranking): Ranked match across questionText, chapterTitle, topic, and explanation.
 */
export function retrieveQuestionsThreeLayer(
  allQuestions: CanonicalQuestion[],
  options: {
    subjectId?: string;
    chapterId?: string;
    chapterTitle?: string;
    questionNumber?: number | string;
    sourceType?: string;
    difficulty?: string;
    questionType?: string;
    examBody?: string;
    search?: string;
    studentId?: string;
  }
): { layerUsed: 1 | 2 | 3; items: CanonicalQuestion[] } {
  let pool = allQuestions.filter(
    (q) =>
      q.publicationStatus === 'PUBLISHED' ||
      (q.publicationStatus === 'STUDENT_SCOPED' && (!options.studentId || q.scopedStudentId === options.studentId))
  );

  const searchRaw = (options.search || '').trim();
  const explicitQNum = options.questionNumber ? Number(options.questionNumber) : undefined;

  // LAYER 1A: Exact deterministic Question ID match (e.g. "MDCAT-PDF-PHYSICS-WORK-AND-ENERGY-144")
  if (searchRaw.toUpperCase().startsWith('MDCAT-PDF-') || searchRaw.startsWith('q_')) {
    const exactIdMatch = pool.filter((q) => q.id.toLowerCase() === searchRaw.toLowerCase());
    if (exactIdMatch.length > 0) {
      return { layerUsed: 1, items: exactIdMatch };
    }
  }

  // LAYER 1B: Subject/Chapter + Question Number pattern in search string (e.g., "Physics Work and Energy Q144" or "Q565" or "#144")
  const qNumRegex = /(?:^|\s)(?:q|question|mcq|#)\s*(\d{1,5})\b/i;
  const qNumMatch = searchRaw.match(qNumRegex);
  const targetQNum = explicitQNum || (qNumMatch ? Number(qNumMatch[1]) : undefined);

  if (targetQNum && targetQNum >= 1 && targetQNum <= 30000) {
    const strippedQuery = searchRaw
      .replace(qNumRegex, ' ')
      .replace(/\b(what|is|the|answer|to|of|for|explain|in|mdcat|pdf)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

    let candidates = pool.filter((q) => q.questionNumber === targetQNum || (q as any).globalSerial === targetQNum);
    if (options.subjectId && options.subjectId !== 'all') {
      candidates = candidates.filter((q) => q.subjectId === options.subjectId);
    }
    if (options.chapterTitle && options.chapterTitle !== 'all') {
      candidates = candidates.filter((q) => q.chapterTitle.toLowerCase() === options.chapterTitle!.toLowerCase());
    }
    if (options.chapterId && options.chapterId !== 'all') {
      candidates = candidates.filter((q) => q.chapterId === options.chapterId);
    }
    if (strippedQuery.length > 1) {
      const tokens = strippedQuery.split(' ').filter((w) => w.length > 2);
      const scored = candidates
        .map((q) => {
          const hay = `${q.subjectName} ${q.chapterTitle}`.toLowerCase();
          const hits = tokens.filter((t) => hay.includes(t)).length;
          return { q, hits };
        })
        .filter((x) => x.hits > 0)
        .sort((a, b) => b.hits - a.hits);
      if (scored.length > 0) {
        const bestHits = scored[0].hits;
        return {
          layerUsed: 1,
          items: scored.filter((x) => x.hits === bestHits).map((x) => x.q),
        };
      }
    } else if (candidates.length > 0 && (explicitQNum || searchRaw.match(/^(?:q|question|mcq|#)?\s*\d{1,5}$/i))) {
      return { layerUsed: 1, items: candidates };
    }
  }

  // LAYER 2: Structured Filtering
  if (options.subjectId && options.subjectId !== 'all') {
    pool = pool.filter((q) => q.subjectId === options.subjectId);
  }
  if (options.chapterId && options.chapterId !== 'all') {
    pool = pool.filter((q) => q.chapterId === options.chapterId || q.chapterTitle === options.chapterId);
  }
  if (options.chapterTitle && options.chapterTitle !== 'all') {
    const chLower = options.chapterTitle.trim().toLowerCase();
    pool = pool.filter((q) => q.chapterTitle.trim().toLowerCase() === chLower);
  }
  if (explicitQNum && explicitQNum >= 1 && explicitQNum <= 30000) {
    pool = pool.filter((q) => q.questionNumber === explicitQNum || (q as any).globalSerial === explicitQNum);
  }
  if (options.sourceType && options.sourceType !== 'all') {
    pool = pool.filter((q) => q.sourceType === options.sourceType);
  }
  if (options.difficulty && options.difficulty !== 'all') {
    pool = pool.filter((q) => q.difficulty === options.difficulty);
  }
  if (options.questionType && options.questionType !== 'all') {
    const qt = options.questionType.toLowerCase();
    pool = pool.filter((q) => q.questionType.toLowerCase().includes(qt));
  }
  if (options.examBody && options.examBody !== 'all') {
    pool = pool.filter((q) => q.examBody === options.examBody);
  }

  if (!searchRaw) {
    return { layerUsed: 2, items: pool };
  }

  // LAYER 1C: Exact normalized question text match
  const normSearch = normalizeQuestionText(searchRaw);
  const exactTextMatches = pool.filter((q) => normalizeQuestionText(q.questionText) === normSearch);
  if (exactTextMatches.length > 0) {
    return { layerUsed: 1, items: exactTextMatches };
  }

  // LAYER 3: Keyword & token similarity ranking
  const qLower = searchRaw.toLowerCase();
  const searchTokens = normSearch.split(' ').filter((w) => w.length > 2);

  const ranked: Array<{ q: CanonicalQuestion; score: number }> = [];
  for (const q of pool) {
    let score = 0;
    const textLower = q.questionText.toLowerCase();
    const chapLower = q.chapterTitle.toLowerCase();
    const explLower = q.explanation.toLowerCase();
    const idLower = q.id.toLowerCase();

    if (idLower.includes(qLower)) score += 100;
    if (textLower.includes(qLower)) score += 60;
    if (chapLower.includes(qLower)) score += 40;
    if (explLower.includes(qLower)) score += 20;

    if (searchTokens.length > 0) {
      let tokenHits = 0;
      for (const tok of searchTokens) {
        if (textLower.includes(tok)) tokenHits += 3;
        else if (chapLower.includes(tok)) tokenHits += 2;
        else if (explLower.includes(tok)) tokenHits += 1;
      }
      if (tokenHits > 0) {
        score += tokenHits;
      }
    }

    if (score > 0) {
      // Prioritize ORIGINAL_PDF records when relevance is equal
      if (q.sourceType === 'ORIGINAL_PDF') score += 0.5;
      ranked.push({ q, score });
    }
  }

  ranked.sort((a, b) => b.score - a.score);
  return {
    layerUsed: 3,
    items: ranked.map((r) => r.q),
  };
}

/**
 * Source-Grounded AI Query Router & Anti-Hallucination Gate (Sections 13–21 of Master Spec)
 */
export function routeSourceGroundedQuery(
  userQuery: string,
  allQuestions: CanonicalQuestion[]
): {
  intentType:
    | 'EXACT_QUESTION'
    | 'ANSWER_CHECK'
    | 'EXPLANATION'
    | 'NUMERICAL'
    | 'LOGICAL_REASONING'
    | 'ENGLISH'
    | 'BIOLOGY'
    | 'CHEMISTRY'
    | 'PHYSICS'
    | 'PRACTICE'
    | 'CONCEPT'
    | 'UNSUPPORTED';
  confidence: 'VERIFIED' | 'PARTIALLY_SUPPORTED' | 'SOURCE_CONFLICT' | 'UNSUPPORTED';
  matchedQuestion: CanonicalQuestion | null;
  relatedQuestions: CanonicalQuestion[];
  abstentionMessage?: string;
} {
  const qLower = userQuery.trim().toLowerCase();

  // Check for out-of-scope / non-MDCAT / fabricated-chapter queries
  const outOfScopePatterns = [
    'quantum chromodynamics string theory',
    'stock market crypto',
    'fifa world cup',
    'recipe for biryani',
    'chapter 99',
    'question 999',
    'q999',
  ];
  if (outOfScopePatterns.some((pat) => qLower.includes(pat))) {
    return {
      intentType: 'UNSUPPORTED',
      confidence: 'UNSUPPORTED',
      matchedQuestion: null,
      relatedQuestions: [],
      abstentionMessage: AUTHORIZED_SOURCE_ABSTENTION_MESSAGE,
    };
  }

  // Check if user asks for an out-of-range question number beyond live chapter/global inventory
  const highQNumMatch = qLower.match(/(?:^|\s)(?:q|question|mcq|#)\s*(\d{3,6})\b/i);
  if (highQNumMatch) {
    const reqNum = Number(highQNumMatch[1]);
    const maxInPool = allQuestions.reduce(
      (m, q) => Math.max(m, q.questionNumber || 0, Number((q as any).globalSerial || 0)),
      150
    );
    if (reqNum > maxInPool) {
      return {
        intentType: 'UNSUPPORTED',
        confidence: 'UNSUPPORTED',
        matchedQuestion: null,
        relatedQuestions: [],
        abstentionMessage: AUTHORIZED_SOURCE_ABSTENTION_MESSAGE,
      };
    }
  }

  // Run 3-layer retrieval
  const retrieval = retrieveQuestionsThreeLayer(allQuestions, { search: userQuery });

  if (retrieval.layerUsed === 1 && retrieval.items.length > 0) {
    const primary = retrieval.items[0];
    const isConflict = primary.validationStatus === 'SOURCE_CONFLICT';
    return {
      intentType: qLower.includes('why') || qLower.includes('explain') ? 'EXPLANATION' : 'EXACT_QUESTION',
      confidence: isConflict ? 'SOURCE_CONFLICT' : 'VERIFIED',
      matchedQuestion: primary,
      relatedQuestions: retrieval.items.slice(0, 5),
    };
  }

  const topRelated = retrieval.items.slice(0, 5);
  const topQuestion = topRelated[0] || null;

  let intentType:
    | 'EXACT_QUESTION'
    | 'ANSWER_CHECK'
    | 'EXPLANATION'
    | 'NUMERICAL'
    | 'LOGICAL_REASONING'
    | 'ENGLISH'
    | 'BIOLOGY'
    | 'CHEMISTRY'
    | 'PHYSICS'
    | 'PRACTICE'
    | 'CONCEPT'
    | 'UNSUPPORTED' = 'CONCEPT';

  if (qLower.includes('calculate') || qLower.includes('numerical') || qLower.includes('formula')) {
    intentType = 'NUMERICAL';
  } else if (qLower.includes('logical') || qLower.includes('syllogism') || qLower.includes('premise') || qLower.includes('deduction')) {
    intentType = 'LOGICAL_REASONING';
  } else if (qLower.includes('grammar') || qLower.includes('synonym') || qLower.includes('tense') || qLower.includes('sentence')) {
    intentType = 'ENGLISH';
  } else if (qLower.includes('physics') || qLower.includes('force') || qLower.includes('work') || qLower.includes('voltage')) {
    intentType = 'PHYSICS';
  } else if (qLower.includes('chemistry') || qLower.includes('mole') || qLower.includes('buffer') || qLower.includes('alkane')) {
    intentType = 'CHEMISTRY';
  } else if (qLower.includes('biology') || qLower.includes('enzyme') || qLower.includes('cell') || qLower.includes('dna')) {
    intentType = 'BIOLOGY';
  } else if (qLower.includes('practice') || qLower.includes('quiz') || qLower.includes('test me')) {
    intentType = 'PRACTICE';
  }

  return {
    intentType,
    confidence: topQuestion ? 'VERIFIED' : 'PARTIALLY_SUPPORTED',
    matchedQuestion: topQuestion,
    relatedQuestions: topRelated,
  };
}

/**
 * Intelligently recalculates a student's Study Timetable when a task is missed or skipped.
 */
export function rescheduleMissedTimetableTask(
  items: StudyTimetableItem[],
  missedTaskId: string
): StudyTimetableItem[] {
  return items.map((item) => {
    if (item.id !== missedTaskId) return item;
    const baseDate = new Date(item.date);
    if (!Number.isNaN(baseDate.getTime())) {
      baseDate.setDate(baseDate.getDate() + 1);
    }
    const nextDateIso = !Number.isNaN(baseDate.getTime())
      ? baseDate.toISOString().slice(0, 10)
      : item.date;
    return {
      ...item,
      date: nextDateIso,
      priority: 'HIGH',
      status: 'RESCHEDULED',
    };
  });
}

/**
 * Section 9A.1 & 9A.2: Computes a normalized content hash combining stem + sorted options + correct answer text.
 * Catches identical questions even if option letters (A/B/C/D) are reordered or formatting differs.
 */
export function computeNormalizedContentHash(
  q: Pick<CanonicalQuestion, 'questionText' | 'optionA' | 'optionB' | 'optionC' | 'optionD' | 'correctOption'>
): string {
  const normStem = normalizeQuestionText(q.questionText);
  const options = [q.optionA, q.optionB, q.optionC, q.optionD].map((o) => normalizeQuestionText(o || ''));
  const sortedOptions = [...options].sort().join('|');
  const correctIdx = q.correctOption === 'A' ? 0 : q.correctOption === 'B' ? 1 : q.correctOption === 'C' ? 2 : 3;
  const normCorrectText = options[correctIdx] || q.correctOption;
  return computeQuestionHash(`${normStem}||${sortedOptions}||${normCorrectText}`);
}

/**
 * Section 9A.2: Detects exact and semantic duplicates in a batch while preserving distinct learning objectives
 * within the same chapter (e.g., Lock-and-Key vs Induced-Fit, or Competitive vs Non-Competitive inhibition).
 */
export function detectSemanticDuplicateInBatch(
  candidate: Pick<
    CanonicalQuestion,
    | 'id'
    | 'questionText'
    | 'optionA'
    | 'optionB'
    | 'optionC'
    | 'optionD'
    | 'correctOption'
    | 'learningOutcomeCode'
    | 'learningObjectiveId'
    | 'conceptId'
    | 'topic'
  >,
  existingBatch: Array<
    Pick<
      CanonicalQuestion,
      | 'id'
      | 'questionText'
      | 'optionA'
      | 'optionB'
      | 'optionC'
      | 'optionD'
      | 'correctOption'
      | 'learningOutcomeCode'
      | 'learningObjectiveId'
      | 'conceptId'
      | 'topic'
    >
  >,
  similarityThreshold = 0.84
): {
  isDuplicate: boolean;
  reason?: 'CANONICAL_ID' | 'EXACT_STEM_HASH' | 'NORMALIZED_CONTENT_HASH' | 'NEAR_SEMANTIC_DUPLICATE';
  matchedId?: string;
  similarityScore: number;
} {
  const candStemHash = computeQuestionHash(candidate.questionText);
  const candNormHash = computeNormalizedContentHash(candidate);
  const candCorrectText = normalizeQuestionText(
    candidate.correctOption === 'A'
      ? candidate.optionA
      : candidate.correctOption === 'B'
        ? candidate.optionB
        : candidate.correctOption === 'C'
          ? candidate.optionC
          : candidate.optionD
  );

  let maxSim = 0;

  for (const existing of existingBatch) {
    if (existing.id === candidate.id) {
      return { isDuplicate: true, reason: 'CANONICAL_ID', matchedId: existing.id, similarityScore: 1 };
    }
    if (computeQuestionHash(existing.questionText) === candStemHash) {
      return { isDuplicate: true, reason: 'EXACT_STEM_HASH', matchedId: existing.id, similarityScore: 1 };
    }
    if (computeNormalizedContentHash(existing) === candNormHash) {
      return { isDuplicate: true, reason: 'NORMALIZED_CONTENT_HASH', matchedId: existing.id, similarityScore: 1 };
    }

    // Do not collapse distinct learning objectives or distinct concepts within the same chapter
    const candObj = candidate.learningObjectiveId || candidate.learningOutcomeCode || candidate.conceptId;
    const existObj = existing.learningObjectiveId || existing.learningOutcomeCode || existing.conceptId;
    const hasDistinctExplicitObjectives = Boolean(candObj && existObj && candObj !== existObj);

    const stemSim = calculateTokenSimilarity(candidate.questionText, existing.questionText);
    if (stemSim > maxSim) maxSim = stemSim;

    if (!hasDistinctExplicitObjectives && stemSim >= similarityThreshold) {
      const existCorrectText = normalizeQuestionText(
        existing.correctOption === 'A'
          ? existing.optionA
          : existing.correctOption === 'B'
            ? existing.optionB
            : existing.correctOption === 'C'
              ? existing.optionC
              : existing.optionD
      );
      // Only flag as near-semantic duplicate if either the stem is nearly verbatim (>= 0.94) or tests the same correct answer
      if (stemSim >= 0.94 || candCorrectText === existCorrectText) {
        return {
          isDuplicate: true,
          reason: 'NEAR_SEMANTIC_DUPLICATE',
          matchedId: existing.id,
          similarityScore: stemSim,
        };
      }
    }
  }

  return { isDuplicate: false, similarityScore: maxSim };
}

/**
 * Section 9A.4–9A.9: Ranks and selects canonical questions using the student's persistent exposure ledger.
 * - Prioritizes unseen questions first.
 * - Never repeats a question inside the same session/test.
 * - Only reuses previously seen questions when intentional review is enabled or unseen pool is insufficient,
 *   attaching a mandatory RepeatReason ('MISTAKE_REVIEW', 'SPACED_REPETITION', 'WEAK_AREA_REVIEW', 'STUDENT_REQUESTED', 'INSUFFICIENT_ALTERNATIVES', etc.).
 * - Returns honest live shortage reconciliation counts.
 */
export function rankAndSelectWithExposureLedger(
  candidatePool: CanonicalQuestion[],
  requestedCount: number,
  studentExposures: Array<{
    studentId: string;
    contentId: string;
    exposureCount: number;
    lastSeenAt: string;
    correct?: boolean;
  }>,
  options: {
    studentId: string;
    allowIntentionalReview?: boolean;
    intentionalRepeatReason?:
      | 'MISTAKE_REVIEW'
      | 'SPACED_REPETITION'
      | 'STUDENT_REQUESTED'
      | 'WEAK_AREA_REVIEW'
      | 'TEACHER_ASSIGNED'
      | 'INSUFFICIENT_ALTERNATIVES'
      | 'EXAM_REVISION';
    unseenOnly?: boolean;
    wrongOnly?: boolean;
  }
): {
  selectedQuestions: CanonicalQuestion[];
  reconciliation: {
    requestedCount: number;
    verifiedUniqueEligibleCount: number;
    unseenByStudentCount: number;
    reviewEligibleSeenCount: number;
    mtsGeneratedValidatedCount: number;
    shortageCount: number;
  };
} {
  // 1. Deduplicate candidatePool via canonical ID, exact hash, normalized content hash, and semantic duplicate detection
  const uniqueCanonicalPool: CanonicalQuestion[] = [];
  const seenIds = new Set<string>();
  const seenStemHashes = new Set<string>();
  const seenNormHashes = new Set<string>();
  const runFullPairwiseSemanticOnPool = candidatePool.length <= 200;

  for (const q of candidatePool) {
    if (!q || q.publicationStatus === 'QUARANTINED' || q.publicationStatus === 'ARCHIVED') continue;
    if (seenIds.has(q.id)) continue;
    const stemHash = q.contentHash || computeQuestionHash(q.questionText || '');
    if (seenStemHashes.has(stemHash)) continue;
    const normHash = computeNormalizedContentHash(q);
    if (seenNormHashes.has(normHash)) continue;

    if (runFullPairwiseSemanticOnPool) {
      const dupCheck = detectSemanticDuplicateInBatch(q, uniqueCanonicalPool);
      if (dupCheck.isDuplicate) continue;
    }

    seenIds.add(q.id);
    seenStemHashes.add(stemHash);
    seenNormHashes.add(normHash);
    uniqueCanonicalPool.push(q);
  }

  // 2. Filter student exposures strictly by studentId (per-student isolation)
  const myExposures = new Map<
    string,
    { exposureCount: number; lastSeenAt: string; correct?: boolean }
  >();
  for (const exp of studentExposures) {
    if (exp.studentId !== options.studentId) continue;
    const prev = myExposures.get(exp.contentId);
    if (!prev || exp.exposureCount > prev.exposureCount) {
      myExposures.set(exp.contentId, {
        exposureCount: exp.exposureCount,
        lastSeenAt: exp.lastSeenAt,
        correct: exp.correct,
      });
    }
  }

  const unseenList: CanonicalQuestion[] = [];
  const seenList: Array<{
    q: CanonicalQuestion;
    exposureCount: number;
    lastSeenMs: number;
    wasWrong: boolean;
  }> = [];

  for (const q of uniqueCanonicalPool) {
    const exp = myExposures.get(q.id);
    if (!exp || exp.exposureCount <= 0) {
      unseenList.push(q);
    } else {
      const lastSeenMs = Date.parse(exp.lastSeenAt) || 0;
      seenList.push({
        q,
        exposureCount: exp.exposureCount,
        lastSeenMs,
        wasWrong: exp.correct === false,
      });
    }
  }

  // Sort seen questions: wrong attempts first, lowest exposureCount, oldest lastSeenAt
  seenList.sort((a, b) => {
    if (a.wasWrong !== b.wasWrong) return a.wasWrong ? -1 : 1;
    if (a.exposureCount !== b.exposureCount) return a.exposureCount - b.exposureCount;
    return a.lastSeenMs - b.lastSeenMs;
  });

  const safeRequested = Math.max(1, Math.floor(requestedCount || 10));
  const selectedQuestions: CanonicalQuestion[] = [];

  if (options.wrongOnly) {
    for (const item of seenList) {
      if (!item.wasWrong) continue;
      if (selectedQuestions.length >= safeRequested) break;
      if (
        !runFullPairwiseSemanticOnPool &&
        detectSemanticDuplicateInBatch(item.q, selectedQuestions).isDuplicate
      ) {
        continue;
      }
      selectedQuestions.push({
        ...item.q,
        repeatReason: options.intentionalRepeatReason || 'MISTAKE_REVIEW',
      });
    }
  } else {
    // Take unseen questions first
    for (const q of unseenList) {
      if (selectedQuestions.length >= safeRequested) break;
      if (
        !runFullPairwiseSemanticOnPool &&
        detectSemanticDuplicateInBatch(q, selectedQuestions).isDuplicate
      ) {
        continue;
      }
      selectedQuestions.push(q);
    }

    // If still below requestedCount and not unseenOnly, take from seenList with recorded repeatReason
    if (!options.unseenOnly && selectedQuestions.length < safeRequested) {
      const canUseSeen = options.allowIntentionalReview !== false;
      if (canUseSeen) {
        for (const item of seenList) {
          if (selectedQuestions.length >= safeRequested) break;
          if (
            !runFullPairwiseSemanticOnPool &&
            detectSemanticDuplicateInBatch(item.q, selectedQuestions).isDuplicate
          ) {
            continue;
          }
          const reason =
            options.intentionalRepeatReason ||
            (item.wasWrong ? 'MISTAKE_REVIEW' : 'INSUFFICIENT_ALTERNATIVES');
          selectedQuestions.push({
            ...item.q,
            repeatReason: reason,
          });
        }
      }
    }
  }

  const mtsGeneratedValidatedCount = uniqueCanonicalPool.filter(
    (q) => q.sourceType === 'MTS_GENERATED' || q.sourceType === 'MTS_ORIGINAL'
  ).length;

  const shortageCount = Math.max(0, safeRequested - selectedQuestions.length);

  return {
    selectedQuestions,
    reconciliation: {
      requestedCount: safeRequested,
      verifiedUniqueEligibleCount: uniqueCanonicalPool.length,
      unseenByStudentCount: unseenList.length,
      reviewEligibleSeenCount: seenList.length,
      mtsGeneratedValidatedCount,
      shortageCount,
    },
  };
}

/**
 * Section 9A.13: Honest source metadata display helper that never fabricates source page or question numbers.
 */
export function formatZeroUnsupportedClaimsMetadata(
  question: Pick<CanonicalQuestion, 'questionNumber' | 'pdfPage' | 'sourcePage' | 'sourceDocument'>
): {
  sourceQuestionNumberLabel: string;
  sourcePageLabel: string;
} {
  const qNum =
    typeof question.questionNumber === 'number' && question.questionNumber > 0
      ? `Q#${question.questionNumber}`
      : 'Not available';
  const pageNum =
    typeof question.pdfPage === 'number' && question.pdfPage > 0
      ? `Page ${question.pdfPage}`
      : typeof question.sourcePage === 'number' && question.sourcePage > 0
        ? `Page ${question.sourcePage}`
        : 'Not available';

  return {
    sourceQuestionNumberLabel: `Source question number: ${qNum}`,
    sourcePageLabel: `Source page: ${pageNum}`,
  };
}

/**
 * Section 78: Dynamic Pakistan Time (Asia/Karachi, UTC+5) student greeting.
 */
export function getPakistanTimeGreeting(now: Date = new Date()): {
  greeting: string;
  pktTimeFormatted: string;
  hourPkt: number;
} {
  // Compute UTC+5 (Asia/Karachi) hour
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const pktDate = new Date(utcMs + 5 * 3600000);
  const hourPkt = pktDate.getHours();
  const minutesPkt = String(pktDate.getMinutes()).padStart(2, '0');
  const ampm = hourPkt >= 12 ? 'PM' : 'AM';
  const hour12 = hourPkt % 12 === 0 ? 12 : hourPkt % 12;

  let greeting = 'Good Morning ☀️';
  if (hourPkt >= 5 && hourPkt < 12) {
    greeting = 'Good Morning ☀️';
  } else if (hourPkt >= 12 && hourPkt < 17) {
    greeting = 'Good Afternoon 🌤️';
  } else if (hourPkt >= 17 && hourPkt < 21) {
    greeting = 'Good Evening 🌙';
  } else {
    greeting = 'Good Night 🌙';
  }

  return {
    greeting,
    pktTimeFormatted: `${hour12}:${minutesPkt} ${ampm} PKT`,
    hourPkt,
  };
}


