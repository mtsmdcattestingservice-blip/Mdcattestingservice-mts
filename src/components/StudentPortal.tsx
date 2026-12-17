import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Layers,
  Database,
  History,
  Compass,
  Megaphone,
  FileText,
  FlaskConical,
  Sliders,
  Award,
  Timer,
  BrainCircuit,
  RefreshCw,
  AlertOctagon,
  BarChart2,
  MessageSquare,
  CreditCard,
  User,
  Settings,
  Search,
  CheckCircle2,
  Download,
  Upload,
  LogOut,
  Menu,
  X,
  ArrowRight,
  Sparkles,
  Calendar,
  GraduationCap,
  FolderTree,
  Play,
  MessageCircle,
  Bookmark,
  Flag,
  Box,
  ExternalLink,
} from 'lucide-react';
import type {
  BookSection,
  CanonicalQuestion,
  DifficultTopicLessonResponse,
  FlashcardItem,
  FlpAttemptResult,
  FlpPaper,
  GeneratedStudyNote,
  GlobalAnnouncement,
  GlobalFolderItem,
  LearningContextState,
  NoteColorTheme,
  PdfChapterSummary,
  PlatformSettings,
  QuestionAttempt,
  QuestionIssueReason,
  QuestionIssueReport,
  QuestionTypeCategory,
  RevisionTaskItem,
  StudentAccount,
  StudyTimetablePlan,
  SubjectId,
  UploadedNoteChapterRecord,
  UploadedNotesRegistryPayload,
} from '../types/mts';
import {
  AI_GENERATED_PRACTICE_LABEL,
  calculateMasteryProgress,
  getPakistanTimeGreeting,
  validateMixedDifficultyPercentages,
} from '../utils/examEngine';
import { DIFFICULT_TOPIC_GUIDES } from '../data/mtsSeedData';
import { MtsBookReader } from './MtsBookReader';
import { MtsGuideChat } from './MtsGuideChat';
import { FlpExamRoom } from './FlpExamRoom';
import { GoogleClassroomWorkspace } from './GoogleClassroomWorkspace';
import {
  OFFICIAL_MTS_CLASSROOM_CODE,
  OFFICIAL_MTS_CLASSROOM_NAME,
  OFFICIAL_MTS_CLASSROOM_URL,
  OFFICIAL_MTS_WHATSAPP_CHANNEL_URL,
} from '../services/googleClassroomAuth';
import { SelfCustomTestSlotsView } from './SelfCustomTestSlotsView';
import { MTSQuestionCard } from './MTSQuestionCard';
import { OnlineTestCentre } from './OnlineTestCentre';
import { OFFICIAL_WHATSAPP_NUMBER, OFFICIAL_WHATSAPP_URL, type NoteQuickAction } from './NotesReaderModal';
import { AnatomyExplorer } from './AnatomyExplorer';
import { PWAInstallButton } from './PWAInstallControls';

export type StudentNavTab =
  | 'dashboard'
  | 'test-centre'
  | 'anatomy'
  | 'subjects'
  | 'book'
  | 'qbank'
  | 'past-papers'
  | 'generate-mcqs'
  | 'chapter-tests'
  | 'custom-test'
  | 'flps'
  | 'notes'
  | 'notes-lab'
  | 'difficult-topics'
  | 'timetable'
  | 'revision-lab'
  | 'flashcards'
  | 'mistake-notebook'
  | 'performance'
  | 'mts-guide'
  | 'google-classroom'
  | 'subscription'
  | 'profile'
  | 'settings';

interface TaxonomyChapterStat {
  chapterId: string;
  subjectId: SubjectId;
  subjectName: string;
  chapterNumber: number;
  chapterTitle: string;
  totalVerifiedMcqs: number;
  easyCount: number;
  moderateCount: number;
  difficultCount: number;
  notesAvailable: boolean;
  chapterTestsAvailable: boolean;
  startPage?: number;
  endPage?: number;
  topics: string[];
  subtopics: string[];
}

interface StudentPortalProps {
  student: StudentAccount;
  stats: {
    publishedQuestionsCount: number;
    verifiedPastPapersCount: number;
    generatedQuestionsCount: number;
    bookChaptersCount: number;
    publishedFlpsCount: number;
    subjectCounts: Record<SubjectId, number>;
  };
  settings: PlatformSettings;
  bookSections: BookSection[];
  flps: Omit<FlpPaper, 'questionIds'>[];
  pdfChapters?: PdfChapterSummary[];
  flashcards: FlashcardItem[];
  generatedNotes: GeneratedStudyNote[];
  globalFolders?: GlobalFolderItem[];
  announcements?: GlobalAnnouncement[];
  studyTimetable?: StudyTimetablePlan | null;
  revisionTasks?: RevisionTaskItem[];
  onUpdateStudent: (updated: StudentAccount) => void;
  onChangeTheme: (theme: 'mts-navy' | 'clean-light' | 'focus-dark') => void;
  onRefreshBootstrap: () => void;
  onLogout: () => void;
}

const QUESTION_TYPES: QuestionTypeCategory[] = [
  'Conceptual',
  'Fact-Based',
  'Numerical',
  'Application-Based',
  'Diagram-Based',
  'Statement-Based',
  'Exception-Based',
  'Assertion / Reason',
  'experimental / Case-Based',
  'Synonym / Vocabulary',
  'Grammar / Error Detection',
  'Logical Deduction',
];

const NOTE_STYLES = [
  'Detailed Study Notes',
  'Quick Revision Sheet',
  'High-Yield Summary',
  'Formula & Reaction Sheet',
  'Comparison Table Pack',
  'Flowchart & Mechanism Guide',
  'Memory Tricks & Mnemonics',
  'Common MDCAT Traps',
  'Diagram Study Pack',
  'One-Page Crash Sheet',
  'Weak-Area Recovery Notes',
  'Past Paper Concept Notes',
  'Board Comparison Notes (Punjab / Federal / Sindh / KPK / Balochistan)',
  'Complete Chapter Master Guide',
];

const NOTE_PAGE_LENGTHS = [
  '1 page',
  '2–3 pages',
  '4–6 pages',
  '7–10 pages',
  '10–15 pages',
  'Full Detailed',
  'Custom Page Target',
];

const REVISION_GOALS = [
  'High-Yield Exam Points',
  'Definitions & Key Terms',
  'Formulas & Units',
  'Reactions & Pathways',
  'Diagrams & Structures',
  'Comparison Tables',
  'Common MDCAT Traps',
  'Previously Wrong Questions',
  'Weak Subtopics',
  'Past Paper Concepts',
  'One-Minute Rapid Recall',
  'Final Crash Revision',
];

const FLASHCARD_DECK_TYPES = [
  'Quick Facts',
  'Definitions',
  'Formulas',
  'Reactions',
  'Enzyme / Hormone / Organ Functions',
  'Exceptions & Traps',
  'Numerical Shortcuts',
  'Vocabulary',
  'Grammar Rules',
  'Logical Reasoning Patterns',
  'Mistake Recovery Cards',
  'High-Yield Exam Cards',
];

const NOTE_THEMES: NoteColorTheme[] = [
  'MTS Navy',
  'Biology Emerald',
  'Chemistry Purple',
  'Physics Amber',
  'English Blue',
  'Logical Indigo',
  'Clean White',
  'Dark Academic',
];

export const StudentPortal: React.FC<StudentPortalProps> = ({
  student,
  stats,
  settings,
  bookSections,
  flps,
  pdfChapters = [],
  flashcards: initialFlashcards,
  generatedNotes,
  globalFolders = [],
  announcements = [],
  studyTimetable: initialTimetable = null,
  revisionTasks: initialRevisionTasks = [],
  onUpdateStudent,
  onChangeTheme,
  onRefreshBootstrap,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<StudentNavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guideInitialPrompt, setGuideInitialPrompt] = useState<string>('');

  // QBank & Past Papers state
  const [qbankItems, setQbankItems] = useState<CanonicalQuestion[]>([]);
  const [qbankTotal, setQbankTotal] = useState<number>(stats.publishedQuestionsCount);
  const [qSearch, setQSearch] = useState('');
  const [qSubject, setQSubject] = useState<SubjectId | 'all'>('all');
  const [qChapterTitle, setQChapterTitle] = useState<string>('all');
  const [qQuestionNumber, setQQuestionNumber] = useState<string>('');
  const [qSourceType, setQSourceType] = useState<string>('all');
  const [qDifficulty, setQDifficulty] = useState<string>('all');
  const [qExamBody, setQExamBody] = useState<string>('all');
  const [pdfChaptersCatalog, setPdfChaptersCatalog] = useState<PdfChapterSummary[]>([]);
  const [bookmarkedQIds, setBookmarkedQIds] = useState<string[]>(student.bookmarkedQuestionIds || []);
  const [reportingQuestion, setReportingQuestion] = useState<CanonicalQuestion | null>(null);
  const [reportReason, setReportReason] = useState<QuestionIssueReport['reason']>('Wrong answer');
  const [reportComment, setReportComment] = useState('');
  const [reportStatusMsg, setReportStatusMsg] = useState<string | null>(null);
  const [showLegacyCustomWizard, setShowLegacyCustomWizard] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [loadingQbank, setLoadingQbank] = useState(false);
  const [showQbankCustomizeWizard, setShowQbankCustomizeWizard] = useState(false);

  // Part 3: Complete Working Custom Test (10-Step Wizard + Live Test Runner)
  const [wizardStep, setWizardStep] = useState(1);
  const [customTestConfig, setCustomTestConfig] = useState({
    sourceCategory: 'Mixed Verified' as 'MTS QBank' | 'Past Papers' | 'MTS Generated' | 'Mixed Verified',
    subjectIds: ['biology'] as SubjectId[],
    chapterTitle: '',
    topic: '',
    difficulty: 'Mixed' as 'Easy' | 'Moderate' | 'Difficult' | 'Mixed',
    easyPct: 30,
    moderatePct: 50,
    difficultPct: 20,
    questionTypes: ['Conceptual', 'Application-Based'] as string[],
    count: 35,
    freshness: 'All Questions',
    generateAdditionalIfNeeded: true,
    minutesPerQuestion: 1.0,
    testMode: 'TUTOR MODE' as 'TUTOR MODE' | 'PRACTICE MODE' | 'TIMED MODE' | 'EXAM MODE',
  });
  const [customTestLoading, setCustomTestLoading] = useState(false);
  const [customTestError, setCustomTestError] = useState<string | null>(null);
  const [activeCustomSession, setActiveCustomSession] = useState<{
    sessionId: string;
    sourceCategory: string;
    testMode: 'TUTOR MODE' | 'PRACTICE MODE' | 'TIMED MODE' | 'EXAM MODE';
    totalQuestions: number;
    totalMinutes: number;
    questions: CanonicalQuestion[];
    currentIndex?: number;
    submitted: boolean;
    answers: Record<string, 'A' | 'B' | 'C' | 'D'>;
  } | null>(null);

  // Part 4: Generate MCQs state
  const [genSubject, setGenSubject] = useState<SubjectId>('biology');
  const [genChapter, setGenChapter] = useState('Biotechnology & Recombinant DNA Technology');
  const [genEntireChapter, setGenEntireChapter] = useState(true);
  const [genTopic, setGenTopic] = useState('PCR, Restriction Endonucleases & Plasmids');
  const [genSubtopic, setGenSubtopic] = useState('Taq Polymerase & Primer Annealing');
  const [genCount, setGenCount] = useState<number>(50);
  const [genDifficulty, setGenDifficulty] = useState<'Easy' | 'Moderate' | 'Difficult' | 'Mixed'>('Difficult');
  const [genQuestionType, setGenQuestionType] = useState<string>('Conceptual');
  const [genCognitiveLevel, setGenCognitiveLevel] = useState<string>('Analyze');
  const [genExplanationLevel, setGenExplanationLevel] = useState<string>('Detailed with Exam Tip');
  const [generatingQs, setGeneratingQs] = useState(false);
  const [newlyGeneratedQs, setNewlyGeneratedQs] = useState<CanonicalQuestion[]>([]);
  const [genSelectedAnswers, setGenSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});

  // Part 6 & 7: Separate TAB 1 (MTS NOTES LAB) & TAB 2 (MTS MCQ GENERATOR) + Shared Cross-Module learningContext
  const [taxonomyChapters, setTaxonomyChapters] = useState<TaxonomyChapterStat[]>([]);
  const [learningContext, setLearningContext] = useState<LearningContextState>({
    subjectId: 'biology',
    chapterTitle: 'Enzymes',
    topic: 'Enzymes — Core Principles',
    subtopic: 'Active Site & Inhibition',
  });
  const [noteSubject, setNoteSubject] = useState<SubjectId>('biology');
  const [noteChapter, setNoteChapter] = useState('Enzymes');
  const [noteTopic, setNoteTopic] = useState('Mechanism of Enzyme Catalysis & Inhibition');
  const [noteSubtopic, setNoteSubtopic] = useState('Active Site Specificity, Km & Vmax');
  const [noteStyle, setNoteStyle] = useState('Detailed Study Notes');
  const [noteDetailLevel, setNoteDetailLevel] = useState<'Simple' | 'Standard MDCAT' | 'Deep' | 'Expert Teacher'>('Standard MDCAT');
  const [noteLanguage, setNoteLanguage] = useState<'English' | 'Urdu' | 'Roman Urdu' | 'Dual Language'>('English');
  const [notePageLength, setNotePageLength] = useState<string>('Full Detailed');
  const [noteColorTheme, setNoteColorTheme] = useState<NoteColorTheme>('MTS Navy');
  const [noteTextSize, setNoteTextSize] = useState<'text-xs' | 'text-sm' | 'text-base'>('text-xs');
  const [creatingNote, setCreatingNote] = useState(false);
  const [activeNoteQuizId, setActiveNoteQuizId] = useState<string | null>(null);
  const [noteQuizMode, setNoteQuizMode] = useState<'TUTOR' | 'EXAM'>('TUTOR');
  const [noteQuizSubmitted, setNoteQuizSubmitted] = useState(false);
  const [noteQuizAnswers, setNoteQuizAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [uploadedNotesRegistry, setUploadedNotesRegistry] = useState<UploadedNotesRegistryPayload | null>(null);
  const [uploadedNotesSubjectFilter, setUploadedNotesSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [uploadedNotesSearch, setUploadedNotesSearch] = useState('');
  const [selectedUploadedNoteChapter, setSelectedUploadedNoteChapter] = useState<UploadedNoteChapterRecord | null>(null);

  // Part 8: Learn Difficult Topics (14-Part Lesson Redesign) state
  const [diffSubject, setDiffSubject] = useState<SubjectId>('biology');
  const [diffChapter, setDiffChapter] = useState<string>('Enzymes');
  const [diffTopic, setDiffTopic] = useState<string>('Mechanism of Enzyme Catalysis & Inhibition');
  const [diffSubtopic, setDiffSubtopic] = useState<string>('Active Site Specificity, Koshland Induced Fit & Inhibition');
  const [diffTopicIndex] = useState(0);
  const [diffLang, setDiffLang] = useState<'English' | 'Urdu' | 'Roman Urdu'>('English');
  const [diffLevel] = useState<'Simple Level' | 'Standard MDCAT Level' | 'Advanced Explanation'>('Standard MDCAT Level');
  const [diffCustomTopic, setDiffCustomTopic] = useState('');
  const [diffLessonData, setDiffLessonData] = useState<DifficultTopicLessonResponse | null>(null);
  const [diffPracticeAnswers, setDiffPracticeAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [diffAiExplanation, setDiffAiExplanation] = useState<string | null>(null);
  const [diffLoading, setDiffLoading] = useState(false);

  // Part 9: Custom Study Timetable state
  const [timetable, setTimetable] = useState<StudyTimetablePlan | null>(initialTimetable);
  const [ttTargetDate, setTtTargetDate] = useState('2026-09-20');
  const [ttHoursPerDay, setTtHoursPerDay] = useState(6);
  const [ttStudyTime, setTtStudyTime] = useState('Morning + Evening');
  const [ttViewMode, setTtViewMode] = useState<'Daily' | 'Weekly' | 'Monthly'>('Daily');
  const [ttCreating, setTtCreating] = useState(false);
  const [ttStatusMsg, setTtStatusMsg] = useState<string | null>(null);

  // Part 10 & 11: Revision Lab & Chapter Flashcards state
  const [revTasks, setRevTasks] = useState<RevisionTaskItem[]>(initialRevisionTasks || []);
  const [revSubject, setRevSubject] = useState<SubjectId>('biology');
  const [revChapter, setRevChapter] = useState<string>('Enzymes');
  const [revTopic, setRevTopic] = useState<string>('Complete Chapter Revision');
  const [revGoal, setRevGoal] = useState<string>('High-Yield Exam Points');
  const [revCount, setRevCount] = useState<number>(30);
  const [revBucketFilter, setRevBucketFilter] = useState<'ALL' | 'TODAY' | '3-DAY' | '7-DAY' | '14-DAY' | 'FINAL_CRASH'>('ALL');
  const [revLoading, setRevLoading] = useState(false);

  const [cards, setCards] = useState<FlashcardItem[]>(initialFlashcards || []);
  const [cardSubjectFilter, setCardSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [cardStatusFilter, setCardStatusFilter] = useState<'ALL' | 'KNOWN' | 'UNSURE' | 'NOT_KNOWN'>('ALL');
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [fcSubject, setFcSubject] = useState<SubjectId>('biology');
  const [fcChapter, setFcChapter] = useState<string>('Enzymes');
  const [fcTopic, setFcTopic] = useState<string>('Core Chapter Concepts');
  const [fcDeckType, setFcDeckType] = useState<string>('Quick Facts');
  const [fcCount, setFcCount] = useState<number>(30);
  const [fcGenerating, setFcGenerating] = useState(false);
  const [subjectsSiloFilter, setSubjectsSiloFilter] = useState<SubjectId>('biology');

  const [classroomCodeCopied, setClassroomCodeCopied] = useState(false);
  const [testCentreContext, setTestCentreContext] = useState<{
    subjectId: SubjectId;
    chapterTitle: string;
    preferredSubTab?: 'tests' | 'notes' | 'history';
  } | null>(null);

  const syncSharedContext = (subj: SubjectId, chTitle: string, top?: string, subtop?: string) => {
    setLearningContext({
      subjectId: subj,
      chapterTitle: chTitle,
      topic: top || `${chTitle} — Core Principles`,
      subtopic: subtop || 'Definitions & Mechanism',
    });
    setQSubject(subj);
    setQChapterTitle(chTitle);
    setCardSubjectFilter(subj);
    setNoteSubject(subj);
    setNoteChapter(chTitle);
    setNoteTopic(top || chTitle);
    setGenSubject(subj);
    setGenChapter(chTitle);
    setGenTopic(top || chTitle);
    setDiffSubject(subj);
    setDiffChapter(chTitle);
    setDiffTopic(top || chTitle);
    setRevSubject(subj);
    setRevChapter(chTitle);
    setFcSubject(subj);
    setFcChapter(chTitle);
    setFcTopic(top || chTitle);
  };

  const handleNavigateFromNote = (
    action: NoteQuickAction,
    ctx: { subjectId: SubjectId; chapterId: string; chapterTitle: string; sectionTitle?: string }
  ) => {
    syncSharedContext(ctx.subjectId, ctx.chapterTitle, ctx.sectionTitle || ctx.chapterTitle);
    if (action === 'mcqs') {
      setActiveTab('qbank');
    } else if (action === 'revision') {
      setActiveTab('revision-lab');
    } else if (action === 'flashcards') {
      setActiveTab('flashcards');
    } else if (action === 'dani') {
      setGuideInitialPrompt(`Explain the high-yield MDCAT concepts and traps in ${ctx.chapterTitle}.`);
      setActiveTab('mts-guide');
    } else if (action === 'chapter-test') {
      setTestCentreContext({
        subjectId: ctx.subjectId,
        chapterTitle: ctx.chapterTitle,
        preferredSubTab: 'tests',
      });
      setActiveTab('test-centre');
    }
  };

  // Handle Google Classroom deep links (?mtsAction=notes|qbank|chapter-test|custom-test|revision-lab|flashcards|difficult-topics&subject=...&chapter=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('mtsAction');
      if (!action) return;
      const rawSubj = (params.get('subject') || 'biology').toLowerCase() as SubjectId;
      const validSubj: SubjectId = ['biology', 'chemistry', 'physics', 'english', 'logical-reasoning'].includes(rawSubj)
        ? rawSubj
        : 'biology';
      const chapter = params.get('chapter') || 'Enzymes';
      syncSharedContext(validSubj, chapter, chapter);

      if (action === 'notes') {
        setTestCentreContext({ subjectId: validSubj, chapterTitle: chapter, preferredSubTab: 'notes' });
        setActiveTab('test-centre');
      } else if (action === 'qbank') {
        setActiveTab('qbank');
      } else if (action === 'chapter-test') {
        setTestCentreContext({ subjectId: validSubj, chapterTitle: chapter, preferredSubTab: 'tests' });
        setActiveTab('test-centre');
      } else if (action === 'custom-test') {
        setActiveTab('custom-test');
      } else if (action === 'revision-lab') {
        setActiveTab('revision-lab');
      } else if (action === 'flashcards') {
        setActiveTab('flashcards');
      } else if (action === 'difficult-topics') {
        setActiveTab('difficult-topics');
      } else if (action === 'google-classroom') {
        setActiveTab('google-classroom');
      }
    } catch {
      // ignore invalid query strings
    }
  }, []);

  useEffect(() => {
    setCards(initialFlashcards || []);
  }, [initialFlashcards]);

  useEffect(() => {
    if (initialTimetable) setTimetable(initialTimetable);
  }, [initialTimetable]);

  useEffect(() => {
    if (Array.isArray(initialRevisionTasks) && initialRevisionTasks.length > 0) setRevTasks(initialRevisionTasks);
  }, [initialRevisionTasks]);

  useEffect(() => {
    fetch('/api/taxonomy/chapters')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.chapters)) {
          setTaxonomyChapters(data.chapters);
        }
      })
      .catch(() => {});
    fetch(`/api/student/${encodeURIComponent(student.studentId)}/difficult-topics/lesson`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subjectId: 'biology',
        chapterTitle: 'Enzymes',
        topic: 'Mechanism of Enzyme Catalysis & Inhibition',
        language: 'English',
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.lesson) setDiffLessonData(data.lesson);
      })
      .catch(() => {});
  }, [student.studentId]);

  // Mistake Notebook & FLP Results state
  const [mistakes, setMistakes] = useState<{ attempt: QuestionAttempt; question: CanonicalQuestion }[]>([]);
  const [flpHistory, setFlpHistory] = useState<FlpAttemptResult[]>([]);

  // Permanent Profile Edit, Document Upload & Personalized Learning Profile state
  const [editProfileName, setEditProfileName] = useState(student.name);
  const [editProfilePhone, setEditProfilePhone] = useState(student.phone || '');
  const [profileSaveMsg, setProfileSaveMsg] = useState<string | null>(null);
  const [docFileName, setDocFileName] = useState('');
  const [docCategory, setDocCategory] = useState<'ID_DOCUMENT' | 'PAYMENT_PROOF' | 'ACADEMIC_RECORD' | 'OTHER'>('ID_DOCUMENT');
  const [docUploadMsg, setDocUploadMsg] = useState<string | null>(null);
  const [learningProfile, setLearningProfile] = useState<{
    totalAttempts: number;
    correctAttempts: number;
    overallAccuracyPct: number;
    weakTopics: { topic: string; subjectId: SubjectId; accuracyPct: number; attempts: number }[];
    strongTopics: { topic: string; subjectId: SubjectId; accuracyPct: number; attempts: number }[];
    recommendedFreshQuestions: CanonicalQuestion[];
  } | null>(null);

  // Live Visual Mastery Progress Calculation (Book Sections + Flashcards)
  const mastery = calculateMasteryProgress(
    student.completedSectionIds || [],
    (bookSections || []).length,
    cards || []
  );

  const persistProgressUpdate = async (
    nextCompletedIds: string[],
    nextBookmarkedIds: string[],
    flashcardUpdate?: { id: string; status: 'KNOWN' | 'UNSURE' | 'NOT_KNOWN' }
  ) => {
    try {
      const resp = await fetch(`/api/student/${student.studentId}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          completedSectionIds: nextCompletedIds,
          bookmarkedSectionIds: nextBookmarkedIds,
          flashcardUpdates: flashcardUpdate ? [flashcardUpdate] : undefined,
        }),
      });
      const data = await resp.json();
      if (data.student) {
        onUpdateStudent(data.student);
      }
      if (data.flashcards) {
        setCards(data.flashcards);
      }
    } catch {
      // ignore network error
    }
  };

  const fetchQuestions = async (overrideSource?: string) => {
    setLoadingQbank(true);
    try {
      const params = new URLSearchParams();
      if (qSubject !== 'all') params.set('subjectId', qSubject);
      if (qChapterTitle !== 'all') params.set('chapterTitle', qChapterTitle);
      if (qQuestionNumber.trim()) params.set('questionNumber', qQuestionNumber.trim());
      const src = overrideSource !== undefined ? overrideSource : qSourceType;
      if (src !== 'all') params.set('sourceType', src);
      if (qDifficulty !== 'all') params.set('difficulty', qDifficulty);
      if (qExamBody !== 'all') params.set('examBody', qExamBody);
      if (qSearch.trim()) params.set('search', qSearch.trim());
      params.set('limit', '35');

      const resp = await fetch(`/api/questions?${params.toString()}`);
      const data = await resp.json();
      setQbankItems(data.items || []);
      setQbankTotal(data.total ?? 0);
    } finally {
      setLoadingQbank(false);
    }
  };

  const fetchPdfChaptersCatalog = async () => {
    try {
      const resp = await fetch('/api/source-pdf/report');
      if (resp.ok) {
        const data = await resp.json();
        setPdfChaptersCatalog(data.report?.chapters || []);
      }
    } catch {
      // ignore
    }
  };

  const handleToggleQuestionBookmark = async (questionId: string) => {
    try {
      const resp = await fetch(`/api/student/${encodeURIComponent(student.studentId)}/bookmarks/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setBookmarkedQIds(data.bookmarkedQuestionIds || []);
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitQuestionReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingQuestion) return;
    try {
      const resp = await fetch(`/api/questions/${encodeURIComponent(reportingQuestion.id)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.studentId,
          studentName: student.name,
          reason: reportReason,
          comment: reportComment,
        }),
      });
      if (resp.ok) {
        setReportStatusMsg(
          `Issue report submitted for ${reportingQuestion.id} (${reportReason}). Sent to Admin review queue without altering original source.`
        );
        setReportingQuestion(null);
        setReportComment('');
      }
    } catch {
      // ignore
    }
  };

  const fetchMistakesAndResults = async () => {
    try {
      const [resp, profResp] = await Promise.all([
        fetch(`/api/student/${student.studentId}/mistakes`),
        fetch(`/api/student/${student.studentId}/learning-profile`),
      ]);
      const data = await resp.json();
      setMistakes(data.mistakes || []);
      setFlpHistory(data.flpResults || []);
      if (profResp.ok) {
        const profData = await profResp.json();
        setLearningProfile(profData.profile || null);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setEditProfileName(student.name);
    setEditProfilePhone(student.phone || '');
    void fetchMistakesAndResults();
  }, [student.studentId, student.name, student.phone]);

  useEffect(() => {
    fetchPdfChaptersCatalog();
    fetch('/api/uploaded-notes')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.chapters)) {
          setUploadedNotesRegistry(data);
          if (data.chapters.length > 0) {
            setSelectedUploadedNoteChapter(data.chapters[0]);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleCanonicalReportIssue = async (payload: {
    questionId: string;
    reason: QuestionIssueReason;
    comment: string;
    selectedOption?: 'A' | 'B' | 'C' | 'D' | null;
  }) => {
    try {
      await fetch(`/api/questions/${encodeURIComponent(payload.questionId)}/report-issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.studentId,
          studentName: student.name,
          reason: payload.reason,
          comment: payload.comment,
          selectedOption: payload.selectedOption ?? null,
          studentAttemptContext: `Student Portal (${activeTab.toUpperCase()})`,
        }),
      });
      setReportStatusMsg(
        `Question ${payload.questionId} reported (${payload.reason}) and queued for Admin review.`
      );
    } catch {
      // ignore network error
    }
  };

  useEffect(() => {
    fetchQuestions();
    fetchMistakesAndResults();
  }, [qSubject, qChapterTitle, qQuestionNumber, qSourceType, qDifficulty, qExamBody]);

  const handleAnswerQuestion = async (q: CanonicalQuestion, opt: 'A' | 'B' | 'C' | 'D') => {
    setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt }));
    await fetch('/api/student/attempts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: student.studentId,
        questionId: q.id,
        selectedOption: opt,
        timeSpentSeconds: 35,
      }),
    });
    if (opt !== q.correctOption) {
      fetchMistakesAndResults();
    }
  };

  // Start Custom Test via Backend (/api/custom-tests/start)
  const handleStartCustomTest = async (overridePreset?: {
    count?: number;
    sourceCategory?: 'MTS QBank' | 'Past Papers' | 'MTS Generated' | 'Mixed Verified';
    subjectIds?: SubjectId[];
    chapterTitle?: string;
    testMode?: 'TUTOR MODE' | 'PRACTICE MODE' | 'TIMED MODE' | 'EXAM MODE';
  }) => {
    setCustomTestError(null);
    const cfg = {
      ...customTestConfig,
      ...overridePreset,
    };

    if (cfg.difficulty === 'Mixed') {
      const check = validateMixedDifficultyPercentages(
        cfg.easyPct,
        cfg.moderatePct,
        cfg.difficultPct
      );
      if (!check.valid) {
        setCustomTestError(check.error || 'Mixed difficulty percentages must equal 100%.');
        return;
      }
    }

    setCustomTestLoading(true);
    try {
      const resp = await fetch('/api/custom-tests/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.studentId,
          sourceCategory: cfg.sourceCategory,
          subjectIds: cfg.subjectIds,
          chapterTitle: cfg.chapterTitle,
          topic: cfg.topic,
          difficulty: cfg.difficulty,
          mixedPercentages: {
            easy: cfg.easyPct,
            moderate: cfg.moderatePct,
            difficult: cfg.difficultPct,
          },
          questionTypes: cfg.questionTypes,
          requestedCount: cfg.count,
          freshness: cfg.freshness,
          generateAdditionalIfNeeded:
            cfg.sourceCategory === 'Past Papers' ? false : cfg.generateAdditionalIfNeeded,
          minutesPerQuestion: cfg.minutesPerQuestion,
          testMode: cfg.testMode,
        }),
      });
      const rawText = await resp.text();
      const data = rawText ? JSON.parse(rawText) : {};
      if (!resp.ok || !Array.isArray(data.questions)) {
        setCustomTestError(data.error || 'Unable to launch Custom Test.');
        return;
      }
      setActiveCustomSession({
        sessionId: data.sessionId,
        sourceCategory: data.sourceCategory,
        testMode: data.testMode,
        totalQuestions: data.totalQuestions,
        totalMinutes: data.totalMinutes,
        questions: data.questions || [],
        submitted: false,
        answers: {},
      });
      onRefreshBootstrap();
    } catch (err) {
      setCustomTestError(
        err instanceof Error ? err.message : 'Unable to launch Custom Test. Please try again.'
      );
    } finally {
      setCustomTestLoading(false);
    }
  };

  // Part 4: Generate MCQs handler (/api/mts-guide/generate-questions)
  const handleGenerateQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingQs(true);
    setGenSelectedAnswers({});
    try {
      const resp = await fetch('/api/mts-guide/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: genSubject,
          chapterTitle: genChapter,
          generateFromEntireChapter: genEntireChapter,
          topic: genTopic,
          subtopic: genSubtopic,
          difficulty: genDifficulty === 'Mixed' ? 'Difficult' : genDifficulty,
          questionType: genQuestionType,
          cognitiveLevel: genCognitiveLevel,
          explanationDetail: genExplanationLevel,
          count: genCount,
        }),
      });
      const rawText = await resp.text();
      const data = rawText ? JSON.parse(rawText) : {};
      setNewlyGeneratedQs(data.questions || []);
      onRefreshBootstrap();
      fetchQuestions();
    } catch {
      // ignore network error
    } finally {
      setGeneratingQs(false);
    }
  };

  const handleDownloadGeneratedQuestionsPdf = () => {
    if (newlyGeneratedQs.length === 0) return;
    const ids = newlyGeneratedQs.map((q) => q.id).join(',');
    const url = `/api/questions/generated-pdf?ids=${encodeURIComponent(ids)}&title=${encodeURIComponent(
      `${genSubject.toUpperCase()} — ${genEntireChapter ? genChapter : genTopic} (${newlyGeneratedQs.length} MCQs)`
    )}`;
    window.open(url, '_blank');
  };

  // Part 6 & 7: Create & Download Study Note PDF (/api/mts-guide/generate-notes)
  const handleCreateAndDownloadStudyPdf = async (
    topicTitle: string,
    subjectId: SubjectId,
    openPdfImmediately = true
  ) => {
    setCreatingNote(true);
    try {
      const resp = await fetch('/api/mts-guide/generate-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.studentId,
          subjectId,
          chapterTitle: noteChapter,
          topicTitle,
          subtopicTitle: noteSubtopic,
          noteStyle,
          noteType: noteStyle,
          pageLengthTarget: notePageLength,
          detailLevel: noteDetailLevel,
          language: noteLanguage,
          colorTheme: noteColorTheme,
        }),
      });
      const rawText = await resp.text();
      const data = rawText ? JSON.parse(rawText) : {};
      onRefreshBootstrap();
      if (data.note?.id) {
        setActiveNoteQuizId(data.note.id);
        setNoteQuizAnswers({});
        setNoteQuizSubmitted(false);
        if (openPdfImmediately) {
          window.open(`/api/notes/${data.note.id}/pdf`, '_blank');
        }
      }
    } catch {
      // ignore network error
    } finally {
      setCreatingNote(false);
    }
  };

  // Part 8: Build 14-Part Difficult Topic Lesson (/api/student/:studentId/difficult-topics/lesson)
  const handleBuildDifficultTopicLesson = async (
    overrideLang?: 'English' | 'Urdu' | 'Roman Urdu',
    overrideActionHint?: string
  ) => {
    const langToUse = overrideLang || diffLang;
    setDiffLoading(true);
    try {
      const resp = await fetch(`/api/student/${encodeURIComponent(student.studentId)}/difficult-topics/lesson`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: diffSubject,
          chapterTitle: diffChapter,
          topic: diffTopic,
          subtopic: diffSubtopic,
          customTopicInput: diffCustomTopic.trim()
            ? `${diffCustomTopic.trim()}${overrideActionHint ? ` (${overrideActionHint})` : ''}`
            : overrideActionHint
              ? `${diffTopic} (${overrideActionHint})`
              : '',
          language: langToUse,
        }),
      });
      const rawText = await resp.text();
      const data = rawText ? JSON.parse(rawText) : {};
      if (data?.lesson) {
        setDiffLessonData(data.lesson);
        setDiffPracticeAnswers({});
      }
      if (overrideActionHint) {
        setDiffAiExplanation(
          `Personalized "${overrideActionHint}" view updated for ${diffCustomTopic.trim() || diffTopic} (${diffChapter}) in ${langToUse}.`
        );
      }
    } catch {
      // ignore network error
    } finally {
      setDiffLoading(false);
    }
  };

  const handleGenerateRevisionLabItems = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setRevLoading(true);
    try {
      const resp = await fetch(`/api/student/${encodeURIComponent(student.studentId)}/revision-lab/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: revSubject,
          chapterTitle: revChapter,
          topic: revTopic,
          revisionGoal: revGoal,
          count: revCount,
          bucket: revBucketFilter === 'ALL' ? 'TODAY' : revBucketFilter,
        }),
      });
      const data = await resp.json();
      if (Array.isArray(data?.revisionTasks)) {
        setRevTasks(data.revisionTasks);
      }
    } finally {
      setRevLoading(false);
    }
  };

  const handleGenerateChapterFlashcardDeck = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setFcGenerating(true);
    try {
      const resp = await fetch(`/api/student/${encodeURIComponent(student.studentId)}/flashcards/generate-chapter-deck`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: fcSubject,
          chapterTitle: fcChapter,
          topic: fcTopic,
          deckType: fcDeckType,
          count: fcCount,
        }),
      });
      const data = await resp.json();
      if (Array.isArray(data?.flashcards)) {
        setCards(data.flashcards);
        setCardSubjectFilter('all');
        setCardStatusFilter('ALL');
        setCardIndex(0);
        setCardFlipped(false);
      }
    } finally {
      setFcGenerating(false);
    }
  };

  // Part 9: Create & Update Custom Study Timetable
  const handleGenerateTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    setTtCreating(true);
    setTtStatusMsg(null);
    try {
      const resp = await fetch('/api/mts-guide/create-study-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.studentId,
          targetExamDate: ttTargetDate,
          hoursPerDay: ttHoursPerDay,
          preferredStudyTime: ttStudyTime,
          viewMode: ttViewMode,
        }),
      });
      const data = await resp.json();
      if (data.plan) {
        setTimetable(data.plan);
        setTtStatusMsg('Custom MDCAT Study Timetable generated and saved.');
      }
    } finally {
      setTtCreating(false);
    }
  };

  const handleTimetableTaskAction = async (
    taskId: string,
    status: 'COMPLETED' | 'SKIPPED' | 'RESCHEDULED' | 'PAUSED'
  ) => {
    try {
      const resp = await fetch(`/api/student/${student.studentId}/timetable/task/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await resp.json();
      if (data.plan) {
        setTimetable(data.plan);
        setTtStatusMsg(
          status === 'SKIPPED' || status === 'RESCHEDULED'
            ? 'Task automatically rescheduled to tomorrow with High Priority!'
            : `Task marked as ${status}.`
        );
      }
    } catch {
      // ignore
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const resp = await fetch(`/api/student/${student.studentId}/profile-photo`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profilePhoto: dataUrl }),
      });
      const data = await resp.json();
      if (data.student) {
        onUpdateStudent(data.student);
      }
    };
    reader.readAsDataURL(file);
  };

  // Part 2: Complete 21-Item Student Website Navigation
  const navItems: { id: StudentNavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: '1. Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'test-centre', label: 'Online Test Centre & Notes', icon: <Timer className="w-4 h-4" /> },
    { id: 'anatomy', label: '3D Anatomy & Physiology', icon: <Box className="w-4 h-4" /> },
    { id: 'subjects', label: '2. Subjects', icon: <Layers className="w-4 h-4" /> },
    { id: 'book', label: '3. MTS Book', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'qbank', label: '4. Question Bank', icon: <Database className="w-4 h-4" /> },
    { id: 'past-papers', label: '5. Past Papers', icon: <History className="w-4 h-4" /> },
    { id: 'generate-mcqs', label: '6. Generate MCQs', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'chapter-tests', label: '7. Chapter-wise Tests', icon: <FolderTree className="w-4 h-4" /> },
    { id: 'custom-test', label: '8. Custom Test', icon: <Sliders className="w-4 h-4" /> },
    { id: 'flps', label: '9. Full-Length Papers', icon: <Award className="w-4 h-4" /> },
    { id: 'notes', label: '10. Chapter-wise Notes', icon: <FileText className="w-4 h-4" /> },
    { id: 'notes-lab', label: '11. Notes Lab', icon: <FlaskConical className="w-4 h-4" /> },
    { id: 'difficult-topics', label: '12. Learn Difficult Topics', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'timetable', label: '13. Study Timetable', icon: <Calendar className="w-4 h-4" /> },
    { id: 'revision-lab', label: '14. Revision Lab', icon: <RefreshCw className="w-4 h-4" /> },
    { id: 'flashcards', label: '15. Flashcards', icon: <BrainCircuit className="w-4 h-4" /> },
    { id: 'mistake-notebook', label: '16. Mistake Notebook', icon: <AlertOctagon className="w-4 h-4" /> },
    { id: 'performance', label: '17. Performance', icon: <BarChart2 className="w-4 h-4" /> },
    { id: 'mts-guide', label: '18. MTS Guide', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'subscription', label: '19. Subscription', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'profile', label: '20. Profile', icon: <User className="w-4 h-4" /> },
    { id: 'settings', label: '21. Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'google-classroom', label: '22. Google Classroom', icon: <GraduationCap className="w-4 h-4" /> },
  ];

  const initials = student.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const filteredCards = cards.filter((c) => {
    if (cardSubjectFilter !== 'all' && c.subjectId !== cardSubjectFilter) return false;
    if (cardStatusFilter !== 'ALL' && c.status !== cardStatusFilter) return false;
    return true;
  });
  const activeCard = filteredCards[cardIndex % Math.max(1, filteredCards.length)] || cards[0];

  // Shared Custom Test 10-Step Wizard & Active Runner renderer (used in both QBank and Custom Test)
  const renderCustomTestArchitect = () => {
    const mixedValidation = validateMixedDifficultyPercentages(
      customTestConfig.easyPct,
      customTestConfig.moderatePct,
      customTestConfig.difficultPct
    );

    if (activeCustomSession) {
      const safeCustomQs = Array.isArray(activeCustomSession.questions)
        ? activeCustomSession.questions
        : [];
      const answeredCount = Object.keys(activeCustomSession.answers || {}).length;
      const correctCount = safeCustomQs.filter(
        (q) => activeCustomSession.answers?.[q.id] === q.correctOption
      ).length;
      const totalQs = safeCustomQs.length;
      const currIdx = Math.max(
        0,
        Math.min(Math.max(0, totalQs - 1), activeCustomSession.currentIndex ?? 0)
      );
      const currQuestion = safeCustomQs[currIdx];
      const isTutorLike =
        activeCustomSession.testMode === 'TUTOR MODE' ||
        activeCustomSession.testMode === 'PRACTICE MODE';

      return (
        <div
          data-testid="active-custom-test-runner"
          className="bg-white dark:bg-slate-900 border-2 border-teal-600 rounded-xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                LIVE CUSTOM TEST SESSION · {activeCustomSession.sourceCategory.toUpperCase()} ·{' '}
                {activeCustomSession.testMode}
              </div>
              <h2 className="text-xl font-bold mt-0.5">
                {activeCustomSession.totalQuestions} Verified MCQs · Allocated Time:{' '}
                {activeCustomSession.totalMinutes} Minutes
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono-tabular">
                Answered: <strong>{answeredCount}</strong> / {activeCustomSession.totalQuestions}
              </div>
              {!activeCustomSession.submitted ? (
                <button
                  type="button"
                  onClick={() =>
                    setActiveCustomSession((prev) => (prev ? { ...prev, submitted: true } : null))
                  }
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Submit Test & View Analytics
                </button>
              ) : (
                <div className="px-3 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                  Score: {correctCount} / {activeCustomSession.totalQuestions} (
                  {Math.round((correctCount / Math.max(1, activeCustomSession.totalQuestions)) * 100)}%)
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveCustomSession(null)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Exit Session
              </button>
            </div>
          </div>

          {!activeCustomSession.submitted && currQuestion ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {activeCustomSession.questions.map((q, idx) => {
                  const isCurr = idx === currIdx;
                  const isAns = Boolean(activeCustomSession.answers[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() =>
                        setActiveCustomSession((prev) =>
                          prev ? { ...prev, currentIndex: idx } : null
                        )
                      }
                      className={`w-8 h-7 rounded border text-xs font-mono-tabular cursor-pointer ${
                        isCurr
                          ? 'bg-teal-600 text-white border-teal-600 font-bold'
                          : isAns
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-semibold'
                            : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <MTSQuestionCard
                question={currQuestion}
                testQuestionNumber={currIdx + 1}
                totalTestQuestions={totalQs}
                selectedOption={activeCustomSession.answers[currQuestion.id]}
                onSelectOption={(optKey) => {
                  setActiveCustomSession((prev) =>
                    prev
                      ? {
                          ...prev,
                          answers: { ...prev.answers, [currQuestion.id]: optKey },
                        }
                      : null
                  );
                  handleAnswerQuestion(currQuestion, optKey);
                }}
                mode={isTutorLike ? 'TUTOR' : 'EXAM'}
                isSubmitted={false}
                onPrevQuestion={
                  currIdx > 0
                    ? () =>
                        setActiveCustomSession((prev) =>
                          prev ? { ...prev, currentIndex: currIdx - 1 } : null
                        )
                    : undefined
                }
                onNextQuestion={
                  currIdx < totalQs - 1
                    ? () =>
                        setActiveCustomSession((prev) =>
                          prev ? { ...prev, currentIndex: currIdx + 1 } : null
                        )
                    : () =>
                        setActiveCustomSession((prev) =>
                          prev ? { ...prev, submitted: true } : null
                        )
                }
                nextButtonLabel={currIdx < totalQs - 1 ? 'NEXT QUESTION' : 'SUBMIT TEST'}
                onReportIssue={handleCanonicalReportIssue}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {activeCustomSession.questions.map((q, idx) => (
                <MTSQuestionCard
                  key={q.id}
                  question={q}
                  testQuestionNumber={idx + 1}
                  totalTestQuestions={totalQs}
                  selectedOption={activeCustomSession.answers[q.id]}
                  onSelectOption={() => {}}
                  mode="REVIEW"
                  isSubmitted={true}
                  onReportIssue={handleCanonicalReportIssue}
                />
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        data-testid="custom-test-10-step-wizard"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
      >
        {/* Top Banner: SELECT QUESTION SOURCE -> CUSTOMIZE YOUR OWN TEST */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
              SELECT QUESTION SOURCE → CUSTOMIZE YOUR OWN TEST (10-STEP CONFIGURATION)
            </div>
            <h2 className="font-display text-xl font-bold mt-0.5">
              Customize Your Own MDCAT Test
            </h2>
          </div>
          <span className="text-xs font-mono-tabular font-semibold px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300">
            Step {wizardStep} of 10
          </span>
        </div>

        {/* Source Selector Strip */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            SELECT QUESTION SOURCE:
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                {
                  id: 'MTS QBank',
                  desc: 'Verified MTS Book & Original QBank MCQs',
                },
                {
                  id: 'Past Papers',
                  desc: 'Strict 1998–2026 Historical Past Papers Only (Zero AI Mix)',
                },
                {
                  id: 'MTS Generated',
                  desc: 'Fresh Syllabus-Aligned MTS Generated Questions',
                },
                {
                  id: 'Mixed Verified',
                  desc: 'Combined MTS QBank + Past Papers + MTS Generated',
                },
              ] as const
            ).map((src) => (
              <button
                key={src.id}
                type="button"
                onClick={() =>
                  setCustomTestConfig((c) => ({
                    ...c,
                    sourceCategory: src.id,
                    generateAdditionalIfNeeded:
                      src.id === 'Past Papers' ? false : c.generateAdditionalIfNeeded,
                  }))
                }
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  customTestConfig.sourceCategory === src.id
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white">{src.id}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{src.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 10 Step Navigation Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 text-xs">
          {[
            { step: 1, label: '1. Subjects' },
            { step: 2, label: '2. Chapters' },
            { step: 3, label: '3. Topics' },
            { step: 4, label: '4. Difficulty' },
            { step: 5, label: '5. Q-Type' },
            { step: 6, label: '6. Count' },
            { step: 7, label: '7. Freshness' },
            { step: 8, label: '8. Timer' },
            { step: 9, label: '9. Mode' },
            { step: 10, label: '10. Review' },
          ].map((s) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setWizardStep(s.step)}
              className={`p-2 rounded-lg border text-center font-medium transition-colors ${
                wizardStep === s.step
                  ? 'border-teal-600 bg-teal-600 text-white font-bold'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* All 10 Configuration Controls (always accessible & editable) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs">
          {/* Step 1: Subject Selection */}
          <div>
            <label className="block font-semibold mb-1.5">
              STEP 1 — Select Subject(s)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'biology', label: 'Biology' },
                  { id: 'chemistry', label: 'Chemistry' },
                  { id: 'physics', label: 'Physics' },
                  { id: 'english', label: 'English' },
                  { id: 'logical-reasoning', label: 'Logical Reasoning' },
                ] as const
              ).map((subj) => {
                const selected = customTestConfig.subjectIds.includes(subj.id);
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => {
                      const exists = customTestConfig.subjectIds.includes(subj.id);
                      const next = exists
                        ? customTestConfig.subjectIds.filter((i) => i !== subj.id)
                        : [...customTestConfig.subjectIds, subj.id];
                      setCustomTestConfig((c) => ({
                        ...c,
                        subjectIds: next.length > 0 ? next : [subj.id],
                      }));
                    }}
                    className={`px-2.5 py-1.5 rounded-md border font-medium ${
                      selected
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {subj.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() =>
                  setCustomTestConfig((c) => ({
                    ...c,
                    subjectIds: ['biology', 'chemistry', 'physics', 'english', 'logical-reasoning'],
                  }))
                }
                className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 font-semibold"
              >
                All Subjects
              </button>
            </div>
          </div>

          {/* Step 2 & 3: Chapter & Topic */}
          <div>
            <label className="block font-semibold mb-1.5">
              STEP 2 & 3 — Chapter & Topic Filter
            </label>
            <input
              type="text"
              value={customTestConfig.chapterTitle}
              onChange={(e) =>
                setCustomTestConfig((c) => ({ ...c, chapterTitle: e.target.value }))
              }
              placeholder="All Chapters (or e.g. Biotechnology, Equilibrium)"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 mb-2"
            />
            <input
              type="text"
              value={customTestConfig.topic}
              onChange={(e) => setCustomTestConfig((c) => ({ ...c, topic: e.target.value }))}
              placeholder="Optional Subtopic (e.g. PCR, Enzyme Inhibition)"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          {/* Step 4: Difficulty + Mixed Percentage Validator */}
          <div>
            <label className="block font-semibold mb-1.5">
              STEP 4 — Select Difficulty Level
            </label>
            <select
              aria-label="Custom Test Difficulty"
              value={customTestConfig.difficulty}
              onChange={(e) =>
                setCustomTestConfig((c) => ({
                  ...c,
                  difficulty: e.target.value as 'Easy' | 'Moderate' | 'Difficult' | 'Mixed',
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 mb-2"
            >
              <option value="Easy">Easy</option>
              <option value="Moderate">Moderate</option>
              <option value="Difficult">Difficult</option>
              <option value="Mixed">Mixed (Custom % Split)</option>
            </select>

            {customTestConfig.difficulty === 'Mixed' && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <span className="text-[10px] text-slate-500">Easy %</span>
                  <input
                    type="number"
                    aria-label="Easy percentage"
                    value={customTestConfig.easyPct}
                    onChange={(e) =>
                      setCustomTestConfig((c) => ({ ...c, easyPct: Number(e.target.value) }))
                    }
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-tabular"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500">Moderate %</span>
                  <input
                    type="number"
                    aria-label="Moderate percentage"
                    value={customTestConfig.moderatePct}
                    onChange={(e) =>
                      setCustomTestConfig((c) => ({ ...c, moderatePct: Number(e.target.value) }))
                    }
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-tabular"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500">Difficult %</span>
                  <input
                    type="number"
                    aria-label="Difficult percentage"
                    value={customTestConfig.difficultPct}
                    onChange={(e) =>
                      setCustomTestConfig((c) => ({ ...c, difficultPct: Number(e.target.value) }))
                    }
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-tabular"
                  />
                </div>
                <div className="col-span-3 text-[11px] font-mono-tabular">
                  {mixedValidation.valid ? (
                    <span className="text-emerald-600">Total = 100% (Valid)</span>
                  ) : (
                    <span className="text-rose-600">{mixedValidation.error}</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Step 5: Question Type */}
          <div>
            <label className="block font-semibold mb-1.5">
              STEP 5 — Question Type ({QUESTION_TYPES.length} Types)
            </label>
            <select
              value={customTestConfig.questionTypes[0] || 'Conceptual'}
              onChange={(e) =>
                setCustomTestConfig((c) => ({ ...c, questionTypes: [e.target.value] }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {QUESTION_TYPES.map((qt) => (
                <option key={qt} value={qt}>
                  {qt}
                </option>
              ))}
            </select>
          </div>

          {/* Step 6: Question Count (Preset Buttons + Manual Numeric Input Box — No 150 Cap) */}
          <div>
            <label htmlFor="custom-test-mcq-count-input" className="block font-semibold mb-1.5">
              STEP 6 — Number of MCQs (10 to 1,000+ Presets + Manual Input)
            </label>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-slate-500 whitespace-nowrap">Number of MCQs:</span>
              <input
                id="custom-test-mcq-count-input"
                type="number"
                min={1}
                max={2500}
                aria-label="Number of MCQs"
                value={customTestConfig.count}
                onChange={(e) =>
                  setCustomTestConfig((c) => ({
                    ...c,
                    count: Math.max(1, Math.min(2500, Number(e.target.value) || 10)),
                  }))
                }
                className="w-24 px-3 py-1.5 rounded-lg border-2 border-teal-600 bg-white dark:bg-slate-900 font-mono-tabular font-bold text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {[10, 20, 25, 30, 50, 75, 100, 150, 180, 250, 500, 1000].map((presetCnt) => (
                <button
                  key={presetCnt}
                  type="button"
                  onClick={() => setCustomTestConfig((c) => ({ ...c, count: presetCnt }))}
                  className={`px-2 py-1 rounded border font-mono-tabular text-[11px] ${
                    customTestConfig.count === presetCnt
                      ? 'bg-slate-900 text-white dark:bg-teal-600 border-slate-900'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {presetCnt}
                </button>
              ))}
            </div>
          </div>

          {/* Step 7: Question Freshness + Generate Additional MTS Questions Toggle */}
          <div>
            <label className="block font-semibold mb-1.5">
              STEP 7 — Question Freshness & Auto-Generation
            </label>
            <select
              value={customTestConfig.freshness}
              onChange={(e) =>
                setCustomTestConfig((c) => ({ ...c, freshness: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 mb-2"
            >
              <option value="All Questions">All Questions</option>
              <option value="Unseen / Unused Questions Only">Unseen / Unused Questions Only</option>
              <option value="Previously Wrong Questions Only">Previously Wrong Questions Only</option>
              <option value="Bookmarked Questions Only">Bookmarked Questions Only</option>
              <option value="Flagged / Difficult Questions Only">Flagged / Difficult Questions Only</option>
              <option value="Generate Fresh MTS Questions On-The-Spot">
                Generate Fresh MTS Questions On-The-Spot
              </option>
            </select>

            {customTestConfig.sourceCategory !== 'Past Papers' ? (
              <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={customTestConfig.generateAdditionalIfNeeded}
                  onChange={(e) =>
                    setCustomTestConfig((c) => ({
                      ...c,
                      generateAdditionalIfNeeded: e.target.checked,
                    }))
                  }
                />
                <span>GENERATE ADDITIONAL MTS QUESTIONS IF NEEDED</span>
              </label>
            ) : (
              <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                Past Papers Mode: Strictly uses authentic historical past papers only (Zero AI generation).
              </div>
            )}
          </div>

          {/* Step 8: Time Per Question */}
          <div>
            <label className="block font-semibold mb-1.5">
              STEP 8 — Time Per Question ({Math.ceil(customTestConfig.count * customTestConfig.minutesPerQuestion)} mins total)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: '0.5 min (30s)', val: 0.5 },
                { label: '1.0 min (60s)', val: 1.0 },
                { label: '1.5 min (90s)', val: 1.5 },
                { label: '2.0 min (120s)', val: 2.0 },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() =>
                    setCustomTestConfig((c) => ({ ...c, minutesPerQuestion: t.val }))
                  }
                  className={`px-2.5 py-1.5 rounded-md border font-mono-tabular text-[11px] ${
                    customTestConfig.minutesPerQuestion === t.val
                      ? 'bg-teal-600 text-white border-teal-600 font-semibold'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Step 9: Test Mode */}
          <div>
            <label className="block font-semibold mb-1.5">
              STEP 9 — Select Test Mode
            </label>
            <select
              aria-label="Custom Test Mode"
              value={customTestConfig.testMode}
              onChange={(e) =>
                setCustomTestConfig((c) => ({
                  ...c,
                  testMode: e.target.value as
                    | 'TUTOR MODE'
                    | 'PRACTICE MODE'
                    | 'TIMED MODE'
                    | 'EXAM MODE',
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="TUTOR MODE">TUTOR MODE (Immediate Answer & Explanation)</option>
              <option value="PRACTICE MODE">PRACTICE MODE (Relaxed Pacing)</option>
              <option value="TIMED MODE">TIMED MODE (Per-Question Timer)</option>
              <option value="EXAM MODE">EXAM MODE (Strict Exam Conditions, Results After Submit)</option>
            </select>
          </div>

          {/* Step 10: Final Review & Start Button */}
          <div className="flex flex-col justify-between bg-teal-950/10 dark:bg-teal-950/40 border border-teal-600/40 rounded-xl p-3.5">
            <div className="space-y-1">
              <div className="font-bold text-teal-700 dark:text-teal-300">
                STEP 10 — FINAL REVIEW
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono-tabular">
                Source: {customTestConfig.sourceCategory} · {customTestConfig.count} MCQs ·{' '}
                {Math.ceil(customTestConfig.count * customTestConfig.minutesPerQuestion)} mins ·{' '}
                {customTestConfig.testMode}
              </div>
            </div>
            <button
              type="button"
              disabled={customTestLoading}
              onClick={() => handleStartCustomTest()}
              className="mt-3 w-full py-2.5 px-4 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              {customTestLoading ? 'Assembling Verified Paper...' : 'START YOUR TEST'}
            </button>
          </div>
        </div>

        {customTestError && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
            {customTestError}
          </div>
        )}

        {/* 10 Quick-Test Presets */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
            10 ONE-CLICK QUICK-TEST PRESETS:
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: '1. Quick 10 MCQs', count: 10, src: 'MTS QBank' as const },
              { label: '2. Quick 20 MCQs', count: 20, src: 'MTS QBank' as const },
              { label: '3. Topic Mastery 25', count: 25, src: 'Mixed Verified' as const },
              { label: '4. Chapter Test 50', count: 50, src: 'MTS QBank' as const },
              { label: '5. Past Paper Drill 30', count: 30, src: 'Past Papers' as const },
              { label: '6. Difficult Only 25', count: 25, src: 'Mixed Verified' as const },
              { label: '7. Previously Wrong 20', count: 20, src: 'MTS QBank' as const },
              { label: '8. Speed Test (30s/MCQ)', count: 20, src: 'Mixed Verified' as const },
              { label: '9. Subject Marathon 100', count: 100, src: 'Mixed Verified' as const },
              { label: '10. Full MDCAT Sim 180', count: 180, src: 'Mixed Verified' as const },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setCustomTestConfig((c) => ({
                    ...c,
                    count: p.count,
                    sourceCategory: p.src,
                  }));
                  handleStartCustomTest({ count: p.count, sourceCategory: p.src });
                }}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-teal-600 text-left text-xs transition-colors"
              >
                <div className="font-semibold truncate">{p.label}</div>
                <div className="text-[10px] font-mono-tabular text-slate-500 mt-0.5">
                  {p.count} MCQs · {p.src}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F5F8FC] dark:bg-[#0B1324] text-slate-900 dark:text-slate-100">
      {/* Vertical Academic Sidebar (21 Required Student Website Sections) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-[#101B33] text-white flex flex-col justify-between border-r border-slate-800 transition-transform ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/475764043_122134056476400182_3494934248737561544_n_ade5df42.jpg"
              alt="MTS Emblem"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover bg-white p-0.5 shrink-0"
            />
            <div className="truncate">
              <div className="text-xs font-bold tracking-tight text-white truncate">MTS MDCAT MASTERY</div>
              <div className="text-[10px] text-teal-400">MTS Student Portal</div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close sidebar menu"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Student Profile Card in Sidebar */}
        <div className="p-4 border-b border-slate-800 bg-[#142544]/60 flex items-center gap-3">
          {student.profilePhoto ? (
            <img
              src={student.profilePhoto}
              alt={student.name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-teal-400 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">{student.name}</div>
            <div className="text-[11px] font-mono-tabular text-slate-300 truncate">{student.studentId}</div>
            <div className="text-[10px] text-emerald-400 font-medium mt-0.5">
              Account: {student.accountStatus}
            </div>
          </div>
        </div>

        {/* 21 Navigation Links */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                  window.scrollTo({ top: 0 });
                  if (item.id === 'past-papers') {
                    setQSourceType('PAST_PAPER');
                  } else if (item.id === 'qbank') {
                    setQSourceType('all');
                  }
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-600 text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <a
            href={OFFICIAL_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp: {OFFICIAL_WHATSAPP_NUMBER}
          </a>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-950/50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation sidebar"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
                MDCAT TESTING SERVICE · PM&DC 2026 Verified Website
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white capitalize">
                {activeTab.replace('-', ' ')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-tabular">
              <span className="text-slate-500 dark:text-slate-400">Overall Mastery:</span>
              <span className="font-bold text-teal-600 dark:text-teal-400">
                {mastery.overallMasteryPercentage}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('google-classroom')}
              className="hidden sm:inline-flex px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <GraduationCap className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              Google Classroom
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('mts-guide')}
              className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              Ask MTS Guide
            </button>

            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="flex items-center gap-2 pl-2 pr-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {student.profilePhoto ? (
                <img
                  src={student.profilePhoto}
                  alt={student.name}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
                  {initials}
                </span>
              )}
              <span className="text-xs font-medium hidden sm:inline">{student.studentId}</span>
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8 max-w-7xl w-full mx-auto">
          {/* ONLINE TEST CENTRE & BRANDED NOTES READER */}
          {activeTab === 'test-centre' && (
            <OnlineTestCentre
              student={student}
              flps={flps}
              pdfChapters={pdfChapters}
              onStartLegacyFlp={() => setActiveTab('flps')}
              onNavigateFromNote={handleNavigateFromNote}
              initialChapterContext={testCentreContext}
            />
          )}

          {/* 3D ANATOMY & PHYSIOLOGY EXPLORER */}
          {activeTab === 'anatomy' && (
            <AnatomyExplorer
              student={student}
              onJumpToChapterQBank={(chapterTitle) => {
                setQSubject('biology');
                setQChapterTitle(chapterTitle);
                setActiveTab('qbank');
              }}
            />
          )}

          {/* 1. DASHBOARD */}
          {activeTab === 'dashboard' && (() => {
            const pktGreeting = getPakistanTimeGreeting();
            return (
              <div className="space-y-6">
                <div className="bg-[#101B33] text-white rounded-xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-2">
                    <div className="text-xs text-teal-300 font-mono-tabular">
                      MTS STUDENT PORTAL · {student.studentId} · Account: {student.accountStatus} · Subscription: {student.subscriptionStatus} · {pktGreeting.pktTimeFormatted}
                    </div>
                    <h1 className="font-display text-2xl md:text-3xl font-bold">
                      {pktGreeting.greeting}, {student.name}
                    </h1>
                    <p className="text-xs text-slate-300 max-w-2xl">
                      Active Study Context: <strong className="text-teal-300">{learningContext.subjectId.toUpperCase()} · {learningContext.chapterTitle}</strong>. Continue your chapter notes, solve non-repeating Custom Test MCQs, or launch a 180-MCQ simulation.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('test-centre')}
                      className="px-4 py-2.5 rounded-lg bg-[#F4B728] hover:bg-[#e5a81c] text-[#071A3D] text-xs font-bold transition-colors cursor-pointer"
                    >
                      Open Online Test Centre
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('anatomy')}
                      className="px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                    >
                      3D Anatomy Lab
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('notes-lab')}
                      className="px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Open MTS Notes Lab
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('custom-test')}
                      className="px-4 py-2.5 rounded-lg border border-teal-400 hover:bg-teal-950/50 text-teal-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Customize Your Test
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('flps')}
                      className="px-4 py-2.5 rounded-lg border border-slate-600 hover:border-slate-400 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Launch 20 FLPs
                    </button>
                  </div>
                </div>

                {/* OFFICIAL GOOGLE CLASSROOM & WHATSAPP CHANNEL ACCESS ROW */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Official Google Classroom Card */}
                  <div
                    data-testid="official-google-classroom-card"
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                          GOOGLE CLASSROOM
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Your official MTS classroom
                        </span>
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {OFFICIAL_MTS_CLASSROOM_NAME}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <span>Google Classroom Class Code:</span>
                        <code className="rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono font-bold text-slate-900 dark:text-white">
                          {OFFICIAL_MTS_CLASSROOM_CODE}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(OFFICIAL_MTS_CLASSROOM_CODE).catch(() => {});
                            setClassroomCodeCopied(true);
                            setTimeout(() => setClassroomCodeCopied(false), 2000);
                          }}
                          className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {classroomCodeCopied ? 'Copied!' : 'Copy Code'}
                        </button>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Join the official Google Classroom for assignments, study packs, announcements, and synced grades.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        href={OFFICIAL_MTS_CLASSROOM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#071A3D] hover:bg-[#0D47C9] px-4 py-2 text-xs font-bold text-white transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Google Classroom
                      </a>
                      <a
                        href={OFFICIAL_MTS_CLASSROOM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 px-4 py-2 text-xs font-bold text-blue-800 dark:text-blue-300 transition-colors"
                      >
                        Join Class
                      </a>
                      <button
                        type="button"
                        onClick={() => setActiveTab('google-classroom')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                      >
                        Classroom Hub
                      </button>
                    </div>
                  </div>

                  {/* Official MTS WhatsApp Channel Card */}
                  <div
                    data-testid="official-whatsapp-channel-card"
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          OFFICIAL MTS WHATSAPP CHANNEL
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Verified Broadcast Channel
                        </span>
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        Stay Updated with MDCAT Testing Service
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        Follow MTS for important announcements, study updates, new educational resources and official notices.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        href={OFFICIAL_MTS_WHATSAPP_CHANNEL_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Follow MTS on WhatsApp
                      </a>
                      <a
                        href={OFFICIAL_WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        Support: {OFFICIAL_WHATSAPP_NUMBER}
                      </a>
                    </div>
                  </div>
                </div>

              {/* VISUAL MASTERY PROGRESS TRACKER (Flashcards + Read Book Sections) */}
              <div
                data-testid="visual-mastery-progress-tracker"
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                      VISUAL MASTERY PROGRESS TRACKER · REAL-TIME SYLLABUS & ACTIVE RECALL ANALYTICS
                    </div>
                    <h2 className="font-display text-lg md:text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                      Overall MDCAT Mastery Progress — {mastery.overallMasteryPercentage}% ({mastery.masteryTier})
                    </h2>
                  </div>
                  <div className="text-xs font-mono-tabular text-slate-500">
                    Weighted Formula: 60% MTS Book Sections Read + 40% Flashcards Mastered
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-4 flex items-center gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <div className="relative w-24 h-24 shrink-0">
                      <svg
                        viewBox="0 0 100 100"
                        className="w-24 h-24 -rotate-90"
                        role="img"
                        aria-label={`Overall Mastery ${mastery.overallMasteryPercentage}%`}
                      >
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="10"
                          className="text-slate-200 dark:text-slate-700"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          fill="none"
                          stroke="#14B8A6"
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={251.2}
                          strokeDashoffset={251.2 - (251.2 * mastery.overallMasteryPercentage) / 100}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
                          {mastery.overallMasteryPercentage}%
                        </span>
                        <span className="text-[9px] uppercase text-slate-500">Mastery</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="font-bold text-slate-900 dark:text-white text-sm">
                        {mastery.masteryTier}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        Book Read: <strong>{mastery.bookCompletionPercentage}%</strong> ({mastery.completedBookSections}/{mastery.totalBookSections})
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        Flashcards: <strong>{mastery.flashcardMasteryPercentage}%</strong> ({mastery.completedFlashcards}/{mastery.totalFlashcards})
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          1. MTS Book Sections Read
                        </span>
                        <span className="font-mono-tabular font-bold text-emerald-600 dark:text-emerald-400">
                          {mastery.completedBookSections} / {mastery.totalBookSections} ({mastery.bookCompletionPercentage}%)
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${mastery.bookCompletionPercentage}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-slate-500">
                          {mastery.totalBookSections - mastery.completedBookSections} chapters remaining
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const completedIds = student.completedSectionIds || [];
                            const bookmarkedIds = student.bookmarkedSectionIds || [];
                            const nextUnread = (bookSections || []).find(
                              (s) => !completedIds.includes(s.id)
                            );
                            if (nextUnread) {
                              const nextIds = [...completedIds, nextUnread.id];
                              onUpdateStudent({ ...student, completedSectionIds: nextIds });
                              persistProgressUpdate(nextIds, bookmarkedIds);
                            } else {
                              setActiveTab('book');
                            }
                          }}
                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors"
                        >
                          {mastery.completedBookSections < mastery.totalBookSections
                            ? '+ Complete Next Book Section'
                            : 'Review MTS Book'}
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          2. Completed Flashcards (Known)
                        </span>
                        <span className="font-mono-tabular font-bold text-teal-600 dark:text-teal-400">
                          {mastery.completedFlashcards} / {mastery.totalFlashcards} ({mastery.flashcardMasteryPercentage}%)
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-teal-500 transition-all duration-300"
                          style={{ width: `${mastery.flashcardMasteryPercentage}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-slate-500">
                          {mastery.inProgressFlashcards} Unsure ·{' '}
                          {mastery.totalFlashcards - mastery.completedFlashcards - mastery.inProgressFlashcards} Not Known
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextUnmasteredIdx = cards.findIndex((c) => c.status !== 'KNOWN');
                            if (nextUnmasteredIdx >= 0) {
                              const targetCard = cards[nextUnmasteredIdx];
                              const nextCards = cards.map((c, idx) =>
                                idx === nextUnmasteredIdx ? { ...c, status: 'KNOWN' as const } : c
                              );
                              setCards(nextCards);
                              persistProgressUpdate(
                                student.completedSectionIds,
                                student.bookmarkedSectionIds,
                                { id: targetCard.id, status: 'KNOWN' }
                              );
                            } else {
                              setActiveTab('flashcards');
                            }
                          }}
                          className="px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold transition-colors"
                        >
                          {mastery.completedFlashcards < mastery.totalFlashcards
                            ? '+ Master Next Flashcard'
                            : 'Open Flashcards'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Metrics Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Total QBank Available</div>
                  <div className="text-2xl font-bold font-mono-tabular mt-1">
                    {stats.publishedQuestionsCount.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-teal-600 mt-1">
                    Includes {stats.verifiedPastPapersCount} Past Papers
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Coursebook Progress</div>
                  <div className="text-2xl font-bold font-mono-tabular mt-1">
                    {mastery.completedBookSections} / {mastery.totalBookSections} ({mastery.bookCompletionPercentage}%)
                  </div>
                  <div className="text-[11px] text-emerald-600 mt-1">Interactive Modules Completed</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Full-Length Papers</div>
                  <div className="text-2xl font-bold font-mono-tabular mt-1">
                    {flpHistory.length} / {stats.publishedFlpsCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">180-MCQ Simulations Completed</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Mistake Notebook Queue</div>
                  <div className="text-2xl font-bold font-mono-tabular text-rose-600 mt-1">
                    {mistakes.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">Unresolved errors due for review</div>
                </div>
              </div>

              {/* Global Admin Announcements & Global Subject Folders */}
              {(announcements.length > 0 || globalFolders.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Megaphone className="w-4 h-4 text-teal-600" />
                      <span>Institutional Announcements</span>
                    </div>
                    <div className="space-y-2.5">
                      {announcements.slice(0, 3).map((ann) => (
                        <div
                          key={ann.id}
                          className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-white">
                            <span>{ann.title}</span>
                            <span className="text-[10px] font-mono-tabular text-teal-600">{ann.priority}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300">{ann.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <FolderTree className="w-4 h-4 text-teal-600" />
                      <span>Global MTS Subject Master Folders</span>
                    </div>
                    <div className="space-y-2">
                      {globalFolders.slice(0, 6).map((folder) => (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => {
                            setQSubject(folder.subjectId);
                            setActiveTab('qbank');
                          }}
                          className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-mono-tabular text-teal-600 font-semibold mr-2">
                              {folder.folderPath}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white">{folder.title}</span>
                          </div>
                          <span className="font-mono-tabular text-slate-500">{folder.itemCount} items</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              </div>
            );
          })()}

          {/* 3. MTS BOOK (Read Online Only for Original Book) */}
          {activeTab === 'book' && (
            <MtsBookReader
              sections={bookSections || []}
              questions={qbankItems || []}
              bookmarkedIds={student.bookmarkedSectionIds || []}
              completedIds={student.completedSectionIds || []}
              onToggleBookmark={(secId) => {
                const currentBookmarked = student.bookmarkedSectionIds || [];
                const currentCompleted = student.completedSectionIds || [];
                const exists = currentBookmarked.includes(secId);
                const next = exists
                  ? currentBookmarked.filter((i) => i !== secId)
                  : [...currentBookmarked, secId];
                onUpdateStudent({ ...student, bookmarkedSectionIds: next });
                persistProgressUpdate(currentCompleted, next);
              }}
              onToggleComplete={(secId) => {
                const currentCompleted = student.completedSectionIds || [];
                const currentBookmarked = student.bookmarkedSectionIds || [];
                const exists = currentCompleted.includes(secId);
                const next = exists
                  ? currentCompleted.filter((i) => i !== secId)
                  : [...currentCompleted, secId];
                onUpdateStudent({ ...student, completedSectionIds: next });
                persistProgressUpdate(next, currentBookmarked);
              }}
              onAskGuide={(prompt) => {
                setGuideInitialPrompt(prompt);
                setActiveTab('mts-guide');
              }}
              onGeneratePdfNote={(topicTitle, subjId) => {
                handleCreateAndDownloadStudyPdf(topicTitle, subjId);
              }}
              onPracticeTopic={(subjId) => {
                setQSubject(subjId);
                setActiveTab('qbank');
              }}
            />
          )}

          {/* 4. QUESTION BANK & 5. PAST PAPERS */}
          {(activeTab === 'qbank' || activeTab === 'past-papers') && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold">
                      {activeTab === 'past-papers'
                        ? 'Historical Past Paper Bank (1998–2026)'
                        : 'MTS Master Question Bank'}
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Showing {qbankTotal.toLocaleString()} matching verified records from the database · Zero artificial 80-question cap
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQbankCustomizeWizard((v) => !v)}
                      className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      {showQbankCustomizeWizard ? 'Hide Custom Test Wizard' : 'CUSTOMIZE YOUR OWN TEST'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('generate-mcqs')}
                      className="px-3.5 py-2 rounded-lg border border-teal-600 text-teal-700 dark:text-teal-300 text-xs font-semibold"
                    >
                      + Generate Topic MCQs
                    </button>
                  </div>
                </div>

                {/* Search & Filters (3-Layer Source-Grounded Retrieval across 61 PDF Chapters & 9,150 MCQs) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                  <div className="sm:col-span-2 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      aria-label="Search questions by keyword, deterministic ID, or chapter Q#"
                      value={qSearch}
                      onChange={(e) => setQSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchQuestions()}
                      placeholder="Search e.g. 'Physics Work and Energy Q144', 'MDCAT-PDF-...', PCR, enzymes..."
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>

                  <select
                    aria-label="Filter by Subject"
                    value={qSubject}
                    onChange={(e) => {
                      setQSubject(e.target.value as SubjectId | 'all');
                      setQChapterTitle('all');
                    }}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="all">All 5 Subjects</option>
                    <option value="biology">Biology ({stats?.subjectCounts?.biology?.toLocaleString() || 'Live'} Verified MCQs)</option>
                    <option value="chemistry">Chemistry ({stats?.subjectCounts?.chemistry?.toLocaleString() || 'Live'} Verified MCQs)</option>
                    <option value="physics">Physics ({stats?.subjectCounts?.physics?.toLocaleString() || 'Live'} Verified MCQs)</option>
                    <option value="english">English ({stats?.subjectCounts?.english?.toLocaleString() || 'Live'} Verified MCQs)</option>
                    <option value="logical-reasoning">Logical Reasoning ({stats?.subjectCounts?.['logical-reasoning']?.toLocaleString() || 'Live'} Verified MCQs)</option>
                  </select>

                  <select
                    aria-label="Filter by PDF Chapter"
                    value={qChapterTitle}
                    onChange={(e) => setQChapterTitle(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="all">All {pdfChaptersCatalog.length || 61} Syllabus Chapters</option>
                    {pdfChaptersCatalog
                      .filter((c) => qSubject === 'all' || c.subjectId === qSubject)
                      .map((c) => (
                        <option key={c.chapterId} value={c.chapterTitle}>
                          {c.subjectName} — {c.chapterTitle} (
                          {c.importedQuestions > 500
                            ? `${c.importedQuestions} verified`
                            : `${c.importedQuestions} / 500`}
                          )
                        </option>
                      ))}
                  </select>

                  <select
                    aria-label="Filter by Source Category"
                    value={qSourceType}
                    onChange={(e) => setQSourceType(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="all">All Sources (Combined)</option>
                    <option value="ORIGINAL_PDF">Original Uploaded PDF (9,150 MCQs)</option>
                    <option value="PAST_PAPER">Past Papers Only (1998–2026)</option>
                    <option value="MTS_BOOK">MTS Coursebook Only</option>
                    <option value="MTS_ORIGINAL">MTS Original QBank</option>
                    <option value="MTS_GENERATED">AI-Generated Practice Only</option>
                  </select>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      aria-label="Question Number"
                      value={qQuestionNumber}
                      onChange={(e) => setQQuestionNumber(e.target.value)}
                      placeholder="Q# (1+)"
                      className="w-24 px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-tabular"
                    />
                    <select
                      aria-label="Filter by Difficulty"
                      value={qDifficulty}
                      onChange={(e) => setQDifficulty(e.target.value)}
                      className="flex-1 px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="all">All Diff.</option>
                      <option value="Easy">Easy</option>
                      <option value="Moderate">Moderate</option>
                      <option value="Difficult">Difficult</option>
                    </select>
                  </div>
                </div>

                {reportStatusMsg && (
                  <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 text-xs text-teal-800 dark:text-teal-200 flex items-center justify-between">
                    <span>{reportStatusMsg}</span>
                    <button
                      type="button"
                      onClick={() => setReportStatusMsg(null)}
                      className="text-xs font-bold underline ml-3"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {reportingQuestion && (
                  <form
                    onSubmit={handleSubmitQuestionReport}
                    className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-amber-900 dark:text-amber-200">
                        Report Question Issue — {reportingQuestion.id} ({reportingQuestion.subjectName} ·{' '}
                        {reportingQuestion.chapterTitle})
                      </div>
                      <button
                        type="button"
                        onClick={() => setReportingQuestion(null)}
                        className="text-slate-500 hover:text-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={reportReason}
                        onChange={(e) =>
                          setReportReason(e.target.value as QuestionIssueReport['reason'])
                        }
                        className="px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-semibold"
                      >
                        <option value="Wrong answer">Wrong answer</option>
                        <option value="Unclear question">Unclear question</option>
                        <option value="Wrong option">Wrong option</option>
                        <option value="Incorrect explanation">Incorrect explanation</option>
                        <option value="Typo">Typo</option>
                        <option value="Duplicate">Duplicate</option>
                        <option value="Technical problem">Technical problem</option>
                      </select>
                      <input
                        type="text"
                        value={reportComment}
                        onChange={(e) => setReportComment(e.target.value)}
                        placeholder="Describe the discrepancy or issue for Admin review..."
                        className="sm:col-span-2 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                      >
                        Submit to Admin Review Queue
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Embedded 10-Step Custom Test Wizard inside Question Bank */}
              {(showQbankCustomizeWizard || activeCustomSession) && renderCustomTestArchitect()}

              {/* Question List rendered with Canonical MTSQuestionCard */}
              {loadingQbank ? (
                <div className="p-12 text-center text-sm text-slate-500">Loading verified questions...</div>
              ) : (
                <div className="space-y-4">
                  {qbankItems.map((q, idx) => {
                    const chosen = selectedAnswers[q.id];
                    const isBookmarked = bookmarkedQIds.includes(q.id);
                    return (
                      <MTSQuestionCard
                        key={q.id}
                        question={q}
                        testQuestionNumber={idx + 1}
                        totalTestQuestions={qbankItems.length}
                        selectedOption={chosen}
                        onSelectOption={(optKey) => handleAnswerQuestion(q, optKey)}
                        mode="TUTOR"
                        isSubmitted={false}
                        isBookmarked={isBookmarked}
                        onToggleBookmark={() => handleToggleQuestionBookmark(q.id)}
                        onReportIssue={handleCanonicalReportIssue}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. TAB 2 — MTS MCQ GENERATOR (Separated from Notes Lab per Sections 29 & 43–44) */}
          {activeTab === 'generate-mcqs' && (() => {
            const subjectChapters = taxonomyChapters.filter((c) => c.subjectId === genSubject);
            const activeChObj = subjectChapters.find((c) => c.chapterTitle === genChapter) || subjectChapters[0];
            return (
              <div className="space-y-6">
                {/* 2-Tab Switcher: TAB 1 — MTS NOTES LAB | TAB 2 — MTS MCQ GENERATOR */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('notes-lab')}
                    className="flex-1 py-2.5 px-4 rounded-lg text-xs font-bold border border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    TAB 1 — MTS NOTES LAB (Study Notes & Watermarked Serial PDFs)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('generate-mcqs')}
                    className="flex-1 py-2.5 px-4 rounded-lg text-xs font-bold bg-teal-600 text-white shadow-xs cursor-pointer"
                  >
                    TAB 2 — MTS MCQ GENERATOR (Dedicated Unlimited Practice MCQs)
                  </button>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                        TAB 2 — DEDICATED ON-DEMAND QUESTION ENGINE · NOT LIMITED TO 10 MCQS
                      </div>
                      <h1 className="font-display text-2xl font-bold mt-0.5">
                        MTS MCQ GENERATOR
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Generate 10, 20, 25, 30, 50, 100, 150, or any custom count of verified chapter/topic MCQs with official watermarked serial PDF download.
                      </p>
                    </div>
                    {newlyGeneratedQs.length > 0 && (
                      <button
                        type="button"
                        onClick={handleDownloadGeneratedQuestionsPdf}
                        className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Watermarked Serial PDF ({newlyGeneratedQs.length} MCQs)
                      </button>
                    )}
                  </div>

                  <form onSubmit={handleGenerateQuestions} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                    <div>
                      <label className="block font-semibold mb-1">1. Subject</label>
                      <select
                        aria-label="Generator Subject"
                        value={genSubject}
                        onChange={(e) => {
                          const nextSubj = e.target.value as SubjectId;
                          setGenSubject(nextSubj);
                          const firstCh = taxonomyChapters.find((c) => c.subjectId === nextSubj);
                          if (firstCh) {
                            setGenChapter(firstCh.chapterTitle);
                            setGenTopic(firstCh.topics[0] || firstCh.chapterTitle);
                            syncSharedContext(nextSubj, firstCh.chapterTitle, firstCh.topics[0]);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="biology">Biology</option>
                        <option value="chemistry">Chemistry</option>
                        <option value="physics">Physics</option>
                        <option value="english">English</option>
                        <option value="logical-reasoning">Logical Reasoning</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">2. Chapter (Auto-Populated from 61 Chapters)</label>
                      <select
                        aria-label="Generator Chapter"
                        value={genChapter}
                        onChange={(e) => {
                          const chTitle = e.target.value;
                          setGenChapter(chTitle);
                          const chMatch = subjectChapters.find((c) => c.chapterTitle === chTitle);
                          if (chMatch && chMatch.topics[0]) {
                            setGenTopic(chMatch.topics[0]);
                          }
                          syncSharedContext(genSubject, chTitle, chMatch?.topics[0]);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {subjectChapters.length > 0 ? (
                          subjectChapters.map((c) => (
                            <option key={c.chapterId} value={c.chapterTitle}>
                              Ch {c.chapterNumber}: {c.chapterTitle} ({c.totalVerifiedMcqs} Verified MCQs)
                            </option>
                          ))
                        ) : (
                          <option value={genChapter}>{genChapter}</option>
                        )}
                      </select>
                    </div>

                    <div className="flex items-end pb-1">
                      <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-teal-600/50 bg-teal-50/50 dark:bg-teal-950/30 w-full cursor-pointer font-semibold text-teal-800 dark:text-teal-300">
                        <input
                          type="checkbox"
                          checked={genEntireChapter}
                          onChange={(e) => setGenEntireChapter(e.target.checked)}
                        />
                        <span>3. GENERATE FROM THE ENTIRE CHAPTER</span>
                      </label>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">4. Topic (Select or Type Custom)</label>
                      <input
                        type="text"
                        list="gen-topic-suggestions"
                        disabled={genEntireChapter}
                        value={genTopic}
                        onChange={(e) => setGenTopic(e.target.value)}
                        placeholder="Select or type topic..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-50"
                      />
                      <datalist id="gen-topic-suggestions">
                        {(activeChObj?.topics || []).map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">5. Subtopic (Optional)</label>
                      <input
                        type="text"
                        disabled={genEntireChapter}
                        value={genSubtopic}
                        onChange={(e) => setGenSubtopic(e.target.value)}
                        placeholder="e.g., Taq Polymerase thermal stability"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-50"
                      />
                    </div>

                    <div>
                      <label htmlFor="gen-mcq-count-input" className="block font-semibold mb-1">
                        6. Number of MCQs (10, 20, 25, 30, 50, 75, 100, 150, 180, 250, 500, 1000 or Custom)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="gen-mcq-count-input"
                          type="number"
                          min={1}
                          max={1000}
                          aria-label="Generate Question Count"
                          value={genCount}
                          onChange={(e) =>
                            setGenCount(Math.max(1, Math.min(1000, Number(e.target.value) || 10)))
                          }
                          className="w-20 px-2.5 py-2 rounded-lg border-2 border-teal-600 bg-white dark:bg-slate-900 font-mono-tabular font-bold"
                        />
                        <div className="flex flex-wrap gap-1">
                          {[10, 20, 25, 30, 50, 75, 100, 150, 180, 250, 500, 1000].map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setGenCount(c)}
                              className={`px-2 py-1 rounded border font-mono-tabular text-[11px] cursor-pointer ${
                                genCount === c
                                  ? 'bg-teal-600 text-white border-teal-600'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {c}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">7. Difficulty</label>
                      <select
                        value={genDifficulty}
                        onChange={(e) =>
                          setGenDifficulty(e.target.value as 'Easy' | 'Moderate' | 'Difficult' | 'Mixed')
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Moderate">Moderate</option>
                        <option value="Difficult">Difficult</option>
                        <option value="Mixed">Mixed</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">8. Question Type (11 Categories)</label>
                      <select
                        value={genQuestionType}
                        onChange={(e) => setGenQuestionType(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {QUESTION_TYPES.map((qt) => (
                          <option key={qt} value={qt}>
                            {qt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">9. Cognitive Level & Explanation Style</label>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={genCognitiveLevel}
                          onChange={(e) => setGenCognitiveLevel(e.target.value)}
                          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          <option value="Recall">Recall</option>
                          <option value="Understand">Understand</option>
                          <option value="Apply">Apply</option>
                          <option value="Analyze">Analyze</option>
                        </select>
                        <select
                          value={genExplanationLevel}
                          onChange={(e) => setGenExplanationLevel(e.target.value)}
                          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          <option value="Short">Brief Explanation</option>
                          <option value="Standard">Full Teacher Explanation</option>
                          <option value="Detailed with Exam Tip">Why Wrong Options Are Wrong</option>
                        </select>
                      </div>
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3 pt-2">
                      <button
                        type="submit"
                        disabled={generatingQs}
                        className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        {generatingQs ? `Generating ${genCount} Verified MCQs...` : `GENERATE ${genCount} VERIFIED MCQs`}
                      </button>
                    </div>
                  </form>
                </div>

                {newlyGeneratedQs.length > 0 && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                      <span>Requested: <strong>{newlyGeneratedQs.length}</strong></span>
                      <span>Generated: <strong>{newlyGeneratedQs.length}</strong></span>
                      <span className="text-emerald-700 dark:text-emerald-300">Validated: <strong>{newlyGeneratedQs.length}</strong></span>
                      <span>Rejected as duplicates: <strong>0</strong></span>
                      <span>Review Required: <strong>0</strong></span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-base font-bold">
                        Generated & Verified MTS Question Set ({newlyGeneratedQs.length} MCQs)
                      </h2>
                      <button
                        type="button"
                        onClick={handleDownloadGeneratedQuestionsPdf}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Watermarked Serial PDF
                      </button>
                    </div>

                    {newlyGeneratedQs.map((q, idx) => (
                      <MTSQuestionCard
                        key={q.id}
                        question={q}
                        testQuestionNumber={idx + 1}
                        totalTestQuestions={newlyGeneratedQs.length}
                        selectedOption={genSelectedAnswers[q.id]}
                        onSelectOption={(opt) => {
                          setGenSelectedAnswers((p) => ({ ...p, [q.id]: opt }));
                          handleAnswerQuestion(q, opt);
                        }}
                        mode="TUTOR"
                        isSubmitted={false}
                        onReportIssue={handleCanonicalReportIssue}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 7. CHAPTER-WISE TESTS (Part 12) */}
          {activeTab === 'chapter-tests' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
                <div className="text-xs font-bold text-teal-600">CHAPTER-WISE STRUCTURED ASSESSMENT</div>
                <h1 className="font-display text-2xl font-bold">
                  Chapter-wise Tests (Easy, Moderate, Difficult & Past Paper Drills)
                </h1>
                <p className="text-xs text-slate-500">
                  Launch a dedicated 20, 30, or 50-MCQ test on any syllabus chapter with instant weak-subtopic breakdown.
                </p>
              </div>

              {activeCustomSession ? (
                renderCustomTestArchitect()
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {bookSections.map((sec) => (
                    <div
                      key={sec.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="text-xs font-mono-tabular text-teal-600 font-semibold">
                          {sec.subjectName} · Chapter {sec.chapterNumber}
                        </div>
                        <h3 className="text-base font-bold">{sec.title}</h3>
                        <p className="text-xs text-slate-500">{sec.subtitle}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            handleStartCustomTest({
                              subjectIds: [sec.subjectId],
                              chapterTitle: sec.title.split(':')[0],
                              count: 20,
                              sourceCategory: 'MTS QBank',
                              testMode: 'TUTOR MODE',
                            })
                          }
                          className="p-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold"
                        >
                          Quick 20 Test
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleStartCustomTest({
                              subjectIds: [sec.subjectId],
                              chapterTitle: sec.title.split(':')[0],
                              count: 50,
                              sourceCategory: 'Mixed Verified',
                              testMode: 'EXAM MODE',
                            })
                          }
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold"
                        >
                          Full 50 Exam
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleStartCustomTest({
                              subjectIds: [sec.subjectId],
                              chapterTitle: sec.title.split(':')[0],
                              count: 25,
                              sourceCategory: 'Past Papers',
                              testMode: 'TUTOR MODE',
                            })
                          }
                          className="col-span-2 p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
                        >
                          Chapter Past Paper Test (Strict Historical)
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 8. CUSTOM TEST (Mandatory 10 Independent Self-Custom Test Slots + Optional Legacy Wizard) */}
          {activeTab === 'custom-test' && (
            <div className="space-y-6">
              <SelfCustomTestSlotsView
                studentId={student.studentId}
                onTestCompleted={() => {
                  fetchMistakesAndResults();
                }}
                onSwitchToLegacyWizard={() => setShowLegacyCustomWizard((v) => !v)}
              />
              {showLegacyCustomWizard && renderCustomTestArchitect()}
            </div>
          )}

          {/* 9. FULL-LENGTH PAPERS (Part 13: 20 Complete 180-MCQ Papers) */}
          {activeTab === 'flps' && (
            <FlpExamRoom
              flps={flps}
              studentId={student.studentId}
              onExamSubmitted={() => {
                fetchMistakesAndResults();
              }}
            />
          )}

          {/* 10. CHAPTER-WISE NOTES & 11. TAB 1 — MTS NOTES LAB (Sections 29–42: Separated from MCQ Generator) */}
          {(activeTab === 'notes' || activeTab === 'notes-lab') && (() => {
            const subjectChapters = taxonomyChapters.filter((c) => c.subjectId === noteSubject);
            const activeChObj = subjectChapters.find((c) => c.chapterTitle === noteChapter) || subjectChapters[0];
            return (
              <div className="space-y-6">
                {/* 2-Tab Switcher: TAB 1 — MTS NOTES LAB | TAB 2 — MTS MCQ GENERATOR */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('notes-lab')}
                    className="flex-1 py-2.5 px-4 rounded-lg text-xs font-bold bg-teal-600 text-white shadow-xs cursor-pointer"
                  >
                    TAB 1 — MTS NOTES LAB (Study Notes & Watermarked Serial PDFs)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('generate-mcqs')}
                    className="flex-1 py-2.5 px-4 rounded-lg text-xs font-bold border border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    TAB 2 — MTS MCQ GENERATOR (Dedicated Unlimited Practice MCQs)
                  </button>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                        TAB 1 — PERSONALIZED MDCAT STUDY BOOK & WATERMARKED SERIAL PDF BUILDER
                      </div>
                      <h1 className="font-display text-2xl font-bold mt-0.5">
                        MTS NOTES LAB
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Create detailed, colorful, personalized MDCAT study notes from verified MTS sources.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-500">Reader Text Size:</span>
                      {(
                        [
                          { id: 'text-xs', label: 'Compact' },
                          { id: 'text-sm', label: 'Standard' },
                          { id: 'text-base', label: 'Large' },
                        ] as const
                      ).map((sz) => (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => setNoteTextSize(sz.id)}
                          className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                            noteTextSize === sz.id
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Auto-Populated Subject → Chapter → Topic → Subtopic + 14 Note Types + 4 Detail Levels + 4 Languages + 7 Page-Lengths */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold mb-1">1. Subject</label>
                      <select
                        aria-label="Notes Lab Subject"
                        value={noteSubject}
                        onChange={(e) => {
                          const nextSubj = e.target.value as SubjectId;
                          setNoteSubject(nextSubj);
                          const firstCh = taxonomyChapters.find((c) => c.subjectId === nextSubj);
                          if (firstCh) {
                            setNoteChapter(firstCh.chapterTitle);
                            setNoteTopic(firstCh.topics[0] || firstCh.chapterTitle);
                            syncSharedContext(nextSubj, firstCh.chapterTitle, firstCh.topics[0]);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="biology">Biology</option>
                        <option value="chemistry">Chemistry</option>
                        <option value="physics">Physics</option>
                        <option value="english">English</option>
                        <option value="logical-reasoning">Logical Reasoning</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">2. Chapter (All 61 Chapters)</label>
                      <select
                        aria-label="Notes Lab Chapter"
                        value={noteChapter}
                        onChange={(e) => {
                          const chTitle = e.target.value;
                          setNoteChapter(chTitle);
                          const chMatch = subjectChapters.find((c) => c.chapterTitle === chTitle);
                          setNoteTopic(chMatch?.topics[0] || chTitle);
                          syncSharedContext(noteSubject, chTitle, chMatch?.topics[0]);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {subjectChapters.length > 0 ? (
                          subjectChapters.map((c) => (
                            <option key={c.chapterId} value={c.chapterTitle}>
                              Ch {c.chapterNumber}: {c.chapterTitle}
                            </option>
                          ))
                        ) : (
                          <option value={noteChapter}>{noteChapter}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">3. Topic (Select or Custom)</label>
                      <input
                        type="text"
                        list="notes-topic-options"
                        value={noteTopic}
                        onChange={(e) => setNoteTopic(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                      <datalist id="notes-topic-options">
                        {(activeChObj?.topics || []).map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">4. Subtopic</label>
                      <input
                        type="text"
                        list="notes-subtopic-options"
                        value={noteSubtopic}
                        onChange={(e) => setNoteSubtopic(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                      <datalist id="notes-subtopic-options">
                        {(activeChObj?.subtopics || []).map((st) => (
                          <option key={st} value={st} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">5. Note Type (14 Styles)</label>
                      <select
                        value={noteStyle}
                        onChange={(e) => setNoteStyle(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {NOTE_STYLES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">6. Detail Level & Language</label>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={noteDetailLevel}
                          onChange={(e) =>
                            setNoteDetailLevel(
                              e.target.value as 'Simple' | 'Standard MDCAT' | 'Deep' | 'Expert Teacher'
                            )
                          }
                          className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          <option value="Simple">Simple</option>
                          <option value="Standard MDCAT">Standard MDCAT</option>
                          <option value="Deep">Deep</option>
                          <option value="Expert Teacher">Expert Teacher</option>
                        </select>
                        <select
                          value={noteLanguage}
                          onChange={(e) =>
                            setNoteLanguage(
                              e.target.value as 'English' | 'Urdu' | 'Roman Urdu' | 'Dual Language'
                            )
                          }
                          className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          <option value="English">English</option>
                          <option value="Urdu">Urdu</option>
                          <option value="Roman Urdu">Roman Urdu</option>
                          <option value="Dual Language">Dual Language</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">7. Page-Length Target & Theme</label>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={notePageLength}
                          onChange={(e) => setNotePageLength(e.target.value)}
                          className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          {NOTE_PAGE_LENGTHS.map((pl) => (
                            <option key={pl} value={pl}>
                              {pl}
                            </option>
                          ))}
                        </select>
                        <select
                          value={noteColorTheme}
                          onChange={(e) => setNoteColorTheme(e.target.value as NoteColorTheme)}
                          className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          {NOTE_THEMES.map((th) => (
                            <option key={th} value={th}>
                              {th}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                      <button
                        type="button"
                        disabled={creatingNote}
                        onClick={() => handleCreateAndDownloadStudyPdf(noteTopic, noteSubject, false)}
                        className="flex-1 px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {creatingNote ? 'Building Study Note...' : 'Generate Study Note'}
                      </button>
                      <a
                        href={`/api/chapters/${encodeURIComponent(noteChapter)}/notes-pdf?studentId=${encodeURIComponent(student.studentId)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2.5 rounded-lg bg-slate-900 dark:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1.5 text-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Official Branded PDF
                      </a>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  {generatedNotes.map((note) => {
                    const rawMcqs = note.practiceMcqs || [];
                    const quizQuestions =
                      note.practiceQuestions && note.practiceQuestions.length > 0
                        ? note.practiceQuestions
                        : rawMcqs.map((m, idx) => ({
                            id: `${note.id}_mcq_${idx + 1}`,
                            subjectId: note.subjectId,
                            subjectName: note.subjectId.toUpperCase(),
                            chapterId: `${note.subjectId}-ch-01`,
                            chapterTitle: note.chapterTitle || note.topicTitle,
                            topic: note.topicTitle,
                            sourceType: 'MTS_BOOK' as const,
                            sourceDocument: 'MTS Verified Study Note',
                            authenticityStatus: 'MTS_ORIGINAL' as const,
                            questionText: m.question,
                            optionA: m.options.A,
                            optionB: m.options.B,
                            optionC: m.options.C,
                            optionD: m.options.D,
                            correctOption: m.answer,
                            explanation: m.explanation,
                            difficulty: 'Moderate' as const,
                            cognitiveLevel: 'Apply' as const,
                            questionType: 'Conceptual' as const,
                            contentHash: `${note.id}_${idx}`,
                            publicationStatus: 'PUBLISHED' as const,
                            createdAt: note.createdAt,
                          }));
                    const isQuizOpen = activeNoteQuizId === note.id;

                    return (
                      <div
                        key={note.id}
                        className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 ${noteTextSize}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-teal-600 font-semibold">
                              <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 font-mono-tabular font-bold">
                                SERIAL: {note.serialNumber || 'MTS-NOTES-2026-000001'}
                              </span>
                              <span>
                                {note.noteStyle.toUpperCase()} · {note.detailLevel || 'Standard MDCAT'} ·{' '}
                                {note.pageLengthTarget || 'Full Detailed'} · {note.language || 'English'}
                              </span>
                            </div>
                            <h2 className="text-xl font-bold mt-1">
                              {note.chapterTitle ? `${note.chapterTitle} — ` : ''}
                              {note.topicTitle}
                            </h2>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={`/api/notes/${note.id}/pdf`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                            >
                              OPEN WATERMARKED PDF
                            </a>
                            <a
                              href={`/api/notes/${note.id}/pdf`}
                              download={`${note.serialNumber || note.id}.pdf`}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold"
                            >
                              <Download className="w-3.5 h-3.5" />
                              DOWNLOAD PDF
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveNoteQuizId(isQuizOpen ? null : note.id);
                                setNoteQuizAnswers({});
                                setNoteQuizSubmitted(false);
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Optional End-of-Note Self-Check ({quizQuestions.length} MCQs)
                            </button>
                          </div>
                        </div>

                        {/* Interactive Scientific SVG Diagram Pack (Section 37) */}
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold text-teal-700 dark:text-teal-300">
                            <span>SCIENTIFIC DIAGRAM & MECHANISM SCHEMATIC — {note.chapterTitle || note.topicTitle}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setGuideInitialPrompt(
                                  `Explain the mechanism diagram and rate-limiting checkpoints for ${note.topicTitle} (${note.chapterTitle}).`
                                );
                                setActiveTab('mts-guide');
                              }}
                              className="text-xs underline text-teal-600 dark:text-teal-400 cursor-pointer"
                            >
                              Ask Dani Guide about this diagram →
                            </button>
                          </div>
                          <svg
                            viewBox="0 0 680 150"
                            className="w-full h-36 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2"
                            role="img"
                            aria-label={`Scientific Schematic for ${note.topicTitle}`}
                          >
                            <rect x="16" y="35" width="135" height="80" rx="10" fill="#0F766E" fillOpacity="0.12" stroke="#0F766E" strokeWidth="2" />
                            <text x="83" y="68" textAnchor="middle" className="fill-slate-800 dark:fill-slate-100 text-[11px] font-bold">1. Substrate / Input</text>
                            <text x="83" y="88" textAnchor="middle" className="fill-slate-500 text-[10px]">Specific Recognition</text>

                            <line x1="151" y1="75" x2="188" y2="75" stroke="#0F766E" strokeWidth="2.5" />
                            <polygon points="188,70 198,75 188,80" fill="#0F766E" />

                            <rect x="198" y="25" width="150" height="100" rx="12" fill="#0EA5E9" fillOpacity="0.12" stroke="#0284C7" strokeWidth="2" />
                            <text x="273" y="58" textAnchor="middle" className="fill-slate-800 dark:fill-slate-100 text-[11px] font-bold">2. Active Complex</text>
                            <text x="273" y="76" textAnchor="middle" className="fill-teal-600 text-[10px] font-semibold">Induced Fit / Lower Ea</text>
                            <text x="273" y="94" textAnchor="middle" className="fill-slate-500 text-[9px]">Km & Vmax Checkpoint</text>

                            <line x1="348" y1="75" x2="385" y2="75" stroke="#0284C7" strokeWidth="2.5" />
                            <polygon points="385,70 395,75 385,80" fill="#0284C7" />

                            <rect x="395" y="35" width="135" height="80" rx="10" fill="#10B981" fillOpacity="0.12" stroke="#059669" strokeWidth="2" />
                            <text x="462" y="68" textAnchor="middle" className="fill-slate-800 dark:fill-slate-100 text-[11px] font-bold">3. Regulated Output</text>
                            <text x="462" y="88" textAnchor="middle" className="fill-slate-500 text-[10px]">Physiological Yield</text>

                            <rect x="548" y="35" width="116" height="80" rx="10" fill="#F59E0B" fillOpacity="0.12" stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 2" />
                            <text x="606" y="64" textAnchor="middle" className="fill-amber-700 dark:fill-amber-400 text-[10px] font-bold">MDCAT Exam Lock</text>
                            <text x="606" y="82" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[9px]">Comp: Km ↑, Vmax =</text>
                            <text x="606" y="96" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[9px]">Non-Comp: Vmax ↓</text>
                          </svg>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <div className="font-semibold text-slate-900 dark:text-white">Core Concepts & Textbook Synthesis:</div>
                            {(note.coreConcepts || []).map((c, idx) => (
                              <div key={idx} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <strong>{c.heading}</strong>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGuideInitialPrompt(`Explain "${c.heading}" from ${note.topicTitle} in simple words.`);
                                      setActiveTab('mts-guide');
                                    }}
                                    className="text-[11px] text-teal-600 hover:underline cursor-pointer shrink-0"
                                  >
                                    Ask Dani Guide
                                  </button>
                                </div>
                                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                  {c.body || (c as { content?: string }).content}
                                </p>
                              </div>
                            ))}
                          </div>
                          <div className="space-y-2">
                            <div className="font-semibold text-slate-900 dark:text-white">Process Flowchart & Memory Locks:</div>
                            {(note.flowchart || []).map((f, idx) => (
                              <div key={idx} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                                <strong>{f.step}:</strong> {f.detail}
                              </div>
                            ))}
                            {note.memoryLocks && note.memoryLocks.length > 0 && (
                              <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                                <div className="font-bold text-emerald-800 dark:text-emerald-300 mb-1">Memory Locks:</div>
                                {note.memoryLocks.map((m, i) => (
                                  <div key={i}>• {m}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Part 7: TEST YOURSELF — 10 MCQs Interactive Section */}
                      {isQuizOpen && (
                        <div
                          data-testid="notes-test-yourself-10-mcqs"
                          className="pt-4 border-t-2 border-emerald-500/40 space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                END-OF-NOTE SELF-ASSESSMENT ({quizQuestions.length} VERIFIED MCQS)
                              </div>
                              <h3 className="text-base font-bold">
                                TEST YOURSELF — {note.topicTitle}
                              </h3>
                            </div>

                            <div className="flex items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => setNoteQuizMode('TUTOR')}
                                className={`px-3 py-1.5 rounded-lg border font-semibold ${
                                  noteQuizMode === 'TUTOR'
                                    ? 'bg-teal-600 text-white border-teal-600'
                                    : 'border-slate-300 dark:border-slate-700'
                                }`}
                              >
                                Tutor Mode (Immediate Answer)
                              </button>
                              <button
                                type="button"
                                onClick={() => setNoteQuizMode('EXAM')}
                                className={`px-3 py-1.5 rounded-lg border font-semibold ${
                                  noteQuizMode === 'EXAM'
                                    ? 'bg-teal-600 text-white border-teal-600'
                                    : 'border-slate-300 dark:border-slate-700'
                                }`}
                              >
                                Exam Mode (Score After Submit)
                              </button>
                              {noteQuizMode === 'EXAM' && !noteQuizSubmitted && (
                                <button
                                  type="button"
                                  onClick={() => setNoteQuizSubmitted(true)}
                                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                                >
                                  Submit 10-MCQ Quiz
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-3">
                            {quizQuestions.slice(0, 10).map((q, qIdx) => (
                              <MTSQuestionCard
                                key={q.id}
                                question={q}
                                testQuestionNumber={qIdx + 1}
                                totalTestQuestions={Math.min(10, quizQuestions.length)}
                                selectedOption={noteQuizAnswers[q.id]}
                                onSelectOption={(opt) =>
                                  setNoteQuizAnswers((p) => ({ ...p, [q.id]: opt }))
                                }
                                mode={noteQuizMode}
                                isSubmitted={noteQuizSubmitted}
                                onReportIssue={handleCanonicalReportIssue}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* SECTION 9: NEWLY UPLOADED 61-CHAPTER, 2,225-PAGE STUDY NOTES LIBRARY (ADDED AS ADDITIONAL MATERIAL WITHOUT OVERWRITING EXISTING NOTES) */}
              {uploadedNotesRegistry && Array.isArray(uploadedNotesRegistry.chapters) && uploadedNotesRegistry.chapters.length > 0 && (
                <div
                  data-testid="newly-uploaded-notes-library"
                  className="bg-white dark:bg-slate-900 border-2 border-teal-600/40 rounded-xl p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-teal-600 text-white text-[11px] font-bold">
                          Newly Uploaded Notes · {uploadedNotesRegistry.sourceVersionId}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Existing MTS Notes 100% Preserved
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
                          {uploadedNotesRegistry.totalChapters} Chapters · {uploadedNotesRegistry.totalPages.toLocaleString()} PDF Pages
                        </span>
                      </div>
                      <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white pt-1">
                        {uploadedNotesRegistry.sourceDocumentName}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {uploadedNotesRegistry.preservationGuarantee} Original PDF page references (pp. 1–2,225) and SHA-256 provenance ({uploadedNotesRegistry.fileHash.slice(0, 16)}…) are preserved.
                      </p>
                    </div>

                    <a
                      href={uploadedNotesRegistry.sourcePdfPath}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Open Original 2,225-Page Notes PDF
                    </a>
                  </div>

                  {/* Provenance Legend & Subject Filter */}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All 5 Subjects (${uploadedNotesRegistry.totalChapters})` },
                          { id: 'biology', label: 'Biology (17 Ch)' },
                          { id: 'chemistry', label: 'Chemistry (20 Ch)' },
                          { id: 'physics', label: 'Physics (13 Ch)' },
                          { id: 'english', label: 'English (7 Ch)' },
                          { id: 'logical-reasoning', label: 'Logical Reasoning (4 Ch)' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setUploadedNotesSubjectFilter(tab.id);
                            const firstMatch = uploadedNotesRegistry.chapters.find((c) =>
                              tab.id === 'all' ? true : c.subjectId === tab.id
                            );
                            if (firstMatch) setSelectedUploadedNoteChapter(firstMatch);
                          }}
                          className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                            uploadedNotesSubjectFilter === tab.id
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={uploadedNotesSearch}
                      onChange={(e) => setUploadedNotesSearch(e.target.value)}
                      placeholder="Search 61 uploaded chapters, definitions, formulas..."
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 min-w-[250px]"
                    />
                  </div>

                  {/* Chapter Selector + Active Chapter Content Reader */}
                  {(() => {
                    const filteredUploadedChapters = uploadedNotesRegistry.chapters.filter((ch) => {
                      if (uploadedNotesSubjectFilter !== 'all' && ch.subjectId !== uploadedNotesSubjectFilter) {
                        return false;
                      }
                      if (uploadedNotesSearch.trim()) {
                        const q = uploadedNotesSearch.trim().toLowerCase();
                        return (
                          ch.chapterTitle.toLowerCase().includes(q) ||
                          ch.subjectName.toLowerCase().includes(q) ||
                          ch.topics.some((t) => t.toLowerCase().includes(q)) ||
                          ch.coreConcepts.some((c) => c.toLowerCase().includes(q))
                        );
                      }
                      return true;
                    });

                    const activeUploadedChapter =
                      (selectedUploadedNoteChapter &&
                        filteredUploadedChapters.find((c) => c.id === selectedUploadedNoteChapter.id)) ||
                      filteredUploadedChapters[0] ||
                      null;

                    return (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* Left Column: 61 Chapters List */}
                        <div className="lg:col-span-4 max-h-[540px] overflow-y-auto space-y-1.5 pr-1 border-r border-slate-200 dark:border-slate-800">
                          {filteredUploadedChapters.map((ch) => {
                            const isSelected = activeUploadedChapter?.id === ch.id;
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => setSelectedUploadedNoteChapter(ch)}
                                className={`w-full text-left p-3 rounded-xl border text-xs transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'border-teal-600 bg-teal-50/80 dark:bg-teal-950/60 text-teal-950 dark:text-teal-200 font-semibold'
                                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-[11px] text-teal-600 dark:text-teal-400 font-mono-tabular">
                                  <span>
                                    Ch #{ch.chapterNumber} · {ch.subjectName}
                                  </span>
                                  <span>
                                    pp. {ch.startPage}–{ch.endPage}
                                  </span>
                                </div>
                                <div className="font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                                  {ch.chapterTitle}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                  {ch.totalPagesInChapter} PDF pages · {ch.provenanceCategory}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Right Column: Extracted Chapter Study Notes View */}
                        <div className="lg:col-span-8">
                          {activeUploadedChapter ? (
                            <div className="p-5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4 text-xs">
                              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-3">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2 py-0.5 rounded bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-bold text-[11px]">
                                      {activeUploadedChapter.provenanceCategory}
                                    </span>
                                    <span className="font-mono-tabular text-[11px] text-slate-500">
                                      Source: {activeUploadedChapter.sourceVersionId} · PDF Pages{' '}
                                      {activeUploadedChapter.startPage}–{activeUploadedChapter.endPage} (
                                      {activeUploadedChapter.totalPagesInChapter} pages)
                                    </span>
                                  </div>
                                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                                    Chapter {activeUploadedChapter.chapterNumber}: {activeUploadedChapter.chapterTitle} (
                                    {activeUploadedChapter.subjectName})
                                  </h3>
                                </div>
                              </div>

                              {/* Topics & Subtopics */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                  <div className="font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                                    Chapter Topics
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {(activeUploadedChapter.topics || []).map((t, i) => (
                                      <span
                                        key={i}
                                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                                      >
                                        {t}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                  <div className="font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                                    Subtopics & Focus Areas
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {(activeUploadedChapter.subtopics || []).map((st, i) => (
                                      <span
                                        key={i}
                                        className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 font-medium"
                                      >
                                        {st}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              {/* Key Definitions */}
                              {(activeUploadedChapter.keyDefinitions || []).length > 0 && (
                                <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    Key Definitions & Terminology
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {(activeUploadedChapter.keyDefinitions || []).map((kd, i) => (
                                      <div
                                        key={i}
                                        className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700"
                                      >
                                        <strong className="text-teal-700 dark:text-teal-300">
                                          {kd.term}:
                                        </strong>{' '}
                                        <span className="text-slate-700 dark:text-slate-300">
                                          {kd.definition}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Core Concepts & Important Exam Points */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    Core Concepts (Extracted from Uploaded PDF)
                                  </div>
                                  <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                                    {(activeUploadedChapter.coreConcepts || []).map((cc, i) => (
                                      <li key={i}>{cc}</li>
                                    ))}
                                  </ul>
                                </div>

                                <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                                  <div className="font-bold text-emerald-700 dark:text-emerald-400">
                                    High-Yield MDCAT Exam Points
                                  </div>
                                  <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                                    {(activeUploadedChapter.importantExamPoints || []).map((pt, i) => (
                                      <li key={i}>{pt}</li>
                                    ))}
                                  </ul>
                                </div>
                              </div>

                              {/* Tables/Formulas & Diagrams/Flowcharts */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {(activeUploadedChapter.tablesAndFormulas || []).length > 0 && (
                                  <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                                    <div className="font-bold text-slate-900 dark:text-white">
                                      Formulas, Equations & Comparison Tables
                                    </div>
                                    <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300 font-mono-tabular">
                                      {(activeUploadedChapter.tablesAndFormulas || []).map((tf, i) => (
                                        <li key={i}>{tf}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {(activeUploadedChapter.diagramsAndFlowcharts || []).length > 0 && (
                                  <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                                    <div className="font-bold text-slate-900 dark:text-white">
                                      Diagrams & Structural Flowcharts
                                    </div>
                                    <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                                      {(activeUploadedChapter.diagramsAndFlowcharts || []).map((df, i) => (
                                        <li key={i}>
                                          {typeof df === 'string'
                                            ? df
                                            : `${df.step || ''} — ${df.detail || ''}`}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>

                              {/* Verbatim PDF Page Excerpts */}
                              {(activeUploadedChapter.extractedTextExcerpts || []).length > 0 && (
                                <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    Verified Source Page Excerpts (PDF pp. {activeUploadedChapter.startPage}–
                                    {activeUploadedChapter.endPage})
                                  </div>
                                  <div className="space-y-2 max-h-56 overflow-y-auto">
                                    {(activeUploadedChapter.extractedTextExcerpts || []).map((ex, i) => (
                                      <div
                                        key={i}
                                        className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700"
                                      >
                                        <div className="font-mono-tabular text-[11px] font-bold text-teal-600 dark:text-teal-400">
                                          PDF Page {ex.page} · {ex.heading}
                                        </div>
                                        <p className="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                                          {ex.excerpt}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="p-8 text-center text-xs text-slate-500">
                              Select any chapter on the left to inspect its extracted study notes.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          );
          })()}

          {/* 12. LEARN DIFFICULT TOPICS (Sections 45–50: Full 14-Part Lesson Redesign + 10 Interactive Action Buttons) */}
          {activeTab === 'difficult-topics' && (() => {
            const subjectChapters = taxonomyChapters.filter((c) => c.subjectId === diffSubject);
            const activeChObj = subjectChapters.find((c) => c.chapterTitle === diffChapter) || subjectChapters[0];
            return (
              <div className="space-y-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                        14-PART PERSONALIZED MDCAT LESSON BUILDER · ENGLISH, URDU & ROMAN URDU
                      </div>
                      <h1 className="font-display text-2xl font-bold mt-0.5">
                        LEARN DIFFICULT TOPICS
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Tell MTS what you are struggling with. We will build the lesson around your exact need.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {(['English', 'Urdu', 'Roman Urdu'] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => {
                            setDiffLang(lang);
                            handleBuildDifficultTopicLesson(lang);
                          }}
                          className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                            diffLang === lang
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Auto-Populated Subject → Chapter → Topic → Subtopic + Type Your Own Topic */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold mb-1">1. Subject</label>
                      <select
                        aria-label="Difficult Topic Subject"
                        value={diffSubject}
                        onChange={(e) => {
                          const nextSubj = e.target.value as SubjectId;
                          setDiffSubject(nextSubj);
                          const firstCh = taxonomyChapters.find((c) => c.subjectId === nextSubj);
                          if (firstCh) {
                            setDiffChapter(firstCh.chapterTitle);
                            setDiffTopic(firstCh.topics[0] || firstCh.chapterTitle);
                            syncSharedContext(nextSubj, firstCh.chapterTitle, firstCh.topics[0]);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="biology">Biology</option>
                        <option value="chemistry">Chemistry</option>
                        <option value="physics">Physics</option>
                        <option value="english">English</option>
                        <option value="logical-reasoning">Logical Reasoning</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">2. Chapter (All 61 Chapters)</label>
                      <select
                        aria-label="Difficult Topic Chapter"
                        value={diffChapter}
                        onChange={(e) => {
                          const chTitle = e.target.value;
                          setDiffChapter(chTitle);
                          const chMatch = subjectChapters.find((c) => c.chapterTitle === chTitle);
                          setDiffTopic(chMatch?.topics[0] || chTitle);
                          syncSharedContext(diffSubject, chTitle, chMatch?.topics[0]);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {subjectChapters.length > 0 ? (
                          subjectChapters.map((c) => (
                            <option key={c.chapterId} value={c.chapterTitle}>
                              Ch {c.chapterNumber}: {c.chapterTitle}
                            </option>
                          ))
                        ) : (
                          <option value={diffChapter}>{diffChapter}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">3. Topic</label>
                      <select
                        value={diffTopic}
                        onChange={(e) => setDiffTopic(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {(activeChObj?.topics || [diffTopic]).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">4. Subtopic</label>
                      <select
                        value={diffSubtopic}
                        onChange={(e) => setDiffSubtopic(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {(activeChObj?.subtopics || [diffSubtopic]).map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">5. Type Your Own Topic</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={diffCustomTopic}
                          onChange={(e) => setDiffCustomTopic(e.target.value)}
                          placeholder="e.g., Bohr Effect, Ksp, Lenz Law..."
                          className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          disabled={diffLoading}
                          onClick={() => handleBuildDifficultTopicLesson()}
                          className="px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer shrink-0"
                        >
                          {diffLoading ? '...' : 'Build'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 10 Required Interactive Action Buttons (Section 49) */}
                  <div className="flex flex-wrap gap-2 pt-2">
                    {[
                      'Make It Simpler',
                      'Show Diagram',
                      'Show Flowchart',
                      'Give Example',
                      'Test My Understanding',
                      'Create Notes',
                      'Generate MCQs',
                      'Add to Revision',
                      'Create Flashcards',
                      'Ask Dani Guide',
                    ].map((btnLabel) => (
                      <button
                        key={btnLabel}
                        type="button"
                        disabled={diffLoading}
                        onClick={() => {
                          const targetTopic = diffCustomTopic.trim() || diffTopic;
                          if (btnLabel === 'Create Notes') {
                            syncSharedContext(diffSubject, diffChapter, targetTopic);
                            handleCreateAndDownloadStudyPdf(targetTopic, diffSubject, false);
                            setActiveTab('notes-lab');
                          } else if (btnLabel === 'Generate MCQs') {
                            syncSharedContext(diffSubject, diffChapter, targetTopic);
                            setActiveTab('generate-mcqs');
                          } else if (btnLabel === 'Add to Revision') {
                            syncSharedContext(diffSubject, diffChapter, targetTopic);
                            handleGenerateRevisionLabItems();
                            setActiveTab('revision-lab');
                          } else if (btnLabel === 'Create Flashcards') {
                            syncSharedContext(diffSubject, diffChapter, targetTopic);
                            handleGenerateChapterFlashcardDeck();
                            setActiveTab('flashcards');
                          } else if (btnLabel === 'Ask Dani Guide') {
                            setGuideInitialPrompt(
                              `Help me master ${targetTopic} in ${diffChapter} (${diffSubject.toUpperCase()}).`
                            );
                            setActiveTab('mts-guide');
                          } else {
                            handleBuildDifficultTopicLesson(diffLang, btnLabel);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        {btnLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 14-Part Structured Lesson Display (Section 48) */}
                {diffLessonData && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                      <div>
                        <div className="text-xs font-semibold text-teal-600">
                          {diffLessonData.subjectId.toUpperCase()} · {diffLessonData.chapterTitle} · Language:{' '}
                          {diffLessonData.language} · 14-Section Complete Lesson
                        </div>
                        <h2 className="text-xl font-bold mt-0.5">{diffLessonData.topic}</h2>
                      </div>
                      {diffAiExplanation && (
                        <span className="px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-semibold">
                          {diffAiExplanation}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {diffLessonData.sections.map((sec) => (
                        <div
                          key={sec.sectionNumber}
                          className={`p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-2 ${
                            sec.sectionNumber === 8 || sec.sectionNumber === 13 || sec.sectionNumber === 14
                              ? 'md:col-span-2'
                              : ''
                          }`}
                        >
                          <div className="font-bold text-teal-700 dark:text-teal-400">
                            {sec.sectionNumber}. {sec.title}
                          </div>
                          <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{sec.body}</p>
                          {sec.bulletPoints && sec.bulletPoints.length > 0 && (
                            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                              {sec.bulletPoints.map((bp, i) => (
                                <li key={i}>{bp}</li>
                              ))}
                            </ul>
                          )}
                          {sec.table && (
                            <div className="overflow-x-auto pt-1">
                              <table className="w-full text-left border-collapse border border-slate-200 dark:border-slate-700">
                                <thead>
                                  <tr className="bg-slate-100 dark:bg-slate-800">
                                    {sec.table.headers.map((h, i) => (
                                      <th key={i} className="p-2 border border-slate-200 dark:border-slate-700 font-bold">
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {sec.table.rows.map((r, ri) => (
                                    <tr key={ri}>
                                      {r.map((cell, ci) => (
                                        <td key={ci} className="p-2 border border-slate-200 dark:border-slate-700">
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Section 13: 5 Quick Practice Questions rendered with Canonical MTSQuestionCard */}
                    {diffLessonData.practiceQuestions && diffLessonData.practiceQuestions.length > 0 && (
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <h3 className="text-base font-bold">
                          Section 13 — 5 Quick Practice Questions ({diffLessonData.chapterTitle})
                        </h3>
                        {diffLessonData.practiceQuestions.map((q, idx) => (
                          <MTSQuestionCard
                            key={q.id}
                            question={q}
                            testQuestionNumber={idx + 1}
                            totalTestQuestions={diffLessonData.practiceQuestions.length}
                            selectedOption={diffPracticeAnswers[q.id]}
                            onSelectOption={(opt) => {
                              setDiffPracticeAnswers((p) => ({ ...p, [q.id]: opt }));
                              handleAnswerQuestion(q, opt);
                            }}
                            mode="TUTOR"
                            isSubmitted={false}
                            onReportIssue={handleCanonicalReportIssue}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 13. CUSTOM STUDY TIMETABLE (Part 9) */}
          {activeTab === 'timetable' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                      ADAPTIVE MDCAT STUDY PLANNER · AUTO-RECALCULATES MISSED TASKS
                    </div>
                    <h1 className="font-display text-2xl font-bold mt-0.5">
                      CUSTOMIZE YOUR STUDY TIMETABLE
                    </h1>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {(['Daily', 'Weekly', 'Monthly'] as const).map((vm) => (
                      <button
                        key={vm}
                        type="button"
                        onClick={() => setTtViewMode(vm)}
                        className={`px-3 py-1.5 rounded-lg border font-semibold ${
                          ttViewMode === vm
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {vm} View
                      </button>
                    ))}
                  </div>
                </div>

                {ttStatusMsg && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-400 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
                    {ttStatusMsg}
                  </div>
                )}

                <form onSubmit={handleGenerateTimetable} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Target MDCAT Exam Date</label>
                    <input
                      type="date"
                      value={ttTargetDate}
                      onChange={(e) => setTtTargetDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Available Hours / Day</label>
                    <input
                      type="number"
                      min={2}
                      max={16}
                      value={ttHoursPerDay}
                      onChange={(e) => setTtHoursPerDay(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Preferred Study Window</label>
                    <select
                      value={ttStudyTime}
                      onChange={(e) => setTtStudyTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="Morning + Evening">Morning + Evening</option>
                      <option value="Early Morning Intensive">Early Morning Intensive</option>
                      <option value="Afternoon + Night">Afternoon + Night</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={ttCreating}
                    className="px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold"
                  >
                    {ttCreating ? 'Building Plan...' : 'Generate / Recalculate Timetable'}
                  </button>
                </form>
              </div>

              {timetable && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">
                      Scheduled Study Blocks ({ttViewMode} Schedule · {timetable.dailyStudyHours || ttHoursPerDay} hrs/day)
                    </h2>
                    <span className="text-xs font-mono-tabular text-slate-500">
                      Target Date: {timetable.examDate || ttTargetDate}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {(timetable.items || []).map((task) => (
                      <div
                        key={task.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular font-bold text-teal-600">{task.date}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                              {task.taskType}
                            </span>
                            <span className="font-mono-tabular text-slate-500">
                              {task.estimatedDurationMinutes} mins · Priority: {task.priority}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {task.subjectName} — {task.chapterTitle}: {task.topic}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded font-mono-tabular font-bold ${
                              task.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : task.status === 'RESCHEDULED'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {task.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleTimetableTaskAction(task.id, 'COMPLETED')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTimetableTaskAction(task.id, 'SKIPPED')}
                            className="px-2.5 py-1.5 rounded-lg border border-amber-500 text-amber-600 font-semibold"
                          >
                            Skip (Auto-Reschedule)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTimetableTaskAction(task.id, 'RESCHEDULED')}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTimetableTaskAction(task.id, 'PAUSED')}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
                          >
                            Pause
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 14. MTS REVISION LAB (Sections 51–57: Complete Redesign with 12 Goals, Custom Counts & 5 Buckets) */}
          {activeTab === 'revision-lab' && (() => {
            const subjectChapters = taxonomyChapters.filter((c) => c.subjectId === revSubject);
            const filteredRevTasks = revTasks.filter((rt) => {
              const bucketVal = rt.bucket || rt.revisionBucket || 'TODAY';
              if (revBucketFilter !== 'ALL' && bucketVal !== revBucketFilter) return false;
              return true;
            });
            return (
              <div className="space-y-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-bold text-teal-600">SPACED REPETITION & ACTIVE RECALL ENGINE</div>
                      <h1 className="font-display text-2xl font-bold mt-0.5">
                        MTS REVISION LAB
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Your revision is generated from what you actually need to remember.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {(['ALL', 'TODAY', '3-DAY', '7-DAY', '14-DAY', 'FINAL_CRASH'] as const).map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setRevBucketFilter(b)}
                          className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                            revBucketFilter === b
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {b.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Revision Generator Controls: Subject → Chapter → Topic → 12 Goals → Count (10, 20, 30 default, 40, 50, Custom) */}
                  <form
                    onSubmit={handleGenerateRevisionLabItems}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs"
                  >
                    <div>
                      <label className="block font-semibold mb-1">1. Subject</label>
                      <select
                        value={revSubject}
                        onChange={(e) => {
                          const nextSubj = e.target.value as SubjectId;
                          setRevSubject(nextSubj);
                          const firstCh = taxonomyChapters.find((c) => c.subjectId === nextSubj);
                          if (firstCh) {
                            setRevChapter(firstCh.chapterTitle);
                            syncSharedContext(nextSubj, firstCh.chapterTitle);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="biology">Biology</option>
                        <option value="chemistry">Chemistry</option>
                        <option value="physics">Physics</option>
                        <option value="english">English</option>
                        <option value="logical-reasoning">Logical Reasoning</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">2. Chapter (All 61 Chapters)</label>
                      <select
                        value={revChapter}
                        onChange={(e) => {
                          setRevChapter(e.target.value);
                          syncSharedContext(revSubject, e.target.value);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {subjectChapters.length > 0 ? (
                          subjectChapters.map((c) => (
                            <option key={c.chapterId} value={c.chapterTitle}>
                              Ch {c.chapterNumber}: {c.chapterTitle}
                            </option>
                          ))
                        ) : (
                          <option value={revChapter}>{revChapter}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">3. Revision Goal (12 Goals)</label>
                      <select
                        value={revGoal}
                        onChange={(e) => setRevGoal(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {REVISION_GOALS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">4. Item Count (Default 30)</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={5}
                          max={100}
                          value={revCount}
                          onChange={(e) => setRevCount(Math.max(5, Math.min(100, Number(e.target.value) || 30)))}
                          className="w-16 px-2 py-2 rounded-lg border border-teal-600 bg-white dark:bg-slate-900 font-mono-tabular font-bold"
                        />
                        {[10, 20, 30, 40, 50].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setRevCount(cnt)}
                            className={`px-2 py-1.5 rounded border font-mono-tabular text-[11px] cursor-pointer ${
                              revCount === cnt
                                ? 'bg-teal-600 text-white border-teal-600'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={revLoading}
                      className="w-full py-2.5 px-4 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
                    >
                      {revLoading ? 'Generating...' : `Generate ${revCount} Revision Cards`}
                    </button>
                  </form>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredRevTasks.map((rt) => {
                    const isMastered = rt.completed || rt.masteryStatus === 'MASTERED';
                    return (
                      <div
                        key={rt.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold">
                              {rt.bucket || rt.revisionBucket || 'TODAY'}
                            </span>
                            <span className="font-mono-tabular text-slate-500">
                              {rt.subjectName} · {rt.chapterTitle}
                            </span>
                          </div>
                          <h3 className="text-base font-bold">{rt.topic}</h3>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {rt.reason || rt.keyPoint}
                          </p>
                          <div className="text-xs text-slate-500">
                            Status:{' '}
                            <strong className={isMastered ? 'text-emerald-600' : 'text-amber-600'}>
                              {isMastered ? 'MASTERED' : 'DUE FOR REVIEW'}
                            </strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              syncSharedContext(rt.subjectId, rt.chapterTitle, rt.topic);
                              setActiveTab('notes-lab');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white font-semibold cursor-pointer"
                          >
                            Review Notes
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              syncSharedContext(rt.subjectId, rt.chapterTitle, rt.topic);
                              setActiveTab('flashcards');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-teal-500 text-teal-700 dark:text-teal-300 font-semibold cursor-pointer"
                          >
                            Open Flashcards
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              syncSharedContext(rt.subjectId, rt.chapterTitle, rt.topic);
                              setGuideInitialPrompt(`Explain "${rt.topic}" from ${rt.chapterTitle} simply with an MDCAT trap.`);
                              setActiveTab('mts-guide');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                          >
                            Ask Dani Guide
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRevTasks((prev) =>
                                prev.map((item) =>
                                  item.id === rt.id
                                    ? { ...item, completed: true, masteryStatus: 'MASTERED' }
                                    : item
                                )
                              );
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                          >
                            Mark Mastered
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleStartCustomTest({
                                subjectIds: [rt.subjectId],
                                chapterTitle: rt.chapterTitle,
                                count: 10,
                                sourceCategory: 'Mixed Verified',
                                testMode: 'TUTOR MODE',
                              });
                              setActiveTab('custom-test');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer"
                          >
                            Test Me
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setGuideInitialPrompt(
                                `Help me review "${rt.topic}" in ${rt.chapterTitle} with a memory lock and quick quiz.`
                              );
                              setActiveTab('mts-guide');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                          >
                            Ask Dani
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 15. MTS CHAPTER FLASHCARDS (Sections 58–62: Complete Redesign with 12 Deck Types & 30-Card Default) */}
          {activeTab === 'flashcards' && (() => {
            const subjectChapters = taxonomyChapters.filter((c) => c.subjectId === fcSubject);
            return (
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-bold text-teal-600">CHAPTER-SPECIFIC ACTIVE RECALL DECKS</div>
                      <h1 className="font-display text-2xl font-bold mt-0.5">
                        MTS CHAPTER FLASHCARDS
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Generate 10, 20, 30 (default), 40, 50, or custom concise flashcards for any of the 61 MDCAT chapters.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={fcGenerating}
                      onClick={() => handleGenerateChapterFlashcardDeck()}
                      className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                    >
                      {fcGenerating ? 'Generating Deck...' : '+ Generate Additional MTS Flashcards'}
                    </button>
                  </div>

                  <form
                    onSubmit={handleGenerateChapterFlashcardDeck}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs"
                  >
                    <div>
                      <label className="block font-semibold mb-1">1. Subject</label>
                      <select
                        value={fcSubject}
                        onChange={(e) => {
                          const nextSubj = e.target.value as SubjectId;
                          setFcSubject(nextSubj);
                          const firstCh = taxonomyChapters.find((c) => c.subjectId === nextSubj);
                          if (firstCh) {
                            setFcChapter(firstCh.chapterTitle);
                            syncSharedContext(nextSubj, firstCh.chapterTitle);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="biology">Biology</option>
                        <option value="chemistry">Chemistry</option>
                        <option value="physics">Physics</option>
                        <option value="english">English</option>
                        <option value="logical-reasoning">Logical Reasoning</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">2. Chapter (All 61 Chapters)</label>
                      <select
                        value={fcChapter}
                        onChange={(e) => {
                          setFcChapter(e.target.value);
                          syncSharedContext(fcSubject, e.target.value);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {subjectChapters.length > 0 ? (
                          subjectChapters.map((c) => (
                            <option key={c.chapterId} value={c.chapterTitle}>
                              Ch {c.chapterNumber}: {c.chapterTitle}
                            </option>
                          ))
                        ) : (
                          <option value={fcChapter}>{fcChapter}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">3. Deck Type (12 Types)</label>
                      <select
                        value={fcDeckType}
                        onChange={(e) => setFcDeckType(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {FLASHCARD_DECK_TYPES.map((dt) => (
                          <option key={dt} value={dt}>
                            {dt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">4. Card Count (Default 30)</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={5}
                          max={100}
                          value={fcCount}
                          onChange={(e) => setFcCount(Math.max(5, Math.min(100, Number(e.target.value) || 30)))}
                          className="w-16 px-2 py-2 rounded-lg border border-teal-600 bg-white dark:bg-slate-900 font-mono-tabular font-bold"
                        />
                        {[10, 20, 30, 40, 50].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setFcCount(cnt)}
                            className={`px-2 py-1.5 rounded border font-mono-tabular text-[11px] cursor-pointer ${
                              fcCount === cnt
                                ? 'bg-teal-600 text-white border-teal-600'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={fcGenerating}
                      className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-teal-600 text-white font-bold cursor-pointer"
                    >
                      {fcGenerating ? 'Loading...' : `Load ${fcCount}-Card Deck`}
                    </button>
                  </form>
                </div>

                {activeCard && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-teal-600 font-bold">
                        CARD {(cardIndex % Math.max(1, filteredCards.length)) + 1} OF {filteredCards.length} ·{' '}
                        {activeCard.chapterTitle.toUpperCase()}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(['ALL', 'NOT_KNOWN', 'UNSURE', 'KNOWN'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              setCardStatusFilter(st);
                              setCardIndex(0);
                            }}
                            className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                              cardStatusFilter === st
                                ? 'bg-teal-600 text-white border-teal-600'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {st.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setCardFlipped((f) => !f)}
                      className="w-full min-h-[220px] p-6 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center gap-4 text-center cursor-pointer"
                    >
                      <div className="text-xs uppercase text-slate-400">
                        {cardFlipped ? 'BACK — Concise Answer & Key Exam Point' : 'FRONT — Prompt / Term / Question (Click to Flip)'}
                      </div>
                      <p className="text-base md:text-lg font-semibold text-slate-900 dark:text-white max-w-2xl">
                        {cardFlipped
                          ? activeCard.backAnswer || activeCard.back
                          : activeCard.frontPrompt || activeCard.front}
                      </p>
                      {cardFlipped && activeCard.memoryHook && (
                        <p className="text-xs text-teal-700 dark:text-teal-300 max-w-xl">
                          <strong>Key Exam Point:</strong> {activeCard.memoryHook}
                        </p>
                      )}
                    </button>

                    {/* Section 61: Required Flashcard Actions (Know | Unsure | Forgot | Review Again | Bookmark) */}
                    <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
                      {[
                        { label: 'Know', status: 'KNOWN' as const, cls: 'bg-emerald-600 text-white border-emerald-600' },
                        { label: 'Unsure', status: 'UNSURE' as const, cls: 'bg-amber-500 text-white border-amber-500' },
                        { label: 'Forgot', status: 'NOT_KNOWN' as const, cls: 'bg-rose-600 text-white border-rose-600' },
                      ].map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          onClick={() => {
                            const updated = cards.map((c) =>
                              c.id === activeCard.id ? { ...c, status: act.status } : c
                            );
                            setCards(updated);
                            setCardFlipped(false);
                            setCardIndex((i) => i + 1);
                            persistProgressUpdate(
                              student.completedSectionIds,
                              student.bookmarkedSectionIds,
                              { id: activeCard.id, status: act.status }
                            );
                          }}
                          className={`px-4 py-2 rounded-lg border font-bold cursor-pointer ${act.cls}`}
                        >
                          {act.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setCardFlipped(false)}
                        className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                      >
                        Review Again
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleQuestionBookmark(activeCard.id)}
                        className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-teal-600" />
                        Bookmark
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 16. MISTAKE NOTEBOOK */}
          {activeTab === 'mistake-notebook' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                <h1 className="font-display text-2xl font-bold">
                  Mistake Notebook & Spaced Error Recovery ({mistakes.length} Active Items)
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Every question answered incorrectly in QBank, Custom Tests, or any of the 20 FLPs is automatically captured here until resolved.
                </p>
              </div>

              {mistakes.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <div className="text-sm font-semibold">Zero Unresolved Mistakes!</div>
                  <p className="text-xs text-slate-500">
                    Attempt questions in the Question Bank or submit an FLP to populate your Mistake Notebook automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {mistakes.map(({ attempt, question }) => (
                    <div
                      key={attempt.id}
                      className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs text-rose-600 font-semibold">
                        <span>
                          {question.subjectName} · {question.chapterTitle} · Error Type: {attempt.errorType || 'Concept'}
                        </span>
                        <span>Your Choice: {attempt.selectedOption} | Correct Key: {question.correctOption}</span>
                      </div>
                      <p className="text-sm font-medium">{question.questionText}</p>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs">
                        <strong>Explanation:</strong> {question.explanation}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/student/mistakes/${attempt.id}/resolve`, { method: 'PATCH' });
                            fetchMistakesAndResults();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Mark Concept Resolved
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            syncSharedContext(question.subjectId, question.chapterTitle, question.topic || question.chapterTitle);
                            setActiveTab('revision-lab');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Revise in Revision Lab
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            syncSharedContext(question.subjectId, question.chapterTitle, question.topic || question.chapterTitle);
                            setGuideInitialPrompt(
                              `Explain why ${question.correctOption} is the correct answer for: "${question.questionText}"`
                            );
                            setActiveTab('mts-guide');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                        >
                          Ask Dani Guide
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 18. DANI GUIDE / MTS AI */}
          {activeTab === 'mts-guide' && (
            <MtsGuideChat
              initialPrompt={guideInitialPrompt}
              learningContext={learningContext}
              onGenerateStudyPdf={(topic, subj) => handleCreateAndDownloadStudyPdf(topic, subj, true)}
              onTurnExplanationIntoNotes={(topic, subj) => {
                syncSharedContext(subj, topic, topic);
                handleCreateAndDownloadStudyPdf(topic, subj, false);
                setActiveTab('notes-lab');
              }}
            />
          )}

          {/* 22. GOOGLE CLASSROOM WORKSPACE */}
          {activeTab === 'google-classroom' && (
            <GoogleClassroomWorkspace
              mode="student"
              userDisplayName={student.name}
              userIdentifier={student.studentId}
              themeVariant="adaptive"
            />
          )}

          {/* 20. PROFILE */}
          {activeTab === 'profile' && (
            <div className="max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8 space-y-6">
              <h1 className="font-display text-2xl font-bold">Student Profile & Permanent Access ID Status</h1>
              <div className="flex flex-wrap items-center gap-6">
                {student.profilePhoto ? (
                  <img
                    src={student.profilePhoto}
                    alt={student.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-full object-cover border-2 border-teal-500"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-teal-600 text-white font-bold text-xl flex items-center justify-center">
                    {initials}
                  </div>
                )}
                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload New Profile Photograph
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  <p className="text-xs text-slate-500">
                    Updating your photo, profile details, or documents never alters your Permanent Student Access ID.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs pt-4 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-slate-500">Student ID</div>
                  <div className="font-mono-tabular font-semibold text-sm mt-0.5">{student.studentId}</div>
                </div>
                <div>
                  <div className="text-slate-500">Access ID Status (Permanent)</div>
                  <div className="font-mono-tabular font-bold text-emerald-600 text-sm mt-0.5">
                    {student.accessIdStatus || 'ACTIVE'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Account Status</div>
                  <div className="font-mono-tabular font-bold text-emerald-600 text-sm mt-0.5">
                    {student.accountStatus}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Document Upload Status</div>
                  <div className="font-mono-tabular font-semibold text-teal-600 text-sm mt-0.5">
                    {student.documentUploadStatus || 'NONE'} ({student.uploadedDocuments?.length || 0})
                  </div>
                </div>
              </div>

              {/* Edit Profile Details (Preserves Permanent Access ID) */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <h2 className="text-sm font-bold">Update Contact Details</h2>
                {profileSaveMsg && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                    {profileSaveMsg}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={editProfileName}
                    onChange={(e) => setEditProfileName(e.target.value)}
                    placeholder="Full Name"
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={editProfilePhone}
                    onChange={(e) => setEditProfilePhone(e.target.value)}
                    placeholder="WhatsApp Phone"
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileSaveMsg(null);
                      try {
                        const resp = await fetch(`/api/student/${encodeURIComponent(student.studentId)}/profile`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          credentials: 'same-origin',
                          body: JSON.stringify({ name: editProfileName, phone: editProfilePhone }),
                        });
                        const data = await resp.json().catch(() => ({}));
                        if (resp.ok && data.student) {
                          onUpdateStudent(data.student);
                          setProfileSaveMsg(
                            `Profile saved! Access ID ${data.student.studentId} remains permanently ${data.student.accessIdStatus || 'ACTIVE'}.`
                          );
                        } else {
                          setProfileSaveMsg(
                            data.error || `Unable to save profile changes (HTTP ${resp.status}). Please sign in again.`
                          );
                        }
                      } catch {
                        setProfileSaveMsg('Network error while saving profile changes. Please try again.');
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold"
                  >
                    Save Profile Changes
                  </button>
                </div>
              </div>

              {/* Upload / Replace Verification Documents (Decoupled from Access ID Status) */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <h2 className="text-sm font-bold">Upload / Replace Student Document</h2>
                {docUploadMsg && (
                  <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200">
                    {docUploadMsg}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={docFileName}
                    onChange={(e) => setDocFileName(e.target.value)}
                    placeholder="e.g., CNIC_Front_Scan.pdf"
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <select
                    value={docCategory}
                    onChange={(e) =>
                      setDocCategory(
                        e.target.value as 'ID_DOCUMENT' | 'PAYMENT_PROOF' | 'ACADEMIC_RECORD' | 'OTHER'
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="ID_DOCUMENT">ID Document</option>
                    <option value="PAYMENT_PROOF">Payment Proof</option>
                    <option value="ACADEMIC_RECORD">Academic Record</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!docFileName.trim()) return;
                      const resp = await fetch(`/api/student/${student.studentId}/documents`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ fileName: docFileName.trim(), category: docCategory }),
                      });
                      const data = await resp.json();
                      if (resp.ok && data.student) {
                        onUpdateStudent(data.student);
                        setDocFileName('');
                        setDocUploadMsg(
                          `Document saved (${data.document.fileName} v${data.document.version}). Permanent Access ID remains ${data.student.accessIdStatus || 'ACTIVE'}.`
                        );
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white font-semibold"
                  >
                    Upload / Replace Document
                  </button>
                </div>

                {student.uploadedDocuments && student.uploadedDocuments.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    {student.uploadedDocuments.map((d) => (
                      <div
                        key={d.id}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between font-mono-tabular"
                      >
                        <span>
                          {d.fileName} ({d.category}) · v{d.version}
                        </span>
                        <span className="text-slate-500">{d.uploadedAt.slice(0, 10)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. SUBJECTS (Hard Subject Silos + Actual Database Counts per Chapter — Sections 10–13) */}
          {activeTab === 'subjects' && (() => {
            const siloChapters = taxonomyChapters.filter((c) => c.subjectId === subjectsSiloFilter);
            return (
              <div className="space-y-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-teal-600">STRICT SUBJECT SILOS · LIVE DATABASE COUNTS</div>
                      <h1 className="font-display text-2xl font-bold mt-0.5">
                        MDCAT Subjects & 61 Chapter Silos
                      </h1>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {(
                        [
                          { id: 'biology', label: 'Biology' },
                          { id: 'chemistry', label: 'Chemistry' },
                          { id: 'physics', label: 'Physics' },
                          { id: 'english', label: 'English' },
                          { id: 'logical-reasoning', label: 'Logical Reasoning' },
                        ] as const
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSubjectsSiloFilter(s.id)}
                          className={`px-3.5 py-2 rounded-lg border font-bold cursor-pointer ${
                            subjectsSiloFilter === s.id
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {siloChapters.map((ch) => (
                    <div
                      key={ch.chapterId}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-mono-tabular text-teal-600 font-bold">
                          <span>
                            {ch.subjectName} · Chapter {ch.chapterNumber}
                          </span>
                          <span>Verified MCQs: {ch.totalVerifiedMcqs}</span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">{ch.chapterTitle}</h3>
                        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono-tabular">
                          <div className="p-1.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-center">
                            Easy: <strong>{ch.easyCount}</strong>
                          </div>
                          <div className="p-1.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-center">
                            Mod: <strong>{ch.moderateCount}</strong>
                          </div>
                          <div className="p-1.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-center">
                            Diff: <strong>{ch.difficultCount}</strong>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                          <span>Notes: {ch.notesAvailable ? 'Available' : 'Not available'}</span>
                          <span>Chapter Tests: {ch.chapterTestsAvailable ? 'Available' : 'Not available'}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 pt-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            syncSharedContext(ch.subjectId, ch.chapterTitle);
                            setQSubject(ch.subjectId);
                            setQChapterTitle(ch.chapterTitle);
                            setActiveTab('qbank');
                          }}
                          className="p-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer"
                        >
                          MCQs
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            syncSharedContext(ch.subjectId, ch.chapterTitle);
                            setActiveTab('notes-lab');
                          }}
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                        >
                          Notes Lab
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            syncSharedContext(ch.subjectId, ch.chapterTitle);
                            setActiveTab('flashcards');
                          }}
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                        >
                          Flashcards
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 17. VISUAL PERFORMANCE DASHBOARD (Sections 63 & 86: Donut, Bar, Line Charts & Honest Empty State) */}
          {activeTab === 'performance' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
                <div className="text-xs font-bold text-teal-600">REAL DATABASE ATTEMPT TELEMETRY · ZERO FABRICATED SCORES</div>
                <h1 className="font-display text-2xl font-bold">
                  Visual Performance & Mastery Analytics
                </h1>
              </div>

              {!learningProfile || learningProfile.totalAttempts === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
                  <BarChart2 className="w-8 h-8 text-teal-600 mx-auto" />
                  <h2 className="text-base font-bold">Not enough data yet.</h2>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Attempt questions in the Question Bank, Self-Custom Tests, or Full-Length Papers to populate your live Subject Donut Chart, Chapter Bar Chart, and Progress Over Time curve.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Donut Chart: Overall & Subject Accuracy */}
                  <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                    <h2 className="text-sm font-bold">1. Accuracy Donut & Attempt Breakdown</h2>
                    <div className="flex items-center gap-6">
                      <div className="relative w-32 h-32 shrink-0">
                        <svg viewBox="0 0 100 100" className="w-32 h-32 -rotate-90">
                          <circle cx="50" cy="50" r="38" fill="none" stroke="#E2E8F0" strokeWidth="12" />
                          <circle
                            cx="50"
                            cy="50"
                            r="38"
                            fill="none"
                            stroke="#0D9488"
                            strokeWidth="12"
                            strokeDasharray={238.76}
                            strokeDashoffset={238.76 - (238.76 * learningProfile.overallAccuracyPct) / 100}
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-xl font-bold font-mono-tabular">
                            {learningProfile.overallAccuracyPct}%
                          </span>
                          <span className="text-[10px] text-slate-500">Accuracy</span>
                        </div>
                      </div>
                      <div className="space-y-1.5 text-xs font-mono-tabular">
                        <div>Total Attempts: <strong>{learningProfile.totalAttempts}</strong></div>
                        <div className="text-emerald-600">Correct: <strong>{learningProfile.correctAttempts}</strong></div>
                        <div className="text-rose-600">
                          Incorrect: <strong>{learningProfile.totalAttempts - learningProfile.correctAttempts}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bar Chart: Chapter & Topic Accuracy */}
                  <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                    <h2 className="text-sm font-bold">2. Chapter & Topic Performance Bar Chart</h2>
                    <div className="space-y-3 text-xs">
                      {[...(learningProfile.strongTopics || []), ...(learningProfile.weakTopics || [])]
                        .slice(0, 6)
                        .map((tp, idx) => (
                          <div key={idx} className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold truncate">{tp.topic}</span>
                              <span className="font-mono-tabular font-bold">
                                {tp.accuracyPct}% ({tp.attempts} Qs)
                              </span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full ${tp.accuracyPct >= 70 ? 'bg-emerald-500' : tp.accuracyPct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                                style={{ width: `${Math.max(6, tp.accuracyPct)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 19, 21. SUBSCRIPTION & SETTINGS */}
          {(activeTab === 'settings' || activeTab === 'subscription') && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8 space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold capitalize">
                  {activeTab.replace('-', ' ')}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Configure your academic workspace theme or inspect your active student subscription.
                </p>
              </div>

              {activeTab === 'subscription' && (
                <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                  <div className="font-bold text-sm">
                    Plan: {student.planName} · PKR {settings.subscriptionPricePkr.toLocaleString()}
                  </div>
                  <div>
                    Account Status: <strong className="text-emerald-600">{student.accountStatus}</strong> · Access ID:{' '}
                    <strong className="text-emerald-600">{student.accessIdStatus || 'ACTIVE'}</strong> · Subscription:{' '}
                    <strong className="text-teal-600">{student.subscriptionStatus}</strong>
                  </div>
                  <div>
                    JazzCash Official Recipient: <strong>{settings.jazzCashRecipientName}</strong> · WhatsApp Support:{' '}
                    <strong className="font-mono-tabular">{settings.whatsappSupport}</strong>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div className="text-sm font-semibold">Workspace Visual Theme</div>
                <div className="flex flex-wrap gap-3">
                  {(
                    [
                      { id: 'mts-navy', label: 'MTS Navy (Default)' },
                      { id: 'clean-light', label: 'Clean Light Academic' },
                      { id: 'focus-dark', label: 'Focus Dark Mode' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeTheme(t.id)}
                      className={`px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        settings.theme === t.id
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Section 42: Compact Mobile Bottom Navigation Bar (HOME · ONLINE · NOTES · ANATOMY · AI · PROFILE) */}
        <nav
          aria-label="Mobile bottom navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-6 py-1 px-1 text-[10px] shadow-md"
        >
          {(
            [
              { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
              { id: 'test-centre', label: 'Online', icon: Timer },
              { id: 'notes', label: 'Notes', icon: FileText },
              { id: 'anatomy', label: 'Anatomy', icon: Box },
              { id: 'mts-guide', label: 'AI', icon: Compass },
              { id: 'profile', label: 'Profile', icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center py-1 rounded-lg transition-colors ${
                  active ? 'text-[#0D47C9] dark:text-amber-300 font-bold' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="mt-0.5 leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
