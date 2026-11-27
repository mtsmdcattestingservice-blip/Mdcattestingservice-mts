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
} from 'lucide-react';
import type {
  BookSection,
  CanonicalQuestion,
  FlashcardItem,
  FlpAttemptResult,
  FlpPaper,
  GeneratedStudyNote,
  GlobalAnnouncement,
  GlobalFolderItem,
  NoteColorTheme,
  PlatformSettings,
  QuestionAttempt,
  QuestionTypeCategory,
  RevisionTaskItem,
  StudentAccount,
  StudyTimetablePlan,
  SubjectId,
} from '../types/mts';
import {
  calculateMasteryProgress,
  validateMixedDifficultyPercentages,
} from '../utils/examEngine';
import { DIFFICULT_TOPIC_GUIDES } from '../data/mtsSeedData';
import { MtsBookReader } from './MtsBookReader';
import { MtsGuideChat } from './MtsGuideChat';
import { FlpExamRoom } from './FlpExamRoom';

export type StudentNavTab =
  | 'dashboard'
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
  | 'subscription'
  | 'profile'
  | 'settings';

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
  'Complete Chapter Notes',
  'Topic Deep-Dive Notes',
  'Subtopic Quick Notes',
  'One-Page Revision Sheet',
  'Formula Sheet',
  'Reaction / Pathway Sheet',
  'Diagram & Flowchart Pack',
  'Comparison Table Pack',
  'Common Traps & Exceptions Sheet',
  'Past Paper High-Yield Notes',
  'Weak-Area Recovery Notes',
  'Last-Day Quick Revision Pack',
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
  const [qSourceType, setQSourceType] = useState<string>('all');
  const [qDifficulty, setQDifficulty] = useState<string>('all');
  const [qExamBody, setQExamBody] = useState<string>('all');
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

  // Part 6 & 7: Notes & Notes Lab + Test Yourself 10 MCQs state
  const [noteSubject, setNoteSubject] = useState<SubjectId>('biology');
  const [noteChapter, setNoteChapter] = useState('Chapter 21: Biotechnology');
  const [noteTopic, setNoteTopic] = useState('Biotechnology & Recombinant DNA Technology');
  const [noteStyle, setNoteStyle] = useState('Complete Chapter Notes');
  const [noteColorTheme, setNoteColorTheme] = useState<NoteColorTheme>('MTS Navy');
  const [creatingNote, setCreatingNote] = useState(false);
  const [activeNoteQuizId, setActiveNoteQuizId] = useState<string | null>(null);
  const [noteQuizMode, setNoteQuizMode] = useState<'TUTOR' | 'EXAM'>('TUTOR');
  const [noteQuizSubmitted, setNoteQuizSubmitted] = useState(false);
  const [noteQuizAnswers, setNoteQuizAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});

  // Part 8: Learn Difficult Topics state
  const [diffTopicIndex, setDiffTopicIndex] = useState(0);
  const [diffLang, setDiffLang] = useState<'English' | 'Urdu' | 'Roman Urdu'>('English');
  const [diffLevel, setDiffLevel] = useState<'Simple Level' | 'Standard MDCAT Level' | 'Advanced Explanation'>('Simple Level');
  const [diffCustomTopic, setDiffCustomTopic] = useState('');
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

  // Part 10 & 11: Revision Lab & Flashcards state
  const [revTasks, setRevTasks] = useState<RevisionTaskItem[]>(initialRevisionTasks);
  const [cards, setCards] = useState<FlashcardItem[]>(initialFlashcards);
  const [cardSubjectFilter, setCardSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [cardStatusFilter, setCardStatusFilter] = useState<'ALL' | 'KNOWN' | 'UNSURE' | 'NOT_KNOWN'>('ALL');
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  useEffect(() => {
    setCards(initialFlashcards);
  }, [initialFlashcards]);

  useEffect(() => {
    if (initialTimetable) setTimetable(initialTimetable);
  }, [initialTimetable]);

  useEffect(() => {
    if (initialRevisionTasks.length > 0) setRevTasks(initialRevisionTasks);
  }, [initialRevisionTasks]);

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
    student.completedSectionIds,
    bookSections.length,
    cards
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
    fetchQuestions();
    fetchMistakesAndResults();
  }, [qSubject, qSourceType, qDifficulty, qExamBody]);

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
      const data = await resp.json();
      if (!resp.ok) {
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
      const data = await resp.json();
      setNewlyGeneratedQs(data.questions || []);
      onRefreshBootstrap();
      fetchQuestions();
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
          noteStyle,
          colorTheme: noteColorTheme,
        }),
      });
      const data = await resp.json();
      onRefreshBootstrap();
      if (data.note?.id) {
        setActiveNoteQuizId(data.note.id);
        setNoteQuizAnswers({});
        setNoteQuizSubmitted(false);
        if (openPdfImmediately) {
          window.open(`/api/notes/${data.note.id}/pdf`, '_blank');
        }
      }
    } finally {
      setCreatingNote(false);
    }
  };

  // Part 8: Explain Difficult Topic via MTS Guide (/api/mts-guide/explain-topic)
  const handleExplainDifficultTopic = async (actionType: string) => {
    const activeGuide = DIFFICULT_TOPIC_GUIDES[diffTopicIndex] || DIFFICULT_TOPIC_GUIDES[0];
    const targetTopic = diffCustomTopic.trim() || activeGuide.topicTitle;
    setDiffLoading(true);
    try {
      const resp = await fetch('/api/mts-guide/explain-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: activeGuide.subjectId,
          topicTitle: `${targetTopic} (${actionType})`,
          language: diffLang,
          level: diffLevel,
        }),
      });
      const data = await resp.json();
      setDiffAiExplanation(data.explanation || null);
    } finally {
      setDiffLoading(false);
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
      const answeredCount = Object.keys(activeCustomSession.answers).length;
      const correctCount = activeCustomSession.questions.filter(
        (q) => activeCustomSession.answers[q.id] === q.correctOption
      ).length;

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
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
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
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Exit Session
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {activeCustomSession.questions.map((q, idx) => {
              const chosen = activeCustomSession.answers[q.id];
              const showFeedback =
                activeCustomSession.submitted ||
                activeCustomSession.testMode === 'TUTOR MODE' ||
                activeCustomSession.testMode === 'PRACTICE MODE';

              return (
                <div
                  key={q.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">
                        Q{idx + 1}. {q.subjectName}
                      </span>{' '}
                      · {q.chapterTitle} · {q.topic}
                    </div>
                    <span className="font-mono-tabular px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                      {q.sourceType} · {q.difficulty}
                    </span>
                  </div>

                  <p className="text-sm font-medium text-slate-900 dark:text-white">{q.questionText}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                      const optText =
                        optKey === 'A'
                          ? q.optionA
                          : optKey === 'B'
                            ? q.optionB
                            : optKey === 'C'
                              ? q.optionC
                              : q.optionD;
                      const isSelected = chosen === optKey;
                      const isRight = q.correctOption === optKey;
                      let cls = 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900';
                      if (chosen && showFeedback) {
                        if (isRight) {
                          cls =
                            'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 font-semibold';
                        } else if (isSelected) {
                          cls =
                            'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200';
                        }
                      } else if (isSelected) {
                        cls = 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 font-semibold';
                      }

                      return (
                        <button
                          key={optKey}
                          type="button"
                          disabled={activeCustomSession.submitted}
                          onClick={() => {
                            setActiveCustomSession((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    answers: { ...prev.answers, [q.id]: optKey },
                                  }
                                : null
                            );
                            handleAnswerQuestion(q, optKey);
                          }}
                          className={`text-left p-3 rounded-lg border text-xs transition-colors ${cls}`}
                        >
                          <span className="font-mono-tabular font-bold mr-2">{optKey})</span>
                          {optText}
                        </button>
                      );
                    })}
                  </div>

                  {chosen && showFeedback && (
                    <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                      <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                        Verified Answer Key: {q.correctOption}
                      </div>
                      <div>{q.explanation}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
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

          {/* Step 6: Question Count (Preset Buttons + Manual Numeric Input Box) */}
          <div>
            <label htmlFor="custom-test-mcq-count-input" className="block font-semibold mb-1.5">
              STEP 6 — Number of MCQs (Presets + Manual Input)
            </label>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-slate-500 whitespace-nowrap">Number of MCQs:</span>
              <input
                id="custom-test-mcq-count-input"
                type="number"
                min={1}
                max={200}
                aria-label="Number of MCQs"
                value={customTestConfig.count}
                onChange={(e) =>
                  setCustomTestConfig((c) => ({
                    ...c,
                    count: Math.max(1, Math.min(200, Number(e.target.value) || 10)),
                  }))
                }
                className="w-24 px-3 py-1.5 rounded-lg border-2 border-teal-600 bg-white dark:bg-slate-900 font-mono-tabular font-bold text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {[10, 20, 30, 40, 50, 75, 100, 150, 180].map((presetCnt) => (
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

        <div className="p-3 border-t border-slate-800">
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
              onClick={() => setActiveTab('mts-guide')}
              className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              Ask MTS Guide
            </button>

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
        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {/* 1. DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="bg-[#101B33] text-white rounded-xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="text-xs text-teal-300 font-mono-tabular">
                    MTS STUDENT PORTAL · {student.studentId} · Account: {student.accountStatus} · Subscription: {student.subscriptionStatus}
                  </div>
                  <h1 className="font-display text-2xl md:text-3xl font-bold">
                    Welcome back, {student.name}
                  </h1>
                  <p className="text-xs text-slate-300 max-w-2xl">
                    Today’s Target: Complete Chapter 21 (Biotechnology & Recombinant DNA), solve 35 Custom Test MCQs, and review your Study Timetable.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('book')}
                    className="px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold transition-colors"
                  >
                    Open MTS Book
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('custom-test')}
                    className="px-4 py-2.5 rounded-lg border border-teal-400 hover:bg-teal-950/50 text-teal-300 text-xs font-semibold transition-colors"
                  >
                    Customize Your Test
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('flps')}
                    className="px-4 py-2.5 rounded-lg border border-slate-600 hover:border-slate-400 text-white text-xs font-semibold transition-colors"
                  >
                    Launch 20 FLPs
                  </button>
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
                            const nextUnread = bookSections.find(
                              (s) => !student.completedSectionIds.includes(s.id)
                            );
                            if (nextUnread) {
                              const nextIds = [...student.completedSectionIds, nextUnread.id];
                              onUpdateStudent({ ...student, completedSectionIds: nextIds });
                              persistProgressUpdate(nextIds, student.bookmarkedSectionIds);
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
          )}

          {/* 3. MTS BOOK (Read Online Only for Original Book) */}
          {activeTab === 'book' && (
            <MtsBookReader
              sections={bookSections}
              questions={qbankItems}
              bookmarkedIds={student.bookmarkedSectionIds}
              completedIds={student.completedSectionIds}
              onToggleBookmark={(secId) => {
                const exists = student.bookmarkedSectionIds.includes(secId);
                const next = exists
                  ? student.bookmarkedSectionIds.filter((i) => i !== secId)
                  : [...student.bookmarkedSectionIds, secId];
                onUpdateStudent({ ...student, bookmarkedSectionIds: next });
                persistProgressUpdate(student.completedSectionIds, next);
              }}
              onToggleComplete={(secId) => {
                const exists = student.completedSectionIds.includes(secId);
                const next = exists
                  ? student.completedSectionIds.filter((i) => i !== secId)
                  : [...student.completedSectionIds, secId];
                onUpdateStudent({ ...student, completedSectionIds: next });
                persistProgressUpdate(next, student.bookmarkedSectionIds);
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

                {/* Search & Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="sm:col-span-2 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      aria-label="Search questions by keyword or topic"
                      value={qSearch}
                      onChange={(e) => setQSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchQuestions()}
                      placeholder="Search questions, enzymes, PCR, Henderson, UHS..."
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>

                  <select
                    aria-label="Filter by Subject"
                    value={qSubject}
                    onChange={(e) => setQSubject(e.target.value as SubjectId | 'all')}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="all">All Subjects</option>
                    <option value="biology">Biology</option>
                    <option value="chemistry">Chemistry</option>
                    <option value="physics">Physics</option>
                    <option value="english">English</option>
                    <option value="logical-reasoning">Logical Reasoning</option>
                  </select>

                  <select
                    aria-label="Filter by Source Category"
                    value={qSourceType}
                    onChange={(e) => setQSourceType(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="all">All Sources (Combined)</option>
                    <option value="PAST_PAPER">Past Papers Only (1998–2026)</option>
                    <option value="MTS_BOOK">MTS Coursebook Only</option>
                    <option value="MTS_ORIGINAL">MTS Original QBank</option>
                    <option value="MTS_GENERATED">MTS Generated Only</option>
                  </select>

                  <select
                    aria-label="Filter by Difficulty"
                    value={qDifficulty}
                    onChange={(e) => setQDifficulty(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="all">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Difficult">Difficult</option>
                  </select>
                </div>
              </div>

              {/* Embedded 10-Step Custom Test Wizard inside Question Bank */}
              {(showQbankCustomizeWizard || activeCustomSession) && renderCustomTestArchitect()}

              {/* Question List */}
              {loadingQbank ? (
                <div className="p-12 text-center text-sm text-slate-500">Loading verified questions...</div>
              ) : (
                <div className="space-y-4">
                  {qbankItems.map((q, idx) => {
                    const chosen = selectedAnswers[q.id];
                    return (
                      <div
                        key={q.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white">{q.subjectName}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{q.chapterTitle}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{q.sourceDocument}</span>
                            {q.examYear && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono-tabular font-semibold text-teal-600 dark:text-teal-400">
                                  {q.examBody} {q.examYear}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="font-mono-tabular">
                            {q.sourceType.replace('_', ' ')} · {q.difficulty}
                          </div>
                        </div>

                        <p className="text-sm md:text-base font-medium text-slate-900 dark:text-white">
                          {idx + 1}. {q.questionText}
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                            const optText =
                              optKey === 'A'
                                ? q.optionA
                                : optKey === 'B'
                                  ? q.optionB
                                  : optKey === 'C'
                                    ? q.optionC
                                    : q.optionD;
                            const isSelected = chosen === optKey;
                            const isRight = q.correctOption === optKey;
                            let styleClass =
                              'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60';
                            if (chosen) {
                              if (isRight) {
                                styleClass =
                                  'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 font-semibold';
                              } else if (isSelected) {
                                styleClass =
                                  'border-rose-500 bg-rose-50/80 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200';
                              }
                            }
                            return (
                              <button
                                key={optKey}
                                type="button"
                                onClick={() => handleAnswerQuestion(q, optKey)}
                                className={`text-left p-3 rounded-lg border text-xs transition-colors ${styleClass}`}
                              >
                                <span className="font-mono-tabular font-bold mr-2">{optKey})</span>
                                {optText}
                              </button>
                            );
                          })}
                        </div>

                        {chosen && (
                          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                            <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                              Official Answer Key: {q.correctOption}
                            </div>
                            <div>{q.explanation}</div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. GENERATE MCQs (Part 4: Complete Rebuild with Entire Chapter Option + Manual Count + PDF Download) */}
          {activeTab === 'generate-mcqs' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                      MTS DYNAMIC QUESTION GENERATOR · SYLLABUS-ALIGNED ON-DEMAND MCQS
                    </div>
                    <h1 className="font-display text-2xl font-bold mt-0.5">
                      GENERATE MCQs
                    </h1>
                  </div>
                  {newlyGeneratedQs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDownloadGeneratedQuestionsPdf}
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Question Set as PDF ({newlyGeneratedQs.length} MCQs)
                    </button>
                  )}
                </div>

                <form onSubmit={handleGenerateQuestions} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">1. Subject</label>
                    <select
                      aria-label="Generator Subject"
                      value={genSubject}
                      onChange={(e) => setGenSubject(e.target.value as SubjectId)}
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
                    <label className="block font-semibold mb-1">2. Chapter</label>
                    <input
                      type="text"
                      aria-label="Generator Chapter"
                      value={genChapter}
                      onChange={(e) => setGenChapter(e.target.value)}
                      placeholder="e.g., Biotechnology & Recombinant DNA"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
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
                    <label className="block font-semibold mb-1">4. Topic (Optional if Entire Chapter)</label>
                    <input
                      type="text"
                      disabled={genEntireChapter}
                      value={genTopic}
                      onChange={(e) => setGenTopic(e.target.value)}
                      placeholder="e.g., PCR & Gel Electrophoresis"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-50"
                    />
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
                      6. Question Count (Presets + Manual Numeric Input)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="gen-mcq-count-input"
                        type="number"
                        min={1}
                        max={200}
                        aria-label="Generate Question Count"
                        value={genCount}
                        onChange={(e) =>
                          setGenCount(Math.max(1, Math.min(200, Number(e.target.value) || 10)))
                        }
                        className="w-24 px-3 py-2 rounded-lg border-2 border-teal-600 bg-white dark:bg-slate-900 font-mono-tabular font-bold"
                      />
                      <div className="flex flex-wrap gap-1">
                        {[10, 20, 30, 50, 75, 100].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setGenCount(c)}
                            className={`px-2 py-1 rounded border font-mono-tabular text-[11px] ${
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
                    <label className="block font-semibold mb-1">8. Question Type</label>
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
                    <label className="block font-semibold mb-1">9. Cognitive Level & Explanation</label>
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
                        <option value="Exam Trap">Exam Trap</option>
                      </select>
                      <select
                        value={genExplanationLevel}
                        onChange={(e) => setGenExplanationLevel(e.target.value)}
                        className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="Short">Short</option>
                        <option value="Standard">Standard</option>
                        <option value="Detailed with Exam Tip">Detailed + Exam Tip</option>
                      </select>
                    </div>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 pt-2">
                    <button
                      type="submit"
                      disabled={generatingQs}
                      className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Sparkles className="w-4 h-4" />
                      {generatingQs ? `Generating ${genCount} Verified MCQs...` : 'GENERATE MY MCQs'}
                    </button>
                  </div>
                </form>
              </div>

              {newlyGeneratedQs.length > 0 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-bold">
                      Generated & Verified MTS Question Set ({newlyGeneratedQs.length} MCQs)
                    </h2>
                    <button
                      type="button"
                      onClick={handleDownloadGeneratedQuestionsPdf}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Question Set as PDF
                    </button>
                  </div>

                  {newlyGeneratedQs.map((q, idx) => {
                    const ans = genSelectedAnswers[q.id];
                    return (
                      <div
                        key={q.id}
                        className="bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900 rounded-xl p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between text-xs text-teal-600 font-semibold">
                          <span>
                            MTS GENERATED · {q.subjectName} · {q.chapterTitle}
                          </span>
                          <span className="font-mono-tabular">
                            {q.difficulty} · {q.questionType || genQuestionType}
                          </span>
                        </div>
                        <p className="text-sm font-medium">
                          {idx + 1}. {q.questionText}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                            const text =
                              opt === 'A'
                                ? q.optionA
                                : opt === 'B'
                                  ? q.optionB
                                  : opt === 'C'
                                    ? q.optionC
                                    : q.optionD;
                            const chosen = ans === opt;
                            const right = q.correctOption === opt;
                            let cls = 'border-slate-200 dark:border-slate-800';
                            if (ans) {
                              if (right) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 font-semibold';
                              else if (chosen) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/50';
                            }
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  setGenSelectedAnswers((p) => ({ ...p, [q.id]: opt }));
                                  handleAnswerQuestion(q, opt);
                                }}
                                className={`text-left p-2.5 rounded-lg border ${cls}`}
                              >
                                <strong>{opt})</strong> {text}
                              </button>
                            );
                          })}
                        </div>
                        {ans && (
                          <div className="text-xs text-emerald-700 dark:text-emerald-400 pt-1">
                            <strong>Verified Key: {q.correctOption}</strong> — {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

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

          {/* 8. CUSTOM TEST (Part 3) */}
          {activeTab === 'custom-test' && renderCustomTestArchitect()}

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

          {/* 10. CHAPTER-WISE NOTES & 11. NOTES LAB (Part 6 & Part 7: 12 Styles, 8 Color Themes, PDF Download, and 10-MCQ Test Yourself) */}
          {(activeTab === 'notes' || activeTab === 'notes-lab') && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                      MTS NOTES LAB & CHAPTER-WISE VERIFIED PDF GENERATOR
                    </div>
                    <h1 className="font-display text-2xl font-bold mt-0.5">
                      {activeTab === 'notes-lab'
                        ? 'MTS Notes Lab — Custom Colorful Study Notes & PDF Builder'
                        : 'Chapter-wise Study Notes & Quick Revision Sheets'}
                    </h1>
                  </div>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    Includes Automatic 10-MCQ “Test Yourself” Assessment
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs">
                  <div>
                    <label className="block font-semibold mb-1">1. Subject</label>
                    <select
                      value={noteSubject}
                      onChange={(e) => setNoteSubject(e.target.value as SubjectId)}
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
                    <label className="block font-semibold mb-1">2. Topic / Chapter Title</label>
                    <input
                      type="text"
                      value={noteTopic}
                      onChange={(e) => setNoteTopic(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">3. Note Type (12 Styles)</label>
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
                    <label className="block font-semibold mb-1">4. Color Theme (8 Palettes)</label>
                    <select
                      value={noteColorTheme}
                      onChange={(e) => setNoteColorTheme(e.target.value as NoteColorTheme)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      {NOTE_THEMES.map((th) => (
                        <option key={th} value={th}>
                          {th}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={creatingNote}
                    onClick={() => handleCreateAndDownloadStudyPdf(noteTopic, noteSubject, false)}
                    className="px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {creatingNote ? 'Generating Note...' : 'Generate Note + 10 MCQs'}
                  </button>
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
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                        <div>
                          <div className="text-xs text-teal-600 font-semibold">
                            MTS VERIFIED STUDY NOTE · {note.noteStyle.toUpperCase()} · THEME:{' '}
                            {note.colorTheme || 'MTS Navy'} · {note.verificationDate}
                          </div>
                          <h2 className="text-xl font-bold mt-0.5">{note.topicTitle}</h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={`/api/notes/${note.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                          >
                            OPEN PDF
                          </a>
                          <a
                            href={`/api/notes/${note.id}/pdf`}
                            download={`${note.id}.pdf`}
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
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                          >
                            TEST YOURSELF — 10 MCQs ({quizQuestions.length})
                          </button>
                        </div>
                      </div>

                      {note.executiveSummary && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {note.executiveSummary}
                        </p>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="space-y-2">
                          <div className="font-semibold text-slate-900 dark:text-white">Core Concepts:</div>
                          {note.coreConcepts.map((c, idx) => (
                            <div key={idx} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                              <strong>{c.heading}:</strong> {c.body || (c as { content?: string }).content}
                            </div>
                          ))}
                        </div>
                        <div className="space-y-2">
                          <div className="font-semibold text-slate-900 dark:text-white">Process Flowchart:</div>
                          {note.flowchart.map((f, idx) => (
                            <div key={idx} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                              <strong>{f.step}:</strong> {f.detail}
                            </div>
                          ))}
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
                            {quizQuestions.slice(0, 10).map((q, qIdx) => {
                              const ans = noteQuizAnswers[q.id];
                              const reveal = noteQuizMode === 'TUTOR' || noteQuizSubmitted;
                              return (
                                <div
                                  key={q.id}
                                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs"
                                >
                                  <div className="font-semibold text-slate-900 dark:text-white">
                                    {qIdx + 1}. {q.questionText}
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                                      const txt =
                                        opt === 'A'
                                          ? q.optionA
                                          : opt === 'B'
                                            ? q.optionB
                                            : opt === 'C'
                                              ? q.optionC
                                              : q.optionD;
                                      const isSel = ans === opt;
                                      const isRight = q.correctOption === opt;
                                      let cls = 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900';
                                      if (ans && reveal) {
                                        if (isRight) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 font-semibold';
                                        else if (isSel) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/50';
                                      } else if (isSel) {
                                        cls = 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 font-semibold';
                                      }
                                      return (
                                        <button
                                          key={opt}
                                          type="button"
                                          onClick={() => {
                                            setNoteQuizAnswers((p) => ({ ...p, [q.id]: opt }));
                                          }}
                                          className={`text-left p-2.5 rounded-lg border ${cls}`}
                                        >
                                          <strong>{opt})</strong> {txt}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  {ans && reveal && (
                                    <div className="text-emerald-700 dark:text-emerald-400 pt-1">
                                      <strong>Answer: {q.correctOption}</strong> — {q.explanation}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 12. LEARN DIFFICULT TOPICS THE EASY WAY (Part 8) */}
          {activeTab === 'difficult-topics' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                      STEP-BY-STEP CONCEPT SIMPLIFIER · ENGLISH, URDU & ROMAN URDU
                    </div>
                    <h1 className="font-display text-2xl font-bold mt-0.5">
                      Learn Difficult Topics the Easy Way
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {(['English', 'Urdu', 'Roman Urdu'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setDiffLang(lang)}
                        className={`px-3 py-1.5 rounded-lg border font-semibold ${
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

                {/* Topic Selector & Level Selector */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Select High-Yield Difficult Topic</label>
                    <select
                      value={diffTopicIndex}
                      onChange={(e) => {
                        setDiffTopicIndex(Number(e.target.value));
                        setDiffAiExplanation(null);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      {DIFFICULT_TOPIC_GUIDES.map((g, idx) => (
                        <option key={g.id} value={idx}>
                          {g.subjectName}: {g.topicTitle}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Or Type Any Difficult Topic</label>
                    <input
                      type="text"
                      value={diffCustomTopic}
                      onChange={(e) => setDiffCustomTopic(e.target.value)}
                      placeholder="e.g., Bohr Effect, Galvanic Cell, Lenz Law..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Pedagogical Depth Level</label>
                    <select
                      value={diffLevel}
                      onChange={(e) =>
                        setDiffLevel(
                          e.target.value as
                            | 'Simple Level'
                            | 'Standard MDCAT Level'
                            | 'Advanced Explanation'
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="Simple Level">Simple Level (Zero-Jargon Intuition)</option>
                      <option value="Standard MDCAT Level">Standard MDCAT Level</option>
                      <option value="Advanced Explanation">Advanced Explanation</option>
                    </select>
                  </div>
                </div>

                {/* Required Interactive Pedagogical Action Buttons */}
                <div className="flex flex-wrap gap-2 pt-2">
                  {[
                    'START LEARNING',
                    'MAKE IT SIMPLER',
                    'SHOW FLOWCHART',
                    'GIVE AN EXAMPLE',
                    'TEST MY UNDERSTANDING',
                    'CREATE NOTES',
                  ].map((btnLabel) => (
                    <button
                      key={btnLabel}
                      type="button"
                      disabled={diffLoading}
                      onClick={() => {
                        if (btnLabel === 'CREATE NOTES') {
                          const g = DIFFICULT_TOPIC_GUIDES[diffTopicIndex] || DIFFICULT_TOPIC_GUIDES[0];
                          handleCreateAndDownloadStudyPdf(
                            diffCustomTopic.trim() || g.topicTitle,
                            g.subjectId
                          );
                        } else if (btnLabel === 'TEST MY UNDERSTANDING') {
                          const g = DIFFICULT_TOPIC_GUIDES[diffTopicIndex] || DIFFICULT_TOPIC_GUIDES[0];
                          handleStartCustomTest({
                            subjectIds: [g.subjectId],
                            count: 10,
                            sourceCategory: 'Mixed Verified',
                            testMode: 'TUTOR MODE',
                          });
                          setActiveTab('custom-test');
                        } else {
                          handleExplainDifficultTopic(btnLabel);
                        }
                      }}
                      className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors"
                    >
                      {btnLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Structured 12-Part Guided Lesson Display */}
              {(() => {
                const guide = DIFFICULT_TOPIC_GUIDES[diffTopicIndex] || DIFFICULT_TOPIC_GUIDES[0];
                return (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                    <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                      <div className="text-xs font-semibold text-teal-600">
                        {guide.subjectName} · {guide.chapterTitle} · Language: {diffLang} · {diffLevel}
                      </div>
                      <h2 className="text-xl font-bold mt-0.5">
                        {diffCustomTopic.trim() || guide.topicTitle}
                      </h2>
                    </div>

                    {diffAiExplanation && (
                      <div className="p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-500/40 text-xs leading-relaxed whitespace-pre-wrap">
                        <div className="font-bold text-teal-800 dark:text-teal-300 mb-1">
                          MTS Guide Live Personalized Explanation ({diffLang} · {diffLevel}):
                        </div>
                        {diffAiExplanation}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                        <div className="font-bold text-teal-700 dark:text-teal-400">
                          1. Why Students Find This Topic Difficult
                        </div>
                        <p>{guide.whyStudentsStruggle}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                        <div className="font-bold text-teal-700 dark:text-teal-400">
                          2. Big-Picture Idea & 3. Everyday Analogy
                        </div>
                        <p>{guide.simpleAnalogy}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                        <div className="font-bold text-teal-700 dark:text-teal-400">
                          4. Step-by-Step Breakdown & 5. Visual Flowchart
                        </div>
                        {guide.stepByStepBreakdown.map((st, i) => (
                          <div key={i}>• {st}</div>
                        ))}
                      </div>
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                        <div className="font-bold text-teal-700 dark:text-teal-400">
                          6. Memory Trick & 7. Common MDCAT Trap
                        </div>
                        <p>
                          <strong>Memory Lock:</strong> {guide.memoryTrick}
                        </p>
                        <p className="text-rose-600 dark:text-rose-400">
                          <strong>Exam Trap:</strong> {guide.commonTrap}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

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

          {/* 14. REVISION LAB (Part 10: Active Revision Buckets) */}
          {activeTab === 'revision-lab' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
                <div className="text-xs font-bold text-teal-600">SPACED REPETITION & ACTIVE RECALL ENGINE</div>
                <h1 className="font-display text-2xl font-bold">
                  MTS Revision Lab (1-Day, 3-Day, 7-Day, 14-Day & Final Crash Revision)
                </h1>
                <p className="text-xs text-slate-500">
                  Select any revision bucket below to launch an immediate active-recall session, flashcards, or 10-minute rapid drill.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {revTasks.map((rt) => (
                  <div
                    key={rt.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-teal-600">{rt.revisionBucket}</span>
                        <span className="font-mono-tabular text-slate-500">Due: {rt.revisionDate}</span>
                      </div>
                      <h3 className="text-base font-bold">{rt.topic}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{rt.keyPoint}</p>
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs">
                        <div>
                          <strong>Recall Prompt:</strong> {rt.quickRecallPrompt}
                        </div>
                        <div className="text-emerald-600 dark:text-emerald-400 mt-1">
                          <strong>Answer:</strong> {rt.quickRecallAnswer}
                        </div>
                      </div>
                      <div className="text-xs text-slate-500">
                        Source: {rt.source} · Status: <strong>{rt.masteryStatus}</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          handleStartCustomTest({
                            subjectIds: [rt.subjectId],
                            count: 10,
                            sourceCategory: 'Mixed Verified',
                            testMode: 'TUTOR MODE',
                          });
                          setActiveTab('custom-test');
                        }}
                        className="flex-1 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold"
                      >
                        Start 10-Min Drill
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRevTasks((prev) =>
                            prev.map((item) =>
                              item.id === rt.id ? { ...item, masteryStatus: 'MASTERED' } : item
                            )
                          );
                        }}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                      >
                        Mark Mastered
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 15. FLASHCARDS (Part 11) */}
          {activeTab === 'flashcards' && activeCard && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Subject:</span>
                  <select
                    value={cardSubjectFilter}
                    onChange={(e) => {
                      setCardSubjectFilter(e.target.value as SubjectId | 'all');
                      setCardIndex(0);
                    }}
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="all">All Subjects ({cards.length})</option>
                    <option value="biology">Biology</option>
                    <option value="chemistry">Chemistry</option>
                    <option value="physics">Physics</option>
                    <option value="english">English</option>
                    <option value="logical-reasoning">Logical Reasoning</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  {(['ALL', 'NOT_KNOWN', 'UNSURE', 'KNOWN'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setCardStatusFilter(st);
                        setCardIndex(0);
                      }}
                      className={`px-2.5 py-1 rounded border font-semibold ${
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

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-6">
                <div className="text-xs text-teal-600 font-semibold">
                  SPACED REPETITION FLASHCARD {(cardIndex % Math.max(1, filteredCards.length)) + 1} OF{' '}
                  {filteredCards.length} · {activeCard.chapterTitle.toUpperCase()}
                </div>

                <button
                  type="button"
                  onClick={() => setCardFlipped((f) => !f)}
                  className="w-full min-h-[220px] p-6 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center gap-4 text-center cursor-pointer"
                >
                  <div className="text-xs uppercase text-slate-400">
                    {cardFlipped ? 'Verified Answer / Memory Lock' : 'Question Prompt (Click to Flip)'}
                  </div>
                  <p className="text-base md:text-lg font-semibold text-slate-900 dark:text-white max-w-xl">
                    {cardFlipped ? activeCard.back : activeCard.front}
                  </p>
                </button>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  {(['NOT_KNOWN', 'UNSURE', 'KNOWN'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => {
                        const updated = cards.map((c) =>
                          c.id === activeCard.id ? { ...c, status } : c
                        );
                        setCards(updated);
                        setCardFlipped(false);
                        setCardIndex((i) => i + 1);
                        persistProgressUpdate(
                          student.completedSectionIds,
                          student.bookmarkedSectionIds,
                          { id: activeCard.id, status }
                        );
                      }}
                      className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Mark {status.replace('_', ' ')} & Next
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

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
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/student/mistakes/${attempt.id}/resolve`, { method: 'PATCH' });
                            fetchMistakesAndResults();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Mark Concept Resolved
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setGuideInitialPrompt(
                              `Explain why ${question.correctOption} is the correct answer for: "${question.questionText}"`
                            );
                            setActiveTab('mts-guide');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                        >
                          Ask MTS Guide
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 18. MTS GUIDE */}
          {activeTab === 'mts-guide' && (
            <MtsGuideChat
              initialPrompt={guideInitialPrompt}
              onGenerateStudyPdf={(topic, subj) => handleCreateAndDownloadStudyPdf(topic, subj, true)}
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
                      const resp = await fetch(`/api/student/${student.studentId}/profile`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: editProfileName, phone: editProfilePhone }),
                      });
                      const data = await resp.json();
                      if (resp.ok && data.student) {
                        onUpdateStudent(data.student);
                        setProfileSaveMsg(
                          `Profile saved! Access ID ${data.student.studentId} remains permanently ${data.student.accessIdStatus || 'ACTIVE'}.`
                        );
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

          {/* 2, 17, 19, 21. SUBJECTS, PERFORMANCE, SUBSCRIPTION & SETTINGS */}
          {(activeTab === 'settings' ||
            activeTab === 'subjects' ||
            activeTab === 'performance' ||
            activeTab === 'subscription') && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8 space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold capitalize">
                  {activeTab.replace('-', ' ')}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Configure your academic workspace theme, inspect your subscription, or review real performance telemetry.
                </p>
              </div>

              {activeTab === 'performance' && learningProfile && (
                <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-sm text-slate-900 dark:text-white">
                      Personalized Student Learning Profile (Real Attempt Telemetry)
                    </div>
                    <div className="font-mono-tabular font-bold text-teal-600 dark:text-teal-400">
                      Attempts: {learningProfile.totalAttempts} · Accuracy: {learningProfile.overallAccuracyPct}%
                    </div>
                  </div>

                  {learningProfile.weakTopics.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="font-semibold text-rose-600 dark:text-rose-400">
                        Priority Weak Areas Requiring Practice:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {learningProfile.weakTopics.map((wt, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 font-mono-tabular"
                          >
                            {wt.topic} ({wt.accuracyPct}% across {wt.attempts} Qs)
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-500">
                      Complete practice questions in the Question Bank or FLPs to populate real weak-topic diagnostics.
                    </div>
                  )}

                  {learningProfile.recommendedFreshQuestions.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Fresh Non-Repeated Practice Recommendations ({learningProfile.recommendedFreshQuestions.length}):
                      </div>
                      {learningProfile.recommendedFreshQuestions.slice(0, 3).map((rq) => (
                        <div key={rq.id} className="text-slate-700 dark:text-slate-300">
                          • [{rq.subjectName} · {rq.difficulty}] {rq.questionText.slice(0, 120)}…
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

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
                      className={`px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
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

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="text-sm font-semibold">Syllabus & Topical Quick-Jump</div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {bookSections.map((sec) => (
                    <div
                      key={sec.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                    >
                      <div className="text-slate-500">{sec.subjectName} · Ch {sec.chapterNumber}</div>
                      <div className="font-bold text-sm">{sec.title}</div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveTab('book')}
                          className="px-2.5 py-1 rounded-md bg-slate-900 dark:bg-teal-600 text-white font-medium"
                        >
                          Read Book
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQSubject(sec.subjectId);
                            setActiveTab('qbank');
                          }}
                          className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 font-medium"
                        >
                          Practice MCQs
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
