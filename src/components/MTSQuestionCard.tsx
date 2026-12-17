import React, { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Flag,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { CanonicalQuestion, QuestionIssueReason } from '../types/mts';
import { formatMcqPresentationMetadata } from '../utils/examEngine';

export const REPORT_ISSUE_REASONS: QuestionIssueReason[] = [
  'Incorrect Answer',
  'Incorrect Explanation',
  'Wrong Subject',
  'Wrong Chapter',
  'Duplicate',
  'Missing Option',
  'Incomplete Question',
  'Ambiguous Wording',
  'Other',
];

export interface MTSQuestionCardProps {
  question: CanonicalQuestion;
  /** Position within the current test or list (1-indexed: Q1, Q2, ..., Q150) */
  testQuestionNumber: number;
  /** Total questions in the current test, if rendered in one-question-at-a-time runner */
  totalQuestionsInTest?: number;
  totalTestQuestions?: number;
  /** Student's currently selected option ('A' | 'B' | 'C' | 'D') */
  selectedOption?: 'A' | 'B' | 'C' | 'D' | null;
  /** Called when the student selects an option */
  onSelectOption?: (optionKey: 'A' | 'B' | 'C' | 'D') => void;
  /**
   * 'TUTOR' = Instant Answer & Explanation Mode upon selection.
   * 'EXAM' = Formal Examination Mode (hides correct answer and explanation until submission).
   * 'REVIEW' = Post-submission or solution review mode (always shows verified answer & explanation).
   */
  mode: 'TUTOR' | 'EXAM' | 'REVIEW';
  isSubmitted?: boolean;
  /** When provided in One-Question-at-a-Time mode, renders the NEXT QUESTION → button */
  onNextQuestion?: () => void;
  /** Label override for next button (e.g. "NEXT QUESTION →" or "FINISH & REVIEW") */
  nextQuestionLabel?: string;
  nextButtonLabel?: string;
  /** Optional Previous Question handler */
  onPrevQuestion?: () => void;
  /** Optional Mark for Review state & toggle */
  isMarkedForReview?: boolean;
  onToggleMarkForReview?: () => void;
  /** Optional Bookmark state & toggle */
  isBookmarked?: boolean;
  onToggleBookmark?: () => void;
  /** Student info for Admin-only Report Question submission */
  studentId?: string;
  studentName?: string;
  /** Optional test session context label attached to Admin-only question reports */
  attemptContextLabel?: string;
  /** Optional custom option order when randomOptionOrder is enabled */
  optionOrder?: ('A' | 'B' | 'C' | 'D')[];
  /** Whether option selection is locked (e.g., after test submission) */
  readOnly?: boolean;
  /** Optional parent callback when a question issue is reported */
  onReportIssue?: (payload: {
    questionId: string;
    reason: QuestionIssueReason;
    comment: string;
    selectedOption?: 'A' | 'B' | 'C' | 'D' | null;
  }) => void | Promise<void>;
}

export const MTSQuestionCard: React.FC<MTSQuestionCardProps> = ({
  question,
  testQuestionNumber,
  totalQuestionsInTest,
  totalTestQuestions,
  selectedOption,
  onSelectOption,
  mode,
  isSubmitted = false,
  onNextQuestion,
  nextQuestionLabel,
  nextButtonLabel,
  onPrevQuestion,
  isMarkedForReview,
  onToggleMarkForReview,
  isBookmarked,
  onToggleBookmark,
  studentId = 'MTS-STUDENT',
  studentName = 'MTS Student',
  attemptContextLabel,
  optionOrder,
  readOnly = false,
  onReportIssue,
}) => {
  const effectiveTotalQuestions = totalQuestionsInTest ?? totalTestQuestions;
  const effectiveNextLabel = nextQuestionLabel || nextButtonLabel || 'NEXT QUESTION →';
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<QuestionIssueReason>('Incorrect Answer');
  const [reportComment, setReportComment] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSuccessMsg, setReportSuccessMsg] = useState<string | null>(null);

  if (!question) {
    return null;
  }

  const meta = formatMcqPresentationMetadata(question, testQuestionNumber);

  // Determine whether the verified answer and explanation should be revealed right now:
  // - In REVIEW mode or after submission: always revealed
  // - In TUTOR mode: revealed as soon as the student selects an option
  // - In EXAM mode: NEVER revealed before submission
  const revealFeedback =
    mode === 'REVIEW' || isSubmitted || (mode === 'TUTOR' && Boolean(selectedOption));

  const isCorrectSelection =
    Boolean(selectedOption) && selectedOption === question.correctOption;

  const orderedKeys: ('A' | 'B' | 'C' | 'D')[] =
    Array.isArray(optionOrder) && optionOrder.length === 4
      ? optionOrder
      : ['A', 'B', 'C', 'D'];

  const getOptionText = (key: 'A' | 'B' | 'C' | 'D'): string => {
    if (key === 'A') return question.optionA;
    if (key === 'B') return question.optionB;
    if (key === 'C') return question.optionC;
    return question.optionD;
  };

  const difficultyBadgeStyle =
    meta.difficultyBadge === 'Easy'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
      : meta.difficultyBadge === 'Difficult'
        ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
        : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportSubmitting(true);
    setReportSuccessMsg(null);
    const cleanComment =
      reportComment.trim() || `Reported via MTSQuestionCard (${meta.metadataLine})`;
    try {
      if (onReportIssue) {
        await onReportIssue({
          questionId: question.id,
          reason: reportReason,
          comment: cleanComment,
          selectedOption: selectedOption || null,
        });
      } else {
        await fetch(
          `/api/questions/${encodeURIComponent(question.id)}/report-issue`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              studentId,
              studentName,
              reason: reportReason,
              comment: cleanComment,
              sourceDocument: question.sourceDocument,
              chapterTitle: question.chapterTitle,
              selectedOption: selectedOption || null,
              studentAttemptContext:
                attemptContextLabel ||
                `${mode} Mode · Test Q#${testQuestionNumber} · Source ${meta.sourceQuestionLabel}`,
            }),
          }
        );
      }
      setReportSuccessMsg('Report submitted successfully.');
      setReportComment('');
      setTimeout(() => {
        setReportOpen(false);
      }, 1800);
    } catch {
      // ignore network error
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <div
      data-testid={`mts-question-card-${testQuestionNumber}`}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 md:p-6 space-y-4 shadow-xs transition-all"
    >
      {/* Section 11: MTS Generated Practice Professional Branding Header */}
      {meta.isMtsGenerated && (
        <div className="p-3 rounded-lg bg-slate-900 text-white border border-teal-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-400 shrink-0" />
            <div>
              <div className="font-mono-tabular text-[10px] tracking-wider text-teal-300 font-bold uppercase">
                MDCAT TESTING SERVICE · MTS MDCAT MASTERY
              </div>
              <div className="font-bold text-xs tracking-wide uppercase">
                MTS GENERATED PRACTICE · {meta.subjectLabel} · {meta.chapterLabel}
              </div>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/40 font-mono-tabular text-[11px] font-bold">
            {meta.sourceProvenanceBadge}
          </span>
        </div>
      )}

      {/* Top Metadata Hierarchy (Section 1.1 & 1.2) */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
        <div className="space-y-2">
          {typeof effectiveTotalQuestions === 'number' && effectiveTotalQuestions > 0 && (
            <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              QUESTION {String(testQuestionNumber).padStart(2, '0')} /{' '}
              {String(effectiveTotalQuestions).padStart(2, '0')}
            </div>
          )}

          {/* Required Metadata Line: Q1. Biology · Enzymes · PDF Q#42 */}
          <div
            data-testid="mcq-metadata-line"
            className="text-sm md:text-base font-bold text-slate-900 dark:text-white tracking-tight"
          >
            <span className="font-mono-tabular text-teal-700 dark:text-teal-400">
              {meta.testPositionLabel}.
            </span>{' '}
            <span>{meta.subjectLabel}</span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span>{meta.chapterLabel}</span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span
              data-testid="mcq-source-qnum"
              className="font-mono-tabular text-slate-700 dark:text-slate-300"
            >
              {meta.sourceQuestionLabel}
            </span>
          </div>

          {/* Required Badges Line: <badge>Easy</badge> <badge>Conceptual</badge> + Source Badge */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              data-testid="mcq-difficulty-badge"
              className={`px-2.5 py-0.5 rounded-md border font-semibold ${difficultyBadgeStyle}`}
            >
              {meta.difficultyBadge}
            </span>
            <span
              data-testid="mcq-type-badge"
              className="px-2.5 py-0.5 rounded-md border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-semibold"
            >
              {meta.questionTypeBadge}
            </span>
            <span
              data-testid="mcq-source-badge"
              className="px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono-tabular text-[11px]"
            >
              {meta.sourceProvenanceBadge}
            </span>
            {question.topic && question.topic !== question.chapterTitle && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Topic: {question.topic}
              </span>
            )}
          </div>
        </div>

        {/* Action Controls: Mark for Review, Bookmark, Report Question */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {onToggleMarkForReview && (
            <button
              type="button"
              onClick={onToggleMarkForReview}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold transition-colors ${
                isMarkedForReview
                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{isMarkedForReview ? 'Marked for Review' : 'Mark for Review'}</span>
            </button>
          )}

          {onToggleBookmark && (
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold transition-colors ${
                isBookmarked
                  ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500 text-teal-700 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{isBookmarked ? 'Saved' : 'Save'}</span>
            </button>
          )}

          <button
            type="button"
            data-testid={`report-question-btn-${testQuestionNumber}`}
            onClick={() => {
              setReportOpen((prev) => !prev);
              setReportSuccessMsg(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Report Question</span>
          </button>
        </div>
      </div>

      {/* Section 1.3: Exact Approved Question Stem */}
      <div
        data-testid="mcq-question-stem"
        className="text-base md:text-[17px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line pt-1"
      >
        {question.questionText}
      </div>

      {/* Section 1.4: Four Separate Selectable Options (A, B, C, D) with Natural Text Wrapping */}
      <div className="grid grid-cols-1 gap-2.5 pt-1">
        {orderedKeys.map((optKey) => {
          const optText = getOptionText(optKey);
          const isSelected = selectedOption === optKey;
          const isCorrectOption = question.correctOption === optKey;

          let containerClass =
            'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-teal-500/70 hover:bg-slate-100/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200';
          let badgeClass =
            'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300';

          if (revealFeedback) {
            if (isCorrectOption) {
              containerClass =
                'border-emerald-500 bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/40';
              badgeClass =
                'bg-emerald-600 border-emerald-600 text-white';
            } else if (isSelected && !isCorrectOption) {
              containerClass =
                'border-rose-500 bg-rose-50/90 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100 ring-1 ring-rose-500/40';
              badgeClass =
                'bg-rose-600 border-rose-600 text-white';
            }
          } else if (isSelected) {
            containerClass =
              'border-teal-600 bg-teal-50/90 dark:bg-teal-950/50 text-teal-950 dark:text-teal-100 ring-1 ring-teal-500/40 font-semibold';
            badgeClass =
              'bg-teal-600 border-teal-600 text-white';
          }

          return (
            <button
              key={optKey}
              type="button"
              disabled={readOnly}
              data-testid={`mcq-option-${optKey}`}
              onClick={() => {
                if (!readOnly && onSelectOption) {
                  onSelectOption(optKey);
                }
              }}
              className={`w-full text-left p-3.5 md:p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${containerClass}`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span
                  className={`w-7 h-7 rounded-lg border font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${badgeClass}`}
                >
                  {optKey})
                </span>
                <span className="text-sm md:text-[15px] leading-relaxed break-words">
                  {optText}
                </span>
              </div>

              {revealFeedback && (
                <div className="shrink-0 flex items-center gap-1.5 text-[11px] font-mono-tabular font-bold mt-1">
                  {isCorrectOption && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      CORRECT
                    </span>
                  )}
                  {isSelected && !isCorrectOption && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white">
                      <XCircle className="w-3.5 h-3.5" />
                      YOUR CHOICE
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Section 4: Instant Answer, Detailed Explanation, Key Concept & NEXT QUESTION → button */}
      {revealFeedback && (
        <div
          data-testid="mcq-instant-explanation"
          className={`p-4 md:p-5 rounded-xl border space-y-3 text-xs md:text-sm ${
            selectedOption
              ? isCorrectSelection
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                : 'bg-rose-50/60 dark:bg-rose-950/25 border-rose-300 dark:border-rose-800'
              : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-700/70 pb-2.5">
            <div className="flex items-center gap-2 font-bold">
              {selectedOption ? (
                isCorrectSelection ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-800 dark:text-emerald-300">
                      CORRECT — Verified Answer Key: Option {question.correctOption}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-800 dark:text-rose-300">
                      INCORRECT — You selected {selectedOption}) · Verified Correct Answer:{' '}
                      {question.correctOption})
                    </span>
                  </>
                )
              ) : (
                <span className="text-slate-800 dark:text-slate-200">
                  UNATTEMPTED — Verified Correct Answer: Option {question.correctOption}
                </span>
              )}
            </div>

            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {meta.metadataLine}
            </span>
          </div>

          {/* Detailed Explanation */}
          <div className="space-y-1.5 text-slate-800 dark:text-slate-200 leading-relaxed">
            <div className="font-bold text-slate-900 dark:text-white">
              Verified Academic Explanation:
            </div>
            <p>{question.explanation}</p>
          </div>

          {/* Why selected wrong option is incorrect */}
          {selectedOption && !isCorrectSelection && (
            <div className="p-3 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-900/60 text-xs text-slate-700 dark:text-slate-300 space-y-1">
              <div className="font-bold text-rose-700 dark:text-rose-400">
                Why Option {selectedOption}) Is Incorrect:
              </div>
              <p>
                Option {selectedOption}) (&ldquo;{getOptionText(selectedOption)}&rdquo;) does not
                satisfy the required condition tested in <strong>{meta.chapterLabel}</strong>. The
                verified key is <strong>{question.correctOption})</strong> (&ldquo;
                {getOptionText(question.correctOption)}&rdquo;).
              </p>
            </div>
          )}

          {/* Key Concept & Source Provenance */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600 dark:text-slate-400">
            <div>
              <strong className="text-slate-900 dark:text-white">Key Concept:</strong>{' '}
              {question.topic || meta.chapterLabel} ({meta.subjectLabel} · {meta.questionTypeBadge})
            </div>
            <div className="font-mono-tabular text-[11px]">
              Provenance: {question.sourceDocument} ({meta.sourceQuestionLabel})
            </div>
          </div>

          {/* Tutor Mode NEXT QUESTION → Button (Does not advance automatically) */}
          {(onNextQuestion || onPrevQuestion) && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
              {onPrevQuestion ? (
                <button
                  type="button"
                  onClick={onPrevQuestion}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                >
                  ← Previous Question
                </button>
              ) : (
                <div />
              )}

              {onNextQuestion && (
                <button
                  type="button"
                  data-testid="mcq-next-question-btn"
                  onClick={onNextQuestion}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs md:text-sm font-bold shadow-xs transition-colors"
                >
                  <span>{effectiveNextLabel}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Exam Mode Navigation Strip (when feedback is hidden until submission) */}
      {!revealFeedback && (onNextQuestion || onPrevQuestion) && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {onPrevQuestion ? (
            <button
              type="button"
              onClick={onPrevQuestion}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              ← Previous Question
            </button>
          ) : (
            <div />
          )}

          {onNextQuestion && (
            <button
              type="button"
              data-testid="mcq-next-question-btn"
              onClick={onNextQuestion}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs md:text-sm font-bold transition-colors"
            >
              <span>{effectiveNextLabel}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Section 13: Report Question Drawer (Admin Only Queue) */}
      {reportOpen && (
        <form
          onSubmit={handleReportSubmit}
          className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>
                Report Question to MTS Admin Verification Queue ({meta.metadataLine})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-semibold"
            >
              Close
            </button>
          </div>

          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
            Auto-attached: ID={question.id} · Source={question.sourceDocument} · Chapter=
            {question.chapterTitle} · Selected={selectedOption || 'None'}
          </div>

          {reportSuccessMsg ? (
            <div className="p-2.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-400 text-emerald-900 dark:text-emerald-200 font-semibold">
              {reportSuccessMsg}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-end">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Issue Category
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as QuestionIssueReason)}
                  className="w-full px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900"
                >
                  {REPORT_ISSUE_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Additional Detail (Optional)
                </label>
                <input
                  type="text"
                  value={reportComment}
                  onChange={(e) => setReportComment(e.target.value)}
                  placeholder="Describe the discrepancy for Admin review..."
                  className="w-full px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={reportSubmitting}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
              >
                {reportSubmitting ? 'Submitting to Admin...' : 'Submit Private Admin Report'}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
