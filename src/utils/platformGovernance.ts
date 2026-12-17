import type {
  AnswerVisibilityMode,
  CanonicalQuestion,
  ChapterCoverageRow,
  PdfChapterSummary,
  ProtectedTestQuestionView,
  StudentAccount,
  SubjectId,
  SubscriptionApplication,
  VisitorAnalyticsSummary,
  VisitorEventRecord,
} from '../types/mts.ts';

export const OFFICIAL_MTS_WHATSAPP_NUMBER = '03013634695';
export const OFFICIAL_MTS_WHATSAPP_URL = 'https://wa.me/923013634695';
export const OFFICIAL_MTS_LOGO_PATH =
  '/assets/aistudio/475764043_122134056476400182_3494934248737561544_n_ade5df42.jpg';

export const CHAPTER_MCQ_TARGET = 500;

export const SUBJECT_SERIAL_CODES: Record<SubjectId, string> = {
  biology: 'BIO',
  chemistry: 'CHEM',
  physics: 'PHY',
  english: 'ENG',
  'logical-reasoning': 'LR',
};

export function normalizePhoneDigits(phone: string | undefined | null): string {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('92') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function normalizeEmailKey(email: string | undefined | null): string {
  return String(email || '').trim().toLowerCase();
}

/**
 * Generates the next permanent, monotonic, collision-free MTS Student ID
 * in the official format: MTS-2026-000123
 */
export function generateNextPermanentStudentId(
  existingIds: string[],
  currentSequence: number,
  year = 2026
): { studentId: string; nextSequence: number } {
  const existingSet = new Set(existingIds.map((id) => id.trim().toUpperCase()));
  let seq = Math.max(1, Number.isFinite(currentSequence) ? Math.floor(currentSequence) : 1);
  let candidate = `MTS-${year}-${String(seq).padStart(6, '0')}`;
  while (existingSet.has(candidate)) {
    seq += 1;
    candidate = `MTS-${year}-${String(seq).padStart(6, '0')}`;
  }
  return {
    studentId: candidate,
    nextSequence: seq + 1,
  };
}

export interface StudentApplicationIdentityResolution {
  matchedExistingStudent: boolean;
  matchedPriorApplication: boolean;
  permanentStudentId: string;
  existingStudentRecordId: string | null;
  nextSequence: number;
  matchBasis: 'STUDENT_ID' | 'EMAIL' | 'PHONE' | 'PRIOR_APPLICATION' | 'NEW_ALLOCATION';
  noticeMessage: string;
}

/**
 * Part 4.2: Repeat Application Identity Resolution
 * Searches existing student accounts FIRST (by Student ID, Email, or Phone) so
 * returning students NEVER get told their ID doesn't exist and NEVER receive a duplicate ID.
 */
export function resolveStudentIdentityForApplication(params: {
  students: Pick<StudentAccount, 'id' | 'studentId' | 'email' | 'phone' | 'name'>[];
  subscriptions: Pick<SubscriptionApplication, 'desiredStudentId' | 'issuedStudentId' | 'email' | 'phone'>[];
  submittedStudentId?: string;
  email?: string;
  phone?: string;
  currentSequence: number;
  year?: number;
}): StudentApplicationIdentityResolution {
  const cleanSubmittedId = String(params.submittedStudentId || '').trim().toUpperCase();
  const cleanEmail = normalizeEmailKey(params.email);
  const cleanPhone = normalizePhoneDigits(params.phone);

  // 1. Direct lookup by existing permanent Student ID
  if (cleanSubmittedId) {
    const byId = params.students.find((s) => s.studentId.trim().toUpperCase() === cleanSubmittedId);
    if (byId) {
      return {
        matchedExistingStudent: true,
        matchedPriorApplication: false,
        permanentStudentId: byId.studentId.trim().toUpperCase(),
        existingStudentRecordId: byId.id,
        nextSequence: params.currentSequence,
        matchBasis: 'STUDENT_ID',
        noticeMessage: `Existing permanent MTS Student ID (${byId.studentId}) verified and linked to your new application. Your original student profile and history are preserved.`,
      };
    }
  }

  // 2. Lookup existing student by verified Email
  if (cleanEmail) {
    const byEmail = params.students.find((s) => normalizeEmailKey(s.email) === cleanEmail);
    if (byEmail) {
      return {
        matchedExistingStudent: true,
        matchedPriorApplication: false,
        permanentStudentId: byEmail.studentId.trim().toUpperCase(),
        existingStudentRecordId: byEmail.id,
        nextSequence: params.currentSequence,
        matchBasis: 'EMAIL',
        noticeMessage: `Welcome back! Your existing permanent MTS Student ID (${byEmail.studentId}) was retrieved from your account email and preserved for this application.`,
      };
    }
  }

  // 3. Lookup existing student by normalized WhatsApp/Phone number
  if (cleanPhone.length >= 10) {
    const byPhone = params.students.find((s) => normalizePhoneDigits(s.phone) === cleanPhone);
    if (byPhone) {
      return {
        matchedExistingStudent: true,
        matchedPriorApplication: false,
        permanentStudentId: byPhone.studentId.trim().toUpperCase(),
        existingStudentRecordId: byPhone.id,
        nextSequence: params.currentSequence,
        matchBasis: 'PHONE',
        noticeMessage: `Welcome back! Your existing permanent MTS Student ID (${byPhone.studentId}) was retrieved from your registered phone number and preserved.`,
      };
    }
  }

  // 4. Lookup prior pending/approved subscription application to keep ID consistent across retries
  const priorApp = params.subscriptions.find((sub) => {
    const subId = (sub.issuedStudentId || sub.desiredStudentId || '').trim().toUpperCase();
    if (cleanSubmittedId && subId === cleanSubmittedId) return true;
    if (cleanEmail && normalizeEmailKey(sub.email) === cleanEmail) return true;
    if (cleanPhone.length >= 10 && normalizePhoneDigits(sub.phone) === cleanPhone) return true;
    return false;
  });

  if (priorApp && (priorApp.issuedStudentId || priorApp.desiredStudentId)) {
    const preservedId = (priorApp.issuedStudentId || priorApp.desiredStudentId).trim().toUpperCase();
    return {
      matchedExistingStudent: false,
      matchedPriorApplication: true,
      permanentStudentId: preservedId,
      existingStudentRecordId: null,
      nextSequence: params.currentSequence,
      matchBasis: 'PRIOR_APPLICATION',
      noticeMessage: `Your existing MTS Student ID (${preservedId}) from your previous application has been retrieved and linked automatically.`,
    };
  }

  // 5. Brand-new student: allocate permanent collision-free sequence ID
  const allKnownIds = [
    ...params.students.map((s) => s.studentId),
    ...params.subscriptions.map((s) => s.issuedStudentId || s.desiredStudentId || ''),
  ].filter(Boolean);

  const generated = generateNextPermanentStudentId(allKnownIds, params.currentSequence, params.year || 2026);
  return {
    matchedExistingStudent: false,
    matchedPriorApplication: false,
    permanentStudentId: generated.studentId,
    existingStudentRecordId: null,
    nextSequence: generated.nextSequence,
    matchBasis: 'NEW_ALLOCATION',
    noticeMessage: `Permanent MTS Student ID (${generated.studentId}) assigned to your application.`,
  };
}

/**
 * Part 4.4: Immutable Student ID & RBAC Guard
 */
export function validateStudentMutationPermissions(params: {
  actorRole: string;
  attemptedStudentIdChange?: boolean;
  attemptedDeletion?: boolean;
  attemptedSuspension?: boolean;
  reason?: string;
}): { allowed: boolean; error?: string } {
  if (params.attemptedStudentIdChange) {
    return {
      allowed: false,
      error: 'Issued MTS Student IDs are permanent and immutable. Reassigning or altering an existing Student ID is prohibited.',
    };
  }
  if (params.attemptedDeletion) {
    return {
      allowed: false,
      error: 'Deleting an issued Student ID or student record is prohibited. Use documented Super-Admin suspension with an audit reason instead.',
    };
  }
  if (params.attemptedSuspension) {
    if (params.actorRole !== 'SUPER_ADMIN') {
      return {
        allowed: false,
        error: 'Only an authorised Super Admin may suspend or change an approved student account status.',
      };
    }
    if (!params.reason || params.reason.trim().length < 5) {
      return {
        allowed: false,
        error: 'A documented audit reason (at least 5 characters) is required for account suspension or exceptional status changes.',
      };
    }
  }
  return { allowed: true };
}

/**
 * Part 3.2: Generates a strictly unique MTS Notes Document ID
 * Format: MTS-BIO-CH11-2026-000001
 */
export function generateUniqueNotesDocumentId(params: {
  subjectId: SubjectId;
  chapterNumber: number;
  existingDocumentIds: string[];
  currentSequence: number;
  year?: number;
}): { documentId: string; nextSequence: number } {
  const subjCode = SUBJECT_SERIAL_CODES[params.subjectId] || 'GEN';
  const chCode = `CH${String(Math.max(1, Math.floor(params.chapterNumber || 1))).padStart(2, '0')}`;
  const yr = params.year || 2026;
  const existingSet = new Set(params.existingDocumentIds.map((id) => id.trim().toUpperCase()));
  let seq = Math.max(1, Number.isFinite(params.currentSequence) ? Math.floor(params.currentSequence) : 1);
  let candidate = `MTS-${subjCode}-${chCode}-${yr}-${String(seq).padStart(6, '0')}`;
  while (existingSet.has(candidate)) {
    seq += 1;
    candidate = `MTS-${subjCode}-${chCode}-${yr}-${String(seq).padStart(6, '0')}`;
  }
  return {
    documentId: candidate,
    nextSequence: seq + 1,
  };
}

/**
 * Part 3.5: Chapter Purity Validator
 * Detects accidental cross-chapter contamination (e.g., Biological Molecules / DNA / Water density
 * leaking into Biology Chapter 11: Circulation).
 */
export function validateChapterContentPurity(params: {
  subjectId: SubjectId;
  chapterTitle: string;
  contentText: string;
}): { pure: boolean; violations: string[] } {
  const titleLower = params.chapterTitle.toLowerCase();
  const bodyLower = params.contentText.toLowerCase();
  const violations: string[] = [];

  const isCirculation = titleLower.includes('circulation') || titleLower.includes('transport in');
  const isBiomolecules =
    titleLower.includes('biological molecule') || titleLower.includes('biomolecule') || titleLower.includes('macromolecule');
  const isGeneticsOrBiotech =
    titleLower.includes('dna') || titleLower.includes('biotech') || titleLower.includes('genetic') || titleLower.includes('inheritance');

  if (params.subjectId === 'biology' && isCirculation && !isBiomolecules) {
    const forbiddenBiomoleculeTerms = [
      'amylopectin',
      'glycosidic linkage',
      'central dogma',
      'peptidyl transferase',
      'maximum density at 4',
      'tetrahedral hydrogen-bonded lattice',
      'dehydration synthesis reaction releasing one h2o',
    ];
    for (const term of forbiddenBiomoleculeTerms) {
      if (bodyLower.includes(term)) {
        violations.push(`Unrelated biomolecule/DNA content detected in Circulation chapter: "${term}"`);
      }
    }
  }

  if (params.subjectId === 'biology' && !isBiomolecules && !isGeneticsOrBiotech) {
    if (bodyLower.includes('central dogma & biomolecular condensation')) {
      violations.push('Fallback Biological Molecules flowchart detected in non-biomolecules chapter.');
    }
  }

  return {
    pure: violations.length === 0,
    violations,
  };
}

/**
 * Part 10.3: Anti-Copy Event Evaluation
 * 1st = Warning, 2nd = Stronger Warning, 3rd = Final Warning, 4th (>3) = Automatic Lock
 */
export function evaluateCopyEventThreshold(previousCount: number): {
  newCount: number;
  warningLevel: 'WARNING_1' | 'WARNING_2' | 'FINAL_WARNING' | 'LOCKED';
  locked: boolean;
  studentMessage: string;
} {
  const newCount = Math.max(0, Math.floor(previousCount)) + 1;
  if (newCount === 1) {
    return {
      newCount,
      warningLevel: 'WARNING_1',
      locked: false,
      studentMessage:
        'Warning 1 of 3: Copy activity was detected within this protected examination. Do not copy or distribute MTS questions.',
    };
  }
  if (newCount === 2) {
    return {
      newCount,
      warningLevel: 'WARNING_2',
      locked: false,
      studentMessage:
        'Stronger Warning (2 of 3): Repeated copy activity has been logged on your student record. Further violations will lock your test.',
    };
  }
  if (newCount === 3) {
    return {
      newCount,
      warningLevel: 'FINAL_WARNING',
      locked: false,
      studentMessage:
        'FINAL WARNING (3 of 3): One more detected copy event will automatically lock your examination attempt and trigger administration review.',
    };
  }
  return {
    newCount,
    warningLevel: 'LOCKED',
    locked: true,
    studentMessage: `YOUR TEST HAS BEEN LOCKED. Repeated copy activity was detected during this protected examination. Please contact MTS Administration for review. WhatsApp Support: ${OFFICIAL_MTS_WHATSAPP_NUMBER}`,
  };
}

/**
 * Part 8.3 & Part 17: Server-Side Hidden Answer Protection
 * Strips correctOption and explanation from question payloads when a test is in END_OF_TEST mode.
 */
export function sanitizeQuestionsForActiveAttempt(
  questions: CanonicalQuestion[],
  answerVisibilityMode: AnswerVisibilityMode
): ProtectedTestQuestionView[] {
  return questions.map((q) => {
    const base: ProtectedTestQuestionView = {
      id: q.id,
      subjectId: q.subjectId,
      subjectName: q.subjectName,
      chapterId: q.chapterId,
      chapterTitle: q.chapterTitle,
      topic: q.topic,
      questionNumber: q.questionNumber,
      questionText: q.questionText,
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      difficulty: q.difficulty,
      questionType: q.questionType,
      sourceDocument: q.sourceDocument,
    };

    if (answerVisibilityMode === 'IMMEDIATE') {
      base.correctOption = q.correctOption;
      base.correctAnswerText = q.correctAnswerText;
      base.explanation = q.explanation;
    }
    return base;
  });
}

/**
 * Part 6.2: Real Chapter-wise 500-MCQ Coverage Dashboard Calculator
 * Counts ONLY genuinely verified & published database questions (never fabricates or inflates).
 */
export function computeChapterCoverageReport(
  chapters: Pick<PdfChapterSummary, 'subjectId' | 'subjectName' | 'subjectChapterIndex' | 'chapterId' | 'chapterTitle'>[],
  allQuestions: Pick<CanonicalQuestion, 'subjectId' | 'chapterId' | 'chapterTitle' | 'publicationStatus' | 'verificationStatus'>[],
  targetPerChapter = CHAPTER_MCQ_TARGET
): {
  targetPerChapter: number;
  totalChapters: number;
  chaptersMeetingTarget: number;
  totalVerifiedQuestions: number;
  totalDraftQuestions: number;
  rows: ChapterCoverageRow[];
} {
  const verifiedByChapter = new Map<string, number>();
  const draftByChapter = new Map<string, number>();

  for (const q of allQuestions) {
    const key = `${q.subjectId}::${(q.chapterTitle || '').trim().toLowerCase()}`;
    const isPublishedVerified =
      q.publicationStatus === 'PUBLISHED' &&
      q.verificationStatus !== 'PENDING_REVIEW' &&
      q.verificationStatus !== 'NEEDS_HUMAN_REVIEW' &&
      q.verificationStatus !== 'ANSWER_NOT_VERIFIED';

    if (isPublishedVerified) {
      verifiedByChapter.set(key, (verifiedByChapter.get(key) || 0) + 1);
    } else if (q.publicationStatus === 'REVIEW_REQUIRED') {
      draftByChapter.set(key, (draftByChapter.get(key) || 0) + 1);
    }
  }

  let chaptersMeetingTarget = 0;
  let totalVerifiedQuestions = 0;
  let totalDraftQuestions = 0;

  const rows: ChapterCoverageRow[] = chapters.map((ch) => {
    const key = `${ch.subjectId}::${ch.chapterTitle.trim().toLowerCase()}`;
    const verifiedCount = verifiedByChapter.get(key) || 0;
    const draftCount = draftByChapter.get(key) || 0;
    totalVerifiedQuestions += verifiedCount;
    totalDraftQuestions += draftCount;

    const gapCount = Math.max(0, targetPerChapter - verifiedCount);
    const coveragePct = Math.min(100, Math.round((verifiedCount / targetPerChapter) * 100));
    const status: ChapterCoverageRow['status'] =
      verifiedCount >= targetPerChapter
        ? 'TARGET_MET'
        : verifiedCount >= Math.round(targetPerChapter * 0.5)
          ? 'IN_PROGRESS'
          : 'NEEDS_EXPANSION';

    if (status === 'TARGET_MET') chaptersMeetingTarget += 1;

    return {
      subjectId: ch.subjectId,
      subjectName: ch.subjectName,
      chapterNumber: ch.subjectChapterIndex,
      chapterId: ch.chapterId,
      chapterTitle: ch.chapterTitle,
      verifiedCount,
      draftCount,
      targetCount: targetPerChapter,
      gapCount,
      coveragePct,
      status,
    };
  });

  return {
    targetPerChapter,
    totalChapters: rows.length,
    chaptersMeetingTarget,
    totalVerifiedQuestions,
    totalDraftQuestions,
    rows,
  };
}

/**
 * Part 5.2: Bot Filter & Real Visitor Analytics Aggregator
 */
export function isLikelyBotUserAgent(userAgent?: string): boolean {
  if (!userAgent) return false;
  return /(bot|crawler|spider|headless|slurp|curl|wget|python-urllib|pingdom|uptime|lighthouse)/i.test(
    userAgent
  );
}

export function summarizeVisitorAnalytics(
  events: VisitorEventRecord[],
  nowIso = new Date().toISOString()
): VisitorAnalyticsSummary {
  const nowMs = Date.parse(nowIso) || Date.now();
  const todayPrefix = nowIso.slice(0, 10);
  const monthPrefix = nowIso.slice(0, 7);
  const ms7d = nowMs - 7 * 24 * 60 * 60 * 1000;
  const ms30d = nowMs - 30 * 24 * 60 * 60 * 1000;

  const uniqueAll = new Set<string>();
  const uniqueToday = new Set<string>();
  const unique7d = new Set<string>();
  const unique30d = new Set<string>();
  const uniqueMonth = new Set<string>();

  let registeredVisits = 0;
  let anonymousVisits = 0;

  const pageCounts = new Map<string, number>();
  const resourceCounts = new Map<string, number>();
  const monthlyMap = new Map<string, { visits: number; unique: Set<string> }>();

  for (const ev of events) {
    const idKey = ev.studentId ? `stu:${ev.studentId}` : `anon:${ev.visitorHash}`;
    uniqueAll.add(idKey);

    if (ev.isRegistered || ev.studentId) registeredVisits += 1;
    else anonymousVisits += 1;

    const tsMs = Date.parse(ev.timestamp) || 0;
    if (ev.timestamp.startsWith(todayPrefix)) uniqueToday.add(idKey);
    if (ev.timestamp.startsWith(monthPrefix)) uniqueMonth.add(idKey);
    if (tsMs >= ms7d) unique7d.add(idKey);
    if (tsMs >= ms30d) unique30d.add(idKey);

    const pKey = ev.pagePath || '/';
    pageCounts.set(pKey, (pageCounts.get(pKey) || 0) + 1);

    if (ev.resourceTag) {
      resourceCounts.set(ev.resourceTag, (resourceCounts.get(ev.resourceTag) || 0) + 1);
    }

    const mKey = ev.timestamp.slice(0, 7) || monthPrefix;
    if (!monthlyMap.has(mKey)) {
      monthlyMap.set(mKey, { visits: 0, unique: new Set() });
    }
    const bucket = monthlyMap.get(mKey)!;
    bucket.visits += 1;
    bucket.unique.add(idKey);
  }

  return {
    totalVisitors: events.length,
    uniqueVisitors: uniqueAll.size,
    visitorsToday: uniqueToday.size,
    visitorsLast7Days: unique7d.size,
    visitorsLast30Days: unique30d.size,
    visitorsThisMonth: uniqueMonth.size,
    registeredVisits,
    anonymousVisits,
    monthlyTrend: Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, data]) => ({
        month,
        visits: data.visits,
        uniqueVisitors: data.unique.size,
      })),
    mostVisitedPages: Array.from(pageCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([pagePath, visits]) => ({ pagePath, visits })),
    mostAccessedResources: Array.from(resourceCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([resource, count]) => ({ resource, count })),
  };
}

/**
 * Part 7.1 & Part 9.3: Strict MCQ + Separate Answer-Key Extractor
 * Never invents missing options or guesses missing answers. Flags every uncertainty explicitly.
 */
export interface ExtractedMcqDraft {
  questionNumber: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D' | null;
  explanation: string;
  confidence: 'HIGH' | 'NEEDS_REVIEW';
  warnings: string[];
}

export function parseAnswerKeyText(rawKeyText?: string): Map<number, 'A' | 'B' | 'C' | 'D'> {
  const map = new Map<number, 'A' | 'B' | 'C' | 'D'>();
  if (!rawKeyText) return map;
  const regex = /(?:Q\s*#?\s*)?(\d{1,3})\s*[:.)\-–\s]+\s*([A-D])\b/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawKeyText)) !== null) {
    const num = Number(match[1]);
    const opt = match[2].toUpperCase() as 'A' | 'B' | 'C' | 'D';
    if (num > 0 && ['A', 'B', 'C', 'D'].includes(opt)) {
      map.set(num, opt);
    }
  }
  return map;
}

export function parseMcqsAndAnswerKey(
  rawQuestionText: string,
  separateAnswerKeyText?: string
): {
  extracted: ExtractedMcqDraft[];
  missingQuestionNumbers: number[];
  unalignedKeyNumbers: number[];
  malformedCount: number;
} {
  const keyMap = parseAnswerKeyText(separateAnswerKeyText);
  const blocks = rawQuestionText
    .replace(/\r\n/g, '\n')
    .split(/\n(?=(?:Q\s*#?\s*\d+|\d+\s*[.)]))/gi)
    .map((b) => b.trim())
    .filter((b) => b.length > 10);

  const extracted: ExtractedMcqDraft[] = [];
  let malformedCount = 0;

  blocks.forEach((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    const firstNumMatch = lines[0].match(/^(?:Q\s*#?\s*)?(\d{1,3})\s*[.):\-]?\s*(.*)$/i);
    const questionNumber = firstNumMatch ? Number(firstNumMatch[1]) : idx + 1;
    let stem = firstNumMatch ? firstNumMatch[2].trim() : lines[0];

    let optionA = '';
    let optionB = '';
    let optionC = '';
    let optionD = '';
    let inlineAnswer: 'A' | 'B' | 'C' | 'D' | null = null;
    let explanation = '';

    for (let i = 1; i < lines.length; i += 1) {
      const line = lines[i];
      const mA = line.match(/^(?:\(?A[).:\]]|\bA\))\s*(.+)$/i);
      const mB = line.match(/^(?:\(?B[).:\]]|\bB\))\s*(.+)$/i);
      const mC = line.match(/^(?:\(?C[).:\]]|\bC\))\s*(.+)$/i);
      const mD = line.match(/^(?:\(?D[).:\]]|\bD\))\s*(.+)$/i);
      const mAns = line.match(/^(?:Answer|Ans|Key|Correct)\s*[:\-]?\s*\(?([A-D])\)?/i);
      const mExp = line.match(/^(?:Explanation|Exp|Rationale|Reason)\s*[:\-]?\s*(.+)$/i);

      if (mA) optionA = mA[1].trim();
      else if (mB) optionB = mB[1].trim();
      else if (mC) optionC = mC[1].trim();
      else if (mD) optionD = mD[1].trim();
      else if (mAns) inlineAnswer = mAns[1].toUpperCase() as 'A' | 'B' | 'C' | 'D';
      else if (mExp) explanation = mExp[1].trim();
      else if (!optionA) stem = `${stem} ${line}`.trim();
    }

    const mappedAnswer = keyMap.get(questionNumber) || inlineAnswer || null;
    const warnings: string[] = [];
    if (!stem) warnings.push('Missing question stem');
    if (!optionA || !optionB || !optionC || !optionD) {
      warnings.push('One or more options (A–D) are missing in source text (not fabricated)');
    }
    if (!mappedAnswer) {
      warnings.push('Answer key missing — admin verification required before publication');
    }
    if (inlineAnswer && keyMap.has(questionNumber) && keyMap.get(questionNumber) !== inlineAnswer) {
      warnings.push(
        `Answer conflict: inline key (${inlineAnswer}) differs from separate answer key (${keyMap.get(questionNumber)})`
      );
    }

    if (warnings.length > 0) malformedCount += 1;

    extracted.push({
      questionNumber,
      questionText: stem,
      optionA,
      optionB,
      optionC,
      optionD,
      correctOption: mappedAnswer,
      explanation,
      confidence: warnings.length === 0 ? 'HIGH' : 'NEEDS_REVIEW',
      warnings,
    });
  });

  const extractedNumSet = new Set(extracted.map((e) => e.questionNumber));
  const maxNum = extracted.reduce((acc, e) => Math.max(acc, e.questionNumber), 0);
  const missingQuestionNumbers: number[] = [];
  for (let n = 1; n <= maxNum; n += 1) {
    if (!extractedNumSet.has(n)) missingQuestionNumbers.push(n);
  }

  const unalignedKeyNumbers: number[] = [];
  for (const keyNum of keyMap.keys()) {
    if (!extractedNumSet.has(keyNum)) unalignedKeyNumbers.push(keyNum);
  }

  return {
    extracted,
    missingQuestionNumbers,
    unalignedKeyNumbers,
    malformedCount,
  };
}

/**
 * Part 15.3: Strict Zero-Hallucination Exact Fallback Message
 */
export const UNVERIFIED_SOURCE_FALLBACK_MESSAGE =
  'This information could not be verified from the currently approved MTS academic sources. Please contact MTS academic administration.';

/**
 * Part 7 & Part 14: Structured CSV Question Bank Parser (never invents missing options or keys)
 */
function parseCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvQuestionsText(csvText: string): {
  extracted: ExtractedMcqDraft[];
  malformedCount: number;
} {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { extracted: [], malformedCount: 0 };

  const headerCells = parseCsvRow(lines[0]).map((c) => c.toLowerCase());
  const looksLikeHeader =
    headerCells.some((h) => h.includes('question') || h.includes('stem')) &&
    headerCells.some((h) => h.includes('option') || h === 'a');

  const dataLines = looksLikeHeader ? lines.slice(1) : lines;
  const extracted: ExtractedMcqDraft[] = [];
  let malformedCount = 0;

  dataLines.forEach((line, idx) => {
    const cols = parseCsvRow(line);
    if (cols.length < 2) return;
    const [stem = '', optA = '', optB = '', optC = '', optD = '', rawAns = '', exp = ''] = cols;
    const upperAns = rawAns.trim().toUpperCase();
    const correctOption = ['A', 'B', 'C', 'D'].includes(upperAns)
      ? (upperAns as 'A' | 'B' | 'C' | 'D')
      : null;
    const warnings: string[] = [];
    if (!stem) warnings.push('Missing question stem');
    if (!optA || !optB || !optC || !optD) {
      warnings.push('One or more options (A–D) are missing in CSV row (not fabricated)');
    }
    if (!correctOption) {
      warnings.push('Answer key missing or invalid (must be A, B, C, or D)');
    }
    if (warnings.length > 0) malformedCount += 1;
    extracted.push({
      questionNumber: idx + 1,
      questionText: stem,
      optionA: optA,
      optionB: optB,
      optionC: optC,
      optionD: optD,
      correctOption,
      explanation: exp,
      confidence: warnings.length === 0 ? 'HIGH' : 'NEEDS_REVIEW',
      warnings,
    });
  });

  return { extracted, malformedCount };
}

/**
 * Part 14 Method A: Validate manually authored MCQs before saving/publishing
 */
export function validateManualTestQuestions(
  items: Array<{
    questionText?: string;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
    correctOption?: string;
    explanation?: string;
  }>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(items) || items.length === 0) {
    return { valid: false, errors: ['At least one complete question is required for manual test creation.'] };
  }
  items.forEach((q, idx) => {
    const label = `Q${idx + 1}`;
    if (!q.questionText?.trim()) errors.push(`${label}: Question stem is required.`);
    if (!q.optionA?.trim() || !q.optionB?.trim() || !q.optionC?.trim() || !q.optionD?.trim()) {
      errors.push(`${label}: All four options (A, B, C, D) are required.`);
    }
    const ans = (q.correctOption || '').trim().toUpperCase();
    if (!['A', 'B', 'C', 'D'].includes(ans)) {
      errors.push(`${label}: Valid correct answer (A, B, C, or D) is required.`);
    }
  });
  return { valid: errors.length === 0, errors };
}

