import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  History,
  Layers,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import type {
  AnswerVisibilityMode,
  DocumentAnalysisReport,
  IntelligentDocumentType,
  IntelligentUploadRecord,
  MergedMcqPreviewItem,
  SubjectId,
} from '../types/mts';

const WORKFLOW_STEPS = [
  '1. Upload',
  '2. Read File',
  '3. Detect Type',
  '4. Map Syllabus',
  '5. Extract',
  '6. Merge Keys',
  '7. Duplicate Check',
  '8. Completeness',
  '9. Admin Preview',
  '10. Publish',
];

const DOC_TYPES: Array<{ value: IntelligentDocumentType; label: string }> = [
  { value: 'FLP', label: 'Full-Length Paper (FLP)' },
  { value: 'STANDARD_TEST', label: 'Standard Online Test / Mock' },
  { value: 'CHAPTER_TEST', label: 'Chapter Test' },
  { value: 'SUBJECT_TEST', label: 'Subject Test' },
  { value: 'QUESTION_BANK', label: 'Question Bank (QBank)' },
  { value: 'PAST_PAPER', label: 'Past Paper' },
  { value: 'NOTES', label: 'Chapter Notes (Desktop + Mobile + A4 PDF)' },
  { value: 'STUDY_BOOK', label: 'Study Book / Reference' },
  { value: 'CUSTOM_TEST_SOURCE', label: 'Custom Test Source' },
  { value: 'ANSWER_KEY', label: 'Answer Key' },
  { value: 'ANSWER_EXPLANATION', label: 'Answer Explanations' },
  { value: 'MIXED_DOCUMENT', label: 'Mixed Document' },
];

const DESTINATIONS: Array<{ value: IntelligentUploadRecord['destinationRoute']; label: string }> = [
  { value: 'ONLINE_FLP', label: 'Student Online Hub -> FLPs' },
  { value: 'ONLINE_STANDARD_TEST', label: 'Student Online Hub -> Mock / Standard Tests' },
  { value: 'ONLINE_CHAPTER_TEST', label: 'Student Online Hub -> Chapter Tests' },
  { value: 'ONLINE_SUBJECT_TEST', label: 'Student Online Hub -> Subject Tests' },
  { value: 'STUDENT_NOTES', label: 'Student Notes + Branded A4 PDF' },
  { value: 'QUESTION_BANK', label: 'MTS Master Question Bank' },
  { value: 'PAST_PAPERS', label: 'Past Papers Archive & QBank' },
  { value: 'CUSTOM_TEST_SOURCE', label: 'Custom Test Source Pool' },
];

const QUICK_PDF_MODES: Array<{
  id: string;
  label: string;
  docType: IntelligentDocumentType;
  destination: IntelligentUploadRecord['destinationRoute'];
  target: 'primary' | 'answerKey' | 'explanation';
}> = [
  { id: 'notes', label: 'Notes PDF', docType: 'NOTES', destination: 'STUDENT_NOTES', target: 'primary' },
  { id: 'qbank', label: 'MCQ / QBank PDF', docType: 'QUESTION_BANK', destination: 'QUESTION_BANK', target: 'primary' },
  { id: 'flp', label: 'FLP PDF', docType: 'FLP', destination: 'ONLINE_FLP', target: 'primary' },
  { id: 'test', label: 'Test PDF', docType: 'STANDARD_TEST', destination: 'ONLINE_STANDARD_TEST', target: 'primary' },
  { id: 'answer_key', label: 'Answer Key PDF', docType: 'ANSWER_KEY', destination: 'QUESTION_BANK', target: 'answerKey' },
  { id: 'book', label: 'Study Book PDF', docType: 'STUDY_BOOK', destination: 'STUDENT_NOTES', target: 'primary' },
  { id: 'past_paper', label: 'Past Paper PDF', docType: 'PAST_PAPER', destination: 'PAST_PAPERS', target: 'primary' },
  { id: 'explanation', label: 'Explanation PDF', docType: 'ANSWER_EXPLANATION', destination: 'QUESTION_BANK', target: 'explanation' },
];

export const IntelligentUploadCenter: React.FC = () => {
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [dragActive, setDragActive] = useState(false);
  const [selectedQuickMode, setSelectedQuickMode] = useState<string>('notes');
  const primaryFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const answerKeyFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const explanationFileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Input files / text
  const [title, setTitle] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('TXT');
  const [fileSizeBytes, setFileSizeBytes] = useState(0);
  const [rawText, setRawText] = useState('');
  const [separateAnswerKeyText, setSeparateAnswerKeyText] = useState('');
  const [separateExplanationText, setSeparateExplanationText] = useState('');

  // Status
  const [extracting, setExtracting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Analysis & Editable Preview
  const [currentUpload, setCurrentUpload] = useState<IntelligentUploadRecord | null>(null);
  const [analysisReport, setAnalysisReport] = useState<DocumentAnalysisReport | null>(null);
  const [editedQuestions, setEditedQuestions] = useState<MergedMcqPreviewItem[]>([]);
  const [editedNotesBody, setEditedNotesBody] = useState('');

  // Admin Override Controls before Publishing
  const [approvedType, setApprovedType] = useState<IntelligentDocumentType>('QUESTION_BANK');
  const [destinationRoute, setDestinationRoute] =
    useState<IntelligentUploadRecord['destinationRoute']>('QUESTION_BANK');
  const [approvedSubject, setApprovedSubject] = useState<SubjectId | 'mixed'>('biology');
  const [approvedClassLevel, setApprovedClassLevel] = useState<'Class 11' | 'Class 12' | 'Combined'>('Class 11');
  const [approvedChapter, setApprovedChapter] = useState('');
  const [answerVisibilityMode, setAnswerVisibilityMode] = useState<AnswerVisibilityMode>('END_OF_TEST');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [versionStrategy, setVersionStrategy] = useState<'NEW_EDITION' | 'REPLACE_EXISTING' | 'SEPARATE'>(
    'NEW_EDITION'
  );
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  // History
  const [history, setHistory] = useState<Array<Omit<IntelligentUploadRecord, 'rawText'> & { rawTextPreview?: string }>>(
    []
  );
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/admin/intelligent-upload/history');
      if (res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data.uploads) ? data.uploads : []);
      }
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const readFileViaServer = async (
    file: File,
    target: 'primary' | 'answerKey' | 'explanation'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setExtracting(true);
    setActiveStepIndex(1);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file in browser.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/intelligent-upload/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, base64Content: base64 }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Extraction failed.');
      }

      if (target === 'primary') {
        setFileName(data.fileName);
        setFileType(data.fileType);
        setFileSizeBytes(data.sizeBytes);
        setRawText(data.extractedText || '');
        if (!title.trim()) {
          setTitle(data.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
        }
        if (data.isEmptyOrScanned) {
          setErrorMsg(
            'Low text density detected (possible scanned PDF). Review or paste OCR text before running analysis.'
          );
        }
      } else if (target === 'answerKey') {
        setSeparateAnswerKeyText(data.extractedText || '');
      } else {
        setSeparateExplanationText(data.extractedText || '');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'File extraction error.');
    } finally {
      setExtracting(false);
    }
  };

  const handleAnalyze = async () => {
    if (!rawText.trim()) {
      setErrorMsg('Please upload a file (.pdf, .docx, .xlsx, .csv, .txt) or paste academic text first.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setAnalyzing(true);
    setActiveStepIndex(4);

    try {
      const res = await fetch('/api/admin/intelligent-upload/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || fileName || 'Academic Upload',
          fileName: fileName || 'pasted_document.txt',
          fileType: fileType || 'TXT',
          fileSizeBytes: fileSizeBytes || rawText.length,
          rawText,
          separateAnswerKeyText,
          separateExplanationText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');

      const upload: IntelligentUploadRecord = data.upload;
      const report: DocumentAnalysisReport = data.report;

      setCurrentUpload(upload);
      setAnalysisReport(report);
      setEditedQuestions(report.extractedQuestions || []);
      setEditedNotesBody(rawText);
      setTitle(upload.title);
      setApprovedType(upload.detectedType);
      setDestinationRoute(upload.destinationRoute);
      setApprovedSubject(upload.subjectId);
      setApprovedClassLevel(upload.classLevel);
      setApprovedChapter(upload.chapterTitle);
      setDurationMinutes(Math.max(15, report.mcqCount || 20));
      setActiveStepIndex(8); // Ready for Admin Preview
      loadHistory();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Document analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePublish = async () => {
    if (!currentUpload) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setPublishing(true);

    try {
      const res = await fetch(
        `/api/admin/intelligent-upload/${encodeURIComponent(currentUpload.id)}/publish`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            approvedTitle: title.trim(),
            approvedType,
            destinationRoute,
            subjectId: approvedSubject,
            classLevel: approvedClassLevel,
            chapterTitle: approvedChapter.trim(),
            editedQuestions,
            editedNotesBody,
            answerVisibilityMode,
            durationMinutes,
            versionStrategy,
            skipDuplicates,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Publishing failed.');

      setCurrentUpload(data.upload);
      setActiveStepIndex(9);
      const targets = data.publishedTargets || {};
      const detailParts: string[] = [];
      if (targets.testId) detailParts.push(`Online Test ID: ${targets.testId}`);
      if (targets.notesDocumentId) detailParts.push(`Branded Notes ID: ${targets.notesDocumentId}`);
      if (targets.questionIdsAdded?.length)
        detailParts.push(`${targets.questionIdsAdded.length} verified unique MCQs added to QBank`);
      setSuccessMsg(
        `${data.message}${detailParts.length ? ` (${detailParts.join(' · ')})` : ''} — Now live for students.`
      );
      loadHistory();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setPublishing(false);
    }
  };

  const handleReprocess = async (uploadId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/admin/intelligent-upload/${encodeURIComponent(uploadId)}/reprocess`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reprocess failed.');
      setSuccessMsg(`Reprocessed "${data.upload.title}" to version v${data.upload.version} without duplicating records.`);
      loadHistory();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reprocess failed.');
    }
  };

  const updateQuestionField = (
    idx: number,
    field: keyof MergedMcqPreviewItem,
    value: string
  ) => {
    setEditedQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== idx) return q;
        const updated = { ...q, [field]: value };
        if (field === 'explanation') {
          updated.explanationFound = Boolean(value.trim()) && !value.includes('EXPLANATION NOT FOUND');
        }
        return updated;
      })
    );
  };

  return (
    <div className="space-y-6 text-slate-900">
      {/* Top Banner & 10-Step Progress Indicator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0D47C9]">
              <Sparkles className="w-4 h-4" /> MTS Intelligent Admin Upload Center
            </div>
            <h2 className="text-xl font-extrabold text-[#071A3D] mt-0.5">
              Smart Document Ingestion, Verification &amp; Auto-Routing Engine
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Upload any PDF, Word (.docx), Excel (.xlsx), CSV, or Text document. Automatically classifies type, maps
              Subject/Class/Chapter, merges separate Answer Keys &amp; Explanations, checks duplicates, verifies Notes
              completeness, and requires Admin preview approval before publishing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => primaryFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D47C9] hover:bg-[#071A3D] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-xs transition"
            >
              <UploadCloud className="w-4 h-4" /> UPLOAD PDF
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800">
              <ShieldCheck className="w-4 h-4" /> Zero Auto-Publish · Admin Verified
            </span>
          </div>
        </div>

        {/* 8 Dedicated PDF Upload Quick-Mode Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
          {QUICK_PDF_MODES.map((mode) => {
            const active = selectedQuickMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setSelectedQuickMode(mode.id);
                  setApprovedType(mode.docType);
                  setDestinationRoute(mode.destination);
                  if (mode.target === 'answerKey') {
                    answerKeyFileInputRef.current?.click();
                  } else if (mode.target === 'explanation') {
                    explanationFileInputRef.current?.click();
                  } else {
                    primaryFileInputRef.current?.click();
                  }
                }}
                className={`rounded-xl px-2.5 py-2 text-[11px] font-bold border text-center transition ${
                  active
                    ? 'bg-[#071A3D] text-white border-[#071A3D] shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#0D47C9]/60 hover:bg-blue-50/50'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* 10-Step Pipeline Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-1.5 pt-1">
          {WORKFLOW_STEPS.map((stepLabel, idx) => {
            const done = idx < activeStepIndex;
            const current = idx === activeStepIndex;
            return (
              <div
                key={stepLabel}
                className={`rounded-lg px-2 py-1.5 text-[11px] font-bold text-center border transition-colors ${
                  done
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : current
                      ? 'bg-[#071A3D] border-[#071A3D] text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                {stepLabel}
              </div>
            );
          })}
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* STEP 1–2: SINGLE DRAG & DROP UPLOAD BAR + OPTIONAL KEY / EXPLANATION MERGERS */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const f = e.dataTransfer.files?.[0];
            if (f) readFileViaServer(f, 'primary');
          }}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            dragActive
              ? 'border-[#0D47C9] bg-blue-50'
              : 'border-slate-300 bg-slate-50 hover:border-[#0D47C9]/60'
          }`}
        >
          <UploadCloud className="w-10 h-10 mx-auto text-[#0D47C9]" />
          <h3 className="mt-2 text-base font-extrabold text-[#071A3D]">
            Drag &amp; Drop Any Academic Document Here
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Supports <strong>.pdf</strong>, <strong>.docx</strong>, <strong>.xlsx</strong>, <strong>.csv</strong>, and{' '}
            <strong>.txt</strong> (FLPs, Online Tests, Notes, Study Books, Question Banks, Past Papers, Answer Keys)
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#071A3D] hover:bg-[#0D47C9] px-5 py-2.5 text-xs font-bold text-white transition">
              <FileSpreadsheet className="w-4 h-4" />
              {extracting ? 'Extracting Document...' : 'UPLOAD PDF / Document'}
              <input
                ref={primaryFileInputRef}
                type="file"
                accept=".pdf,.docx,.xlsx,.csv,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) readFileViaServer(f, 'primary');
                }}
              />
            </label>
            {fileName && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">
                <FileText className="w-3.5 h-3.5 text-[#0D47C9]" />
                {fileName} ({Math.max(1, Math.round(fileSizeBytes / 1024))} KB · {fileType})
              </span>
            )}
          </div>
        </div>

        {/* Title & Raw Extracted Content */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1">Document / Publication Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., MDCAT Biology Ch 04 Gaseous Exchange Notes OR Official FLP #21"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#0D47C9] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Primary Extracted Content (Editable or Paste Direct Text / CSV)
            </label>
            <textarea
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Upload a file above OR paste MCQs, CSV rows, or Chapter Notes text here to run automatic classification, chapter mapping, key merging, and duplicate checking..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs font-mono text-slate-800 focus:border-[#0D47C9] focus:outline-none"
            />
          </div>

          {/* Optional Separate Answer Key Merger */}
          <div className="lg:col-span-1 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">Optional Separate Answer Key</label>
              <label className="cursor-pointer text-[11px] font-bold text-[#0D47C9] hover:underline">
                Upload File
                <input
                  ref={answerKeyFileInputRef}
                  type="file"
                  accept=".pdf,.docx,.xlsx,.csv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) readFileViaServer(f, 'answerKey');
                  }}
                />
              </label>
            </div>
            <textarea
              rows={3}
              value={separateAnswerKeyText}
              onChange={(e) => setSeparateAnswerKeyText(e.target.value)}
              placeholder="1. B, 2. A, 3. D..."
              className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-800"
            />
          </div>

          {/* Optional Separate Explanations Merger */}
          <div className="lg:col-span-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                Optional Separate Explanations File (Aligned by Question Number)
              </label>
              <label className="cursor-pointer text-[11px] font-bold text-[#0D47C9] hover:underline">
                Upload File
                <input
                  ref={explanationFileInputRef}
                  type="file"
                  accept=".pdf,.docx,.xlsx,.csv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) readFileViaServer(f, 'explanation');
                  }}
                />
              </label>
            </div>
            <textarea
              rows={3}
              value={separateExplanationText}
              onChange={(e) => setSeparateExplanationText(e.target.value)}
              placeholder="1. Explanation for Q1...&#10;2. Explanation for Q2..."
              className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-500">
            Zero fabrication guarantee: Missing answers or explanations are flagged honestly as{' '}
            <strong>EXPLANATION NOT FOUND</strong> and never invented.
          </div>
          <button
            type="button"
            disabled={analyzing || !rawText.trim()}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D47C9] hover:bg-[#071A3D] px-5 py-2.5 text-xs sm:text-sm font-bold text-white disabled:opacity-45 transition"
          >
            <FileCheck2 className="w-4 h-4" />
            {analyzing ? 'Analyzing Document...' : 'Run Intelligent Document Analysis'}
          </button>
        </div>
      </div>

      {/* STEP 3–9: DOCUMENT ANALYSIS REPORT & SIDE-BY-SIDE ADMIN VERIFICATION */}
      {analysisReport && currentUpload && (
        <div className="space-y-5">
          {/* Duplicate Document Alert (Section 18) */}
          {analysisReport.possibleDuplicateDocument.detected && (
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                <AlertTriangle className="w-5 h-5" />
                POSSIBLE DUPLICATE DOCUMENT DETECTED (SHA-256 Checksum Match)
              </div>
              <p className="text-xs text-amber-900">
                Matches previous upload <strong>{analysisReport.possibleDuplicateDocument.existingTitle}</strong> (v
                {analysisReport.possibleDuplicateDocument.existingVersion}). Choose how to handle versioning below
                before publishing:
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {(
                  [
                    { id: 'NEW_EDITION', label: 'Keep Both (New Edition)' },
                    { id: 'REPLACE_EXISTING', label: 'Replace Existing Version' },
                    { id: 'SEPARATE', label: 'Store as Separate Record' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVersionStrategy(opt.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                      versionStrategy === opt.id
                        ? 'bg-[#071A3D] text-white border-[#071A3D]'
                        : 'bg-white text-slate-800 border-amber-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Document Analysis Report Card (Section 15) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#071A3D]">
                  Document Analysis Report — {analysisReport.fileName}
                </h3>
                <p className="text-xs text-slate-500">
                  SHA-256: <code className="font-mono">{analysisReport.sha256Checksum.slice(0, 16)}...</code> · Est.{' '}
                  {analysisReport.estimatedPages} pages · Confidence: <strong>{analysisReport.detectedTypeConfidence}</strong>{' '}
                  ({analysisReport.detectedTypeScorePct}%)
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  analysisReport.status === 'READY_FOR_REVIEW'
                    ? 'bg-emerald-100 text-emerald-800'
                    : analysisReport.status === 'REQUIRES_MANUAL_VERIFICATION'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                }`}
              >
                {analysisReport.status.replace(/_/g, ' ')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500 text-[11px]">Detected Type</div>
                <div className="font-extrabold text-[#071A3D] mt-0.5">{analysisReport.detectedType}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500 text-[11px]">Detected MCQs</div>
                <div className="font-extrabold text-[#0D47C9] text-base font-mono-tabular">
                  {analysisReport.mcqCount} ({analysisReport.validMcqCount} valid)
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500 text-[11px]">Answers / Expl.</div>
                <div className="font-extrabold text-emerald-700 font-mono-tabular">
                  {analysisReport.answerCount} / {analysisReport.explanationCount}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500 text-[11px]">Missing Ans / Expl</div>
                <div className="font-extrabold text-amber-700 font-mono-tabular">
                  {analysisReport.missingAnswerCount} / {analysisReport.missingExplanationCount}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500 text-[11px]">Duplicate MCQs</div>
                <div className="font-extrabold text-rose-700 font-mono-tabular">
                  {analysisReport.duplicateMcqCount} ({analysisReport.exactDuplicateMcqCount} exact)
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500 text-[11px]">Mapping Status</div>
                <div
                  className={`font-extrabold mt-0.5 ${
                    analysisReport.mappingStatus === 'AUTO_MAPPED' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {analysisReport.mappingStatus === 'AUTO_MAPPED' ? 'AUTO MAPPED' : 'REVIEW NEEDED'}
                </div>
              </div>
            </div>

            {analysisReport.extractionWarnings.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-1 text-xs text-amber-950">
                <div className="font-bold">Extraction &amp; Verification Advisories:</div>
                {analysisReport.extractionWarnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            {/* FLP & Answer Key Alignment Report */}
            {(analysisReport.mcqCount > 0 ||
              analysisReport.detectedType === 'FLP' ||
              analysisReport.detectedType === 'ANSWER_KEY') && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-[#071A3D] flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-emerald-700" /> FLP &amp; Answer Key Alignment Report (Q# → Key Merge)
                  </div>
                  <span className="rounded-md bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800 font-mono-tabular">
                    {analysisReport.mcqCount > 0
                      ? `${Math.round((analysisReport.answerCount / Math.max(1, analysisReport.mcqCount)) * 100)}% Key Aligned (${analysisReport.answerCount}/${analysisReport.mcqCount})`
                      : 'Answer Key Standalone'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] text-slate-700">
                  <div className="rounded-lg bg-white border border-emerald-100 px-2.5 py-1.5">
                    Valid Publishable: <strong className="font-mono-tabular text-emerald-800">{analysisReport.validMcqCount}</strong>
                  </div>
                  <div className="rounded-lg bg-white border border-emerald-100 px-2.5 py-1.5">
                    Missing Keys: <strong className="font-mono-tabular text-amber-700">{analysisReport.missingAnswerCount}</strong>
                  </div>
                  <div className="rounded-lg bg-white border border-emerald-100 px-2.5 py-1.5">
                    Missing Expl.: <strong className="font-mono-tabular text-amber-700">{analysisReport.missingExplanationCount}</strong>
                  </div>
                  <div className="rounded-lg bg-white border border-emerald-100 px-2.5 py-1.5">
                    Exact Duplicates: <strong className="font-mono-tabular text-rose-700">{analysisReport.exactDuplicateMcqCount}</strong>
                  </div>
                  <div className="rounded-lg bg-white border border-emerald-100 px-2.5 py-1.5">
                    Near Duplicates: <strong className="font-mono-tabular text-amber-700">{Math.max(0, analysisReport.duplicateMcqCount - analysisReport.exactDuplicateMcqCount)}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Notes Source Completeness Inventory (Section 23–24) */}
            {analysisReport.notesInventory && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-[#071A3D] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#0D47C9]" /> Notes Source Completeness Inventory
                  </div>
                  <span className="rounded-md bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                    {analysisReport.notesInventory.coveragePct}% Source Coverage (
                    {analysisReport.notesInventory.capturedSectionsCount}/
                    {analysisReport.notesInventory.sourceSectionsCount} Sections)
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 text-slate-700">
                  <span>Academic Points: <strong>{analysisReport.notesInventory.distinctAcademicPoints}</strong></span>
                  <span>Definitions: <strong>{analysisReport.notesInventory.definitionsDetected}</strong></span>
                  <span>Tables: <strong>{analysisReport.notesInventory.tablesDetected}</strong></span>
                  <span>Diagram Cues: <strong>{analysisReport.notesInventory.diagramsDetected}</strong></span>
                  <span>Exam Traps: <strong>{analysisReport.notesInventory.examTrapsDetected}</strong></span>
                </div>
              </div>
            )}

            {/* Admin Routing & Override Controls */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Approved Document Type</label>
                <select
                  value={approvedType}
                  onChange={(e) => setApprovedType(e.target.value as IntelligentDocumentType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                >
                  {DOC_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Auto-Publish Destination</label>
                <select
                  value={destinationRoute}
                  onChange={(e) =>
                    setDestinationRoute(e.target.value as IntelligentUploadRecord['destinationRoute'])
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                >
                  {DESTINATIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject &amp; Class</label>
                <div className="flex gap-1.5">
                  <select
                    value={approvedSubject}
                    onChange={(e) => setApprovedSubject(e.target.value as SubjectId | 'mixed')}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="biology">Biology</option>
                    <option value="chemistry">Chemistry</option>
                    <option value="physics">Physics</option>
                    <option value="english">English</option>
                    <option value="logical-reasoning">Logical Reasoning</option>
                    <option value="mixed">Mixed (All)</option>
                  </select>
                  <select
                    value={approvedClassLevel}
                    onChange={(e) =>
                      setApprovedClassLevel(e.target.value as 'Class 11' | 'Class 12' | 'Combined')
                    }
                    className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="Class 11">Class 11</option>
                    <option value="Class 12">Class 12</option>
                    <option value="Combined">Combined</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Mapped Chapter {approvedChapter === 'MAPPING REQUIRES REVIEW' && '(Required!)'}
                </label>
                <input
                  type="text"
                  value={approvedChapter}
                  onChange={(e) => setApprovedChapter(e.target.value)}
                  className={`w-full rounded-lg border px-2.5 py-2 text-xs font-semibold text-slate-900 ${
                    approvedChapter === 'MAPPING REQUIRES REVIEW'
                      ? 'border-amber-500 bg-amber-50'
                      : 'border-slate-300 bg-white'
                  }`}
                />
              </div>
            </div>

            {destinationRoute !== 'STUDENT_NOTES' && (
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                  <span>Answer Visibility:</span>
                  <select
                    value={answerVisibilityMode}
                    onChange={(e) => setAnswerVisibilityMode(e.target.value as AnswerVisibilityMode)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="END_OF_TEST">End of Test (Exam Protected)</option>
                    <option value="IMMEDIATE">Immediate Review</option>
                  </select>
                </label>
                <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                  <span>Duration (min):</span>
                  <input
                    type="number"
                    min={10}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono-tabular"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Skip Exact Duplicate MCQs Automatically
                </label>
              </div>
            )}
          </div>

          {/* SIDE-BY-SIDE SOURCE VS EDITABLE EXTRACTED DATA PREVIEW (Section 25) */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Left: Original Source Text */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 pb-2 border-b border-slate-100">
                Original Source Content ({fileName || 'Uploaded Source'})
              </div>
              <pre className="mt-3 flex-1 max-h-[460px] overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-mono text-slate-800">
                {rawText}
              </pre>
            </div>

            {/* Right: Structured Editable Preview */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#0D47C9]">
                  {destinationRoute === 'STUDENT_NOTES'
                    ? 'Editable Branded Notes Body (Desktop + Mobile + A4 PDF)'
                    : `Editable Extracted MCQs (${editedQuestions.length} detected)`}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">Inline Verification Enabled</span>
              </div>

              {destinationRoute === 'STUDENT_NOTES' ? (
                <textarea
                  rows={18}
                  value={editedNotesBody}
                  onChange={(e) => setEditedNotesBody(e.target.value)}
                  className="mt-3 flex-1 rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-900"
                />
              ) : (
                <div className="mt-3 max-h-[460px] overflow-y-auto space-y-3 pr-1">
                  {editedQuestions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                      No structured MCQs were extracted. Switch Destination to <strong>Student Notes</strong> if this is
                      narrative study material, or verify the source format.
                    </div>
                  ) : (
                    editedQuestions.slice(0, 60).map((q, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl border p-3 space-y-2 text-xs ${
                          q.duplicateStatus === 'EXACT_DUPLICATE'
                            ? 'border-rose-300 bg-rose-50/50'
                            : q.validationStatus === 'VALID'
                              ? 'border-slate-200 bg-slate-50/60'
                              : 'border-amber-300 bg-amber-50/50'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#071A3D] font-mono-tabular">Q#{q.questionNumber}</span>
                            <span className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-semibold text-[#0D47C9]">
                              Source: {analysisReport.fileName}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                              SHA:{analysisReport.sha256Checksum.slice(0, 8)}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                q.validationStatus === 'VALID'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {q.validationStatus}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                q.duplicateStatus === 'UNIQUE'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {q.duplicateStatus}
                            </span>
                            {!q.explanationFound && (
                              <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                EXPLANATION NOT FOUND
                              </span>
                            )}
                          </div>
                        </div>

                        <input
                          type="text"
                          value={q.questionText}
                          onChange={(e) => updateQuestionField(idx, 'questionText', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          {(['optionA', 'optionB', 'optionC', 'optionD'] as const).map((optKey, oi) => (
                            <input
                              key={optKey}
                              type="text"
                              value={q[optKey]}
                              onChange={(e) => updateQuestionField(idx, optKey, e.target.value)}
                              placeholder={`Option ${['A', 'B', 'C', 'D'][oi]}`}
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-800"
                            />
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-1 font-bold text-slate-700">
                            <span>Key:</span>
                            <select
                              value={q.correctOption || ''}
                              onChange={(e) => updateQuestionField(idx, 'correctOption', e.target.value)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold"
                            >
                              <option value="">Missing</option>
                              <option value="A">A</option>
                              <option value="B">B</option>
                              <option value="C">C</option>
                              <option value="D">D</option>
                            </select>
                          </label>
                          <input
                            type="text"
                            value={q.explanation}
                            onChange={(e) => updateQuestionField(idx, 'explanation', e.target.value)}
                            placeholder="Verified explanation..."
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] text-slate-800"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Final Approve & Publish Bar */}
              <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[11px] text-slate-600">
                  Target: <strong>{DESTINATIONS.find((d) => d.value === destinationRoute)?.label}</strong>
                </div>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={handlePublish}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-xs sm:text-sm font-bold text-white disabled:opacity-45 transition"
                >
                  <Rocket className="w-4 h-4" />
                  {publishing ? 'Publishing to Student Portal...' : 'Approve & Auto-Publish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN UPLOAD HISTORY & REPROCESS (Section 29) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#071A3D] flex items-center gap-2">
            <History className="w-4 h-4 text-[#0D47C9]" /> Intelligent Upload History &amp; Version Control (
            {history.length})
          </h3>
          <button
            type="button"
            onClick={loadHistory}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0D47C9] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {loadingHistory ? (
          <div className="text-xs text-slate-500 py-4">Loading upload history...</div>
        ) : history.length === 0 ? (
          <div className="text-xs text-slate-500 py-4">
            No documents have been analyzed through the Intelligent Upload Center yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Title &amp; File</th>
                  <th className="px-3 py-2.5">Type / Route</th>
                  <th className="px-3 py-2.5">Chapter</th>
                  <th className="px-3 py-2.5">Version</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-[#071A3D]">{item.title}</div>
                      <div className="text-[11px] text-slate-500">{item.fileName}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-800">{item.approvedType || item.detectedType}</div>
                      <div className="text-[11px] text-[#0D47C9]">{item.destinationRoute}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{item.chapterTitle}</td>
                    <td className="px-3 py-2.5 font-mono-tabular font-bold">v{item.version}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.workflowStatus === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.workflowStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleReprocess(item.id)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                      >
                        Reprocess
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
