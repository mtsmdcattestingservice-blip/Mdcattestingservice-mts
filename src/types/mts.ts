export type SubjectId = 'biology' | 'chemistry' | 'physics' | 'english' | 'logical-reasoning';

export type QuestionDifficulty = 'Easy' | 'Moderate' | 'Difficult';
export type QuestionSourceType = 'ORIGINAL_PDF' | 'PAST_PAPER' | 'MTS_BOOK' | 'MTS_ORIGINAL' | 'MTS_GENERATED';
export type AuthenticityStatus =
  | 'AUTHENTIC_VERIFIED'
  | 'AUTHENTIC_SUPPLIED'
  | 'COMPILATION_UNVERIFIED'
  | 'MTS_ORIGINAL'
  | 'VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'UNVERIFIED'
  | 'AI_GENERATED'
  | 'ADMIN_APPROVED';

export type QuestionTypeCategory =
  | 'Recall'
  | 'Conceptual'
  | 'Fact-Based'
  | 'Application'
  | 'Application-Based'
  | 'Analysis'
  | 'Numerical'
  | 'Diagram'
  | 'Diagram-Based'
  | 'Graph'
  | 'Data Interpretation'
  | 'Comparison'
  | 'Mechanism'
  | 'Statement-Based'
  | 'Exception-Based'
  | 'Scenario-Based'
  | 'Assertion-Reasoning'
  | 'Assertion / Reason'
  | 'experimental / Case-Based'
  | 'Cause-Effect'
  | 'Logical-Reasoning'
  | 'Logical Deduction'
  | 'Vocabulary-Comprehension'
  | 'Synonym / Vocabulary'
  | 'English-Grammar'
  | 'Grammar / Error Detection'
  | 'Integrated Concept';

export type AchievementCategory =
  | 'MBBS Selection'
  | 'BDS Selection'
  | 'Medical Admission'
  | 'ISSB Recommendation'
  | 'PAF Selection'
  | 'Other Verified Achievements';

export interface StudentAchievement {
  id: string;
  studentName: string;
  achievementTitle: string;
  category: AchievementCategory;
  categoryGroup: 'MEDICAL_ADMISSION' | 'CAREER_ACHIEVEMENT';
  description: string;
  imageUrl: string;
  originalSourceUrl?: string;
  facebookAnnouncementUrl?: string;
  achievementDate?: string;
  featured: boolean;
  displayOrder: number;
  publicationStatus: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
  permissionConfirmed: boolean;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SyllabusObjective {
  id: string;
  code: string;
  text: string;
}

export interface CurriculumLearningOutcome {
  id: string;
  code: string;
  subjectId: SubjectId;
  unitName: string;
  topicName: string;
  subtopicName: string;
  statement: string;
}

export interface CurriculumVersion {
  id: string;
  code: string;
  title: string;
  applicableExamYear: number;
  status: 'ACTIVE' | 'ARCHIVED' | 'DRAFT';
  officialReferences: { label: string; url: string }[];
  totalQuestions: number;
  durationMinutes: number;
  negativeMarking: boolean;
  subjectWeights: Record<SubjectId, { mcqs: number; weightPct: number }>;
  difficultyDistributionPct: Record<QuestionDifficulty, number>;
  learningOutcomes: CurriculumLearningOutcome[];
  verifiedAt: string;
  verifiedBy: string;
}

export interface BookTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface BookFlowchart {
  title: string;
  caption: string;
  steps: { label: string; detail: string }[];
}

export interface BoardFocusPoints {
  sindh: string[];
  punjab: string[];
  federal: string[];
}

export interface BookSection {
  id: string;
  subjectId: SubjectId;
  subjectName: string;
  chapterNumber: number;
  title: string;
  subtitle?: string;
  partLabel: string;
  sourcePageStart: number;
  sourcePageEnd: number;
  learningObjectives: string[];
  descriptiveNotes: {
    heading: string;
    content: string;
  }[];
  tables: BookTable[];
  flowcharts: BookFlowchart[];
  boardFocus: BoardFocusPoints;
  highYieldPoints: string[];
  commonTraps: string[];
  memoryLocks: string[];
  status: 'PUBLISHED' | 'DRAFT';
  updatedAt: string;
}

export interface CanonicalQuestion {
  id: string;
  subjectId: SubjectId;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  unitName?: string;
  topic: string;
  subtopic?: string;
  learningOutcomeCode?: string;
  curriculumVersion?: string;
  sourceType: QuestionSourceType;
  sourceDocument: string;
  sourcePage?: number;
  examYear?: number;
  examBody?: string;
  province?: string;
  authenticityStatus: AuthenticityStatus;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  correctAnswerText?: string;
  explanation: string;
  hint?: string;
  difficulty: QuestionDifficulty;
  cognitiveLevel: 'Remember' | 'Understand' | 'Apply' | 'Analyze';
  questionType: QuestionTypeCategory;
  contentHash: string;
  normalizedHash?: string;
  semanticFingerprint?: string;
  conceptFingerprint?: string;
  optionStructureFingerprint?: string;
  qualityScore?: number;
  version?: number;
  publicationStatus: 'PUBLISHED' | 'REVIEW_REQUIRED' | 'QUARANTINED' | 'STUDENT_SCOPED' | 'ARCHIVED';
  scopedStudentId?: string;
  sourceReferences?: string[];
  verificationStatus?: 'VERIFIED' | 'PENDING_REVIEW' | 'NEEDS_HUMAN_REVIEW' | 'ANSWER_NOT_VERIFIED';
  questionNumber?: number;
  chapterNumber?: number;
  subjectChapterIndex?: number;
  sourceId?: string;
  pdfPage?: number;
  explanationStatedKey?: 'A' | 'B' | 'C' | 'D';
  validationStatus?: 'PASS' | 'SOURCE_CONFLICT';
  sourceAnswer?: 'A' | 'B' | 'C' | 'D' | null;
  recoveredAnswer?: 'A' | 'B' | 'C' | 'D' | null;
  verifiedAnswer?: 'A' | 'B' | 'C' | 'D';
  duplicateGroupId?: string;
  learningObjectiveId?: string;
  conceptId?: string;
  repeatReason?: RepeatReason;
  createdAt: string;
}

export interface McqAnalysisReport {
  questionId: string;
  qualityScore: number;
  status: 'PASS' | 'NEEDS_HUMAN_REVIEW' | 'REJECTED';
  dimensions: {
    curriculumAlignment: number;
    answerCorrectness: number;
    scientificAccuracy: number;
    questionClarity: number;
    distractorQuality: number;
    difficultyAppropriateness: number;
    explanationQuality: number;
    originality: number;
  };
  flags: string[];
  duplicateRiskScore: number;
  nearestDuplicateId?: string;
}

export interface DuplicateMatchRecord {
  id: string;
  originalQuestionId: string;
  candidateQuestionId: string;
  similarityScore: number;
  reason: 'EXACT_HASH' | 'NORMALIZED_HASH' | 'SEMANTIC_OVERLAP' | 'OPTION_STRUCTURE_MATCH';
  reviewDecision: 'PENDING_REVIEW' | 'CONFIRMED_DUPLICATE' | 'APPROVED_DISTINCT';
  detectedAt: string;
}

export interface GenerationJob {
  id: string;
  jobCode: string;
  curriculumVersion: string;
  requestedTotal: number;
  targetBySubject: Record<SubjectId, { total: number; Easy: number; Moderate: number; Difficult: number }>;
  generatedCount: number;
  validatedCount: number;
  approvedCount: number;
  rejectedCount: number;
  underReviewCount: number;
  remainingCount: number;
  status: 'READY' | 'RUNNING' | 'PAUSED' | 'COMPLETED';
  lastCheckpointSubject: SubjectId;
  lastBatchAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LockedExamPaper {
  id: string;
  paperCode: string;
  version: number;
  title: string;
  paperType: string;
  curriculumVersion: string;
  totalQuestions: number;
  durationMinutes: number;
  negativeMarking: boolean;
  subjectDistribution: Record<SubjectId, number>;
  difficultyDistribution: Record<QuestionDifficulty, number>;
  questionIds: string[];
  validationChecks: { name: string; passed: boolean; detail: string }[];
  locked: boolean;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  createdBy: string;
  createdAt: string;
  publishedAt?: string;
}

export interface FlpPaper {
  id: string;
  paperNumber: number;
  title: string;
  description: string;
  difficultyLabel: QuestionDifficulty;
  examCycleYear: number;
  totalQuestions: number;
  durationMinutes: number;
  negativeMarking: boolean;
  subjectDistribution: Record<SubjectId, number>;
  difficultyDistribution: Record<QuestionDifficulty, number>;
  questionIds: string[];
  status: 'PUBLISHED' | 'READY' | 'REVIEW_REQUIRED' | 'DRAFT';
  publicationDate: string;
}

export interface StudentAccessIdHistoryItem {
  id: string;
  previousStatus: 'CREATED' | 'ALLOCATED' | 'ACTIVE' | 'DEACTIVATED' | 'SUSPENDED';
  newStatus: 'ALLOCATED' | 'ACTIVE' | 'DEACTIVATED' | 'SUSPENDED';
  changedBy: string;
  reason: string;
  timestamp: string;
}

export interface StudentDocumentRecord {
  id: string;
  fileName: string;
  category: 'ID_DOCUMENT' | 'PAYMENT_PROOF' | 'ACADEMIC_RECORD' | 'OTHER';
  uploadedAt: string;
  replacedAt?: string;
  version: number;
}

export interface StudentAccount {
  id: string;
  studentId: string;
  name: string;
  email: string;
  phone: string;
  profilePhoto: string;
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED' | 'PENDING' | 'EXPIRED';
  accessIdStatus?: 'ACTIVE' | 'DEACTIVATED' | 'SUSPENDED';
  subscriptionStatus: 'ACTIVE' | 'PENDING' | 'EXPIRED';
  documentUploadStatus?: 'NONE' | 'UPLOADED' | 'REPLACED' | 'VERIFIED';
  uploadedDocuments?: StudentDocumentRecord[];
  accessIdAllocatedAt?: string;
  accessIdAllocatedBy?: string;
  accessIdHistory?: StudentAccessIdHistoryItem[];
  adminNotes?: string;
  role?: 'STUDENT';
  planName: string;
  startDate: string;
  expiryDate: string;
  studyStreak: number;
  bookmarkedSectionIds: string[];
  completedSectionIds: string[];
  bookmarkedQuestionIds?: string[];
  bookmarkedChapters?: string[];
  bookmarkedTopics?: string[];
  customTestSlots?: SelfCustomTestSlotConfig[];
  createdAt: string;
  lastLoginAt: string;
}

export interface SubscriptionApplication {
  id: string;
  paymentReference?: string;
  applicantName: string;
  email: string;
  phone: string;
  desiredStudentId: string;
  planName: string;
  amountPkr: number;
  paymentMethod: 'JazzCash';
  recipientName: string;
  transactionId: string;
  screenshotDataUrl?: string;
  status: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
  whatsappNotificationStatus?: 'SENT' | 'QUEUED' | 'CONFIG_REQUIRED' | 'FAILED';
  whatsappNotificationDetail?: string;
  submittedAt: string;
  reviewedAt?: string;
  adminNote?: string;
  issuedStudentId?: string;
  issuedTempPassword?: string;
}

export interface WhatsAppNotificationJob {
  id: string;
  paymentId: string;
  subscriptionId?: string;
  studentName: string;
  studentId: string;
  phone: string;
  recipientPhone?: string;
  amountPkr: number;
  planName: string;
  transactionId: string;
  recipientAdminNumber: string;
  messagePreview: string;
  payloadSummary?: string;
  status: 'SENT' | 'CONFIG_REQUIRED' | 'NOTIFICATION_PENDING' | 'FAILED';
  statusDetail: string;
  errorDetail?: string;
  missingEnvKeys?: string[];
  createdAt: string;
}

export interface AdminImportJob {
  id: string;
  sourceTitle: string;
  title?: string;
  sourceType: 'PDF_UPLOAD' | 'DOCX_UPLOAD' | 'CSV_UPLOAD' | 'JSON_UPLOAD' | 'GOOGLE_DRIVE_LINK';
  sourceKind?: string;
  targetGlobalFolder?: string;
  fileNameOrUrl: string;
  subjectId: SubjectId;
  chapterTitle: string;
  status: 'COMPLETED_READY_FOR_REVIEW' | 'PUBLISHED' | 'REQUIRES_DRIVE_OAUTH' | 'FAILED';
  pagesProcessed: number;
  questionsDetected: number;
  extractedQuestionsCount?: number;
  duplicatesSkipped: number;
  notes?: string;
  draftQuestions: CanonicalQuestion[];
  createdAt: string;
}

export interface StudyTimetableItem {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  subjectId: SubjectId;
  subjectName: string;
  chapterTitle: string;
  topic: string;
  taskType:
    | 'Book Reading'
    | 'MCQ Practice'
    | 'Active Revision'
    | 'Flashcard Recall'
    | 'Full-Length Paper'
    | 'Rest & Consolidation';
  estimatedDurationMinutes: number;
  priority: 'HIGH' | 'MEDIUM' | 'STANDARD';
  status: 'PENDING' | 'COMPLETED' | 'SKIPPED' | 'RESCHEDULED' | 'PAUSED';
}

export interface StudyTimetablePlan {
  id: string;
  studentId: string;
  targetExam: string;
  examDate: string;
  dailyStudyHours: number;
  preferredStudyTime: string;
  weakSubjects: SubjectId[];
  weakChapters: string[];
  targetScore: number;
  items: StudyTimetableItem[];
  updatedAt: string;
}

export interface RevisionTaskItem {
  id: string;
  studentId?: string;
  source?:
    | 'MTS Book'
    | 'Chapter Notes'
    | 'Notes Lab'
    | 'Past Papers'
    | 'MTS QBank'
    | 'Mistake Notebook'
    | 'Flashcards';
  subjectId: SubjectId;
  subjectName: string;
  chapterTitle: string;
  topic: string;
  keyPoint?: string;
  whyItMatters?: string;
  quickRecallPrompt?: string;
  quickRecallAnswer?: string;
  relatedQuestionId?: string;
  revisionBucket?:
    | 'TODAY'
    | '3-DAY'
    | '7-DAY'
    | '14-DAY'
    | 'FINAL_CRASH'
    | 'THIS_WEEK'
    | 'UPCOMING'
    | 'OVERDUE'
    | 'WEAK_TOPICS'
    | 'BOOK_POINTS'
    | 'DEFINITIONS'
    | 'HIGH_YIELD_TABLES'
    | 'PAST_PAPER_POINTS';
  bucket?: 'TODAY' | '3-DAY' | '7-DAY' | '14-DAY' | 'FINAL_CRASH' | string;
  reason?: string;
  completed?: boolean;
  revisionDate?: string;
  masteryStatus?: 'DUE' | 'IN_PROGRESS' | 'MASTERED';
}

export interface QuestionAttempt {
  id: string;
  studentId: string;
  questionId: string;
  selectedOption: 'A' | 'B' | 'C' | 'D' | null;
  isCorrect: boolean;
  timeSpentSeconds: number;
  errorType?: 'Concept' | 'Memory' | 'Calculation' | 'Reading' | 'Distractor';
  sessionId: string;
  attemptedAt: string;
  resolvedInMistakeBook?: boolean;
}

export interface FlpAttemptResult {
  id: string;
  flpId: string;
  flpTitle: string;
  studentId: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  score: number;
  percentage: number;
  timeUsedSeconds: number;
  subjectBreakdown: Record<SubjectId, { total: number; correct: number; incorrect: number; unattempted: number }>;
  difficultyBreakdown: Record<QuestionDifficulty, { total: number; correct: number }>;
  completedAt: string;
}

export interface SourceAuditRecord {
  id: string;
  title: string;
  category: 'LOCAL_ASSET' | 'PRIMARY_DRIVE' | 'OFFICIAL_DRIVE';
  fileType: string;
  locationOrUrl: string;
  pagesOrItems: string;
  status: 'INDEXED' | 'SYNCED_METADATA' | 'REQUIRES_DRIVE_OAUTH';
  questionsExtracted: number;
  notesExtracted: number;
  rightsStatus: string;
  notes: string;
}

export type NoteColorTheme =
  | 'mts-navy'
  | 'biology-emerald'
  | 'chemistry-purple'
  | 'physics-amber'
  | 'english-blue'
  | 'logical-indigo'
  | 'clean-white'
  | 'dark-academic'
  | 'MTS Navy'
  | 'Biology Emerald'
  | 'Chemistry Purple'
  | 'Physics Amber'
  | 'English Blue'
  | 'Logical Indigo'
  | 'Clean White'
  | 'Dark Academic';

export interface GeneratedStudyNote {
  id: string;
  serialNumber?: string;
  studentId: string;
  subjectId: SubjectId;
  chapterTitle: string;
  topicTitle: string;
  subtopicTitle?: string;
  executiveSummary?: string;
  noteStyle: string;
  noteType?: string;
  pageLengthTarget?: string;
  colorTheme?: NoteColorTheme;
  language?: 'English' | 'Urdu' | 'Roman Urdu' | 'Dual Language';
  detailLevel?: 'Concise' | 'Simple' | 'Standard MDCAT' | 'Deep' | 'Deep Comprehensive' | 'Expert Teacher';
  learningObjectives: string[];
  coreConcepts: { heading: string; body: string }[];
  flowchart: { step: string; detail: string }[];
  comparisonTable: { headers: string[]; rows: string[][] };
  highYieldPoints: string[];
  commonTraps: string[];
  memoryLocks: string[];
  practiceMcqs: {
    question: string;
    options: { A: string; B: string; C: string; D: string };
    answer: 'A' | 'B' | 'C' | 'D';
    explanation: string;
  }[];
  practiceQuestions?: CanonicalQuestion[];
  sources: string[];
  verificationDate: string;
  createdAt: string;
}

export interface FlashcardItem {
  id: string;
  subjectId: SubjectId;
  chapterId?: string;
  chapterTitle: string;
  topic?: string;
  deckType?: string;
  difficulty?: QuestionDifficulty;
  source?: string;
  front?: string;
  back?: string;
  frontPrompt?: string;
  backAnswer?: string;
  memoryHook?: string;
  status: 'NEW' | 'KNOWN' | 'UNSURE' | 'NOT_KNOWN';
  bookmarked?: boolean;
  nextReviewDate?: string;
  lastReviewedAt?: string;
}

export interface WebsiteFaqItem {
  id: string;
  question: string;
  answer: string;
  published: boolean;
}

export interface ExamNoticeItem {
  id: string;
  title: string;
  noticeDate: string;
  sourceUrl?: string;
  summary: string;
  status: 'DRAFT' | 'PUBLISHED';
  reviewedBy?: string;
  publishedAt?: string;
}

export interface PlatformSettings {
  theme: 'mts-navy' | 'clean-light' | 'focus-dark';
  heroHeadline: string;
  heroSecondaryHeadline?: string;
  heroSubheadline: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  facebookPageUrl?: string;
  facebookAnnouncementUrl?: string;
  subscriptionPlanName: string;
  subscriptionPricePkr: number;
  subscriptionDurationDays: number;
  jazzCashRecipientName: string;
  jazzCashAccountNumber: string;
  whatsappSupport: string;
  primaryDriveUrl: string;
  officialReferenceDriveUrl: string;
  aiDefaultModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite' | 'gemini-4-argon';
  ttsModel: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts';
  enableWebFallback: boolean;
}

export interface AuditLogEntry {
  id: string;
  audit_id: string;
  timestamp: string;
  actor: string;
  actor_id: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  before_state?: string;
  after_state?: string;
  reason?: string;
  request_id: string;
  result: 'SUCCESS' | 'DENIED' | 'ERROR';
  detail: string;
  prev_hash: string;
  entry_hash: string;
}

export interface MasteryProgressSummary {
  completedBookSections: number;
  totalBookSections: number;
  bookCompletionPercentage: number;
  completedFlashcards: number;
  inProgressFlashcards: number;
  totalFlashcards: number;
  flashcardMasteryPercentage: number;
  overallMasteryPercentage: number;
  masteryTier: 'Foundation Building' | 'Developing Competence' | 'High-Yield Proficiency' | 'MDCAT Exam Ready';
}

export interface GlobalFolderItem {
  id: string;
  folderPath: string;
  subjectId: SubjectId;
  title: string;
  resourceType: 'BOOK_CHAPTER' | 'QUESTION_SET' | 'STUDY_NOTE' | 'FORMULA_SHEET' | 'FLOWCHART_PACK';
  visibility: 'PUBLIC' | 'STUDENTS_ONLY' | 'PREMIUM_ONLY' | 'ALL_ACTIVE_STUDENTS' | 'SELECTED_SUBJECT';
  itemCountLabel: string;
  itemCount?: number;
  publishedBy: string;
  publishedAt: string;
}

export interface GlobalAnnouncement {
  id: string;
  title: string;
  message: string;
  category: 'SYLLABUS_UPDATE' | 'NEW_FLP' | 'NEW_BOOK_CHAPTER' | 'EXAM_ALERT';
  priority?: string;
  publishedAt: string;
}

export interface BiomoleculeReport {
  id: string;
  queryType: 'protein' | 'compound';
  name: string;
  symbolOrFormula: string;
  accessionOrCid: string;
  organismOrClass: string;
  provenanceBadge: 'Experimentally determined' | 'Predicted by model' | 'Curated database';
  mdcatSyllabusLink: string;
  sequenceLengthOrWeight: string;
  sequencePreview?: string;
  functionSummary: string;
  plddtConfidenceScale?: {
    veryHighPct: number;
    confidentPct: number;
    lowPct: number;
    veryLowPct: number;
  };
  chemicalProperties?: {
    molecularWeight: string;
    xLogP: number;
    tpsa: number;
    hBondDonors: number;
    hBondAcceptors: number;
    lipinskiPass: boolean;
    smiles: string;
    structureImage2dUrl?: string;
  };
  features: { type: string; location: string; description: string }[];
  externalLinks: { label: string; url: string }[];
}

export type NotesProvenanceCategory =
  | 'Original Uploaded Notes'
  | 'Existing MTS Notes'
  | 'Newly Uploaded Notes'
  | 'MTS Enhanced Notes'
  | 'AI-Generated Supplementary Notes';

export interface SelfCustomTestAttemptSummary {
  sessionId: string;
  slotNumber: number;
  testName: string;
  score: number;
  requestedQuestionCount?: number;
  totalQuestions: number;
  attemptedCount?: number;
  percentage: number;
  accuracyPercentage?: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  timeUsedSeconds: number;
  completedAt: string;
  feedbackMode?: 'TUTOR' | 'EXAM';
  subjectBreakdown: Record<string, { total: number; correct: number; incorrect: number; unattempted: number }>;
  chapterBreakdown: Record<string, { total: number; correct: number; incorrect: number; unattempted: number }>;
  topicBreakdown?: Record<string, { total: number; correct: number; incorrect: number; unattempted: number }>;
  difficultyBreakdown?: Record<string, { total: number; correct: number; incorrect: number; unattempted: number }>;
  questionTypeBreakdown?: Record<string, { total: number; correct: number; incorrect: number; unattempted: number }>;
  questions: CanonicalQuestion[];
  answers: Record<string, 'A' | 'B' | 'C' | 'D'>;
}

export interface SelfCustomTestSlotConfig {
  slotNumber: number; // 1..10
  slotLabel: string; // "Self-Custom Test 01" .. "Self-Custom Test 10"
  customName: string;
  status: 'NOT_CONFIGURED' | 'CONFIGURED' | 'COMPLETED';
  subjectSelection: SubjectId | 'mixed';
  subjectIds: SubjectId[];
  chapterSelectionMode: 'ONE' | 'SINGLE' | 'MULTIPLE' | 'ALL' | 'CUSTOM';
  selectedChapters: string[];
  selectedTopics?: string[];
  questionCount: number;
  difficulty: QuestionDifficulty | 'Mixed';
  questionType:
    | 'Conceptual'
    | 'Fact-Based'
    | 'Application-Based'
    | 'Recall'
    | 'Definition'
    | 'Numerical'
    | 'Analytical'
    | 'Diagram-Based'
    | 'Graph-Based'
    | 'Comparison'
    | 'Scenario-Based'
    | 'Reasoning'
    | 'Logical Deduction'
    | 'Mixed';
  questionSource: 'ORIGINAL_PDF' | 'ADMIN_APPROVED' | 'AI_GENERATED' | 'PAST_PAPER' | 'MIXED' | 'ALL_SOURCES';
  freshnessRule?: 'ALL_VERIFIED' | 'PREFER_UNSEEN' | 'UNSEEN_ONLY';
  previousAttemptPreference?: 'INCLUDE_ALL' | 'EXCLUDE_CORRECT' | 'WRONG_ONLY';
  timedMode: 'TIMED' | 'UNTIMED' | 'CUSTOM_DURATION';
  durationMinutes: number;
  feedbackMode?: 'TUTOR' | 'EXAM';
  questionOrder: 'RANDOM' | 'FIXED';
  randomOptionOrder: boolean;
  eligiblePoolCount?: number;
  updatedAt: string;
  lastAttempt?: SelfCustomTestAttemptSummary;
}

export interface PdfChapterSummary {
  chapterNumber: number;
  subjectId: SubjectId;
  subjectName: string;
  subjectChapterIndex: number;
  chapterId: string;
  chapterTitle: string;
  expectedQuestions: number;
  importedQuestions: number;
  linkedAnswerKeys: number;
  linkedExplanations: number;
  conflictsCount: number;
  startPage: number;
  endPage: number;
  validationStatus: 'PASS' | 'FAIL';
}

export interface PdfConflictRecord {
  questionId: string;
  subjectName: string;
  chapterTitle: string;
  questionNumber: number;
  answerKeyOption: 'A' | 'B' | 'C' | 'D';
  explanationStatedOption: 'A' | 'B' | 'C' | 'D';
  pdfPage: number;
  resolutionStatus?: 'UNRESOLVED' | 'RESOLVED_KEEP_KEY' | 'RESOLVED_USE_EXPLANATION';
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface PdfIngestionReport {
  sourceId: string;
  sourceVersion: number;
  fileName: string;
  filePath: string;
  fileHash: string;
  totalPages: number;
  ingestionTimestamp: string;
  parserVersion: string;
  validationVersion: string;
  expectedChapters: number;
  importedChapters: number;
  expectedQuestions: number;
  importedQuestions: number;
  missingCount: number;
  duplicateCount: number;
  malformedCount: number;
  unlinkedAnswerKeys: number;
  unlinkedExplanations: number;
  conflictingRecordsCount: number;
  validationStatus: 'PASS' | 'FAIL';
  subjectBreakdown: Record<SubjectId, { chapters: number; questions: number }>;
  chapters: PdfChapterSummary[];
  conflicts: PdfConflictRecord[];
}

export interface SourceVersionSnapshot {
  versionId: string;
  sourceId: string;
  createdAt: string;
  createdBy: string;
  totalQuestions: number;
  totalChapters: number;
  fileHash: string;
  notes: string;
}

export type QuestionIssueReason =
  | 'Incorrect Answer'
  | 'Incorrect Explanation'
  | 'Wrong Subject'
  | 'Wrong Chapter'
  | 'Duplicate'
  | 'Missing Option'
  | 'Incomplete Question'
  | 'Ambiguous Wording'
  | 'Other'
  | 'Wrong answer'
  | 'Unclear question'
  | 'Wrong option'
  | 'Incorrect explanation'
  | 'Typo'
  | 'Technical problem';

export interface QuestionIssueReport {
  id: string;
  questionId: string;
  subjectName: string;
  chapterTitle: string;
  questionNumber?: number;
  sourceDocument?: string;
  selectedOption?: 'A' | 'B' | 'C' | 'D' | null;
  studentAttemptContext?: string;
  studentId: string;
  studentName: string;
  reason: QuestionIssueReason;
  comment: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
  adminResolutionNote?: string;
  reportedAt: string;
  resolvedAt?: string;
}

export interface UploadedNoteChapterRecord {
  id: string;
  sourceVersionId: string;
  sourceDocumentName: string;
  sourcePdfPath: string;
  provenanceCategory: NotesProvenanceCategory;
  subjectId: SubjectId;
  subjectName: string;
  chapterNumber: number;
  subjectChapterIndex: number;
  chapterId: string;
  chapterTitle: string;
  startPage: number;
  endPage: number;
  totalPagesInChapter: number;
  topics: string[];
  subtopics: string[];
  keyDefinitions: { term: string; definition: string }[];
  coreConcepts: string[];
  importantExamPoints: string[];
  tablesAndFormulas: string[];
  diagramsAndFlowcharts: ({ step: string; detail: string } | string)[];
  extractedTextExcerpts: { page: number; heading: string; excerpt: string }[];
  verificationStatus: 'VERIFIED_EXTRACTED';
  overlapHandlingStatus: 'ADDED_AS_ADDITIONAL_MATERIAL_WITHOUT_OVERWRITING';
  updatedAt: string;
}

export interface UploadedNotesRegistryPayload {
  sourceVersionId: string;
  sourceDocumentName: string;
  sourcePdfPath: string;
  fileHash: string;
  totalPages: number;
  totalChapters: number;
  provenanceCategory: NotesProvenanceCategory;
  preservationGuarantee: string;
  subjectBreakdown: Record<SubjectId, { chapters: number; pages: number }>;
  chapters: UploadedNoteChapterRecord[];
  ingestionTimestamp: string;
}

export type RepeatReason =
  | 'MISTAKE_REVIEW'
  | 'SPACED_REPETITION'
  | 'STUDENT_REQUESTED'
  | 'WEAK_AREA_REVIEW'
  | 'TEACHER_ASSIGNED'
  | 'INSUFFICIENT_ALTERNATIVES'
  | 'EXAM_REVISION';

export type ContentEntityType =
  | 'MCQ'
  | 'NOTE_SECTION'
  | 'REVISION_ITEM'
  | 'REVISION_CARD'
  | 'FLASHCARD'
  | 'DIFFICULT_TOPIC_LESSON'
  | 'GENERATED_PRACTICE';

export interface StudentContentExposureRecord {
  exposureId: string;
  studentId: string;
  contentId: string;
  contentType: ContentEntityType;
  subjectId: SubjectId;
  chapterId: string;
  module: string;
  sessionId: string;
  shownAt: string;
  answeredAt?: string;
  selectedAnswer?: 'A' | 'B' | 'C' | 'D' | null;
  correct?: boolean;
  exposureCount: number;
  lastSeenAt: string;
  repeatReason?: RepeatReason;
}

export interface ShortageReconciliationSummary {
  requestedCount: number;
  verifiedUniqueEligibleCount: number;
  unseenByStudentCount: number;
  reviewEligibleSeenCount: number;
  mtsGeneratedValidatedCount: number;
  shortageCount: number;
}

export type DocumentSerialPrefix =
  | 'MTS-NOTES'
  | 'MTS-MCQ'
  | 'MTS-TEST'
  | 'MTS-REPORT'
  | 'MTS-REVISION';

export interface LearningContextState {
  subjectId: SubjectId;
  chapterId?: string;
  chapterTitle: string;
  topic?: string;
  subtopic?: string;
  topicId?: string;
  subtopicId?: string;
  lastQuestionId?: string;
  lastNoteId?: string;
  lastTestId?: string;
  currentConversationId?: string;
}

export interface AdminBackupSnapshotRecord {
  id: string;
  snapshotId?: string;
  driveFolderId?: string;
  targetDriveFolderId: string;
  folderPath?: string;
  backupPath: string;
  files?: string[];
  createdAt: string;
  createdBy?: string;
  studentCount: number;
  attemptCount: number;
  noteCount: number;
  exposureCount: number;
  reportCount: number;
  sizeBytes: number;
  status: string;
  sha256Checksum?: string;
}

export interface ContentNoveltyAuditReport {
  totalCanonicalQuestions: number;
  uniqueContentHashes: number;
  exactDuplicateGroupsDetected: number;
  nearDuplicateGroupsDetected: number;
  quarantinedOrRejectedCount: number;
  missingSourceQuestionNumberCount: number;
  missingSourcePageCount: number;
  verifiedAnswerCount: number;
  recoveredAnswerCount: number;
  totalStudentExposureRecords: number;
  unintentionalRepeatViolations: number;
  perStudentExposureSummary: Array<{
    studentId: string;
    totalExposures: number;
    uniqueItemsSeen: number;
    intentionalRepeats: number;
  }>;
  adminGoogleDriveFolderId?: string;
  adminGoogleDriveFolderUrl?: string;
  uploadedNotesSourceFile?: string;
  uploadedNotesTotalPages?: number;
  uploadedNotesChapters?: number;
  totalSourceExpectedQuestions?: number;
  totalImportedCanonicalQuestions?: number;
  verifiedAnswerKeyCount?: number;
  verifiedExplanationCount?: number;
  exactHashCollisionCount?: number;
  intentionalRepeatExposures?: number;
}

export interface DifficultTopicLessonSection {
  id?: string;
  sectionNumber: number;
  stepNumber?: number;
  title: string;
  body: string;
  bulletPoints?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface DifficultTopicLessonResponse {
  id: string;
  lessonId?: string;
  studentId?: string;
  subjectId: SubjectId;
  subjectName?: string;
  chapterTitle: string;
  topic: string;
  topicTitle?: string;
  subtopic?: string;
  subtopicTitle?: string;
  language: 'English' | 'Urdu' | 'Roman Urdu';
  sections: DifficultTopicLessonSection[];
  practiceQuestions: CanonicalQuestion[];
  createdAt: string;
}

// ---------------------------------------------------------------------------
// MASTER PLATFORM UPGRADE — GOVERNANCE, ANALYTICS, INTEGRITY, TESTS & CMS
// ---------------------------------------------------------------------------

export type AnswerVisibilityMode = 'IMMEDIATE' | 'END_OF_TEST';

export type ManagedTestCategory =
  | 'FLP'
  | 'MOCK_TEST'
  | 'CHAPTER_TEST'
  | 'SUBJECT_TEST'
  | 'FULL_LENGTH'
  | 'ADMIN_UPLOADED'
  | 'CUSTOM_TEST'
  | 'PRACTICE_TEST';

export interface VisitorEventRecord {
  id: string;
  visitorHash: string;
  studentId?: string | null;
  isRegistered: boolean;
  pagePath: string;
  resourceTag?: string;
  userAgent?: string;
  timestamp: string;
}

export interface VisitorAnalyticsSummary {
  totalVisitors: number;
  uniqueVisitors: number;
  visitorsToday: number;
  visitorsLast7Days: number;
  visitorsLast30Days: number;
  visitorsThisMonth: number;
  registeredVisits: number;
  anonymousVisits: number;
  monthlyTrend: Array<{ month: string; visits: number; uniqueVisitors: number }>;
  mostVisitedPages: Array<{ pagePath: string; visits: number }>;
  mostAccessedResources: Array<{ resource: string; count: number }>;
}

export interface NoteActivityEvent {
  id: string;
  studentId: string;
  studentName?: string;
  documentId: string;
  serialNumber: string;
  subjectId: SubjectId;
  chapterTitle: string;
  fileName: string;
  action: 'VIEW' | 'DOWNLOAD';
  sessionRef?: string;
  timestamp: string;
}

export interface ExamIntegrityIncident {
  id: string;
  studentId: string;
  studentName?: string;
  testId: string;
  testTitle: string;
  attemptId: string;
  questionId?: string;
  eventType: 'COPY_ATTEMPT' | 'CUT_ATTEMPT' | 'CONTEXT_MENU' | 'PRINT_SHORTCUT';
  copyEventCount: number;
  warningLevel: 'WARNING_1' | 'WARNING_2' | 'FINAL_WARNING' | 'LOCKED';
  locked: boolean;
  unlockedBy?: string;
  unlockedAt?: string;
  unlockReason?: string;
  timestamp: string;
}

export interface ManagedOnlineTest {
  id: string;
  testCode: string;
  title: string;
  description: string;
  category: ManagedTestCategory;
  flpNumber?: number;
  subjectId: SubjectId | 'mixed';
  chapters: string[];
  totalQuestions: number;
  durationMinutes: number;
  totalMarks: number;
  negativeMarking: boolean;
  questionOrder: 'SEQUENTIAL' | 'RANDOMIZED';
  answerVisibilityMode: AnswerVisibilityMode;
  allowReferenceNotes: boolean;
  availabilityStart?: string;
  availabilityEnd?: string;
  eligibility: 'ALL_ACTIVE_STUDENTS' | 'PREMIUM_ONLY';
  publicationStatus: 'DRAFT' | 'REVIEW_REQUIRED' | 'PUBLISHED' | 'ARCHIVED';
  sourceInfo: string;
  googleFormUrl?: string;
  questionIds: string[];
  inlineQuestions?: CanonicalQuestion[];
  createdBy: string;
  createdAt: string;
  publishedAt?: string;
}

export interface ProtectedTestQuestionView {
  id: string;
  subjectId: SubjectId;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  topic: string;
  questionNumber?: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionTypeCategory;
  sourceDocument: string;
  // Present ONLY when AnswerVisibilityMode === 'IMMEDIATE' or after official submission
  correctOption?: 'A' | 'B' | 'C' | 'D';
  correctAnswerText?: string;
  explanation?: string;
}

export interface HistoricalQuestionSnapshot {
  id: string;
  subjectId: SubjectId;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  topic: string;
  questionNumber?: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionTypeCategory;
  sourceDocument: string;
  capturedAt: string;
}

export interface HistoricalReviewItem {
  questionId: string;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  subjectId?: SubjectId;
  subjectName: string;
  chapterTitle: string;
  topic?: string;
  difficulty?: QuestionDifficulty;
  selectedOption: 'A' | 'B' | 'C' | 'D' | null;
  correctOption: 'A' | 'B' | 'C' | 'D';
  isCorrect: boolean;
  explanation: string;
  snapshotVersion?: string;
}

export interface ManagedTestAttempt {
  id: string;
  testId: string;
  testTitle: string;
  category: ManagedTestCategory;
  studentId: string;
  answerVisibilityMode: AnswerVisibilityMode;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'LOCKED';
  copyEventCount: number;
  lockReason?: string;
  lockedAt?: string;
  unlockedBy?: string;
  unlockedAt?: string;
  warningAcknowledgedAt: string;
  startedAt: string;
  updatedAt: string;
  submittedAt?: string;
  timeSpentSeconds: number;
  responses: Record<string, 'A' | 'B' | 'C' | 'D' | null>;
  questionIds: string[];
  questionSnapshots?: HistoricalQuestionSnapshot[];
  reviewItemsSnapshot?: HistoricalReviewItem[];
  resultSummary?: {
    totalQuestions: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    totalMarks: number;
    percentage: number;
    subjectBreakdown: Record<string, { total: number; correct: number; incorrect: number; unanswered: number }>;
    chapterBreakdown: Array<{ chapterTitle: string; subjectName: string; total: number; correct: number; accuracyPct: number }>;
    recommendedRevisionTopics: string[];
  };
}

export interface StudentActivityRecord {
  id: string;
  studentId: string;
  category:
    | 'REGISTRATION'
    | 'LOGIN'
    | 'APPLICATION'
    | 'TEST_STARTED'
    | 'TEST_COMPLETED'
    | 'NOTE_VIEWED'
    | 'NOTE_DOWNLOADED'
    | 'COPY_WARNING'
    | 'TEST_LOCKED'
    | 'TEST_UNLOCKED'
    | 'ADMIN_ACTION';
  summary: string;
  metadata?: Record<string, string | number | boolean>;
  timestamp: string;
}

export interface ChapterCoverageRow {
  subjectId: SubjectId;
  subjectName: string;
  chapterNumber: number;
  chapterId: string;
  chapterTitle: string;
  verifiedCount: number;
  draftCount: number;
  targetCount: number;
  gapCount: number;
  coveragePct: number;
  status: 'TARGET_MET' | 'IN_PROGRESS' | 'NEEDS_EXPANSION';
}

export interface PublishedNoteDocument {
  id: string;
  notesDocumentId: string;
  subjectId: SubjectId;
  subjectName: string;
  chapterNumber: number;
  chapterId: string;
  chapterTitle: string;
  title: string;
  curriculumVersion: string;
  edition: string;
  pageCount: number;
  publicationDate: string;
  lastReviewedDate?: string;
  publicationStatus: 'DRAFT' | 'PREVIEW' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  customBodyText?: string;
  sourceReference: string;
  uploadedBy: string;
  downloadCount: number;
  viewCount: number;
  pdfUrl: string;
}

export type CmsWorkflowStatus = 'DRAFT' | 'PREVIEW' | 'APPROVED' | 'PUBLISHED';

export interface WebsiteCmsConfig {
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroDescription: string;
  announcementBanner: string;
  announcementActive: boolean;
  whatsappSupportNumber: string;
  whatsappSupportLink: string;
  featuredResourceSummary: string;
  workflowStatus: CmsWorkflowStatus;
  draftPreview?: {
    heroEyebrow: string;
    heroHeadline: string;
    heroSubheadline: string;
    heroDescription: string;
    announcementBanner: string;
    announcementActive: boolean;
    featuredResourceSummary: string;
    updatedBy: string;
    updatedAt: string;
  } | null;
  publishedAt: string;
  publishedBy: string;
}

export type AdminUploadCategory =
  | 'NOTES'
  | 'FLPS'
  | 'STANDARD_TESTS'
  | 'CUSTOM_TESTS'
  | 'QUESTION_BANKS'
  | 'ANSWER_KEYS'
  | 'STUDY_BOOKS'
  | 'PAST_PAPERS'
  | 'WEBSITE_ASSETS'
  | 'ANNOUNCEMENTS';

export interface AdminUploadCentreRecord {
  id: string;
  category: AdminUploadCategory;
  title: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  subjectId?: SubjectId | 'mixed';
  chapterTitle?: string;
  description?: string;
  extractedPreviewSnippet?: string;
  workflowStatus: 'DRAFT' | 'PREVIEW' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface ManualTestQuestionInput {
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanation?: string;
  subjectId?: SubjectId;
  chapterTitle?: string;
  difficulty?: QuestionDifficulty;
}

export interface IntelligentUploadRecord {
  id: string;
  title: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  sha256Checksum: string;
  version: number;
  parentUploadId?: string;
  rawText: string;
  separateAnswerKeyText?: string;
  separateExplanationText?: string;
  detectedType: import('../utils/documentIntelligence').IntelligentDocumentType;
  approvedType?: import('../utils/documentIntelligence').IntelligentDocumentType;
  subjectId: SubjectId | 'mixed';
  classLevel: 'Class 11' | 'Class 12' | 'Combined';
  chapterId?: string | null;
  chapterTitle: string;
  destinationRoute:
    | 'ONLINE_FLP'
    | 'ONLINE_STANDARD_TEST'
    | 'ONLINE_CHAPTER_TEST'
    | 'ONLINE_SUBJECT_TEST'
    | 'STUDENT_NOTES'
    | 'QUESTION_BANK'
    | 'PAST_PAPERS'
    | 'CUSTOM_TEST_SOURCE';
  workflowStatus: 'DRAFT_ANALYZED' | 'NEEDS_REVIEW' | 'PUBLISHED' | 'ARCHIVED';
  analysisReport: import('../utils/documentIntelligence').DocumentAnalysisReport;
  publishedTargets?: {
    testId?: string;
    noteId?: string;
    notesDocumentId?: string;
    questionIdsAdded?: string[];
  };
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export type {
  AnatomyGeometryKey,
  AnatomyOrganRecord,
  AnatomyStructureDetail,
  PhysiologyProcessStage,
} from '../data/anatomyCatalog.ts';
export type {
  DocumentAnalysisReport,
  IntelligentDocumentType,
  MergedMcqPreviewItem,
  NotesCompletenessReport,
  NotesInventorySection,
} from '../utils/documentIntelligence.ts';





