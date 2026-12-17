import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  Flag,
  Layers,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import type {
  CanonicalQuestion,
  PdfChapterSummary,
  QuestionDifficulty,
  QuestionIssueReason,
  SelfCustomTestAttemptSummary,
  SelfCustomTestSlotConfig,
  SubjectId,
} from '../types/mts';
import { MTSQuestionCard } from './MTSQuestionCard';
import { UniversalTestReviewEngine } from './UniversalTestReviewEngine';

interface SelfCustomTestSlotsViewProps {
  studentId: string;
  studentName?: string;
  onTestCompleted?: () => void;
  onSwitchToLegacyWizard?: () => void;
}

const SUBJECT_LABELS: Record<SubjectId | 'mixed', string> = {
  biology: 'Biology',
  chemistry: 'Chemistry',
  physics: 'Physics',
  english: 'English',
  'logical-reasoning': 'Logical Reasoning',
  mixed: 'Mixed Subjects',
};

const SOURCE_LABELS: Record<SelfCustomTestSlotConfig['questionSource'], string> = {
  ORIGINAL_PDF: 'Original Uploaded PDF (9,150 MCQs)',
  ADMIN_APPROVED: 'Admin-Approved Question Bank',
  AI_GENERATED: 'MTS-Generated Practice Questions',
  PAST_PAPER: 'Verified Past Papers',
  MIXED: 'Mixed Sources (Original PDF Priority)',
  ALL_SOURCES: 'All Approved Sources',
};

const PRIMARY_FIVE_CHOICES: Array<{
  id: string;
  numberLabel: string;
  title: string;
  badge: string;
  questionCount: number;
  durationMinutes: number;
  feedbackMode: 'TUTOR' | 'EXAM';
  description: string;
  presetConfig: Partial<SelfCustomTestSlotConfig>;
}> = [
  {
    id: 'quick-10',
    numberLabel: '1. Quick 10',
    title: 'Quick 10',
    badge: '10 MCQs · 12 Min · Tutor Mode',
    questionCount: 10,
    durationMinutes: 12,
    feedbackMode: 'TUTOR',
    description: 'Rapid 10-question high-yield drill with instant Tutor explanation after each MCQ.',
    presetConfig: {
      questionCount: 10,
      durationMinutes: 12,
      feedbackMode: 'TUTOR',
      freshnessRule: 'PREFER_UNSEEN',
      previousAttemptPreference: 'INCLUDE_ALL',
    },
  },
  {
    id: 'focused-25',
    numberLabel: '2. Focused 25',
    title: 'Focused 25',
    badge: '25 MCQs · 25 Min · Tutor Mode',
    questionCount: 25,
    durationMinutes: 25,
    feedbackMode: 'TUTOR',
    description: 'Standard 25-MCQ chapter & topic focus session with step-by-step verification.',
    presetConfig: {
      questionCount: 25,
      durationMinutes: 25,
      feedbackMode: 'TUTOR',
      freshnessRule: 'PREFER_UNSEEN',
      previousAttemptPreference: 'INCLUDE_ALL',
    },
  },
  {
    id: 'chapter-50',
    numberLabel: '3. Chapter 50',
    title: 'Chapter 50',
    badge: '50 MCQs · 50 Min · Tutor / Exam',
    questionCount: 50,
    durationMinutes: 50,
    feedbackMode: 'TUTOR',
    description: 'Deep 50-question mastery block covering conceptual, factual, and application items.',
    presetConfig: {
      questionCount: 50,
      durationMinutes: 50,
      feedbackMode: 'TUTOR',
      freshnessRule: 'ALL_VERIFIED',
      previousAttemptPreference: 'INCLUDE_ALL',
    },
  },
  {
    id: 'weak-area',
    numberLabel: '4. Weak Area Test',
    title: 'Weak Area Test',
    badge: '25 MCQs · Incorrect & Unseen Focus',
    questionCount: 25,
    durationMinutes: 30,
    feedbackMode: 'TUTOR',
    description: 'Prioritizes previously incorrect or unseen high-difficulty questions for targeted recovery.',
    presetConfig: {
      questionCount: 25,
      durationMinutes: 30,
      feedbackMode: 'TUTOR',
      freshnessRule: 'PREFER_UNSEEN',
      previousAttemptPreference: 'EXCLUDE_CORRECT',
    },
  },
  {
    id: 'exam-simulation',
    numberLabel: '5. Exam Simulation',
    title: 'Exam Simulation',
    badge: '150–180 MCQs · Timed Exam Mode',
    questionCount: 150,
    durationMinutes: 150,
    feedbackMode: 'EXAM',
    description: 'Formal timed examination mode: answers and explanations remain hidden until final submission.',
    presetConfig: {
      questionCount: 150,
      durationMinutes: 150,
      timedMode: 'TIMED',
      feedbackMode: 'EXAM',
      freshnessRule: 'ALL_VERIFIED',
      previousAttemptPreference: 'INCLUDE_ALL',
    },
  },
];

export const SelfCustomTestSlotsView: React.FC<SelfCustomTestSlotsViewProps> = ({
  studentId,
  studentName = 'MTS Student',
  onTestCompleted,
  onSwitchToLegacyWizard,
}) => {
  const [slots, setSlots] = useState<SelfCustomTestSlotConfig[]>([]);
  const [pdfChapters, setPdfChapters] = useState<PdfChapterSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Active editing slot (1..10)
  const [editingSlot, setEditingSlot] = useState<SelfCustomTestSlotConfig | null>(null);
  const [savingSlot, setSavingSlot] = useState(false);
  const [topicInputDraft, setTopicInputDraft] = useState('');

  // Inline rename state
  const [renamingSlotNum, setRenamingSlotNum] = useState<number | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Shortage modal state
  const [shortagePrompt, setShortagePrompt] = useState<{
    slot: SelfCustomTestSlotConfig;
    availableCount: number;
    requestedCount: number;
    message: string;
  } | null>(null);

  // Active running exam session (ONE QUESTION AT A TIME)
  const [activeExam, setActiveExam] = useState<{
    sessionId: string;
    slotNumber: number;
    slot: SelfCustomTestSlotConfig;
    questions: CanonicalQuestion[];
    currentIndex: number;
    durationMinutes: number;
    timedMode: SelfCustomTestSlotConfig['timedMode'];
    feedbackMode: 'TUTOR' | 'EXAM';
    answers: Record<string, 'A' | 'B' | 'C' | 'D'>;
    markedForReview: Record<string, boolean>;
    secondsElapsed: number;
    submitting: boolean;
  } | null>(null);

  // Active review of completed attempt
  const [reviewAttempt, setReviewAttempt] = useState<SelfCustomTestAttemptSummary | null>(null);

  const loadSlots = async () => {
    setLoading(true);
    try {
      const resp = await fetch(`/api/student/${encodeURIComponent(studentId)}/custom-test-slots`);
      if (resp.ok) {
        const data = await resp.json();
        setSlots(data.slots || []);
        setPdfChapters(data.pdfChapters || []);
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSlots();
  }, [studentId]);

  // Timer tick when exam is active
  useEffect(() => {
    if (!activeExam || activeExam.submitting) return;
    const interval = setInterval(() => {
      setActiveExam((prev) => {
        if (!prev) return null;
        return { ...prev, secondsElapsed: prev.secondsElapsed + 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeExam?.sessionId, activeExam?.submitting]);

  const handleSaveSlotConfig = async (slotToSave: SelfCustomTestSlotConfig, startAfterSave = false) => {
    setSavingSlot(true);
    setFeedbackMsg(null);
    try {
      const resp = await fetch(
        `/api/student/${encodeURIComponent(studentId)}/custom-test-slots/${slotToSave.slotNumber}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(slotToSave),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        setSlots(data.slots || []);
        setEditingSlot(null);
        setFeedbackMsg(
          `Saved configuration for ${slotToSave.slotLabel} ("${data.slot.customName}") — ${data.eligiblePoolCount} eligible verified MCQs match your criteria.`
        );
        if (startAfterSave) {
          await handleStartSlotTest(data.slot);
        }
      }
    } finally {
      setSavingSlot(false);
    }
  };

  const handleApplyPrimaryChoiceToSlot = async (
    choice: (typeof PRIMARY_FIVE_CHOICES)[number],
    targetSlotNumber = 1,
    autoStart = false
  ) => {
    const baseSlot = slots.find((s) => s.slotNumber === targetSlotNumber) || slots[0];
    if (!baseSlot) return;
    const updated: SelfCustomTestSlotConfig = {
      ...baseSlot,
      customName: `${choice.title} (${SUBJECT_LABELS[baseSlot.subjectSelection]})`,
      ...choice.presetConfig,
    };
    if (autoStart) {
      await handleSaveSlotConfig(updated, true);
    } else {
      setEditingSlot(updated);
      setFeedbackMsg(
        `Loaded primary preset "${choice.numberLabel}" into ${baseSlot.slotLabel}. Review subject/chapter filters below or click Save & Start Test.`
      );
    }
  };

  const handleInlineRename = async (slot: SelfCustomTestSlotConfig) => {
    if (!renameDraft.trim()) return;
    const resp = await fetch(
      `/api/student/${encodeURIComponent(studentId)}/custom-test-slots/${slot.slotNumber}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...slot, customName: renameDraft.trim() }),
      }
    );
    if (resp.ok) {
      const data = await resp.json();
      setSlots(data.slots || []);
      setRenamingSlotNum(null);
      setFeedbackMsg(`Renamed ${slot.slotLabel} to "${renameDraft.trim()}".`);
    }
  };

  const handleResetSlot = async (slotNumber: number) => {
    const resp = await fetch(
      `/api/student/${encodeURIComponent(studentId)}/custom-test-slots/${slotNumber}/reset`,
      { method: 'POST' }
    );
    if (resp.ok) {
      await loadSlots();
      if (editingSlot?.slotNumber === slotNumber) {
        setEditingSlot(null);
      }
      setFeedbackMsg(`Reset Self-Custom Test ${String(slotNumber).padStart(2, '0')} to default configuration.`);
    }
  };

  const handleStartSlotTest = async (
    slot: SelfCustomTestSlotConfig,
    options?: { allowPartial?: boolean; enableAiSupplement?: boolean }
  ) => {
    setFeedbackMsg(null);
    try {
      const resp = await fetch(
        `/api/student/${encodeURIComponent(studentId)}/custom-test-slots/${slot.slotNumber}/start`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            allowPartial: Boolean(options?.allowPartial),
            enableAiSupplement: Boolean(options?.enableAiSupplement),
          }),
        }
      );
      if (!resp.ok) return;
      const rawText = await resp.text();
      const data = rawText ? JSON.parse(rawText) : {};
      if (data.shortage) {
        setShortagePrompt({
          slot,
          availableCount: data.availableCount,
          requestedCount: data.requestedCount,
          message: data.message,
        });
        return;
      }
      setShortagePrompt(null);
      setReviewAttempt(null);
      setEditingSlot(null);
      setActiveExam({
        sessionId: data.sessionId,
        slotNumber: data.slotNumber,
        slot: data.slot,
        questions: data.questions || [],
        currentIndex: 0,
        durationMinutes: data.durationMinutes || 30,
        timedMode: data.timedMode,
        feedbackMode: data.slot?.feedbackMode || 'TUTOR',
        answers: {},
        markedForReview: {},
        secondsElapsed: 0,
        submitting: false,
      });
    } catch {
      setFeedbackMsg('Unable to start test session right now. Please try again.');
    }
  };

  const handleReportQuestionIssue = async (payload: {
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
          studentId,
          studentName,
          reason: payload.reason,
          comment: payload.comment,
          selectedOption: payload.selectedOption ?? null,
          studentAttemptContext: activeExam
            ? `${activeExam.slot.slotLabel} (${activeExam.slot.customName}) · Session ${activeExam.sessionId}`
            : reviewAttempt
              ? `Completed Test Review · ${reviewAttempt.testName} (${reviewAttempt.sessionId})`
              : 'Self-Custom Test Builder',
        }),
      });
    } catch {
      // non-fatal
    }
  };

  const handleSubmitActiveExam = async () => {
    if (!activeExam || activeExam.submitting) return;
    setActiveExam((prev) => (prev ? { ...prev, submitting: true } : null));
    try {
      const resp = await fetch(
        `/api/student/${encodeURIComponent(studentId)}/custom-test-slots/${activeExam.slotNumber}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: activeExam.sessionId,
            questions: activeExam.questions,
            answers: activeExam.answers,
            timeUsedSeconds: activeExam.secondsElapsed,
          }),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        await loadSlots();
        setActiveExam(null);
        setReviewAttempt(data.attempt);
        if (onTestCompleted) onTestCompleted();
      }
    } catch {
      setActiveExam((prev) => (prev ? { ...prev, submitting: false } : null));
    }
  };

  // Available chapters for the currently editing slot
  const availableChaptersForEditing = editingSlot
    ? pdfChapters.filter((ch) => {
        const subjIds = Array.isArray(editingSlot.subjectIds) ? editingSlot.subjectIds : [];
        return editingSlot.subjectSelection === 'mixed'
          ? subjIds.length === 0 || subjIds.includes(ch.subjectId)
          : ch.subjectId === editingSlot.subjectSelection;
      })
    : [];

  // ============================================================================
  // 1. ACTIVE EXAM RUNNER VIEW — ONE QUESTION AT A TIME VIA CANONICAL MTSQuestionCard
  // ============================================================================
  if (activeExam) {
    const safeExamQuestions = Array.isArray(activeExam.questions) ? activeExam.questions : [];
    const totalQs = safeExamQuestions.length;
    const safeIdx = Math.max(0, Math.min(Math.max(0, totalQs - 1), activeExam.currentIndex));
    const currentQuestion = safeExamQuestions[safeIdx];
    const answeredCount = Object.keys(activeExam.answers || {}).length;
    const markedCount = Object.values(activeExam.markedForReview || {}).filter(Boolean).length;
    const totalSecondsAllowed = activeExam.durationMinutes * 60;
    const remainingSeconds = Math.max(0, totalSecondsAllowed - activeExam.secondsElapsed);
    const mins = Math.floor(
      (activeExam.timedMode === 'UNTIMED' ? activeExam.secondsElapsed : remainingSeconds) / 60
    );
    const secs =
      (activeExam.timedMode === 'UNTIMED' ? activeExam.secondsElapsed : remainingSeconds) % 60;

    return (
      <div className="space-y-5">
        {/* Top Examination Header Bar */}
        <div className="bg-slate-900 text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 sticky top-2 z-20 shadow-md">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono-tabular text-teal-400 font-bold">
                {activeExam.slot.slotLabel.toUpperCase()}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono-tabular text-amber-300">
                {activeExam.feedbackMode === 'TUTOR'
                  ? 'TUTOR / INSTANT FEEDBACK MODE'
                  : 'FORMAL EXAM MODE (ANSWERS REVEALED AFTER SUBMISSION)'}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold mt-1">{activeExam.slot.customName}</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Subject: {SUBJECT_LABELS[activeExam.slot.subjectSelection]} · Question{' '}
              {String(safeIdx + 1).padStart(2, '0')} of {String(totalQs).padStart(2, '0')} · Difficulty:{' '}
              {activeExam.slot.difficulty} · Type: {activeExam.slot.questionType}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono-tabular">
              Answered: <strong>{answeredCount}</strong> / {totalQs}
              {markedCount > 0 ? ` · Review: ${markedCount}` : ''}
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-slate-800 border border-teal-500/40 text-xs font-mono-tabular inline-flex items-center gap-1.5 text-teal-300">
              <Clock className="w-3.5 h-3.5" />
              {activeExam.timedMode === 'UNTIMED' ? 'Elapsed:' : 'Remaining:'}{' '}
              <strong>
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </strong>
            </div>
            <button
              type="button"
              disabled={activeExam.submitting}
              onClick={handleSubmitActiveExam}
              className="px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              {activeExam.submitting ? 'Scoring Test...' : 'Submit Test & View Full Report'}
            </button>
            <button
              type="button"
              onClick={() => setActiveExam(null)}
              className="px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs cursor-pointer"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Question Navigator Strip */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              One-Question-at-a-Time Navigator (Q1 – Q{totalQs})
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" /> Current
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Answered
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Marked for Review
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
            {activeExam.questions.map((q, idx) => {
              const isCurrent = idx === safeIdx;
              const isAnswered = Boolean(activeExam.answers[q.id]);
              const isMarked = Boolean(activeExam.markedForReview[q.id]);
              let btnCls =
                'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
              if (isCurrent) {
                btnCls = 'border-teal-600 bg-teal-600 text-white font-bold ring-2 ring-teal-500/30';
              } else if (isMarked) {
                btnCls =
                  'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold';
              } else if (isAnswered) {
                btnCls =
                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 font-semibold';
              }
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveExam((prev) => (prev ? { ...prev, currentIndex: idx } : null))}
                  className={`w-9 h-8 rounded-lg border text-xs font-mono-tabular transition-all cursor-pointer ${btnCls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Canonical Single Question Card */}
        {currentQuestion ? (
          <MTSQuestionCard
            question={currentQuestion}
            testQuestionNumber={safeIdx + 1}
            totalTestQuestions={totalQs}
            selectedOption={activeExam.answers[currentQuestion.id]}
            onSelectOption={(opt) => {
              setActiveExam((prev) => {
                if (!prev) return null;
                // In Tutor mode, once an option is selected and checked, keep it locked so student reads explanation before clicking NEXT QUESTION
                if (prev.feedbackMode === 'TUTOR' && prev.answers[currentQuestion.id]) {
                  return prev;
                }
                return {
                  ...prev,
                  answers: {
                    ...prev.answers,
                    [currentQuestion.id]: opt,
                  },
                };
              });
            }}
            mode={activeExam.feedbackMode}
            isSubmitted={false}
            isMarkedForReview={Boolean(activeExam.markedForReview[currentQuestion.id])}
            onToggleMarkForReview={() =>
              setActiveExam((prev) =>
                prev
                  ? {
                      ...prev,
                      markedForReview: {
                        ...prev.markedForReview,
                        [currentQuestion.id]: !prev.markedForReview[currentQuestion.id],
                      },
                    }
                  : null
              )
            }
            onPrevQuestion={
              safeIdx > 0
                ? () => setActiveExam((prev) => (prev ? { ...prev, currentIndex: safeIdx - 1 } : null))
                : undefined
            }
            onNextQuestion={
              safeIdx < totalQs - 1
                ? () => setActiveExam((prev) => (prev ? { ...prev, currentIndex: safeIdx + 1 } : null))
                : handleSubmitActiveExam
            }
            nextButtonLabel={safeIdx < totalQs - 1 ? 'NEXT QUESTION' : 'FINISH & SUBMIT TEST'}
            onReportIssue={handleReportQuestionIssue}
          />
        ) : (
          <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
            No questions loaded for this test configuration.
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // 2. COMPLETED ATTEMPT RESULTS & 5-DIMENSION ANALYTICS REPORT VIEW
  // ============================================================================
  if (reviewAttempt) {
    const requestedCount = reviewAttempt.requestedQuestionCount || reviewAttempt.totalQuestions;
    const attemptedCount =
      reviewAttempt.attemptedCount ?? reviewAttempt.correctCount + reviewAttempt.incorrectCount;
    const accuracyPct =
      reviewAttempt.accuracyPercentage ??
      (attemptedCount > 0 ? Math.round((reviewAttempt.correctCount / attemptedCount) * 100) : 0);

    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="text-xs font-mono-tabular font-bold text-teal-600">
                SELF-CUSTOM TEST {String(reviewAttempt.slotNumber).padStart(2, '0')} · COMPLETE CUSTOM TEST REPORT
              </div>
              <h2 className="font-display text-2xl font-bold mt-0.5">{reviewAttempt.testName}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Completed: {new Date(reviewAttempt.completedAt).toLocaleString()} · Time Used:{' '}
                {Math.floor(reviewAttempt.timeUsedSeconds / 60)}m {reviewAttempt.timeUsedSeconds % 60}s · Mode:{' '}
                {reviewAttempt.feedbackMode || 'TUTOR'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReviewAttempt(null)}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Custom Test Builder
            </button>
          </div>

          {/* Complete 8-Metric Top Summary Grid (Section 12) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500">Total Requested</div>
              <div className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                {requestedCount}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500">Actual Count</div>
              <div className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                {reviewAttempt.totalQuestions}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500">Attempted</div>
              <div className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                {attemptedCount}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Correct</div>
              <div className="font-mono-tabular text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                {reviewAttempt.correctCount}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
              <div className="text-[11px] text-rose-700 dark:text-rose-300">Incorrect</div>
              <div className="font-mono-tabular text-xl font-bold text-rose-700 dark:text-rose-300 mt-0.5">
                {reviewAttempt.incorrectCount}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] text-slate-500">Unattempted</div>
              <div className="font-mono-tabular text-xl font-bold text-slate-700 dark:text-slate-200 mt-0.5">
                {reviewAttempt.unattemptedCount}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900">
              <div className="text-[11px] text-teal-700 dark:text-teal-300">Percentage</div>
              <div className="font-mono-tabular text-xl font-bold text-teal-700 dark:text-teal-300 mt-0.5">
                {reviewAttempt.percentage}%
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900">
              <div className="text-[11px] text-indigo-700 dark:text-indigo-300">Accuracy</div>
              <div className="font-mono-tabular text-xl font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">
                {accuracyPct}%
              </div>
            </div>
          </div>

          {/* 5-Dimension Performance Breakdowns: Subject, Chapter, Topic, Difficulty, Question-Type */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            {/* Subject Performance */}
            {Object.keys(reviewAttempt.subjectBreakdown || {}).length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Subject Performance
                </h3>
                <div className="space-y-1.5 text-xs">
                  {Object.entries(reviewAttempt.subjectBreakdown).map(([subjKey, stat]) => {
                    if (stat.total === 0) return null;
                    const pct = Math.round((stat.correct / stat.total) * 100);
                    return (
                      <div
                        key={subjKey}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between"
                      >
                        <span className="font-semibold capitalize">{subjKey}</span>
                        <span className="font-mono-tabular font-bold text-teal-600 dark:text-teal-400">
                          {stat.correct}/{stat.total} ({pct}%) · Wrong: {stat.incorrect}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Chapter Performance */}
            {Object.keys(reviewAttempt.chapterBreakdown || {}).length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Chapter Performance
                </h3>
                <div className="space-y-1.5 text-xs max-h-48 overflow-y-auto">
                  {Object.entries(reviewAttempt.chapterBreakdown).map(([chName, stat]) => {
                    const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
                    return (
                      <div
                        key={chName}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2"
                      >
                        <span className="font-medium truncate">{chName}</span>
                        <span className="font-mono-tabular font-bold text-teal-600 dark:text-teal-400 shrink-0">
                          {stat.correct}/{stat.total} ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Topic Performance */}
            {reviewAttempt.topicBreakdown && Object.keys(reviewAttempt.topicBreakdown).length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  3. Topic Performance
                </h3>
                <div className="space-y-1.5 text-xs max-h-48 overflow-y-auto">
                  {Object.entries(reviewAttempt.topicBreakdown).map(([topName, stat]) => {
                    const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
                    return (
                      <div
                        key={topName}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2"
                      >
                        <span className="font-medium truncate">{topName}</span>
                        <span className="font-mono-tabular font-bold text-teal-600 dark:text-teal-400 shrink-0">
                          {stat.correct}/{stat.total} ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Difficulty & Question-Type Performance */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              {reviewAttempt.difficultyBreakdown &&
                Object.keys(reviewAttempt.difficultyBreakdown).length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      4. Difficulty Performance
                    </h3>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {Object.entries(reviewAttempt.difficultyBreakdown).map(([diffKey, stat]) => (
                        <div
                          key={diffKey}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between"
                        >
                          <span className="font-semibold">{diffKey}</span>
                          <span className="font-mono-tabular font-bold text-teal-600 dark:text-teal-400">
                            {stat.correct}/{stat.total}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {reviewAttempt.questionTypeBreakdown &&
                Object.keys(reviewAttempt.questionTypeBreakdown).length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      5. Question-Type Performance
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {Object.entries(reviewAttempt.questionTypeBreakdown).map(([typeKey, stat]) => (
                        <div
                          key={typeKey}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between"
                        >
                          <span className="font-semibold truncate pr-2">{typeKey}</span>
                          <span className="font-mono-tabular font-bold text-teal-600 dark:text-teal-400 shrink-0">
                            {stat.correct}/{stat.total}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>

        {/* Section 38 & 39: Universal One-MCQ-Per-Screen Review Engine */}
        <UniversalTestReviewEngine
          title={`${reviewAttempt.testName} — Attempt Review`}
          subtitle={`Completed ${new Date(reviewAttempt.completedAt).toLocaleString()} · Score ${reviewAttempt.correctCount}/${reviewAttempt.totalQuestions} (${reviewAttempt.percentage}%)`}
          studentId={studentId}
          snapshotImmutable={true}
          reviewItems={(reviewAttempt.questions || []).map((q) => {
            const selected = (reviewAttempt.answers || {})[q.id] ?? null;
            return {
              questionId: q.id,
              questionText: q.questionText,
              optionA: q.optionA,
              optionB: q.optionB,
              optionC: q.optionC,
              optionD: q.optionD,
              subjectId: q.subjectId,
              subjectName: q.subjectName,
              chapterTitle: q.chapterTitle,
              topic: q.topic,
              difficulty: q.difficulty,
              selectedOption: selected,
              correctOption: q.correctOption,
              isCorrect: selected === q.correctOption,
              explanation: q.explanation,
              snapshotVersion: reviewAttempt.completedAt,
            };
          })}
        />
      </div>
    );
  }

  // ============================================================================
  // 3. INDIVIDUAL SLOT CONFIGURATION SCREEN (All Required Fields Preserved)
  // ============================================================================
  if (editingSlot) {
    const toggleChapterInEditing = (chapterTitle: string) => {
      if (editingSlot.chapterSelectionMode === 'ONE' || editingSlot.chapterSelectionMode === 'SINGLE') {
        setEditingSlot({ ...editingSlot, selectedChapters: [chapterTitle] });
        return;
      }
      const currChapters = Array.isArray(editingSlot.selectedChapters) ? editingSlot.selectedChapters : [];
      const exists = currChapters.includes(chapterTitle);
      const next = exists
        ? currChapters.filter((c) => c !== chapterTitle)
        : [...currChapters, chapterTitle];
      setEditingSlot({ ...editingSlot, selectedChapters: next });
    };

    const addTopicToEditingSlot = () => {
      const clean = topicInputDraft.trim();
      if (!clean) return;
      const current = Array.isArray(editingSlot.selectedTopics) ? editingSlot.selectedTopics : [];
      if (!current.includes(clean)) {
        setEditingSlot({ ...editingSlot, selectedTopics: [...current, clean] });
      }
      setTopicInputDraft('');
    };

    const removeTopicFromEditingSlot = (topicToRemove: string) => {
      const current = Array.isArray(editingSlot.selectedTopics) ? editingSlot.selectedTopics : [];
      setEditingSlot({
        ...editingSlot,
        selectedTopics: current.filter((t) => t !== topicToRemove),
      });
    };

    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="text-xs font-mono-tabular font-bold text-teal-600 dark:text-teal-400">
                INDEPENDENT SAVED CONFIGURATION · {editingSlot.slotLabel.toUpperCase()}
              </div>
              <h2 className="font-display text-2xl font-bold mt-0.5">
                Configure {editingSlot.slotLabel}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Preserves source, subject, chapter, topics, number of MCQs, difficulty, question type,
                freshness, previous-attempt preferences, time, and mode for Student ID {studentId}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingSlot(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Custom Test Dashboard
            </button>
          </div>

          {/* Test Name & A. Subject Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                Saved Configuration Name ({editingSlot.slotLabel})
              </label>
              <input
                type="text"
                value={editingSlot.customName}
                onChange={(e) => setEditingSlot({ ...editingSlot, customName: e.target.value })}
                placeholder="e.g., Biology Enzymes Conceptual 25"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                A. Subject Selection (Strict Subject Enforcement)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    'biology',
                    'chemistry',
                    'physics',
                    'english',
                    'logical-reasoning',
                    'mixed',
                  ] as const
                ).map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => {
                      const nextChapters = pdfChapters
                        .filter((c) => (subj === 'mixed' ? true : c.subjectId === subj))
                        .slice(0, 1)
                        .map((c) => c.chapterTitle);
                      setEditingSlot({
                        ...editingSlot,
                        subjectSelection: subj,
                        subjectIds:
                          subj === 'mixed'
                            ? ['biology', 'chemistry', 'physics', 'english', 'logical-reasoning']
                            : [subj],
                        selectedChapters:
                          editingSlot.chapterSelectionMode === 'ALL' ? [] : nextChapters,
                      });
                    }}
                    className={`px-2.5 py-2 rounded-lg border text-left font-semibold transition-colors cursor-pointer ${
                      editingSlot.subjectSelection === subj
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {SUBJECT_LABELS[subj]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* B. Chapter Selection & Optional Topic Filter */}
          <div className="space-y-3 text-xs border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-bold text-slate-700 dark:text-slate-200">
                B. Chapter Selection ({availableChaptersForEditing.length} Authorized PDF Chapters in{' '}
                {SUBJECT_LABELS[editingSlot.subjectSelection]})
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { mode: 'ONE', label: 'Single Chapter' },
                    { mode: 'MULTIPLE', label: 'Multiple Chapters' },
                    { mode: 'ALL', label: 'All Chapters' },
                    { mode: 'CUSTOM', label: 'Custom Combination' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.mode}
                    type="button"
                    onClick={() => {
                      let nextSel = Array.isArray(editingSlot.selectedChapters)
                        ? editingSlot.selectedChapters
                        : [];
                      if (m.mode === 'ALL') {
                        nextSel = availableChaptersForEditing.map((c) => c.chapterTitle);
                      } else if (m.mode === 'ONE' && nextSel.length > 1) {
                        nextSel = [nextSel[0]];
                      }
                      setEditingSlot({
                        ...editingSlot,
                        chapterSelectionMode: m.mode,
                        selectedChapters: nextSel,
                      });
                    }}
                    className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      editingSlot.chapterSelectionMode === m.mode
                        ? 'bg-slate-900 dark:bg-teal-600 text-white border-slate-900 dark:border-teal-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {editingSlot.chapterSelectionMode === 'ALL' ? (
              <div className="p-3.5 rounded-lg bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 text-teal-900 dark:text-teal-200 font-medium">
                All {availableChaptersForEditing.length} chapters in{' '}
                <strong>{SUBJECT_LABELS[editingSlot.subjectSelection]}</strong> are selected (
                {availableChaptersForEditing
                  .reduce((sum, c) => sum + (Number(c.importedQuestions) || 0), 0)
                  .toLocaleString()}{' '}
                verified PDF MCQs).
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                {availableChaptersForEditing.map((ch) => {
                  const isChecked = (editingSlot.selectedChapters || []).includes(ch.chapterTitle);
                  return (
                    <button
                      key={ch.chapterId}
                      type="button"
                      onClick={() => toggleChapterInEditing(ch.chapterTitle)}
                      className={`p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isChecked
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <span className="truncate">
                        {ch.subjectChapterIndex}. {ch.chapterTitle}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                        {ch.importedQuestions} MCQs
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Topic / Subtopic Filter */}
            <div className="pt-2 space-y-2">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                B2. Specific Topics / Subtopics Filter (Optional — leave empty to include all chapter topics)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={topicInputDraft}
                  onChange={(e) => setTopicInputDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTopicToEditingSlot();
                    }
                  }}
                  placeholder="e.g., Lock and key model, Activation energy, Competitive inhibition..."
                  className="flex-1 min-w-[240px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={addTopicToEditingSlot}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-semibold cursor-pointer"
                >
                  + Add Topic Filter
                </button>
              </div>
              {Array.isArray(editingSlot.selectedTopics) && editingSlot.selectedTopics.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {editingSlot.selectedTopics.map((top) => (
                    <span
                      key={top}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-50 dark:bg-teal-950/60 border border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-200 font-semibold"
                    >
                      {top}
                      <button
                        type="button"
                        onClick={() => removeTopicFromEditingSlot(top)}
                        className="text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* C. Number of MCQs, D. Difficulty, E. Question Type, F. Question Source */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs border-t border-slate-200 dark:border-slate-800 pt-4">
            {/* C. Number of MCQs */}
            <div className="space-y-2">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                C. Number of MCQs (No 150 Cap)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[10, 20, 25, 30, 50, 75, 100, 150, 180, 250, 500, 1000].map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setEditingSlot({ ...editingSlot, questionCount: qty })}
                    className={`px-2 py-1.5 rounded border font-mono-tabular font-semibold cursor-pointer ${
                      editingSlot.questionCount === qty
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {qty}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-slate-500">Custom Qty:</span>
                <input
                  type="number"
                  min={1}
                  max={2500}
                  value={editingSlot.questionCount}
                  onChange={(e) =>
                    setEditingSlot({
                      ...editingSlot,
                      questionCount: Math.max(1, Math.min(2500, Number(e.target.value) || 10)),
                    })
                  }
                  className="w-24 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-tabular font-bold"
                />
              </div>
            </div>

            {/* D. Difficulty */}
            <div className="space-y-2">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                D. Difficulty
              </label>
              <select
                value={editingSlot.difficulty}
                onChange={(e) =>
                  setEditingSlot({
                    ...editingSlot,
                    difficulty: e.target.value as QuestionDifficulty | 'Mixed',
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="Easy">Easy</option>
                <option value="Moderate">Moderate</option>
                <option value="Difficult">Difficult</option>
                <option value="Mixed">Mixed Difficulty</option>
              </select>
            </div>

            {/* E. Question Type */}
            <div className="space-y-2">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                E. Question Type
              </label>
              <select
                value={editingSlot.questionType}
                onChange={(e) =>
                  setEditingSlot({
                    ...editingSlot,
                    questionType: e.target.value as SelfCustomTestSlotConfig['questionType'],
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="Mixed">Mixed Question Types</option>
                <option value="Conceptual">Conceptual</option>
                <option value="Fact-Based">Fact-Based</option>
                <option value="Application-Based">Application-Based</option>
                <option value="Numerical">Numerical</option>
                <option value="Recall">Recall</option>
                <option value="Analytical">Analytical</option>
                <option value="Diagram-Based">Diagram-Based</option>
                <option value="Comparison">Comparison</option>
                <option value="Scenario-Based">Scenario-Based</option>
                <option value="Logical Deduction">Reasoning / Logical Deduction</option>
              </select>
            </div>

            {/* F. Question Source */}
            <div className="space-y-2">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                F. Question Source
              </label>
              <select
                value={editingSlot.questionSource}
                onChange={(e) =>
                  setEditingSlot({
                    ...editingSlot,
                    questionSource: e.target.value as SelfCustomTestSlotConfig['questionSource'],
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="ORIGINAL_PDF">Original Uploaded PDF (9,150 MCQs)</option>
                <option value="ADMIN_APPROVED">Admin-Approved Question Bank</option>
                <option value="PAST_PAPER">Verified Past Papers</option>
                <option value="AI_GENERATED">MTS-Generated Practice Questions</option>
                <option value="MIXED">Mixed Sources (Original PDF Priority)</option>
                <option value="ALL_SOURCES">All Approved Sources</option>
              </select>
            </div>
          </div>

          {/* G. Freshness, Previous-Attempt Preferences, Mode (Tutor vs Exam), Time & Order */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                G1. Examination Mode (Tutor vs Exam)
              </label>
              <select
                value={editingSlot.feedbackMode || 'TUTOR'}
                onChange={(e) =>
                  setEditingSlot({
                    ...editingSlot,
                    feedbackMode: e.target.value as 'TUTOR' | 'EXAM',
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="TUTOR">Tutor / Instant Feedback Mode</option>
                <option value="EXAM">Formal Exam Mode (Reveal After Submit)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                G2. Question Freshness Rule
              </label>
              <select
                value={editingSlot.freshnessRule || 'PREFER_UNSEEN'}
                onChange={(e) =>
                  setEditingSlot({
                    ...editingSlot,
                    freshnessRule: e.target.value as SelfCustomTestSlotConfig['freshnessRule'],
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="PREFER_UNSEEN">Prefer Unseen Questions First</option>
                <option value="UNSEEN_ONLY">Strictly Unseen Questions Only</option>
                <option value="ALL_VERIFIED">All Verified Pool Questions</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                G3. Previous-Attempt Preferences
              </label>
              <select
                value={editingSlot.previousAttemptPreference || 'INCLUDE_ALL'}
                onChange={(e) =>
                  setEditingSlot({
                    ...editingSlot,
                    previousAttemptPreference:
                      e.target.value as SelfCustomTestSlotConfig['previousAttemptPreference'],
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="INCLUDE_ALL">Include All Eligible Questions</option>
                <option value="EXCLUDE_CORRECT">Exclude Previously Correct MCQs</option>
                <option value="WRONG_ONLY">Only Previously Wrong MCQs (Mistake Drill)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-slate-200">
                G4. Timing Mode & Minutes
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={editingSlot.timedMode}
                  onChange={(e) =>
                    setEditingSlot({
                      ...editingSlot,
                      timedMode: e.target.value as SelfCustomTestSlotConfig['timedMode'],
                    })
                  }
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                >
                  <option value="TIMED">Timed Test</option>
                  <option value="UNTIMED">Untimed Test</option>
                  <option value="CUSTOM_DURATION">Custom Duration</option>
                </select>
                {editingSlot.timedMode !== 'UNTIMED' && (
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={editingSlot.durationMinutes}
                    onChange={(e) =>
                      setEditingSlot({
                        ...editingSlot,
                        durationMinutes: Math.max(1, Math.min(300, Number(e.target.value) || 30)),
                      })
                    }
                    className="w-20 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-tabular font-bold"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => handleResetSlot(editingSlot.slotNumber)}
              className="px-4 py-2.5 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Configuration
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={savingSlot}
                onClick={() => handleSaveSlotConfig(editingSlot, false)}
                className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingSlot ? 'Saving...' : 'Save Configuration'}
              </button>
              <button
                type="button"
                disabled={savingSlot}
                onClick={() => handleSaveSlotConfig(editingSlot, true)}
                className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Save & Start Test
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // 4. MAIN DASHBOARD: 5 PRIMARY CUSTOM TEST CHOICES + 10 SAVED SELF-CUSTOM TEST SLOTS
  // ============================================================================
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono-tabular font-bold text-teal-600 dark:text-teal-400">
              MTS CANONICAL CUSTOM TEST ENGINE · 5 PRIMARY TEST CHOICES & 10 SAVED SLOTS (01–10)
            </div>
            <h1 className="font-display text-2xl font-bold mt-0.5">
              Custom Test & Self-Custom Test 01–10
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Launch any of the 5 primary student-facing Custom Test modes or configure your 10 separate
              saved configurations (<strong>Self-Custom Test 01</strong> through{' '}
              <strong>Self-Custom Test 10</strong>). Every MCQ follows the canonical MTS presentation standard.
            </p>
          </div>
          {onSwitchToLegacyWizard && (
            <button
              type="button"
              onClick={onSwitchToLegacyWizard}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              Advanced Custom Test Architect
            </button>
          )}
        </div>

        {feedbackMsg && (
          <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 text-xs font-medium text-teal-900 dark:text-teal-200">
            {feedbackMsg}
          </div>
        )}
      </div>

      {/* SECTION A: 5 PRIMARY STUDENT-FACING CUSTOM TEST CHOICES (Section 5) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono-tabular font-bold text-teal-600 dark:text-teal-400 uppercase">
              5 PRIMARY STUDENT-FACING CUSTOM TEST CHOICES
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Select a Primary Custom Test Format
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Separate from your 10 persistent saved configurations below
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {PRIMARY_FIVE_CHOICES.map((choice) => (
            <div
              key={choice.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col justify-between gap-3 hover:border-teal-500/60 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-bold text-teal-700 dark:text-teal-300">
                    {choice.numberLabel}
                  </span>
                  <Zap className="w-3.5 h-3.5 text-teal-600" />
                </div>
                <div className="inline-block px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-[10px] font-mono-tabular font-semibold text-teal-800 dark:text-teal-300">
                  {choice.badge}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                  {choice.description}
                </p>
              </div>

              <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-700/60">
                <button
                  type="button"
                  onClick={() => handleApplyPrimaryChoiceToSlot(choice, 1, true)}
                  className="w-full px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Launch {choice.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPrimaryChoiceToSlot(choice, 1, false)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer hover:bg-white dark:hover:bg-slate-800"
                >
                  Customize Subject & Chapter
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Shortage Prompt Modal (When available verified MCQs < requested quantity) */}
      {shortagePrompt && (
        <div className="bg-amber-50 dark:bg-amber-950/60 border-2 border-amber-400 dark:border-amber-700 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {shortagePrompt.message}
              </h3>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                You requested {shortagePrompt.requestedCount} MCQs for{' '}
                <strong>{shortagePrompt.slot.slotLabel}</strong> ({shortagePrompt.slot.customName}),
                but only <strong>{shortagePrompt.availableCount}</strong> verified MCQs match your strict
                subject/chapter/difficulty/type filters. We never fill shortages with unrelated or repeated MCQs.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {shortagePrompt.availableCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  handleStartSlotTest(shortagePrompt.slot, {
                    allowPartial: true,
                    enableAiSupplement: false,
                  })
                }
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
              >
                Use {shortagePrompt.availableCount} Verified Questions
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingSlot(shortagePrompt.slot);
                setShortagePrompt(null);
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
            >
              Change Configuration
            </button>
            <button
              type="button"
              onClick={() =>
                handleStartSlotTest(shortagePrompt.slot, {
                  allowPartial: true,
                  enableAiSupplement: true,
                })
              }
              className="px-4 py-2 rounded-lg border border-amber-600 text-amber-900 dark:text-amber-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Enable Additional MTS-Generated Questions
            </button>
            <button
              type="button"
              onClick={() => setShortagePrompt(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* SECTION B: 10 SEPARATE SAVED CONFIGURATIONS (Self-Custom Test 01 – 10) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono-tabular font-bold text-teal-600 dark:text-teal-400 uppercase">
              10 SEPARATE SAVED CONFIGURATIONS (SELF-CUSTOM TEST 01 – 10)
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Persistent Student Custom Test Slots
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Each slot preserves source, subject, chapter, topics, MCQ count, difficulty, type, freshness, time & mode
          </span>
        </div>

        {loading ? (
          <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
            Loading 10 Self-Custom Test Slots...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {slots.map((slot) => {
              const statusBadge =
                slot.status === 'COMPLETED'
                  ? {
                      label: 'Completed',
                      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
                    }
                  : slot.status === 'CONFIGURED'
                    ? {
                        label: 'Configured',
                        cls: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
                      }
                    : {
                        label: 'Not Configured',
                        cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
                      };

              const safeSlotChapters = Array.isArray(slot.selectedChapters) ? slot.selectedChapters : [];
              const chapterSummary =
                slot.chapterSelectionMode === 'ALL'
                  ? `All ${SUBJECT_LABELS[slot.subjectSelection]} Chapters`
                  : safeSlotChapters.length > 0
                    ? safeSlotChapters.slice(0, 2).join(', ') +
                      (safeSlotChapters.length > 2
                        ? ` (+${safeSlotChapters.length - 2} more)`
                        : '')
                    : 'All Chapters';

              return (
                <div
                  key={slot.slotNumber}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 shadow-xs hover:border-teal-500/50 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-mono-tabular font-bold text-teal-600 dark:text-teal-400">
                          {slot.slotLabel.toUpperCase()}
                        </div>
                        {renamingSlotNum === slot.slotNumber ? (
                          <div className="flex items-center gap-2 mt-1">
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => handleInlineRename(slot)}
                              className="px-2.5 py-1 rounded bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingSlotNum(null)}
                              className="px-2 py-1 rounded border border-slate-300 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 mt-0.5">
                            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                              {slot.customName}
                            </h3>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingSlotNum(slot.slotNumber);
                                setRenameDraft(slot.customName);
                              }}
                              title="Rename Slot"
                              className="text-slate-400 hover:text-teal-600 p-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200/80 dark:border-slate-800">
                      <div>
                        <span className="text-slate-400 block text-[10px]">Subject</span>
                        <strong className="text-slate-800 dark:text-slate-200">
                          {SUBJECT_LABELS[slot.subjectSelection]}
                        </strong>
                      </div>
                      <div className="col-span-2 sm:col-span-2">
                        <span className="text-slate-400 block text-[10px]">Selected Chapter(s)</span>
                        <strong className="text-slate-800 dark:text-slate-200 truncate block">
                          {chapterSummary}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">MCQs & Pool</span>
                        <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">
                          {slot.questionCount} MCQs{' '}
                          <span className="text-[11px] text-teal-600 dark:text-teal-400">
                            ({slot.eligiblePoolCount ?? 0} verified eligible)
                          </span>
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Difficulty · Type</span>
                        <strong className="text-slate-800 dark:text-slate-200">
                          {slot.difficulty} · {slot.questionType}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Mode & Time</span>
                        <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">
                          {slot.feedbackMode || 'TUTOR'} ·{' '}
                          {slot.timedMode === 'UNTIMED' ? 'Untimed' : `${slot.durationMinutes}m`}
                        </strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>Source: {SOURCE_LABELS[slot.questionSource] || slot.questionSource}</span>
                      {slot.lastAttempt && (
                        <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                          Last Score: {slot.lastAttempt.score}/{slot.lastAttempt.totalQuestions} (
                          {slot.lastAttempt.percentage}%)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => handleStartSlotTest(slot)}
                      className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Start Test
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSlot(slot)}
                      className="px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      Configure / Edit
                    </button>
                    {slot.lastAttempt && (
                      <button
                        type="button"
                        onClick={() => setReviewAttempt(slot.lastAttempt!)}
                        className="px-3 py-2 rounded-lg border border-teal-500/40 text-teal-700 dark:text-teal-300 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Results
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleResetSlot(slot.slotNumber)}
                      className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 ml-auto cursor-pointer"
                      title="Reset Slot"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
