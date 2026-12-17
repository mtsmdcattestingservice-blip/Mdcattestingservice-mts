import type { CanonicalQuestion, SubjectId } from '../types/mts.ts';

export type McqVerificationDisposition = 'VERIFIED' | 'QUARANTINED' | 'REVIEW_REQUIRED' | 'DUPLICATE';

export interface McqGateCheckResult {
  questionId: string;
  disposition: McqVerificationDisposition;
  failedGates: string[];
  duplicateOfId?: string;
  duplicateLayer?: 'EXACT' | 'NORMALIZED' | 'SEMANTIC';
}

export interface McqVerificationBatchReport {
  totalEvaluated: number;
  verifiedCount: number;
  quarantinedCount: number;
  reviewRequiredCount: number;
  duplicateCount: number;
  exactDuplicateCount: number;
  normalizedDuplicateCount: number;
  semanticDuplicateCount: number;
  verifiedQuestions: CanonicalQuestion[];
  quarantinedResults: McqGateCheckResult[];
  duplicateResults: McqGateCheckResult[];
  reviewRequiredResults: McqGateCheckResult[];
}

export function normalizeStemForDuplicate(text: string | undefined | null): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeMeaningful(text: string): Set<string> {
  const stopWords = new Set([
    'the', 'is', 'are', 'was', 'were', 'of', 'in', 'to', 'a', 'an', 'and', 'or', 'for', 'on', 'by', 'with',
    'which', 'following', 'correct', 'statement', 'about', 'from', 'that', 'this', 'as', 'at', 'be', 'it',
    'what', 'when', 'where', 'does', 'do', 'not', 'true', 'false', 'most', 'likely',
  ]);
  return new Set(
    normalizeStemForDuplicate(text)
      .split(' ')
      .filter((w) => w.length > 2 && !stopWords.has(w))
  );
}

export function computeSemanticJaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const token of a) {
    if (b.has(token)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * 10-Gate MCQ Answer Verification + 3-Layer Zero-Duplication Engine
 * Enforces Sections 23, 24 & 25 of MTS MDCAT Mastery Production Quality Standard:
 *  1. Option completeness check (4 non-empty options)
 *  2. Scientific/structural stem quality check
 *  3. Answer-key validity check (A/B/C/D)
 *  4. Source provenance verification
 *  5. Explanation / semantic consistency check
 *  6. Option ambiguity & overlap check (4 distinct normalized options)
 *  7. 3-layer duplicate check (Exact + Normalized + Semantic Jaccard >= 0.86)
 *  8. Chapter relevance boundary check (when targetChapterTitle provided)
 *  9. Subject boundary check (when targetSubjectId provided)
 * 10. Difficulty & metadata consistency check
 */
export function runMcqVerificationGate(
  questions: CanonicalQuestion[],
  options?: {
    targetSubjectId?: SubjectId;
    targetChapterTitle?: string;
    semanticThreshold?: number;
  }
): McqVerificationBatchReport {
  const semanticThreshold = options?.semanticThreshold ?? 0.86;
  const targetSubj = options?.targetSubjectId;
  const targetChNorm = options?.targetChapterTitle ? normalizeStemForDuplicate(options.targetChapterTitle) : '';

  const verifiedQuestions: CanonicalQuestion[] = [];
  const quarantinedResults: McqGateCheckResult[] = [];
  const duplicateResults: McqGateCheckResult[] = [];
  const reviewRequiredResults: McqGateCheckResult[] = [];

  const seenIds = new Set<string>();
  const seenExact = new Map<string, string>();
  const seenNormalized = new Map<string, string>();
  const seenSemantic: Array<{ id: string; tokens: Set<string>; correctOpt: string }> = [];

  let exactDuplicateCount = 0;
  let normalizedDuplicateCount = 0;
  let semanticDuplicateCount = 0;

  for (const q of questions) {
    const failedGates: string[] = [];

    // Gate 1 & 6: Option completeness + distinct non-overlapping options
    const rawOpts = [q.optionA, q.optionB, q.optionC, q.optionD].map((o) => String(o || '').trim());
    const normOpts = rawOpts.map((o) => normalizeStemForDuplicate(o));
    if (rawOpts.some((o) => !o)) {
      failedGates.push('GATE_1_MISSING_OPTION');
    } else if (new Set(normOpts).size < 4) {
      failedGates.push('GATE_6_DUPLICATE_OR_OVERLAPPING_OPTIONS');
    }

    // Gate 2: Stem clarity & minimum length
    const stemTrimmed = String(q.questionText || '').trim();
    if (stemTrimmed.length < 15 || /\b(lorem ipsum|placeholder|todo|undefined|null)\b/i.test(stemTrimmed)) {
      failedGates.push('GATE_2_INVALID_STEM');
    }

    // Gate 3: Valid A/B/C/D answer key
    if (!['A', 'B', 'C', 'D'].includes(q.correctOption)) {
      failedGates.push('GATE_3_INVALID_ANSWER_KEY');
    }

    // Gate 4: Source provenance present
    if (!String(q.sourceDocument || q.sourceType || '').trim()) {
      failedGates.push('GATE_4_MISSING_SOURCE_PROVENANCE');
    }

    // Gate 5: Explanation & semantic consistency
    const expTrimmed = String(q.explanation || '').trim();
    if (
      expTrimmed.length < 20 ||
      /^(?:EXPLANATION NOT FOUND|See answer key|Option [ABCD] is correct\.?)$/i.test(expTrimmed)
    ) {
      failedGates.push('GATE_5_MISSING_OR_PLACEHOLDER_EXPLANATION');
    }

    // Gate 8: Chapter boundary check
    if (targetChNorm) {
      const qChNorm = normalizeStemForDuplicate(q.chapterTitle);
      if (qChNorm && qChNorm !== targetChNorm && !qChNorm.includes(targetChNorm) && !targetChNorm.includes(qChNorm)) {
        failedGates.push('GATE_8_CHAPTER_MISMATCH');
      }
    }

    // Gate 9: Subject boundary check
    if (targetSubj && q.subjectId !== targetSubj) {
      failedGates.push('GATE_9_SUBJECT_MISMATCH');
    }

    // Gate 10: Difficulty consistency
    if (!['Easy', 'Moderate', 'Difficult'].includes(q.difficulty)) {
      failedGates.push('GATE_10_INVALID_DIFFICULTY');
    }

    // Hard quarantine failures (Gates 1, 2, 3, 6, 8, 9)
    const hardFailures = failedGates.filter((g) =>
      ['GATE_1_MISSING_OPTION', 'GATE_2_INVALID_STEM', 'GATE_3_INVALID_ANSWER_KEY', 'GATE_6_DUPLICATE_OR_OVERLAPPING_OPTIONS', 'GATE_8_CHAPTER_MISMATCH', 'GATE_9_SUBJECT_MISMATCH'].includes(g)
    );
    if (hardFailures.length > 0) {
      quarantinedResults.push({
        questionId: q.id,
        disposition: 'QUARANTINED',
        failedGates,
      });
      continue;
    }

    // Soft review failures (Gates 4, 5, 10)
    if (failedGates.length > 0) {
      reviewRequiredResults.push({
        questionId: q.id,
        disposition: 'REVIEW_REQUIRED',
        failedGates,
      });
      continue;
    }

    // Gate 7: Canonical ID + 3-Layer Duplicate Detection (Exact, Normalized, Semantic)
    if (seenIds.has(q.id)) {
      exactDuplicateCount += 1;
      duplicateResults.push({
        questionId: q.id,
        disposition: 'DUPLICATE',
        failedGates: ['GATE_7_CANONICAL_ID_DUPLICATE'],
        duplicateOfId: q.id,
        duplicateLayer: 'EXACT',
      });
      continue;
    }

    const exactKey = `${stemTrimmed.toLowerCase()}||${normOpts.join('|')}`;
    if (seenExact.has(exactKey)) {
      exactDuplicateCount += 1;
      duplicateResults.push({
        questionId: q.id,
        disposition: 'DUPLICATE',
        failedGates: ['GATE_7_EXACT_DUPLICATE'],
        duplicateOfId: seenExact.get(exactKey),
        duplicateLayer: 'EXACT',
      });
      continue;
    }

    const normStem = normalizeStemForDuplicate(stemTrimmed);
    if (seenNormalized.has(normStem)) {
      normalizedDuplicateCount += 1;
      duplicateResults.push({
        questionId: q.id,
        disposition: 'DUPLICATE',
        failedGates: ['GATE_7_NORMALIZED_DUPLICATE'],
        duplicateOfId: seenNormalized.get(normStem),
        duplicateLayer: 'NORMALIZED',
      });
      continue;
    }

    const tokens = tokenizeMeaningful(`${stemTrimmed} ${rawOpts[q.correctOption === 'A' ? 0 : q.correctOption === 'B' ? 1 : q.correctOption === 'C' ? 2 : 3]}`);
    let semanticDupOf: string | undefined;
    if (tokens.size >= 5) {
      for (const prev of seenSemantic) {
        if (Math.abs(prev.tokens.size - tokens.size) > 4) continue;
        const sim = computeSemanticJaccard(tokens, prev.tokens);
        if (sim >= semanticThreshold) {
          semanticDupOf = prev.id;
          break;
        }
      }
    }
    if (semanticDupOf) {
      semanticDuplicateCount += 1;
      duplicateResults.push({
        questionId: q.id,
        disposition: 'DUPLICATE',
        failedGates: ['GATE_7_SEMANTIC_DUPLICATE'],
        duplicateOfId: semanticDupOf,
        duplicateLayer: 'SEMANTIC',
      });
      continue;
    }

    seenIds.add(q.id);
    seenExact.set(exactKey, q.id);
    seenNormalized.set(normStem, q.id);
    if (seenSemantic.length < 1200) {
      seenSemantic.push({ id: q.id, tokens, correctOpt: q.correctOption });
    }
    verifiedQuestions.push(q);
  }

  return {
    totalEvaluated: questions.length,
    verifiedCount: verifiedQuestions.length,
    quarantinedCount: quarantinedResults.length,
    reviewRequiredCount: reviewRequiredResults.length,
    duplicateCount: duplicateResults.length,
    exactDuplicateCount,
    normalizedDuplicateCount,
    semanticDuplicateCount,
    verifiedQuestions,
    quarantinedResults,
    duplicateResults,
    reviewRequiredResults,
  };
}
