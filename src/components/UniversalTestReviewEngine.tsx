import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  HelpCircle,
  Lock,
  XCircle,
} from 'lucide-react';
import type { HistoricalReviewItem } from '../types/mts';

interface UniversalTestReviewEngineProps {
  title: string;
  subtitle?: string;
  studentId?: string;
  reviewItems: HistoricalReviewItem[];
  snapshotImmutable?: boolean;
  onSaveToMistakeNotebook?: (item: HistoricalReviewItem) => Promise<void> | void;
  onReportIssue?: (item: HistoricalReviewItem) => void;
}

type ReviewFilter = 'ALL' | 'CORRECT' | 'INCORRECT' | 'UNANSWERED';

export const UniversalTestReviewEngine: React.FC<UniversalTestReviewEngineProps> = ({
  title,
  subtitle,
  studentId,
  reviewItems,
  snapshotImmutable = true,
  onSaveToMistakeNotebook,
  onReportIssue,
}) => {
  const [filter, setFilter] = useState<ReviewFilter>('ALL');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showPalette, setShowPalette] = useState(false);

  const indexedItems = useMemo(
    () => reviewItems.map((item, idx) => ({ ...item, originalNumber: idx + 1 })),
    [reviewItems]
  );

  const counts = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;
    for (const item of indexedItems) {
      if (!item.selectedOption) unanswered += 1;
      else if (item.isCorrect) correct += 1;
      else incorrect += 1;
    }
    return { total: indexedItems.length, correct, incorrect, unanswered };
  }, [indexedItems]);

  const filteredItems = useMemo(() => {
    if (filter === 'CORRECT') return indexedItems.filter((i) => i.selectedOption && i.isCorrect);
    if (filter === 'INCORRECT') return indexedItems.filter((i) => i.selectedOption && !i.isCorrect);
    if (filter === 'UNANSWERED') return indexedItems.filter((i) => !i.selectedOption);
    return indexedItems;
  }, [indexedItems, filter]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [filter, reviewItems.length]);

  const safeIndex = Math.min(currentIndex, Math.max(0, filteredItems.length - 1));
  const activeItem = filteredItems[safeIndex];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        setCurrentIndex((prev) => Math.min(filteredItems.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredItems.length]);

  const handleSaveMistake = async (item: HistoricalReviewItem) => {
    setSavingId(item.questionId);
    try {
      if (onSaveToMistakeNotebook) {
        await onSaveToMistakeNotebook(item);
      } else if (studentId) {
        await fetch('/api/qbank/attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId,
            questionId: item.questionId,
            selectedOption: item.selectedOption || (item.correctOption === 'A' ? 'B' : 'A'),
            timeSpentSeconds: 30,
            sessionId: `mistake_review_${Date.now()}`,
          }),
        });
      }
      setSavedIds((prev) => ({ ...prev, [item.questionId]: true }));
    } finally {
      setSavingId(null);
    }
  };

  if (reviewItems.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center text-sm text-slate-600 dark:text-slate-300">
        No recorded review questions are available for this attempt.
      </div>
    );
  }

  const progressPct = filteredItems.length > 0 ? Math.round(((safeIndex + 1) / filteredItems.length) * 100) : 0;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
      {/* Header & Filter Strip */}
      <div className="bg-[#071A3D] text-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Universal One-MCQ Review Engine
              </span>
              {snapshotImmutable && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-emerald-200">
                  <Lock className="w-3 h-3" /> Frozen Historical Attempt Snapshot
                </span>
              )}
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold mt-1">{title}</h3>
            {subtitle && <p className="text-xs text-slate-300 mt-0.5">{subtitle}</p>}
          </div>

          <button
            type="button"
            onClick={() => setShowPalette((p) => !p)}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
          >
            {showPalette ? 'Hide Question Map' : `Question Map (${counts.total})`}
          </button>
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] text-slate-300 inline-flex items-center gap-1 mr-1">
            <Filter className="w-3.5 h-3.5" /> Filter:
          </span>
          {(
            [
              { id: 'ALL', label: `All (${counts.total})` },
              { id: 'CORRECT', label: `Correct (${counts.correct})` },
              { id: 'INCORRECT', label: `Incorrect (${counts.incorrect})` },
              { id: 'UNANSWERED', label: `Unanswered (${counts.unanswered})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                filter === f.id
                  ? 'bg-[#F4B728] text-[#071A3D]'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="font-bold text-white">
              Question {filteredItems.length > 0 ? safeIndex + 1 : 0} of {filteredItems.length}
              {activeItem && filter !== 'ALL' ? ` (Original Q#${activeItem.originalNumber})` : ''}
            </span>
            <span className="text-slate-300">{progressPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#F4B728] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Collapsible Question Jump Palette */}
      {showPalette && (
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
          <div className="flex flex-wrap gap-1.5">
            {filteredItems.map((item, idx) => {
              const isActive = idx === safeIndex;
              const tone = !item.selectedOption
                ? 'bg-amber-100 text-amber-900 border-amber-300'
                : item.isCorrect
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  : 'bg-rose-100 text-rose-900 border-rose-300';
              return (
                <button
                  key={`${item.questionId}_${idx}`}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`w-9 h-9 rounded-lg border text-xs font-bold font-mono-tabular transition-all ${tone} ${
                    isActive ? 'ring-2 ring-[#0D47C9] scale-105' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  {item.originalNumber}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Single-Question Review Stage */}
      {!activeItem ? (
        <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
          No questions match the selected filter ({filter}). Switch back to All to inspect every MCQ.
        </div>
      ) : (
        <div className="p-4 sm:p-6 space-y-5">
          {/* Metadata Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 font-bold text-[#071A3D] dark:text-white font-mono-tabular">
                Q#{activeItem.originalNumber}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-[#0D47C9] dark:text-blue-300 font-semibold">
                {activeItem.subjectName}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                {activeItem.chapterTitle}
              </span>
              {activeItem.topic && activeItem.topic !== activeItem.chapterTitle && (
                <span className="text-slate-500 dark:text-slate-400">· {activeItem.topic}</span>
              )}
            </div>

            <div>
              {!activeItem.selectedOption ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  <HelpCircle className="w-3.5 h-3.5" /> Unanswered
                </span>
              ) : activeItem.isCorrect ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                  <XCircle className="w-3.5 h-3.5" /> Incorrect
                </span>
              )}
            </div>
          </div>

          {/* Question Stem */}
          <div className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white leading-relaxed">
            {activeItem.questionText}
          </div>

          {/* Options A-D */}
          <div className="grid grid-cols-1 gap-2.5">
            {(['A', 'B', 'C', 'D'] as const).map((opt) => {
              const optText =
                opt === 'A'
                  ? activeItem.optionA
                  : opt === 'B'
                    ? activeItem.optionB
                    : opt === 'C'
                      ? activeItem.optionC
                      : activeItem.optionD;
              const isCorrectOpt = activeItem.correctOption === opt;
              const isSelectedOpt = activeItem.selectedOption === opt;

              let cardClasses =
                'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200';
              if (isCorrectOpt) {
                cardClasses =
                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/40';
              } else if (isSelectedOpt && !isCorrectOpt) {
                cardClasses =
                  'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100 ring-1 ring-rose-500/40';
              }

              return (
                <div
                  key={opt}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${cardClasses}`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      isCorrectOpt
                        ? 'bg-emerald-600 text-white'
                        : isSelectedOpt
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt}
                  </span>
                  <div className="flex-1 text-sm leading-relaxed">{optText}</div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSelectedOpt && (
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          isCorrectOpt ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                        }`}
                      >
                        Your Answer
                      </span>
                    )}
                    {isCorrectOpt && (
                      <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold uppercase">
                        Verified Answer
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Answer Comparison & Verified Explanation */}
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/20 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 font-semibold">
                <span className="text-slate-700 dark:text-slate-300">
                  Your Answer:{' '}
                  <strong className={activeItem.isCorrect ? 'text-emerald-700' : 'text-rose-700'}>
                    {activeItem.selectedOption || 'Not Attempted'}
                  </strong>
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  Verified Answer:{' '}
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    Option {activeItem.correctOption}
                  </strong>
                </span>
              </div>
              {activeItem.snapshotVersion && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Clock className="w-3 h-3" /> Captured {activeItem.snapshotVersion.slice(0, 10)}
                </span>
              )}
            </div>
            <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed border-t border-blue-200/70 dark:border-blue-900/40 pt-2.5">
              <span className="font-bold text-[#071A3D] dark:text-blue-200 block mb-1">
                Verified MTS Explanation:
              </span>
              {activeItem.explanation || 'EXPLANATION NOT FOUND in original source record.'}
            </div>
          </div>

          {/* Action Buttons & Previous / Next Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingId === activeItem.questionId || savedIds[activeItem.questionId]}
                onClick={() => handleSaveMistake(activeItem)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  savedIds[activeItem.questionId]
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50'
                }`}
              >
                <BookmarkPlus className="w-4 h-4" />
                {savedIds[activeItem.questionId]
                  ? 'Saved to Mistake Notebook'
                  : savingId === activeItem.questionId
                    ? 'Saving...'
                    : 'Save to Mistake Notebook'}
              </button>
              {onReportIssue && (
                <button
                  type="button"
                  onClick={() => onReportIssue(activeItem)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Report Issue
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeIndex <= 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-xs sm:text-sm font-semibold disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <button
                type="button"
                disabled={safeIndex >= filteredItems.length - 1}
                onClick={() => setCurrentIndex((i) => Math.min(filteredItems.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D47C9] hover:bg-[#071A3D] text-white text-xs sm:text-sm font-semibold disabled:opacity-40 transition-colors"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
