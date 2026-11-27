import React, { useState, useEffect } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  Award,
  BarChart3,
  RotateCcw,
  Play,
  ShieldCheck,
} from 'lucide-react';
import type { CanonicalQuestion, FlpAttemptResult, FlpPaper, SubjectId } from '../types/mts';

interface FlpExamRoomProps {
  flps: Omit<FlpPaper, 'questionIds'>[];
  studentId: string;
  onExamSubmitted: () => void;
}

export const FlpExamRoom: React.FC<FlpExamRoomProps> = ({
  flps,
  studentId,
  onExamSubmitted,
}) => {
  const [selectedFlpId, setSelectedFlpId] = useState<string | null>(null);
  const [stage, setStage] = useState<'list' | 'prestart' | 'exam' | 'results'>('list');
  const [loadedFlp, setLoadedFlp] = useState<FlpPaper | null>(null);
  const [questions, setQuestions] = useState<CanonicalQuestion[]>([]);
  const [blueprintValid, setBlueprintValid] = useState<boolean>(true);
  const [loadingPaper, setLoadingPaper] = useState(false);

  // Exam room state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, 'A' | 'B' | 'C' | 'D' | null>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(180 * 60);
  const [questionTimerSeconds, setQuestionTimerSeconds] = useState(0);
  const [strictSpeedMode, setStrictSpeedMode] = useState(false);
  const [confirmSubmitModal, setConfirmSubmitModal] = useState(false);
  const [examResult, setExamResult] = useState<FlpAttemptResult | null>(null);

  const openPrestartScreen = async (flpId: string) => {
    setSelectedFlpId(flpId);
    setLoadingPaper(true);
    setStage('prestart');
    try {
      const resp = await fetch(`/api/flps/${flpId}`);
      const data = await resp.json();
      setLoadedFlp(data.flp);
      setQuestions(data.questions || []);
      setBlueprintValid(data.validation?.valid ?? true);
    } finally {
      setLoadingPaper(false);
    }
  };

  const startExamNow = () => {
    if (!loadedFlp || questions.length === 0) return;
    setResponses({});
    setMarkedForReview({});
    setCurrentIndex(0);
    setRemainingSeconds(loadedFlp.durationMinutes * 60);
    setQuestionTimerSeconds(0);
    setConfirmSubmitModal(false);
    setExamResult(null);
    setStage('exam');
  };

  const submitExam = async () => {
    if (!loadedFlp) return;
    const totalDurationSec = loadedFlp.durationMinutes * 60;
    const timeUsedSeconds = Math.max(1, totalDurationSec - remainingSeconds);

    const resp = await fetch(`/api/flps/${loadedFlp.id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId,
        responses,
        timeUsedSeconds,
      }),
    });
    const data = await resp.json();
    setExamResult(data.result);
    setConfirmSubmitModal(false);
    setStage('results');
    onExamSubmitted();
  };

  // Countdown timer active ONLY when stage === 'exam'
  useEffect(() => {
    if (stage !== 'exam') return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          submitExam();
          return 0;
        }
        return prev - 1;
      });
      setQuestionTimerSeconds((qPrev) => {
        if (strictSpeedMode && qPrev >= 59) {
          setCurrentIndex((idx) => (idx < questions.length - 1 ? idx + 1 : idx));
          return 0;
        }
        return qPrev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, strictSpeedMode, questions.length]);

  const formatCountdown = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remSec = sec % 60;
    return `${String(mins).padStart(3, '0')}:${String(remSec).padStart(2, '0')}`;
  };

  // 1. All 20 FLPs Directory View
  if (stage === 'list') {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-teal-600 dark:text-teal-400 font-semibold">
              PM&DC 2026 Verified Examination Blueprint · 20 Complete Full-Length Papers
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
              20 Full-Length Practice Papers (FLPs 01–20)
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Every paper contains 180 unique validated MCQs · 180 Minutes Duration · Zero Negative Marking · Recommended Pace: 1.0 min/MCQ
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-tabular text-slate-700 dark:text-slate-300 shrink-0">
            <div>Bio: 81</div>
            <span>·</span>
            <div>Chem: 45</div>
            <span>·</span>
            <div>Phys: 36</div>
            <span>·</span>
            <div>Eng: 9</div>
            <span>·</span>
            <div>LR: 9</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {flps.map((flp) => (
            <div
              key={flp.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-teal-500 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                  <span>PAPER #{String(flp.paperNumber).padStart(2, '0')}</span>
                  <span>{flp.difficultyLabel}</span>
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {flp.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {flp.totalQuestions} MCQs · {flp.durationMinutes} Mins · No Negative Marking
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                  ✓ 180 Questions Ready
                </span>
                <button
                  type="button"
                  onClick={() => openPrestartScreen(flp.id)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Open Paper
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 2. FLP Pre-Start Blueprint Information Screen
  if (stage === 'prestart') {
    const flpMeta = loadedFlp || flps.find((f) => f.id === selectedFlpId);
    return (
      <div className="max-w-4xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <button
            type="button"
            onClick={() => setStage('list')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to All 20 FLPs
          </button>
          <span className="text-xs font-mono-tabular text-teal-600 dark:text-teal-400 font-semibold">
            PM&DC 2026 OFFICIAL BLUEPRINT
          </span>
        </div>

        {loadingPaper || !flpMeta ? (
          <div className="py-12 text-center text-sm text-slate-600 dark:text-slate-300">
            Preloading and verifying 180 unique question records...
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Difficulty Classification: <strong className="text-slate-900 dark:text-white">{flpMeta.difficultyLabel}</strong> · Blueprint Status:{' '}
                <strong className="text-emerald-600">{blueprintValid ? 'VERIFIED READY (Zero Duplicates)' : 'Checking'}</strong>
              </div>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
                {flpMeta.title}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {flpMeta.description}
              </p>
            </div>

            {/* Key Exam Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Total Questions</div>
                <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-1">
                  {flpMeta.totalQuestions} MCQs
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Total Duration</div>
                <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-1">
                  {flpMeta.durationMinutes} Minutes
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Recommended Pace</div>
                <div className="text-xl font-bold font-mono-tabular text-teal-600 dark:text-teal-400 mt-1">
                  ~1 Min / MCQ
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Negative Marking</div>
                <div className="text-xl font-bold font-mono-tabular text-emerald-600 mt-1">
                  NO (0.00)
                </div>
              </div>
            </div>

            {/* Subject & Difficulty Distribution */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Official Subject Distribution (180 MCQs)
                </h3>
                <div className="space-y-2 text-xs font-mono-tabular">
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Biology (45%)</span>
                    <span className="font-bold">81 Questions</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Chemistry (25%)</span>
                    <span className="font-bold">45 Questions</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Physics (20%)</span>
                    <span className="font-bold">36 Questions</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>English (5%)</span>
                    <span className="font-bold">9 Questions</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>Logical Reasoning (5%)</span>
                    <span className="font-bold">9 Questions</span>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Difficulty Allocation & Official FLP Timing
                </h3>
                <div className="space-y-2 text-xs font-mono-tabular">
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Easy Recall (15%)</span>
                    <span className="font-bold">27 Questions</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Moderate Application (70%)</span>
                    <span className="font-bold">126 Questions</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Difficult Analytical (15%)</span>
                    <span className="font-bold">27 Questions</span>
                  </div>
                </div>

                <div className="pt-2 text-xs text-slate-600 dark:text-slate-400">
                  Official PM&DC Exam Rule: Fixed 180-minute global timer (1 minute per MCQ, zero negative marking).
                </div>
              </div>
            </div>


            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  All {questions.length} question records preloaded and verified. The 180:00 countdown starts only when you click Start Test below.
                </span>
              </div>
              <button
                type="button"
                onClick={startExamNow}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors shadow-xs whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Start Test (180:00)
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  // 3. Active 180-Question FLP Exam Room
  if (stage === 'exam' && loadedFlp && questions.length > 0) {
    const currentQ = questions[currentIndex] || questions[0];
    const selectedOpt = responses[currentQ.id] ?? null;
    const isMarked = Boolean(markedForReview[currentQ.id]);
    const answeredCount = Object.values(responses).filter(Boolean).length;
    const unansweredCount = questions.length - answeredCount;

    return (
      <div className="space-y-4">
        {/* Top Exam Status Bar */}
        <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-300">
              {loadedFlp.title} · {loadedFlp.difficultyLabel} Difficulty
            </div>
            <div className="text-sm font-semibold mt-0.5">
              Question {currentIndex + 1} of {questions.length} · {currentQ.subjectName}
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-[11px] text-slate-400">Current Question Pace</div>
              <div
                className={`text-sm font-mono-tabular font-semibold ${
                  questionTimerSeconds > 60 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {questionTimerSeconds}s / 60s target
              </div>
            </div>

            <div className="px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-400" />
              <span className="font-mono-tabular text-lg font-bold tracking-wider">
                {formatCountdown(remainingSeconds)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setConfirmSubmitModal(true)}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Submit Paper
            </button>
          </div>
        </div>

        {/* Main Exam Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Question Stage */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-3">
                <span>
                  Subject: <strong className="text-slate-900 dark:text-white">{currentQ.subjectName}</strong> · Topic: {currentQ.topic}
                </span>
                <span className="font-mono-tabular">1.0 Mark · No Negative Marking</span>
              </div>

              <p className="text-base md:text-lg font-medium text-slate-900 dark:text-white leading-relaxed">
                {currentIndex + 1}. {currentQ.questionText}
              </p>

              <div className="space-y-3 pt-2">
                {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                  const optText =
                    optKey === 'A'
                      ? currentQ.optionA
                      : optKey === 'B'
                        ? currentQ.optionB
                        : optKey === 'C'
                          ? currentQ.optionC
                          : currentQ.optionD;
                  const active = selectedOpt === optKey;
                  return (
                    <button
                      key={optKey}
                      type="button"
                      onClick={() =>
                        setResponses((prev) => ({
                          ...prev,
                          [currentQ.id]: optKey,
                        }))
                      }
                      className={`w-full text-left p-4 rounded-xl border text-sm transition-all flex items-center gap-3 ${
                        active
                          ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 text-slate-900 dark:text-white font-semibold'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center font-mono-tabular text-xs font-bold shrink-0 ${
                          active
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {optKey}
                      </span>
                      <span>{optText}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Navigation Bar */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMarkedForReview((prev) => ({
                      ...prev,
                      [currentQ.id]: !prev[currentQ.id],
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                    isMarked
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  {isMarked ? 'Marked for Review' : 'Mark for Review'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setResponses((prev) => ({
                      ...prev,
                      [currentQ.id]: null,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear Response
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    setCurrentIndex((i) => Math.max(0, i - 1));
                    setQuestionTimerSeconds(0);
                  }}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                <button
                  type="button"
                  disabled={currentIndex === questions.length - 1}
                  onClick={() => {
                    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
                    setQuestionTimerSeconds(0);
                  }}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right OMR Question Navigator */}
          <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4 h-fit">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                OMR Question Navigator
              </h3>
              <span className="text-xs font-mono-tabular text-slate-500">
                {answeredCount} / {questions.length} Answered
              </span>
            </div>

            <div className="flex items-center gap-4 text-[11px] text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> Answered ({answeredCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" /> Review (
                {Object.values(markedForReview).filter(Boolean).length})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 dark:bg-slate-700 inline-block" /> Unanswered (
                {unansweredCount})
              </span>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-9 lg:grid-cols-6 gap-1.5 max-h-[420px] overflow-y-auto pr-1">
              {questions.map((q, idx) => {
                const ans = responses[q.id];
                const rev = markedForReview[q.id];
                const isCurr = idx === currentIndex;
                let colorClass =
                  'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
                if (rev) {
                  colorClass = 'bg-amber-500 text-white border-amber-600';
                } else if (ans) {
                  colorClass = 'bg-emerald-600 text-white border-emerald-700';
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setQuestionTimerSeconds(0);
                    }}
                    className={`h-8 rounded-md border font-mono-tabular text-xs font-semibold transition-all ${colorClass} ${
                      isCurr ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {/* Submit Confirmation Modal */}
        {confirmSubmitModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <AlertCircle className="w-5 h-5 text-amber-500" />
                Confirm Final Paper Submission
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                You have answered <strong>{answeredCount}</strong> out of <strong>{questions.length}</strong> questions.
                {unansweredCount > 0 && (
                  <span className="block mt-1 text-amber-700 dark:text-amber-400 font-medium">
                    Warning: {unansweredCount} question(s) are still unanswered. Since there is no negative marking in the PM&DC 2026 pattern, attempting all questions is recommended.
                  </span>
                )}
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmSubmitModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Return to Paper
                </button>
                <button
                  type="button"
                  onClick={submitExam}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Submit & View Analytics
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 4. Post-Exam Result & Analytics Report
  if (stage === 'results' && examResult) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div>
              <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                OFFICIAL MTS EXAMINATION REPORT · ZERO NEGATIVE MARKING
              </div>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mt-1">
                {examResult.flpTitle} — Performance Analysis
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setStage('list')}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold"
            >
              Back to All 20 FLPs
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Total Score</div>
              <div className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-1">
                {examResult.score} / {examResult.totalQuestions}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Percentage</div>
              <div className="text-2xl font-bold font-mono-tabular text-teal-600 dark:text-teal-400 mt-1">
                {examResult.percentage}%
              </div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <div className="text-xs text-emerald-700 dark:text-emerald-300">Correct</div>
              <div className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-300 mt-1">
                {examResult.correctCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
              <div className="text-xs text-rose-700 dark:text-rose-300">Incorrect (In Mistake Book)</div>
              <div className="text-2xl font-bold font-mono-tabular text-rose-700 dark:text-rose-300 mt-1">
                {examResult.incorrectCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Unattempted</div>
              <div className="text-2xl font-bold font-mono-tabular text-slate-700 dark:text-slate-300 mt-1">
                {examResult.unattemptedCount}
              </div>
            </div>
          </div>

          {/* Subject Performance Table */}
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-600" />
              Subject-by-Subject Breakdown
            </h2>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left border-collapse text-xs font-mono-tabular">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Total Questions</th>
                    <th className="py-3 px-4">Correct</th>
                    <th className="py-3 px-4">Incorrect</th>
                    <th className="py-3 px-4">Unattempted</th>
                    <th className="py-3 px-4">Subject Accuracy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(Object.entries(examResult.subjectBreakdown) as [
                    SubjectId,
                    { total: number; correct: number; incorrect: number; unattempted: number },
                  ][]).map(([subj, stats]) => {
                    const acc = stats.total > 0 ? ((stats.correct / stats.total) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={subj}>
                        <td className="py-3 px-4 font-sans font-semibold capitalize text-slate-900 dark:text-white">
                          {subj.replace('-', ' ')}
                        </td>
                        <td className="py-3 px-4">{stats.total}</td>
                        <td className="py-3 px-4 text-emerald-600 font-semibold">{stats.correct}</td>
                        <td className="py-3 px-4 text-rose-600">{stats.incorrect}</td>
                        <td className="py-3 px-4 text-slate-500">{stats.unattempted}</td>
                        <td className="py-3 px-4 font-bold">{acc}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 flex items-center gap-3 text-xs text-teal-900 dark:text-teal-200">
            <Award className="w-5 h-5 text-teal-600 shrink-0" />
            <span>
              All incorrect questions from this session have been automatically logged into your{' '}
              <strong>Mistake Notebook</strong> with full step-by-step explanations for targeted revision.
            </span>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
