import type {
  CanonicalQuestion,
  FlashcardItem,
  FlpPaper,
  MasteryProgressSummary,
  QuestionDifficulty,
  StudyTimetableItem,
  SubjectId,
} from '../types/mts';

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
  completedBookSectionIds: string[],
  totalBookSections: number,
  flashcards: Pick<FlashcardItem, 'status'>[]
): MasteryProgressSummary {
  const safeTotalSections = Math.max(1, totalBookSections);
  const uniqueCompletedSections = new Set(completedBookSectionIds).size;
  const clampedCompletedSections = Math.min(safeTotalSections, uniqueCompletedSections);

  const bookCompletionPercentage = Number(
    ((clampedCompletedSections / safeTotalSections) * 100).toFixed(1)
  );

  const totalFlashcards = flashcards.length;
  const completedFlashcards = flashcards.filter((c) => c.status === 'KNOWN').length;
  const inProgressFlashcards = flashcards.filter((c) => c.status === 'UNSURE').length;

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
    pool = pool.filter((q) => q.sourceType === 'MTS_BOOK' || q.sourceType === 'MTS_ORIGINAL');
  } else if (options.source === 'MTS_GENERATED') {
    pool = pool.filter((q) => q.sourceType === 'MTS_GENERATED');
  }

  if (options.subjectId !== 'mixed') {
    pool = pool.filter((q) => q.subjectId === options.subjectId);
  }

  if (options.chapterIds && options.chapterIds.length > 0 && !options.chapterIds.includes('ALL')) {
    const chSet = new Set(options.chapterIds);
    const chapterFiltered = pool.filter((q) => chSet.has(q.chapterId));
    // If chapter matches exist in the selected source, narrow to them; otherwise keep subject pool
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
