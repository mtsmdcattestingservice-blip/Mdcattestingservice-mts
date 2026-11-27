export type SubjectId = 'biology' | 'chemistry' | 'physics' | 'english' | 'logical-reasoning';

export type QuestionDifficulty = 'Easy' | 'Moderate' | 'Difficult';
export type QuestionSourceType = 'PAST_PAPER' | 'MTS_BOOK' | 'MTS_ORIGINAL' | 'MTS_GENERATED';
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
  status: 'SENT' | 'CONFIG_REQUIRED' | 'FAILED';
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
  studentId: string;
  source:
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
  keyPoint: string;
  whyItMatters: string;
  quickRecallPrompt: string;
  quickRecallAnswer: string;
  relatedQuestionId?: string;
  revisionBucket:
    | 'TODAY'
    | 'THIS_WEEK'
    | 'UPCOMING'
    | 'OVERDUE'
    | 'WEAK_TOPICS'
    | 'BOOK_POINTS'
    | 'DEFINITIONS'
    | 'HIGH_YIELD_TABLES'
    | 'PAST_PAPER_POINTS';
  revisionDate: string;
  masteryStatus: 'DUE' | 'IN_PROGRESS' | 'MASTERED';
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
  studentId: string;
  subjectId: SubjectId;
  chapterTitle: string;
  topicTitle: string;
  subtopicTitle?: string;
  executiveSummary?: string;
  noteStyle: string;
  colorTheme?: NoteColorTheme;
  language?: 'English' | 'Urdu' | 'Roman Urdu';
  detailLevel?: 'Concise' | 'Standard MDCAT' | 'Deep Comprehensive';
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
  chapterTitle: string;
  topic?: string;
  difficulty?: QuestionDifficulty;
  source?: string;
  front: string;
  back: string;
  status: 'NEW' | 'KNOWN' | 'UNSURE' | 'NOT_KNOWN';
  bookmarked?: boolean;
  nextReviewDate: string;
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
