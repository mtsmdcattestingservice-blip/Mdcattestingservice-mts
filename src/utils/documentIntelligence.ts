import crypto from 'node:crypto';
import {
  parseMcqsAndAnswerKey,
  parseCsvQuestionsText,
  type ExtractedMcqDraft,
} from './platformGovernance.ts';
import type { SubjectId } from '../types/mts.ts';

export type IntelligentDocumentType =
  | 'FLP'
  | 'STANDARD_TEST'
  | 'CHAPTER_TEST'
  | 'SUBJECT_TEST'
  | 'CUSTOM_TEST_SOURCE'
  | 'QUESTION_BANK'
  | 'NOTES'
  | 'STUDY_BOOK'
  | 'PAST_PAPER'
  | 'ANSWER_KEY'
  | 'ANSWER_EXPLANATION'
  | 'MIXED_DOCUMENT';

export type ConfidenceBand = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ChapterTaxonomyEntry {
  chapterId: string;
  subjectId: SubjectId;
  subjectName: string;
  classLevel: 'Class 11' | 'Class 12' | 'Combined';
  chapterNumber: number;
  chapterTitle: string;
  keywords: string[];
}

export interface NotesInventorySection {
  index: number;
  heading: string;
  subheadings: string[];
  bodyExcerpt: string;
  wordCount: number;
  hasDefinitions: boolean;
  hasMechanism: boolean;
  hasTable: boolean;
  hasDiagramCue: boolean;
  hasExamTrap: boolean;
}

export interface NotesCompletenessReport {
  sourceSectionsCount: number;
  capturedSectionsCount: number;
  coveragePct: number;
  missingSections: string[];
  distinctAcademicPoints: number;
  definitionsDetected: number;
  tablesDetected: number;
  diagramsDetected: number;
  examTrapsDetected: number;
  sections: NotesInventorySection[];
}

export interface MergedMcqPreviewItem extends ExtractedMcqDraft {
  explanationFound: boolean;
  duplicateStatus: 'UNIQUE' | 'EXACT_DUPLICATE' | 'NEAR_DUPLICATE';
  duplicateOfId?: string;
  sourceExcerpt: string;
  chapterTitleProposed?: string;
  topicProposed?: string;
  validationStatus: 'VALID' | 'NEEDS_REVIEW' | 'INVALID';
}

export interface DocumentAnalysisReport {
  analysisId: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  sha256Checksum: string;
  estimatedPages: number;
  detectedType: IntelligentDocumentType;
  detectedTypeConfidence: ConfidenceBand;
  detectedTypeScorePct: number;
  detectedSubjectId: SubjectId | 'mixed';
  detectedSubjectName: string;
  detectedClassLevel: 'Class 11' | 'Class 12' | 'Combined';
  detectedChapterId: string | null;
  detectedChapterTitle: string;
  mappingConfidence: ConfidenceBand;
  mappingStatus: 'AUTO_MAPPED' | 'MAPPING_REQUIRES_REVIEW';
  proposedDestination: string;
  detectedTopics: string[];
  mcqCount: number;
  validMcqCount: number;
  answerCount: number;
  explanationCount: number;
  missingAnswerCount: number;
  missingExplanationCount: number;
  missingOptionCount: number;
  diagramCount: number;
  tableCount: number;
  extractionConfidence: ConfidenceBand;
  extractionWarnings: string[];
  duplicateMcqCount: number;
  exactDuplicateMcqCount: number;
  nearDuplicateMcqCount: number;
  possibleDuplicateDocument: {
    detected: boolean;
    existingUploadId?: string;
    existingTitle?: string;
    existingVersion?: number;
  };
  recommendedAction: string;
  status: 'READY_FOR_REVIEW' | 'REQUIRES_MANUAL_VERIFICATION' | 'BLOCKED_MISSING_DATA';
  extractedQuestions: MergedMcqPreviewItem[];
  notesInventory: NotesCompletenessReport | null;
  analyzedAt: string;
}

/**
 * Section 5 exact chapter coverage formatter:
 * - < 500 -> "150 / 500", "287 / 500"
 * - === 500 -> "500 / 500"
 * - > 500 -> "720 verified"
 */
export function formatChapterCoverageLabel(verifiedCount: number, target = 500): string {
  const safe = Math.max(0, Math.floor(Number(verifiedCount) || 0));
  if (safe > target) {
    return `${safe.toLocaleString()} verified`;
  }
  return `${safe.toLocaleString()} / ${target.toLocaleString()}`;
}

export function computeContentSha256(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function normalizeTextForDuplicate(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenJaccard(a: string, b: string): number {
  const setA = new Set(a.split(' ').filter((w) => w.length > 2));
  const setB = new Set(b.split(' ').filter((w) => w.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const t of setA) {
    if (setB.has(t)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function parseSeparateExplanationsMap(rawExplanationText: string): Record<number, string> {
  const map: Record<number, string> = {};
  if (!rawExplanationText || !rawExplanationText.trim()) return map;
  const normalized = rawExplanationText.replace(/\r\n/g, '\n');
  const blocks = normalized
    .split(/(?=(?:^|\n)\s*(?:Q\.?|Question)?\s*\d+\s*[\.\)\:\-]\s*)/i)
    .map((b) => b.trim())
    .filter(Boolean);

  for (const block of blocks) {
    const m = block.match(/^(?:Q\.?|Question)?\s*(\d+)\s*[\.\)\:\-]\s*([\s\S]+)$/i);
    if (!m) continue;
    const qNum = Number(m[1]);
    const body = m[2].replace(/^(?:Explanation|Rationale|Reason|Solution)\s*[:\-]\s*/i, '').trim();
    if (qNum > 0 && body.length > 4) {
      map[qNum] = body;
    }
  }
  return map;
}

export function detectSubjectAndChapter(
  fileName: string,
  textSample: string,
  chapters: ChapterTaxonomyEntry[]
): {
  subjectId: SubjectId | 'mixed';
  subjectName: string;
  classLevel: 'Class 11' | 'Class 12' | 'Combined';
  chapterId: string | null;
  chapterTitle: string;
  mappingConfidence: ConfidenceBand;
  mappingStatus: 'AUTO_MAPPED' | 'MAPPING_REQUIRES_REVIEW';
} {
  const normalizedFileName = fileName.replace(/[_\-]+/g, ' ');
  const combined = `${normalizedFileName} ${textSample.slice(0, 6000)}`.toLowerCase();

  const subjectScores: Record<SubjectId, number> = {
    biology: 0,
    chemistry: 0,
    physics: 0,
    english: 0,
    'logical-reasoning': 0,
  };

  const subjectLexicon: Record<SubjectId, string[]> = {
    biology: [
      'biology', 'enzyme', 'cell', 'mitochondria', 'atp', 'dna', 'rna', 'respiration',
      'alveoli', 'nephron', 'cardiac', 'circulation', 'homeostasis', 'genetics', 'virus',
      'bacteria', 'kingdom', 'nervous', 'synapse', 'hormone', 'endocrine', 'immunity', 'pcr',
    ],
    chemistry: [
      'chemistry', 'mole', 'stoichiometry', 'orbital', 'enthalpy', 'equilibrium', 'buffer',
      'electrochemistry', 'alkane', 'alkene', 'benzene', 'aldehyde', 'ketone', 'carboxylic',
      'macromolecule', 'transition element', 'periodic table', 'hybridization', 'molarity',
    ],
    physics: [
      'physics', 'kinematics', 'projectile', 'newton', 'momentum', 'torque', 'thermodynamics',
      'electrostatics', 'capacitor', 'ohm', 'kirchhoff', 'magnetic', 'faraday', 'lenz',
      'alternating current', 'photons', 'photoelectric', 'nuclear', 'half-life', 'wavelength',
    ],
    english: [
      'english', 'grammar', 'synonym', 'antonym', 'subject-verb', 'preposition', 'clause',
      'tense', 'narration', 'passive voice', 'comprehension', 'vocabulary', 'sentence correction',
    ],
    'logical-reasoning': [
      'logical reasoning', 'syllogism', 'critical thinking', 'cause and effect',
      'course of action', 'letter and symbol', 'logical deduction', 'assumption', 'inference',
    ],
  };

  for (const [subj, words] of Object.entries(subjectLexicon) as [SubjectId, string[]][]) {
    for (const w of words) {
      if (combined.includes(w)) {
        subjectScores[subj] += fileName.toLowerCase().includes(w) ? 4 : 1;
      }
    }
  }

  const rankedSubjects = (Object.entries(subjectScores) as [SubjectId, number][]).sort((a, b) => b[1] - a[1]);
  const topSubj = rankedSubjects[0];
  const secondSubj = rankedSubjects[1];

  const isMultiSubjectFlp =
    /\b(flp|full[\s\-]*length|mock[\s\-]*paper|grand[\s\-]*test|mdcat\s*20\d\d)\b/i.test(combined) &&
    topSubj[1] > 0 &&
    secondSubj[1] >= 2;

  const subjectNames: Record<SubjectId | 'mixed', string> = {
    biology: 'Biology',
    chemistry: 'Chemistry',
    physics: 'Physics',
    english: 'English',
    'logical-reasoning': 'Logical Reasoning',
    mixed: 'Multi-Subject MDCAT',
  };

  const detectedSubjectId: SubjectId | 'mixed' = isMultiSubjectFlp
    ? 'mixed'
    : topSubj[1] > 0
      ? topSubj[0]
      : 'mixed';

  // Detect Class 11 / 12
  let detectedClassLevel: 'Class 11' | 'Class 12' | 'Combined' = 'Combined';
  if (/\b(class\s*11|1st\s*year|part[\s\-]*i\b|xi\b|fsc\s*1)/i.test(combined)) {
    detectedClassLevel = 'Class 11';
  } else if (/\b(class\s*12|2nd\s*year|part[\s\-]*ii\b|xii\b|fsc\s*2)/i.test(combined)) {
    detectedClassLevel = 'Class 12';
  }

  // Chapter match against official taxonomy
  let bestChapter: ChapterTaxonomyEntry | null = null;
  let bestChapterScore = 0;

  const candidateChapters =
    detectedSubjectId === 'mixed'
      ? chapters
      : chapters.filter((c) => c.subjectId === detectedSubjectId);

  for (const ch of candidateChapters) {
    let score = 0;
    const chLower = ch.chapterTitle.toLowerCase();
    const fnLower = normalizedFileName.toLowerCase();
    if (fnLower.includes(chLower)) score += 10;
    else if (combined.includes(chLower)) score += 6;

    const chNumMatch = normalizedFileName.match(/(?:ch|chapter)\s*(\d{1,2})\b/i);
    if (chNumMatch && Number(chNumMatch[1]) === ch.chapterNumber && detectedSubjectId === ch.subjectId) {
      score += 5;
    }

    for (const kw of ch.keywords) {
      if (kw.length > 3 && combined.includes(kw.toLowerCase())) {
        score += 2;
      }
    }
    if (score > bestChapterScore) {
      bestChapterScore = score;
      bestChapter = ch;
    }
  }

  if (bestChapter && bestChapterScore >= 6) {
    return {
      subjectId: bestChapter.subjectId,
      subjectName: bestChapter.subjectName,
      classLevel: detectedClassLevel === 'Combined' ? bestChapter.classLevel : detectedClassLevel,
      chapterId: bestChapter.chapterId,
      chapterTitle: bestChapter.chapterTitle,
      mappingConfidence: bestChapterScore >= 10 ? 'HIGH' : 'MEDIUM',
      mappingStatus: 'AUTO_MAPPED',
    };
  }

  if (isMultiSubjectFlp) {
    return {
      subjectId: 'mixed',
      subjectName: 'Multi-Subject MDCAT',
      classLevel: 'Combined',
      chapterId: null,
      chapterTitle: 'Full PM&DC MDCAT Syllabus',
      mappingConfidence: 'HIGH',
      mappingStatus: 'AUTO_MAPPED',
    };
  }

  return {
    subjectId: detectedSubjectId,
    subjectName: subjectNames[detectedSubjectId],
    classLevel: detectedClassLevel,
    chapterId: bestChapter?.chapterId || null,
    chapterTitle: bestChapter ? bestChapter.chapterTitle : 'Unmapped — Select Chapter',
    mappingConfidence: 'LOW',
    mappingStatus: 'MAPPING_REQUIRES_REVIEW',
  };
}

export function extractNotesSourceInventory(rawText: string): NotesCompletenessReport {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const lines = normalized.split('\n').map((l) => l.trim());
  const sections: NotesInventorySection[] = [];

  let currentHeading = 'Introduction & Core Overview';
  let currentSubheadings: string[] = [];
  let currentBody: string[] = [];

  const flush = () => {
    const bodyText = currentBody.join(' ').trim();
    if (!bodyText && currentSubheadings.length === 0) return;
    const lower = `${currentHeading} ${bodyText}`.toLowerCase();
    sections.push({
      index: sections.length + 1,
      heading: currentHeading,
      subheadings: [...currentSubheadings],
      bodyExcerpt: bodyText.slice(0, 260),
      wordCount: bodyText.split(/\s+/).filter(Boolean).length,
      hasDefinitions: /\b(is defined as|refers to|means|definition|is a biological|is the process)\b/i.test(lower),
      hasMechanism: /\b(mechanism|pathway|cycle|step|stage|process|cascade|reaction)\b/i.test(lower),
      hasTable: /(\|.+\|)|\b(table|comparison|vs\.?|versus|difference between)\b/i.test(lower),
      hasDiagramCue: /\b(fig\.?|figure|diagram|flowchart|illustration|schematic|cross-section)\b/i.test(lower),
      hasExamTrap: /\b(exception|trap|note:|important|remember|however|unlike|high-yield|mdcat)\b/i.test(lower),
    });
  };

  for (const line of lines) {
    if (!line) continue;
    const isMajorHeading =
      /^#{1,3}\s+/.test(line) ||
      /^(?:\d+(?:\.\d+)?[\.\)]\s+[A-Z][^\n]{3,90})$/.test(line) ||
      (/^[A-Z][A-Z0-9\s,&:\-\/]{4,80}$/.test(line) && !/[.!?]$/.test(line));

    if (isMajorHeading) {
      flush();
      currentHeading = line.replace(/^#{1,3}\s+/, '').trim();
      currentSubheadings = [];
      currentBody = [];
    } else if (/^(?:[-•*]\s+)?[A-Z][A-Za-z0-9\s\-]{2,55}:\s+/.test(line)) {
      const sub = line.split(':')[0].replace(/^[-•*]\s+/, '').trim();
      if (sub.length > 2 && !currentSubheadings.includes(sub)) {
        currentSubheadings.push(sub);
      }
      currentBody.push(line);
    } else {
      currentBody.push(line);
    }
  }
  flush();

  // Count distinct factual sentences/points without inventing any filler
  const rawPoints = normalized
    .split(/(?:[\n]+|(?<=[\.\!\?])\s+)/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25);
  const distinctPoints = new Set(rawPoints.map((p) => normalizeTextForDuplicate(p))).size;

  const capturedSectionsCount = sections.filter((s) => s.wordCount >= 5 || s.subheadings.length > 0).length;
  const sourceSectionsCount = Math.max(sections.length, capturedSectionsCount);
  const missingSections = sections
    .filter((s) => s.wordCount < 5 && s.subheadings.length === 0)
    .map((s) => s.heading);

  return {
    sourceSectionsCount,
    capturedSectionsCount,
    coveragePct: sourceSectionsCount > 0 ? Number(((capturedSectionsCount / sourceSectionsCount) * 100).toFixed(1)) : 0,
    missingSections,
    distinctAcademicPoints: distinctPoints,
    definitionsDetected: sections.filter((s) => s.hasDefinitions).length,
    tablesDetected: sections.filter((s) => s.hasTable).length,
    diagramsDetected: sections.filter((s) => s.hasDiagramCue).length,
    examTrapsDetected: sections.filter((s) => s.hasExamTrap).length,
    sections,
  };
}

export function analyzeAcademicDocument(params: {
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  rawText: string;
  separateAnswerKeyText?: string;
  separateExplanationText?: string;
  pageCountOverride?: number;
  chapters: ChapterTaxonomyEntry[];
  existingQuestions: Array<{ id: string; questionText: string }>;
  existingUploads: Array<{ id: string; title: string; sha256Checksum?: string; version?: number }>;
}): DocumentAnalysisReport {
  const {
    fileName,
    fileType,
    fileSizeBytes,
    rawText,
    separateAnswerKeyText = '',
    separateExplanationText = '',
    pageCountOverride,
    chapters,
    existingQuestions,
    existingUploads,
  } = params;

  const trimmed = String(rawText || '').trim();
  const checksum = computeContentSha256(`${trimmed}::${separateAnswerKeyText}::${separateExplanationText}`);

  const duplicateUpload = existingUploads.find((u) => u.sha256Checksum && u.sha256Checksum === checksum);
  const estimatedPages =
    pageCountOverride && pageCountOverride > 0
      ? pageCountOverride
      : Math.max(1, Math.ceil(trimmed.length / 2400));

  // Extract MCQs (CSV auto-detect vs structured text)
  const isCsv =
    fileName.toLowerCase().endsWith('.csv') ||
    (trimmed.includes(',') && /^question/i.test(trimmed.split('\n')[0] || ''));

  const parsedMcqs = isCsv
    ? parseCsvQuestionsText(trimmed)
    : parseMcqsAndAnswerKey(trimmed, separateAnswerKeyText);

  const separateExplMap = parseSeparateExplanationsMap(separateExplanationText);

  // Build normalized lookup for existing QBank duplicate detection
  const existingNormMap = new Map<string, string>();
  const existingSample: Array<{ id: string; norm: string }> = [];
  for (const eq of existingQuestions) {
    const n = normalizeTextForDuplicate(eq.questionText);
    if (n.length > 10) {
      existingNormMap.set(n, eq.id);
      if (existingSample.length < 4000) {
        existingSample.push({ id: eq.id, norm: n });
      }
    }
  }

  const seenInDoc = new Set<string>();
  let exactDupCount = 0;
  let nearDupCount = 0;
  let missingOptionCount = 0;
  let missingExplCount = 0;

  const subjectMapping = detectSubjectAndChapter(fileName, trimmed, chapters);

  const mergedQuestions: MergedMcqPreviewItem[] = parsedMcqs.extracted.map((q) => {
    const mergedExpl = (q.explanation || separateExplMap[q.questionNumber] || '').trim();
    const explanationFound = mergedExpl.length > 0;
    if (!explanationFound) missingExplCount += 1;

    const hasAll4 = Boolean(q.optionA && q.optionB && q.optionC && q.optionD);
    if (!hasAll4) missingOptionCount += 1;

    const normStem = normalizeTextForDuplicate(q.questionText);
    let duplicateStatus: 'UNIQUE' | 'EXACT_DUPLICATE' | 'NEAR_DUPLICATE' = 'UNIQUE';
    let duplicateOfId: string | undefined;

    if (existingNormMap.has(normStem)) {
      duplicateStatus = 'EXACT_DUPLICATE';
      duplicateOfId = existingNormMap.get(normStem);
      exactDupCount += 1;
    } else if (seenInDoc.has(normStem)) {
      duplicateStatus = 'EXACT_DUPLICATE';
      duplicateOfId = 'INTERNAL_DUPLICATE';
      exactDupCount += 1;
    } else if (normStem.length > 20) {
      for (const sample of existingSample) {
        if (Math.abs(sample.norm.length - normStem.length) > 45) continue;
        if (tokenJaccard(normStem, sample.norm) >= 0.82) {
          duplicateStatus = 'NEAR_DUPLICATE';
          duplicateOfId = sample.id;
          nearDupCount += 1;
          break;
        }
      }
    }
    seenInDoc.add(normStem);

    const validationStatus: 'VALID' | 'NEEDS_REVIEW' | 'INVALID' =
      !q.questionText || !hasAll4
        ? 'INVALID'
        : !q.correctOption || duplicateStatus !== 'UNIQUE' || !explanationFound
          ? 'NEEDS_REVIEW'
          : 'VALID';

    return {
      ...q,
      explanation: mergedExpl,
      explanationFound,
      duplicateStatus,
      duplicateOfId,
      sourceExcerpt: `Q${q.questionNumber}. ${q.questionText}\nA) ${q.optionA || '[MISSING]'} | B) ${q.optionB || '[MISSING]'} | C) ${q.optionC || '[MISSING]'} | D) ${q.optionD || '[MISSING]'}`,
      chapterTitleProposed: subjectMapping.chapterTitle,
      topicProposed: subjectMapping.chapterTitle,
      validationStatus,
    };
  });

  // Detect document type intelligently (normalize underscores/hyphens so filenames like MTS_Grand_FLP_01.pdf match cleanly)
  const lowerAll = `${fileName.replace(/[_\-]+/g, ' ')}\n${trimmed.slice(0, 5000)}`.toLowerCase();
  const mcqCount = mergedQuestions.length;
  const answerOnlyLines = trimmed
    .split('\n')
    .filter((l) => /^\s*(?:Q\.?)?\s*\d+\s*[\.\)\:\-\s]+\s*[A-D]\s*$/i.test(l.trim())).length;

  const hasNotesNarrative = trimmed.length > 600 && mcqCount < 5 && answerOnlyLines < 5;
  const isFlpSignal = /\b(flp|full[\s\-]*length|grand[\s\-]*test|mock[\s\-]*paper|180\s*mcqs)\b/i.test(lowerAll) || mcqCount >= 150;
  const isPastPaperSignal = /\b(past[\s\-]*paper|uhs|nums|etea|duhs|lumhs|szabmu|pmc|mdcat\s*20(1\d|2[0-6]))\b/i.test(lowerAll);
  const isNotesSignal = /\b(notes|revision|summary|guide|handbook|chapter\s*\d+.*notes)\b/i.test(lowerAll) || hasNotesNarrative;
  const isStudyBookSignal = estimatedPages >= 40 && /\b(book|coursebook|textbook|edition|table of contents)\b/i.test(lowerAll);

  let detectedType: IntelligentDocumentType = 'MIXED_DOCUMENT';
  let detectedTypeScorePct = 78;

  if (answerOnlyLines >= 5 && mcqCount === 0 && Object.keys(parseSeparateExplanationsMap(trimmed)).length === 0) {
    detectedType = 'ANSWER_KEY';
    detectedTypeScorePct = 96;
  } else if (mcqCount === 0 && Object.keys(parseSeparateExplanationsMap(trimmed)).length >= 5) {
    detectedType = 'ANSWER_EXPLANATION';
    detectedTypeScorePct = 92;
  } else if (isFlpSignal && mcqCount >= 5) {
    detectedType = 'FLP';
    detectedTypeScorePct = mcqCount >= 100 ? 97 : 91;
  } else if (isPastPaperSignal && mcqCount >= 3) {
    detectedType = 'PAST_PAPER';
    detectedTypeScorePct = 94;
  } else if (mcqCount >= 5 && subjectMapping.chapterId && /\b(chapter[\s\-]*test|ch\s*\d+.*test)\b/i.test(lowerAll)) {
    detectedType = 'CHAPTER_TEST';
    detectedTypeScorePct = 93;
  } else if (mcqCount >= 5 && /\b(subject[\s\-]*test)\b/i.test(lowerAll)) {
    detectedType = 'SUBJECT_TEST';
    detectedTypeScorePct = 91;
  } else if (mcqCount >= 5 && /\b(qbank|question[\s\-]*bank|mcqs?)\b/i.test(lowerAll)) {
    detectedType = 'QUESTION_BANK';
    detectedTypeScorePct = 95;
  } else if (mcqCount >= 5) {
    detectedType = 'STANDARD_TEST';
    detectedTypeScorePct = 88;
  } else if (isStudyBookSignal) {
    detectedType = 'STUDY_BOOK';
    detectedTypeScorePct = 93;
  } else if (isNotesSignal) {
    detectedType = 'NOTES';
    detectedTypeScorePct = 94;
  } else {
    detectedType = 'MIXED_DOCUMENT';
    detectedTypeScorePct = 70;
  }

  const detectedTypeConfidence: ConfidenceBand =
    detectedTypeScorePct >= 90 ? 'HIGH' : detectedTypeScorePct >= 78 ? 'MEDIUM' : 'LOW';

  const notesInventory =
    detectedType === 'NOTES' || detectedType === 'STUDY_BOOK' || (detectedType === 'MIXED_DOCUMENT' && trimmed.length > 250)
      ? extractNotesSourceInventory(trimmed)
      : null;

  const destinationMap: Record<IntelligentDocumentType, string> = {
    FLP: 'Online → FLPs',
    STANDARD_TEST: 'Online → Mock & Standard Tests',
    CHAPTER_TEST: `Online → Chapter Tests → ${subjectMapping.subjectName} → ${subjectMapping.chapterTitle}`,
    SUBJECT_TEST: `Online → Subject Tests → ${subjectMapping.subjectName}`,
    CUSTOM_TEST_SOURCE: `QBank & Custom Test Pool → ${subjectMapping.subjectName} → ${subjectMapping.chapterTitle}`,
    QUESTION_BANK: `MCQ Bank → ${subjectMapping.subjectName} → ${subjectMapping.chapterTitle}`,
    NOTES: `Notes → ${subjectMapping.subjectName} → ${subjectMapping.chapterTitle}`,
    STUDY_BOOK: `MTS Digital Book & Notes → ${subjectMapping.subjectName}`,
    PAST_PAPER: `Past Papers → ${subjectMapping.subjectName}`,
    ANSWER_KEY: 'Attach to Question Paper in FLP / Test Merger',
    ANSWER_EXPLANATION: 'Attach to Question Paper in FLP / Test Merger',
    MIXED_DOCUMENT: `Review & Assign Destination (${subjectMapping.subjectName})`,
  };

  const warnings: string[] = [];
  if (parsedMcqs.malformedCount > 0) {
    warnings.push(`${parsedMcqs.malformedCount} extracted MCQ(s) require manual option or answer-key review.`);
  }
  if (
    'unalignedKeyNumbers' in parsedMcqs &&
    Array.isArray(parsedMcqs.unalignedKeyNumbers) &&
    parsedMcqs.unalignedKeyNumbers.length > 0
  ) {
    warnings.push(
      `Unaligned separate answer key number(s): ${(parsedMcqs.unalignedKeyNumbers as number[]).slice(0, 12).join(', ')}.`
    );
  }
  if (trimmed.length < 30) {
    warnings.push('Extracted text is empty or scanned/image-only. Run OCR or upload selectable text before approving.');
  }
  if (subjectMapping.mappingStatus === 'MAPPING_REQUIRES_REVIEW') {
    warnings.push('MAPPING REQUIRES REVIEW: Subject or chapter confidence is low; verify taxonomy assignment before approval.');
  }
  if (missingExplCount > 0 && mcqCount > 0) {
    warnings.push(`${missingExplCount} extracted MCQ(s) flagged EXPLANATION NOT FOUND (never fabricated).`);
  }
  if (exactDupCount > 0 || nearDupCount > 0) {
    warnings.push(
      `Duplicate detector flagged ${exactDupCount} exact and ${nearDupCount} near-duplicate MCQ(s) for admin review.`
    );
  }
  if (duplicateUpload) {
    warnings.push(
      `POSSIBLE DUPLICATE DOCUMENT: Identical checksum matches "${duplicateUpload.title}" (v${duplicateUpload.version || 1}).`
    );
  }

  const validMcqCount = mergedQuestions.filter((q) => q.optionA && q.optionB && q.optionC && q.optionD && q.correctOption).length;
  const answerCount = mergedQuestions.filter((q) => Boolean(q.correctOption)).length + (mcqCount === 0 ? answerOnlyLines : 0);
  const explanationCount = mergedQuestions.filter((q) => q.explanationFound).length;

  const extractionConfidence: ConfidenceBand =
    trimmed.length < 30
      ? 'LOW'
      : mcqCount > 0
        ? validMcqCount === mcqCount && missingOptionCount === 0
          ? 'HIGH'
          : validMcqCount >= mcqCount * 0.7
            ? 'MEDIUM'
            : 'LOW'
        : notesInventory && notesInventory.capturedSectionsCount > 0
          ? 'HIGH'
          : 'MEDIUM';

  const status: DocumentAnalysisReport['status'] =
    trimmed.length < 30 || (mcqCount > 0 && validMcqCount === 0)
      ? 'BLOCKED_MISSING_DATA'
      : extractionConfidence === 'HIGH' && subjectMapping.mappingStatus === 'AUTO_MAPPED'
        ? 'READY_FOR_REVIEW'
        : 'REQUIRES_MANUAL_VERIFICATION';

  const detectedTopics = notesInventory
    ? notesInventory.sections.slice(0, 8).map((s) => s.heading)
    : subjectMapping.chapterId
      ? [subjectMapping.chapterTitle]
      : [];

  return {
    analysisId: `anl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    fileName,
    fileType,
    fileSizeBytes,
    sha256Checksum: checksum,
    estimatedPages,
    detectedType,
    detectedTypeConfidence,
    detectedTypeScorePct,
    detectedSubjectId: subjectMapping.subjectId,
    detectedSubjectName: subjectMapping.subjectName,
    detectedClassLevel: subjectMapping.classLevel,
    detectedChapterId: subjectMapping.chapterId,
    detectedChapterTitle: subjectMapping.chapterTitle,
    mappingConfidence: subjectMapping.mappingConfidence,
    mappingStatus: subjectMapping.mappingStatus,
    proposedDestination: destinationMap[detectedType],
    detectedTopics,
    mcqCount,
    validMcqCount,
    answerCount,
    explanationCount,
    missingAnswerCount: mergedQuestions.filter((q) => !q.correctOption).length,
    missingExplanationCount: missingExplCount,
    missingOptionCount,
    diagramCount: notesInventory?.diagramsDetected ?? (trimmed.match(/\b(fig\.?|figure|diagram)\b/gi)?.length || 0),
    tableCount: notesInventory?.tablesDetected ?? (trimmed.match(/\b(table\s*\d+)\b/gi)?.length || 0),
    extractionConfidence,
    extractionWarnings: warnings,
    duplicateMcqCount: exactDupCount + nearDupCount,
    exactDuplicateMcqCount: exactDupCount,
    nearDuplicateMcqCount: nearDupCount,
    possibleDuplicateDocument: duplicateUpload
      ? {
          detected: true,
          existingUploadId: duplicateUpload.id,
          existingTitle: duplicateUpload.title,
          existingVersion: duplicateUpload.version || 1,
        }
      : { detected: false },
    recommendedAction:
      status === 'BLOCKED_MISSING_DATA'
        ? 'Upload separate Answer Key or selectable text PDF before approval.'
        : status === 'REQUIRES_MANUAL_VERIFICATION'
          ? 'Review flagged items, confirm chapter mapping, and correct extraction before approving.'
          : 'Inspect side-by-side preview and click Approve & Publish to destination.',
    status,
    extractedQuestions: mergedQuestions,
    notesInventory,
    analyzedAt: new Date().toISOString(),
  };
}
