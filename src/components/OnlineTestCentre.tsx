import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  MessageCircle,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { OFFICIAL_MTS_TEST_GOOGLE_FORM_URL } from './AdminPdfTestFlpUploader';
import type {
  AnswerVisibilityMode,
  FlpPaper,
  HistoricalReviewItem,
  ManagedOnlineTest,
  ManagedTestAttempt,
  PdfChapterSummary,
  ProtectedTestQuestionView,
  PublishedNoteDocument,
  StudentAccount,
  SubjectId,
} from '../types/mts';
import {
  NotesReaderModal,
  OFFICIAL_MTS_LOGO_PATH,
  OFFICIAL_WHATSAPP_NUMBER,
  OFFICIAL_WHATSAPP_URL,
  type NoteQuickAction,
} from './NotesReaderModal';
import { UniversalTestReviewEngine } from './UniversalTestReviewEngine';

interface OnlineTestCentreProps {
  student: StudentAccount;
  flps: Omit<FlpPaper, 'questionIds'>[];
  pdfChapters: PdfChapterSummary[];
  onStartLegacyFlp?: (flpId: string) => void;
  onNavigateFromNote?: (
    action: NoteQuickAction,
    ctx: { subjectId: SubjectId; chapterId: string; chapterTitle: string; sectionTitle?: string }
  ) => void;
  initialChapterContext?: {
    subjectId: SubjectId;
    chapterTitle: string;
    preferredSubTab?: 'tests' | 'notes' | 'history';
  } | null;
}

interface ActiveTestSession {
  attempt: ManagedTestAttempt;
  testMeta: {
    id: string;
    title: string;
    category: string;
    durationMinutes: number;
    answerVisibilityMode: AnswerVisibilityMode;
    allowReferenceNotes: boolean;
  };
  questions: ProtectedTestQuestionView[];
}

type OnlineHubCategoryTab =
  | 'ALL'
  | 'FLPS'
  | 'MOCK_TESTS'
  | 'CHAPTER_TESTS'
  | 'SUBJECT_TESTS'
  | 'FULL_LENGTH'
  | 'PRACTICE'
  | 'RECENT'
  | 'COMPLETED'
  | 'NOT_ATTEMPTED';

export const OnlineTestCentre: React.FC<OnlineTestCentreProps> = ({
  student,
  flps,
  pdfChapters,
  onStartLegacyFlp,
  onNavigateFromNote,
  initialChapterContext,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'tests' | 'notes' | 'history'>(
    initialChapterContext?.preferredSubTab || 'tests'
  );
  const [onlineCategoryTab, setOnlineCategoryTab] = useState<OnlineHubCategoryTab>('ALL');
  const [onlineSearch, setOnlineSearch] = useState('');
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);
  const [managedTests, setManagedTests] = useState<ManagedOnlineTest[]>([]);
  const [notesCatalog, setNotesCatalog] = useState<PublishedNoteDocument[]>([]);
  const [attemptHistory, setAttemptHistory] = useState<ManagedTestAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick Chapter / Subject / Mock Test Builder state
  const [quickSubject, setQuickSubject] = useState<SubjectId | 'mixed'>(
    initialChapterContext?.subjectId || 'biology'
  );
  const [quickChapter, setQuickChapter] = useState<string>(initialChapterContext?.chapterTitle || '');
  const [quickCount, setQuickCount] = useState<number>(15);
  const [quickAnswerMode, setQuickAnswerMode] = useState<AnswerVisibilityMode>('END_OF_TEST');

  // Notes Filter & Online Reader state
  const [notesSubjectFilter, setNotesSubjectFilter] = useState<SubjectId | 'all'>(
    initialChapterContext?.subjectId || 'all'
  );
  const [notesSearch, setNotesSearch] = useState('');
  const [activeReaderDoc, setActiveReaderDoc] = useState<PublishedNoteDocument | null>(null);

  useEffect(() => {
    if (!initialChapterContext) return;
    if (initialChapterContext.subjectId) {
      setQuickSubject(initialChapterContext.subjectId);
      setNotesSubjectFilter(initialChapterContext.subjectId);
    }
    if (initialChapterContext.chapterTitle) {
      setQuickChapter(initialChapterContext.chapterTitle);
    }
    if (initialChapterContext.preferredSubTab) {
      setActiveSubTab(initialChapterContext.preferredSubTab);
    }
  }, [
    initialChapterContext?.subjectId,
    initialChapterContext?.chapterTitle,
    initialChapterContext?.preferredSubTab,
  ]);

  // Mandatory Pre-Start Examination Notice Modal
  const [pendingStartTarget, setPendingStartTarget] = useState<{
    testId: string;
    title: string;
    category: string;
    answerVisibilityMode: AnswerVisibilityMode;
    extraBody?: Record<string, unknown>;
  } | null>(null);
  const [noticeAccepted, setNoticeAccepted] = useState(false);
  const [startingTest, setStartingTest] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  // Active Protected One-MCQ-Per-Screen Session
  const [session, setSession] = useState<ActiveTestSession | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, 'A' | 'B' | 'C' | 'D' | null>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [autosaveStatus, setAutosaveStatus] = useState<string>('Ready');
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Integrity Warning & Lock State
  const [copyEventCount, setCopyEventCount] = useState(0);
  const [warningModal, setWarningModal] = useState<{
    level: string;
    message: string;
    count: number;
  } | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);

  // Completed Test Report State (always serves immutable frozen historical snapshot)
  const [completedReport, setCompletedReport] = useState<{
    attempt: ManagedTestAttempt;
    reviewItems: HistoricalReviewItem[];
    snapshotImmutable?: boolean;
  } | null>(null);

  const openHistoricalReview = useCallback(async (attemptId: string) => {
    setLoadingReviewId(attemptId);
    try {
      const res = await fetch(`/api/tests/attempts/${encodeURIComponent(attemptId)}/review`);
      if (!res.ok) return;
      const data = await res.json();
      setCompletedReport({
        attempt: data.attempt,
        reviewItems: data.reviewItems || [],
        snapshotImmutable: Boolean(data.snapshotImmutable ?? true),
      });
    } finally {
      setLoadingReviewId(null);
    }
  }, []);

  const lastCopyPingRef = useRef<number>(0);

  const loadCentreData = useCallback(async () => {
    setLoading(true);
    try {
      const [testsRes, notesRes, historyRes] = await Promise.all([
        fetch('/api/tests').then((r) => (r.ok ? r.json() : { tests: [] })),
        fetch('/api/notes/catalog').then((r) => (r.ok ? r.json() : { notes: [] })),
        fetch(`/api/student/${encodeURIComponent(student.studentId)}/test-attempts`).then((r) =>
          r.ok ? r.json() : { attempts: [] }
        ),
      ]);
      setManagedTests(Array.isArray(testsRes.tests) ? testsRes.tests : []);
      setNotesCatalog(Array.isArray(notesRes.notes) ? notesRes.notes : []);
      setAttemptHistory(Array.isArray(historyRes.attempts) ? historyRes.attempts : []);
    } finally {
      setLoading(false);
    }
  }, [student.studentId]);

  const activeStorageKey = `mts_active_attempt_${student.studentId}`;

  const resumeExistingAttempt = useCallback(
    async (testId: string, attemptId: string) => {
      setStartingTest(true);
      setStartError(null);
      try {
        const res = await fetch(`/api/tests/${encodeURIComponent(testId)}/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId: student.studentId,
            warningAcknowledged: true,
            resumeAttemptId: attemptId,
          }),
        });
        const data = await res.json();
        if (res.status === 423 || data.locked) {
          try {
            window.sessionStorage.removeItem(activeStorageKey);
          } catch {
            // ignore storage errors
          }
          setLockedMessage(
            data.error ||
              `YOUR TEST HAS BEEN LOCKED. Repeated copy activity was detected during this protected examination. Please contact MTS Administration for review. MTS WhatsApp Support: ${OFFICIAL_WHATSAPP_NUMBER}`
          );
          return;
        }
        if (!res.ok) {
          try {
            window.sessionStorage.removeItem(activeStorageKey);
          } catch {
            // ignore storage errors
          }
          return;
        }
        setSession({
          attempt: data.attempt,
          testMeta: data.testMeta,
          questions: data.questions,
        });
        setResponses(data.attempt.responses || {});
        setElapsedSeconds(data.attempt.timeSpentSeconds || 0);
        setCopyEventCount(data.attempt.copyEventCount || 0);
        setCurrentIndex(0);
        setCompletedReport(null);
        setLockedMessage(null);
      } finally {
        setStartingTest(false);
      }
    },
    [student.studentId, activeStorageKey]
  );

  useEffect(() => {
    loadCentreData();
  }, [loadCentreData]);

  // Part 8.2: Automatic page-refresh persistence — never silently destroy a valid in-progress attempt
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(activeStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { testId?: string; attemptId?: string };
        if (parsed.testId && parsed.attemptId) {
          resumeExistingAttempt(parsed.testId, parsed.attemptId);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [activeStorageKey, resumeExistingAttempt]);

  // Countdown / elapsed timer during active exam
  useEffect(() => {
    if (!session || lockedMessage) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, lockedMessage]);

  // Real browser Copy-Event Integrity Monitoring during active protected exam
  const reportIntegrityEvent = useCallback(
    async (eventType: 'COPY_ATTEMPT' | 'CUT_ATTEMPT' | 'CONTEXT_MENU' | 'PRINT_SHORTCUT') => {
      if (!session || lockedMessage) return;
      const now = Date.now();
      if (now - lastCopyPingRef.current < 800) return;
      lastCopyPingRef.current = now;

      const currentQ = session.questions[currentIndex];
      try {
        const res = await fetch('/api/exam-integrity/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId: student.studentId,
            testId: session.testMeta.id,
            testTitle: session.testMeta.title,
            attemptId: session.attempt.id,
            questionId: currentQ?.id,
            eventType,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        setCopyEventCount(data.copyEventCount);
        if (data.locked) {
          setWarningModal(null);
          setLockedMessage(data.studentMessage);
          loadCentreData();
        } else {
          setWarningModal({
            level: data.warningLevel,
            message: data.studentMessage,
            count: data.copyEventCount,
          });
        }
      } catch {
        // Network failure should not crash exam UI
      }
    },
    [session, lockedMessage, currentIndex, student.studentId, loadCentreData]
  );

  useEffect(() => {
    if (!session || lockedMessage) return;

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      reportIntegrityEvent('COPY_ATTEMPT');
    };
    const handleCut = (e: ClipboardEvent) => {
      e.preventDefault();
      reportIntegrityEvent('CUT_ATTEMPT');
    };
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      reportIntegrityEvent('CONTEXT_MENU');
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === 'c' || key === 'x')) {
        e.preventDefault();
        reportIntegrityEvent(key === 'c' ? 'COPY_ATTEMPT' : 'CUT_ATTEMPT');
      } else if ((e.ctrlKey || e.metaKey) && key === 'p') {
        e.preventDefault();
        reportIntegrityEvent('PRINT_SHORTCUT');
      }
    };

    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCut);
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [session, lockedMessage, reportIntegrityEvent]);

  const openStartNotice = (target: {
    testId: string;
    title: string;
    category: string;
    answerVisibilityMode: AnswerVisibilityMode;
    extraBody?: Record<string, unknown>;
  }) => {
    setPendingStartTarget(target);
    setNoticeAccepted(false);
    setStartError(null);
  };

  const confirmAndStartTest = async () => {
    if (!pendingStartTarget || !noticeAccepted) return;
    setStartingTest(true);
    setStartError(null);
    try {
      const res = await fetch(`/api/tests/${encodeURIComponent(pendingStartTarget.testId)}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.studentId,
          warningAcknowledged: true,
          ...(pendingStartTarget.extraBody || {}),
        }),
      });
      const data = await res.json();
      if (res.status === 423 || data.locked) {
        setPendingStartTarget(null);
        setLockedMessage(
          data.error ||
            `YOUR TEST HAS BEEN LOCKED. Contact MTS Administration on WhatsApp Support: ${OFFICIAL_WHATSAPP_NUMBER}`
        );
        return;
      }
      if (!res.ok) {
        setStartError(data.error || 'Could not start test.');
        return;
      }
      setSession({
        attempt: data.attempt,
        testMeta: data.testMeta,
        questions: data.questions,
      });
      try {
        window.sessionStorage.setItem(
          activeStorageKey,
          JSON.stringify({ testId: data.testMeta.id, attemptId: data.attempt.id })
        );
      } catch {
        // ignore storage errors
      }
      setResponses(data.attempt.responses || {});
      setElapsedSeconds(data.attempt.timeSpentSeconds || 0);
      setCopyEventCount(data.attempt.copyEventCount || 0);
      setCurrentIndex(0);
      setCompletedReport(null);
      setLockedMessage(null);
      setPendingStartTarget(null);
    } catch {
      setStartError('Network error while starting test. Please try again.');
    } finally {
      setStartingTest(false);
    }
  };

  const handleSelectOption = async (questionId: string, option: 'A' | 'B' | 'C' | 'D') => {
    if (!session || lockedMessage) return;
    const nextResponses = { ...responses, [questionId]: option };
    setResponses(nextResponses);
    setAutosaveStatus('Saving...');
    try {
      const res = await fetch(`/api/tests/attempts/${encodeURIComponent(session.attempt.id)}/autosave`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          responses: { [questionId]: option },
          timeSpentSeconds: elapsedSeconds,
        }),
      });
      setAutosaveStatus(res.ok ? 'Saved' : 'Pending retry');
    } catch {
      setAutosaveStatus('Offline pending');
    }
  };

  const handleSubmitAttempt = async () => {
    if (!session) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tests/attempts/${encodeURIComponent(session.attempt.id)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          responses,
          timeSpentSeconds: elapsedSeconds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStartError(data.error || 'Submission failed.');
        return;
      }
      try {
        window.sessionStorage.removeItem(activeStorageKey);
      } catch {
        // ignore storage errors
      }
      setCompletedReport({ attempt: data.attempt, reviewItems: data.reviewItems || [] });
      setSession(null);
      setShowSubmitConfirm(false);
      loadCentreData();
    } finally {
      setSubmitting(false);
    }
  };

  const chaptersForQuickSubject = useMemo(() => {
    if (quickSubject === 'mixed') return pdfChapters;
    return pdfChapters.filter((c) => c.subjectId === quickSubject);
  }, [pdfChapters, quickSubject]);

  const filteredNotes = useMemo(() => {
    const q = notesSearch.trim().toLowerCase();
    return notesCatalog.filter((n) => {
      if (notesSubjectFilter !== 'all' && n.subjectId !== notesSubjectFilter) return false;
      if (!q) return true;
      return (
        n.chapterTitle.toLowerCase().includes(q) ||
        n.subjectName.toLowerCase().includes(q) ||
        n.notesDocumentId.toLowerCase().includes(q)
      );
    });
  }, [notesCatalog, notesSubjectFilter, notesSearch]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // =========================================================================
  // VIEW 1: LOCKED EXAM SCREEN (After 4th Copy Event > 3 Threshold)
  // =========================================================================
  if (lockedMessage) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border-2 border-red-300 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-700">
          <Lock className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-2xl font-extrabold text-red-800">YOUR TEST HAS BEEN LOCKED</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{lockedMessage}</p>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs text-slate-600 space-y-1">
          <div>
            <strong>Student ID:</strong> {student.studentId} ({student.name})
          </div>
          <div>
            <strong>Detected Copy Events:</strong> {Math.max(4, copyEventCount)} (Threshold exceeded: &gt;3)
          </div>
          <div>
            <strong>Status:</strong> Locked pending MTS Administrator review &amp; authorised unlock.
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href={OFFICIAL_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp Support: {OFFICIAL_WHATSAPP_NUMBER}
          </a>
          <button
            type="button"
            onClick={() => {
              setLockedMessage(null);
              setSession(null);
              loadCentreData();
            }}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Return to Online Test Centre
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ACTIVE PROTECTED ONE-MCQ-PER-SCREEN EXAM PLAYER
  // =========================================================================
  if (session) {
    const currentQ = session.questions[currentIndex];
    const selectedOpt = currentQ ? responses[currentQ.id] ?? null : null;
    const answeredCount = Object.values(responses).filter(Boolean).length;
    const totalSecondsBudget = session.testMeta.durationMinutes * 60;
    const remainingSeconds = Math.max(0, totalSecondsBudget - elapsedSeconds);
    const showImmediateFeedback =
      session.testMeta.answerVisibilityMode === 'IMMEDIATE' && Boolean(selectedOpt) && Boolean(currentQ?.correctOption);

    return (
      <div className="relative select-none space-y-5">
        {/* Discreet Student Exam Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center overflow-hidden opacity-[0.045]"
        >
          <div className="-rotate-12 whitespace-nowrap font-mono text-3xl font-extrabold tracking-widest text-[#071A3D]">
            {student.studentId} • {session.testMeta.id} • MTS PROTECTED EXAM
          </div>
        </div>

        {/* Sticky Exam Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#071A3D] px-5 py-3.5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MTS Crest"
              className="h-10 w-10 rounded-lg border border-amber-300/60 bg-white object-contain p-0.5"
            />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Protected Online Test •{' '}
                {session.testMeta.answerVisibilityMode === 'IMMEDIATE'
                  ? 'Immediate Answer Mode'
                  : 'Answers Revealed After Submission'}
              </div>
              <h2 className="text-base font-bold sm:text-lg">{session.testMeta.title}</h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="rounded-lg bg-white/15 px-3 py-1.5 tabular-nums">
              <Clock className="mr-1.5 inline h-3.5 w-3.5 text-amber-300" />
              Remaining: {formatDuration(remainingSeconds)}
            </span>
            <span className="rounded-lg bg-white/10 px-3 py-1.5">
              Answered: {answeredCount}/{session.questions.length}
            </span>
            <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-emerald-200">
              Autosave: {autosaveStatus}
            </span>
            {copyEventCount > 0 && (
              <span className="rounded-lg bg-amber-500/25 px-2.5 py-1.5 text-amber-200">
                Integrity Warnings: {copyEventCount}/3
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowSubmitConfirm(true)}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 font-bold text-white hover:bg-emerald-500 transition"
            >
              Submit Test
            </button>
          </div>
        </div>

        {/* Main 2-Column Layout: Single MCQ Card + Question Palette */}
        <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
          {/* Single MCQ Per Screen Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-[#071A3D] px-3 py-1 text-xs font-bold text-white">
                  Question {currentIndex + 1} of {session.questions.length}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {currentQ?.subjectName} • {currentQ?.chapterTitle}
                </span>
              </div>
              <span className="text-xs font-medium text-slate-500">
                {currentQ?.difficulty} • {student.studentId}
              </span>
            </div>

            {currentQ && (
              <div className="mt-5 space-y-5">
                <div className="text-lg font-semibold leading-relaxed text-slate-900">
                  {currentQ.questionText}
                </div>

                <div className="space-y-3">
                  {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                    const labelText =
                      opt === 'A'
                        ? currentQ.optionA
                        : opt === 'B'
                          ? currentQ.optionB
                          : opt === 'C'
                            ? currentQ.optionC
                            : currentQ.optionD;
                    const isSelected = selectedOpt === opt;
                    const isRightReveal = showImmediateFeedback && currentQ.correctOption === opt;
                    const isWrongSelected =
                      showImmediateFeedback && isSelected && currentQ.correctOption !== opt;

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectOption(currentQ.id, opt)}
                        className={`flex w-full items-start gap-3.5 rounded-xl border-2 px-4 py-3.5 text-left transition ${
                          isRightReveal
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : isWrongSelected
                              ? 'border-red-400 bg-red-50 text-red-950'
                              : isSelected
                                ? 'border-[#0D47C9] bg-blue-50/70 text-[#071A3D]'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                            isRightReveal
                              ? 'bg-emerald-600 text-white'
                              : isWrongSelected
                                ? 'bg-red-600 text-white'
                                : isSelected
                                  ? 'bg-[#0D47C9] text-white'
                                  : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {opt}
                        </span>
                        <span className="text-sm sm:text-base leading-relaxed">{labelText}</span>
                      </button>
                    );
                  })}
                </div>

                {showImmediateFeedback && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950">
                    <div className="font-bold">
                      Verified Correct Answer: Option {currentQ.correctOption}
                    </div>
                    {currentQ.explanation && <p className="mt-1 text-emerald-900">{currentQ.explanation}</p>}
                  </div>
                )}

                {session.testMeta.answerVisibilityMode === 'END_OF_TEST' && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                    Answer key and explanations are protected server-side and will be revealed after you submit this test.
                  </div>
                )}

                {/* Navigation Controls */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous Question
                  </button>

                  {currentIndex < session.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIndex((i) => Math.min(session.questions.length - 1, i + 1))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0D47C9] transition"
                    >
                      Next Question
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowSubmitConfirm(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition"
                    >
                      Finish &amp; Submit
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Rail: Question Palette & Protected Exam Status */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Question Palette
                </h3>
                <span className="text-xs font-semibold text-[#0D47C9]">
                  {answeredCount}/{session.questions.length}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {session.questions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isDone = Boolean(responses[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`h-9 rounded-lg text-xs font-bold transition ${
                        isCurrent
                          ? 'bg-[#071A3D] text-white ring-2 ring-amber-400'
                          : isDone
                            ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-amber-900">
                <ShieldAlert className="h-4 w-4" />
                Protected Examination Integrity
              </div>
              <p>
                Copying or extracting test questions is monitored. Reference study notes are hidden during this
                protected attempt. More than 3 copy attempts will automatically lock this test.
              </p>
              <div className="font-semibold">
                WhatsApp Support:{' '}
                <a href={OFFICIAL_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="underline">
                  {OFFICIAL_WHATSAPP_NUMBER}
                </a>
              </div>
            </div>
          </aside>
        </div>

        {/* Escalating Copy-Event Warning Modal (1st, 2nd, 3rd Warning) */}
        {warningModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
            <div className="w-full max-w-md rounded-2xl border-2 border-amber-400 bg-white p-6 shadow-2xl">
              <div className="flex items-center gap-3 text-amber-700">
                <AlertTriangle className="h-7 w-7 shrink-0" />
                <h3 className="text-lg font-extrabold">
                  {warningModal.count >= 3 ? 'FINAL INTEGRITY WARNING (3/3)' : `Exam Integrity Warning (${warningModal.count}/3)`}
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-700">{warningModal.message}</p>
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setWarningModal(null)}
                  className="rounded-xl bg-[#071A3D] px-5 py-2 text-sm font-bold text-white hover:bg-[#0D47C9]"
                >
                  Acknowledge &amp; Resume Exam
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Submit Confirmation Modal */}
        {showSubmitConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h3 className="text-lg font-bold text-[#071A3D]">Submit Online Test?</h3>
              <p className="mt-2 text-sm text-slate-600">
                You have answered <strong>{answeredCount}</strong> of{' '}
                <strong>{session.questions.length}</strong> questions. Once submitted, your score, subject breakdown,
                and verified explanations will be generated immediately.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Continue Reviewing
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitAttempt}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Confirm & Submit'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: DETAILED POST-SUBMISSION RESULT REPORT
  // =========================================================================
  if (completedReport) {
    const summary = completedReport.attempt.resultSummary;
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#071A3D] to-[#0E3170] p-6 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={OFFICIAL_MTS_LOGO_PATH}
                alt="MTS Official Crest"
                className="h-12 w-12 rounded-xl border border-amber-300/60 bg-white object-contain p-1"
              />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Official MTS Test Result Report
                </div>
                <h2 className="text-xl font-extrabold sm:text-2xl">{completedReport.attempt.testTitle}</h2>
                <div className="text-xs text-blue-100">
                  Student: {student.name} ({student.studentId}) • Completed{' '}
                  {new Date(completedReport.attempt.submittedAt || Date.now()).toLocaleString()}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCompletedReport(null)}
              className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#071A3D] hover:bg-blue-50 transition"
            >
              Back to Online Test Centre
            </button>
          </div>

          {summary && (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl bg-white/10 p-3.5">
                <div className="text-xs text-blue-200">Total Score</div>
                <div className="mt-1 text-2xl font-extrabold">
                  {summary.correctCount}/{summary.totalQuestions}
                </div>
              </div>
              <div className="rounded-xl bg-white/10 p-3.5">
                <div className="text-xs text-blue-200">Percentage</div>
                <div className="mt-1 text-2xl font-extrabold text-amber-300">{summary.percentage}%</div>
              </div>
              <div className="rounded-xl bg-emerald-500/20 p-3.5">
                <div className="text-xs text-emerald-200">Correct</div>
                <div className="mt-1 text-2xl font-extrabold">{summary.correctCount}</div>
              </div>
              <div className="rounded-xl bg-red-500/20 p-3.5">
                <div className="text-xs text-red-200">Incorrect</div>
                <div className="mt-1 text-2xl font-extrabold">{summary.incorrectCount}</div>
              </div>
              <div className="rounded-xl bg-white/10 p-3.5">
                <div className="text-xs text-blue-200">Time Taken</div>
                <div className="mt-1 text-2xl font-extrabold">
                  {formatDuration(completedReport.attempt.timeSpentSeconds)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chapter Breakdown & Revision Recommendations */}
        {summary && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#071A3D]">
                Chapter Performance Breakdown
              </h3>
              <div className="mt-3 space-y-2.5">
                {summary.chapterBreakdown.map((c, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>
                        {c.subjectName} — {c.chapterTitle}
                      </span>
                      <span>
                        {c.correct}/{c.total} ({c.accuracyPct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          c.accuracyPct >= 75
                            ? 'bg-emerald-500'
                            : c.accuracyPct >= 50
                              ? 'bg-amber-500'
                              : 'bg-red-500'
                        }`}
                        style={{ width: `${c.accuracyPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#071A3D]">
                Recommended Revision Topics
              </h3>
              {summary.recommendedRevisionTopics.length > 0 ? (
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {summary.recommendedRevisionTopics.map((topic, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs font-semibold text-amber-950"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      {topic}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-emerald-700 font-medium">
                  Excellent mastery! All tested chapters scored 75% or above.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Section 37–39 & 76: Universal One-MCQ-Per-Screen Review Engine backed by Frozen Historical Snapshot */}
        <UniversalTestReviewEngine
          title={`${completedReport.attempt.testTitle} — Verified Answer Review`}
          subtitle={`Attempt ID ${completedReport.attempt.id} · Frozen historical snapshot preserved even if master QBank is updated`}
          studentId={student.studentId}
          reviewItems={completedReport.reviewItems}
          snapshotImmutable={completedReport.snapshotImmutable ?? true}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW 4: ONLINE TEST CENTRE LOBBY (Tests | Notes & Study Materials | History)
  // =========================================================================
  const inProgressAttempts = useMemo(
    () => attemptHistory.filter((a) => a.status === 'IN_PROGRESS'),
    [attemptHistory]
  );

  return (
    <div className="space-y-6">
      {/* Part 8.2: Persisted In-Progress Attempt Recovery Banner */}
      {inProgressAttempts.length > 0 && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-amber-950">
            <div className="font-extrabold">In-Progress Protected Test Found (Saved on Server)</div>
            <div className="text-xs text-amber-900 mt-0.5">
              {inProgressAttempts[0].testTitle} • {Object.keys(inProgressAttempts[0].responses || {}).length} answers autosaved
            </div>
          </div>
          <button
            type="button"
            disabled={startingTest}
            onClick={() => resumeExistingAttempt(inProgressAttempts[0].testId, inProgressAttempts[0].id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-bold text-white hover:bg-[#0D47C9]"
          >
            <Play className="h-3.5 w-3.5" />
            Resume Test
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#071A3D] via-[#0B2A61] to-[#0F4C81] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MDCAT TESTING SERVICE Crest"
              className="h-14 w-14 rounded-xl border-2 border-amber-300/70 bg-white object-contain p-1"
            />
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
                MDCAT TESTING SERVICE — Protected Assessment &amp; Study Hub
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight">Online Test Centre &amp; Branded Notes</h1>
              <p className="mt-1 text-sm text-blue-100">
                One-MCQ-per-screen protected testing, server-enforced answer visibility, and publication-grade MTS chapter notes.
              </p>
            </div>
          </div>

          <a
            href={OFFICIAL_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp Support: {OFFICIAL_WHATSAPP_NUMBER}
          </a>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { id: 'tests', label: 'Available Online Tests & FLPs', icon: ClipboardList },
            { id: 'notes', label: `Notes & Study Materials (${notesCatalog.length})`, icon: BookOpen },
            { id: 'history', label: `Test History & Results (${attemptHistory.length})`, icon: Award },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id as 'tests' | 'notes' | 'history')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-white text-[#071A3D] shadow-xs'
                    : 'bg-white/10 text-white/90 hover:bg-white/20'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: AVAILABLE TESTS, QUICK ONE-MCQ-PER-SCREEN LAUNCHER & PUBLISHED FLPs */}
      {activeSubTab === 'tests' && (
        <div className="space-y-6">
          {/* Quick Protected One-MCQ-Per-Screen Test Launcher */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#071A3D]">
                  Start Instant One-MCQ-Per-Screen Test
                </h2>
                <p className="text-xs text-slate-500">
                  Draws live verified MCQs from the MTS QBank with full integrity monitoring and autosave.
                </p>
              </div>
              <span className="rounded-lg bg-blue-50 px-3 py-1 text-xs font-bold text-[#0D47C9]">
                One MCQ Per Screen Enabled
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="block text-xs font-bold text-slate-600">Subject</label>
                <select
                  value={quickSubject}
                  onChange={(e) => {
                    setQuickSubject(e.target.value as SubjectId | 'mixed');
                    setQuickChapter('');
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="biology">Biology</option>
                  <option value="chemistry">Chemistry</option>
                  <option value="physics">Physics</option>
                  <option value="english">English</option>
                  <option value="logical-reasoning">Logical Reasoning</option>
                  <option value="mixed">All Subjects (Mixed)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600">Chapter Scope</label>
                <select
                  value={quickChapter}
                  onChange={(e) => setQuickChapter(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="">All Chapters</option>
                  {chaptersForQuickSubject.map((ch) => (
                    <option key={ch.chapterId} value={ch.chapterTitle}>
                      Ch {ch.subjectChapterIndex}: {ch.chapterTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600">Question Count</label>
                <select
                  value={quickCount}
                  onChange={(e) => setQuickCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  {[10, 15, 20, 30, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n} Verified MCQs
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600">Answer Visibility</label>
                <select
                  value={quickAnswerMode}
                  onChange={(e) => setQuickAnswerMode(e.target.value as AnswerVisibilityMode)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="END_OF_TEST">End of Test (Exam Protected)</option>
                  <option value="IMMEDIATE">Immediate Answer (Practice)</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() =>
                    openStartNotice({
                      testId: `quick-${quickSubject}-${Date.now()}`,
                      title: quickChapter
                        ? `${quickSubject.toUpperCase()} — ${quickChapter} (${quickCount} MCQs)`
                        : `${quickSubject.toUpperCase()} Online Test (${quickCount} MCQs)`,
                      category: quickChapter ? 'CHAPTER_TEST' : 'SUBJECT_TEST',
                      answerVisibilityMode: quickAnswerMode,
                      extraBody: {
                        subjectId: quickSubject,
                        chapterTitle: quickChapter || undefined,
                        count: quickCount,
                        answerVisibilityMode: quickAnswerMode,
                        category: quickChapter ? 'CHAPTER_TEST' : 'SUBJECT_TEST',
                        title: quickChapter
                          ? `${quickSubject.toUpperCase()} — ${quickChapter} (${quickCount} MCQs)`
                          : `${quickSubject.toUpperCase()} Online Test (${quickCount} MCQs)`,
                      },
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#071A3D] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0D47C9] transition"
                >
                  <Play className="h-4 w-4" />
                  Launch Protected Test
                </button>
              </div>
            </div>
          </div>

          {/* Section 34–35: Unified Dynamic Database-Driven Online Test Categories */}
          {(() => {
            type UnifiedOnlineItem = {
              id: string;
              kind: 'MANAGED' | 'OFFICIAL_FLP';
              code: string;
              title: string;
              description: string;
              category: string;
              subjectLabel: string;
              chaptersLabel: string;
              totalQuestions: number;
              durationMinutes: number;
              totalMarks: number;
              answerVisibilityMode: AnswerVisibilityMode;
              publishedAt: string;
              googleFormUrl: string;
              latestAttempt?: ManagedTestAttempt;
              attemptCount: number;
              bestScorePct: number | null;
              lastScorePct: number | null;
            };

            const latestAttemptByTest = new Map<string, ManagedTestAttempt>();
            const attemptsByTest = new Map<string, ManagedTestAttempt[]>();
            for (const att of attemptHistory) {
              if (!latestAttemptByTest.has(att.testId)) {
                latestAttemptByTest.set(att.testId, att);
              }
              const list = attemptsByTest.get(att.testId) || [];
              list.push(att);
              attemptsByTest.set(att.testId, list);
            }

            const computeAttemptMetrics = (testId: string) => {
              const list = attemptsByTest.get(testId) || [];
              const submitted = list.filter((a) => a.status === 'SUBMITTED' && a.resultSummary);
              const bestScorePct =
                submitted.length > 0
                  ? Math.max(...submitted.map((a) => a.resultSummary?.percentage ?? 0))
                  : null;
              const lastScorePct = submitted[0]?.resultSummary?.percentage ?? null;
              return {
                attemptCount: list.length,
                bestScorePct,
                lastScorePct,
              };
            };

            const managedUnified: UnifiedOnlineItem[] = managedTests.map((t) => ({
              id: t.id,
              kind: 'MANAGED',
              code: t.testCode,
              title: t.title,
              description: t.description,
              category: t.category,
              subjectLabel: t.subjectId === 'mixed' ? 'All Subjects (PM&DC)' : String(t.subjectId).replace('-', ' '),
              chaptersLabel: t.chapters?.length ? t.chapters.join(', ') : 'Full Syllabus Scope',
              totalQuestions: t.totalQuestions,
              durationMinutes: t.durationMinutes,
              totalMarks: t.totalMarks,
              answerVisibilityMode: t.answerVisibilityMode,
              publishedAt: t.publishedAt || t.createdAt,
              googleFormUrl: t.googleFormUrl || OFFICIAL_MTS_TEST_GOOGLE_FORM_URL,
              latestAttempt: latestAttemptByTest.get(t.id),
              ...computeAttemptMetrics(t.id),
            }));

            const flpUnified: UnifiedOnlineItem[] = flps.map((flp) => ({
              id: flp.id,
              kind: 'OFFICIAL_FLP',
              code: `FLP #${flp.paperNumber}`,
              title: flp.title,
              description: flp.description || 'Official PM&DC 2026 Full-Length Practice Paper.',
              category: 'FLP',
              subjectLabel: 'All 5 MDCAT Subjects',
              chaptersLabel: `Cycle ${flp.examCycleYear} · ${flp.difficultyLabel}`,
              totalQuestions: flp.totalQuestions,
              durationMinutes: flp.durationMinutes,
              totalMarks: flp.totalQuestions,
              answerVisibilityMode: 'END_OF_TEST',
              publishedAt: flp.publicationDate || '2026-01-01',
              googleFormUrl: OFFICIAL_MTS_TEST_GOOGLE_FORM_URL,
              latestAttempt: latestAttemptByTest.get(flp.id),
              ...computeAttemptMetrics(flp.id),
            }));

            const allOnlineItems = [...managedUnified, ...flpUnified];
            const searchQ = onlineSearch.trim().toLowerCase();

            const matchCategory = (item: UnifiedOnlineItem, cat: OnlineHubCategoryTab) => {
              if (cat === 'ALL') return true;
              if (cat === 'FLPS') return item.category === 'FLP';
              if (cat === 'MOCK_TESTS') return item.category === 'MOCK_TEST' || item.category === 'ADMIN_UPLOADED';
              if (cat === 'CHAPTER_TESTS') return item.category === 'CHAPTER_TEST';
              if (cat === 'SUBJECT_TESTS') return item.category === 'SUBJECT_TEST';
              if (cat === 'FULL_LENGTH') return item.category === 'FULL_LENGTH' || item.category === 'FLP';
              if (cat === 'PRACTICE')
                return item.category === 'PRACTICE_TEST' || item.answerVisibilityMode === 'IMMEDIATE';
              if (cat === 'RECENT') {
                const ageDays = (Date.now() - new Date(item.publishedAt).getTime()) / (1000 * 60 * 60 * 24);
                return Number.isNaN(ageDays) ? true : ageDays <= 45;
              }
              if (cat === 'COMPLETED') return item.latestAttempt?.status === 'SUBMITTED';
              if (cat === 'NOT_ATTEMPTED') return item.attemptCount === 0;
              return true;
            };

            const categoryDefs: Array<{ id: OnlineHubCategoryTab; label: string }> = [
              { id: 'ALL', label: 'All' },
              { id: 'FLPS', label: 'FLPs' },
              { id: 'MOCK_TESTS', label: 'Mock Tests' },
              { id: 'CHAPTER_TESTS', label: 'Chapter Tests' },
              { id: 'SUBJECT_TESTS', label: 'Subject Tests' },
              { id: 'FULL_LENGTH', label: 'Full-Length' },
              { id: 'PRACTICE', label: 'Practice' },
              { id: 'RECENT', label: 'Recent' },
              { id: 'COMPLETED', label: 'Completed' },
              { id: 'NOT_ATTEMPTED', label: 'Not Attempted' },
            ];

            const visibleItems = allOnlineItems.filter((item) => {
              if (!matchCategory(item, onlineCategoryTab)) return false;
              if (!searchQ) return true;
              return (
                item.title.toLowerCase().includes(searchQ) ||
                item.code.toLowerCase().includes(searchQ) ||
                item.subjectLabel.toLowerCase().includes(searchQ) ||
                item.chaptersLabel.toLowerCase().includes(searchQ)
              );
            });

            return (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[#071A3D]">
                        Published Online Tests &amp; Full-Length Papers ({allOnlineItems.length} Live in Database)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Dynamically populated from published Admin tests, FLPs, and your attempt history (separate from Self-Custom Tests).
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={onlineSearch}
                          onChange={(e) => setOnlineSearch(e.target.value)}
                          placeholder="Search tests, FLPs, chapters..."
                          className="w-52 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-800 focus:border-[#0D47C9] focus:outline-none"
                        />
                      </div>
                      <a
                        href={OFFICIAL_MTS_TEST_GOOGLE_FORM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-200 transition"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Test Google Form
                      </a>
                      <button
                        type="button"
                        onClick={loadCentreData}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#0D47C9] hover:bg-blue-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Refresh
                      </button>
                    </div>
                  </div>

                  {/* 9 Category Filter Tabs */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {categoryDefs.map((cat) => {
                      const count = allOnlineItems.filter((item) => matchCategory(item, cat.id)).length;
                      const active = onlineCategoryTab === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setOnlineCategoryTab(cat.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? 'bg-[#071A3D] text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          <span>{cat.label}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-mono-tabular ${
                              active ? 'bg-white/20 text-amber-200' : 'bg-white text-slate-600'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {loading ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm font-medium text-slate-600">
                    Loading live published tests and attempt status from MTS database...
                  </div>
                ) : visibleItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
                    No published tests match <strong>{onlineCategoryTab.replace('_', ' ')}</strong>
                    {onlineSearch.trim() ? ` for "${onlineSearch.trim()}"` : ''}. Switch to <strong>All</strong> or launch an Instant Protected Test above.
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {visibleItems.map((item) => {
                      const status = item.latestAttempt?.status;
                      const isCompleted = status === 'SUBMITTED';
                      const isInProgress = status === 'IN_PROGRESS';
                      const isLocked = status === 'LOCKED';

                      return (
                        <div
                          key={`${item.kind}_${item.id}`}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-[#0D47C9]/40 transition"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0D47C9]">
                                {item.code}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  isCompleted
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : isInProgress
                                      ? 'bg-amber-100 text-amber-800'
                                      : isLocked
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {isCompleted
                                  ? `Completed · ${item.latestAttempt?.resultSummary?.percentage ?? 0}%`
                                  : isInProgress
                                    ? 'In Progress'
                                    : isLocked
                                      ? 'Locked'
                                      : 'Not Started'}
                              </span>
                            </div>

                            <h3 className="mt-2.5 text-base font-bold text-[#071A3D]">{item.title}</h3>
                            <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.description}</p>

                            <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                              <div className="rounded bg-slate-50 px-2 py-1">
                                <span className="text-slate-400 block text-[10px]">Subject</span>
                                <strong className="capitalize text-slate-800">{item.subjectLabel}</strong>
                              </div>
                              <div className="rounded bg-slate-50 px-2 py-1">
                                <span className="text-slate-400 block text-[10px]">MCQs · Time · Marks</span>
                                <strong className="font-mono-tabular text-slate-800">
                                  {item.totalQuestions} Q · {item.durationMinutes}m · {item.totalMarks}M
                                </strong>
                              </div>
                            </div>

                            <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px] text-slate-600">
                              <div className="rounded bg-slate-50 border border-slate-100 px-2 py-1 text-center">
                                <span className="text-slate-400 block">Attempts</span>
                                <strong className="font-mono-tabular text-slate-800">{item.attemptCount}</strong>
                              </div>
                              <div className="rounded bg-slate-50 border border-slate-100 px-2 py-1 text-center">
                                <span className="text-slate-400 block">Best Score</span>
                                <strong className="font-mono-tabular text-emerald-700">
                                  {item.bestScorePct !== null ? `${item.bestScorePct}%` : '—'}
                                </strong>
                              </div>
                              <div className="rounded bg-slate-50 border border-slate-100 px-2 py-1 text-center">
                                <span className="text-slate-400 block">Last Score</span>
                                <strong className="font-mono-tabular text-[#0D47C9]">
                                  {item.lastScorePct !== null ? `${item.lastScorePct}%` : '—'}
                                </strong>
                              </div>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                              <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                {item.category.replace('_', ' ')}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 font-semibold ${
                                  item.answerVisibilityMode === 'IMMEDIATE'
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {item.answerVisibilityMode === 'IMMEDIATE' ? 'Immediate Review' : 'Exam Protected'}
                              </span>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center gap-2">
                            {isInProgress && item.latestAttempt ? (
                              <button
                                type="button"
                                onClick={() => resumeExistingAttempt(item.id, item.latestAttempt!.id)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 transition"
                              >
                                <Play className="h-3.5 w-3.5" /> Resume Test
                              </button>
                            ) : item.kind === 'OFFICIAL_FLP' && onStartLegacyFlp ? (
                              <button
                                type="button"
                                onClick={() => onStartLegacyFlp(item.id)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#071A3D] px-3 py-2 text-xs font-bold text-white hover:bg-[#0D47C9] transition"
                              >
                                <Play className="h-3.5 w-3.5" /> Start FLP Test
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  openStartNotice({
                                    testId: item.id,
                                    title: item.title,
                                    category: item.category,
                                    answerVisibilityMode: item.answerVisibilityMode,
                                  })
                                }
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#071A3D] px-3 py-2 text-xs font-bold text-white hover:bg-[#0D47C9] transition"
                              >
                                <Play className="h-3.5 w-3.5" /> {isCompleted ? 'Retake Test' : 'Start Test'}
                              </button>
                            )}

                            {isCompleted && item.latestAttempt && (
                              <button
                                type="button"
                                disabled={loadingReviewId === item.latestAttempt.id}
                                onClick={() => openHistoricalReview(item.latestAttempt!.id)}
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                {loadingReviewId === item.latestAttempt.id ? 'Loading...' : 'Result & Review'}
                              </button>
                            )}

                            <a
                              href={item.googleFormUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open Official MTS Google Form"
                              className="inline-flex items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100 transition shrink-0"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Form
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 2: INTEGRATED NOTES & STUDY MATERIALS (Hidden during active exams) */}
      {activeSubTab === 'notes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={notesSearch}
                onChange={(e) => setNotesSearch(e.target.value)}
                placeholder="Search chapter name, subject, or MTS Notes ID..."
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-[#0D47C9] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'biology', 'chemistry', 'physics', 'english', 'logical-reasoning'] as const).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setNotesSubjectFilter(subj)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                    notesSubjectFilter === subj
                      ? 'bg-[#071A3D] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {subj === 'all' ? 'All Subjects' : subj.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading official MTS Notes library...</div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredNotes.map((doc) => {
                const dlUrl = `${doc.pdfUrl}${doc.pdfUrl.includes('?') ? '&' : '?'}studentId=${encodeURIComponent(
                  student.studentId
                )}`;
                return (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-[#0D47C9]/40 transition"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          {doc.subjectName} • Ch {doc.chapterNumber}
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-slate-500">
                          {doc.notesDocumentId}
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-[#071A3D]">{doc.chapterTitle}</h3>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{doc.edition}</span>
                        <span>•</span>
                        <span>{doc.pageCount} pages</span>
                        <span>•</span>
                        <span>{doc.publicationDate}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveReaderDoc(doc)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#071A3D] px-3 py-2 text-xs font-bold text-white hover:bg-[#0D47C9] transition"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Read Online
                      </button>
                      <a
                        href={dlUrl}
                        download
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-600 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TEST HISTORY & RESULTS */}
      {activeSubTab === 'history' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#071A3D]">My Protected Online Test History</h2>
          {attemptHistory.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              You have not started any Online Test Centre attempts yet. Launch a test from the Available Tests tab.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Test Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Copy Events</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attemptHistory.map((att) => (
                    <tr key={att.id}>
                      <td className="px-4 py-3 font-semibold text-[#071A3D]">{att.testTitle}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{att.category}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            att.status === 'SUBMITTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : att.status === 'LOCKED'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {att.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {att.resultSummary
                          ? `${att.resultSummary.correctCount}/${att.resultSummary.totalQuestions} (${att.resultSummary.percentage}%)`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{att.copyEventCount}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{new Date(att.submittedAt || att.startedAt).toLocaleString()}</span>
                          {att.status === 'IN_PROGRESS' && (
                            <button
                              type="button"
                              onClick={() => resumeExistingAttempt(att.testId, att.id)}
                              className="rounded-lg bg-[#071A3D] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0D47C9]"
                            >
                              Resume
                            </button>
                          )}
                          {att.status === 'SUBMITTED' && (
                            <button
                              type="button"
                              disabled={loadingReviewId === att.id}
                              onClick={() => openHistoricalReview(att.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              <Eye className="h-3 w-3" />
                              {loadingReviewId === att.id ? 'Loading...' : 'Result & Review'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MANDATORY PRE-START IMPORTANT EXAMINATION NOTICE MODAL (Part 10.1) */}
      {pendingStartTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Important Examination Notice"
        >
          <div className="w-full max-w-lg rounded-2xl border-2 border-[#071A3D] bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <img
                src={OFFICIAL_MTS_LOGO_PATH}
                alt="MTS Emblem"
                className="h-11 w-11 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
              />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-red-700">
                  Mandatory Pre-Exam Integrity Agreement
                </div>
                <h3 className="text-lg font-extrabold text-[#071A3D]">IMPORTANT EXAMINATION NOTICE</h3>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm leading-relaxed text-slate-800 space-y-2">
              <p className="font-semibold text-slate-900">
                Do not copy, reproduce, screenshot, photograph, or distribute MTS examination questions.
              </p>
              <p>
                Copy activity detected within the examination interface may be recorded. Repeated violations (more than{' '}
                <strong>3 detected copy events</strong>) can result in automatic test suspension and administrator
                review.
              </p>
              <p className="text-xs text-slate-600">
                Test: <strong>{pendingStartTarget.title}</strong> • Mode:{' '}
                <strong>
                  {pendingStartTarget.answerVisibilityMode === 'IMMEDIATE'
                    ? 'Immediate Answer Review'
                    : 'Answers Hidden Until Test Submission'}
                </strong>
              </p>
              <p className="font-semibold text-emerald-900">
                For assistance, contact MTS:{' '}
                <a href={OFFICIAL_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="underline">
                  MTS WhatsApp Support: {OFFICIAL_WHATSAPP_NUMBER}
                </a>
              </p>
            </div>

            {startError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {startError}
              </div>
            )}

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={noticeAccepted}
                onChange={(e) => setNoticeAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#071A3D]"
              />
              <span>
                I understand and agree to the MTS Examination Integrity Rules and confirm this attempt belongs to{' '}
                <strong>{student.studentId}</strong>.
              </span>
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingStartTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!noticeAccepted || startingTest}
                onClick={confirmAndStartTest}
                className="inline-flex items-center gap-2 rounded-xl bg-[#071A3D] px-5 py-2 text-sm font-bold text-white hover:bg-[#0D47C9] disabled:opacity-45 transition"
              >
                <FileText className="h-4 w-4" />
                {startingTest ? 'Starting...' : 'Agree & Start Test'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Online Notes Reader Modal */}
      {activeReaderDoc && (
        <NotesReaderModal
          doc={activeReaderDoc}
          allDocs={notesCatalog}
          studentId={student.studentId}
          studentName={student.name}
          onSelectDoc={(nextDoc) => setActiveReaderDoc(nextDoc)}
          onNavigateFromNote={(action, ctx) => {
            setActiveReaderDoc(null);
            if (action === 'chapter-test') {
              setQuickSubject(ctx.subjectId);
              setQuickChapter(ctx.chapterTitle);
              setActiveSubTab('tests');
              onNavigateFromNote?.(action, ctx);
              return;
            }
            onNavigateFromNote?.(action, ctx);
          }}
          onClose={() => setActiveReaderDoc(null)}
        />
      )}
    </div>
  );
};
