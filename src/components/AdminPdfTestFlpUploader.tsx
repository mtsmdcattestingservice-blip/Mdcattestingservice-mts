import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AnswerVisibilityMode,
  IntelligentUploadRecord,
  ManagedOnlineTest,
  MergedMcqPreviewItem,
  SubjectId,
} from '../types/mts';

export const OFFICIAL_MTS_TEST_GOOGLE_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSePwAjVWOR5BYwvpcx9TWHym3G5DN8ke-IsIowK97c_pbUIvA/viewform?usp=publish-editor';

type UploadTestDestination =
  | 'ONLINE_FLP'
  | 'ONLINE_STANDARD_TEST'
  | 'ONLINE_CHAPTER_TEST'
  | 'ONLINE_SUBJECT_TEST';

interface AdminPdfTestFlpUploaderProps {
  onPublished?: () => void;
}

const DESTINATION_PRESETS: Array<{
  id: UploadTestDestination;
  label: string;
  shortDesc: string;
  defaultDuration: number;
  defaultSubject: SubjectId | 'mixed';
  docType: 'FLP_TEST' | 'MOCK_TEST' | 'CHAPTER_TEST' | 'SUBJECT_TEST';
}> = [
  {
    id: 'ONLINE_FLP',
    label: 'Full-Length Paper (FLP) PDF',
    shortDesc: '180–200 MCQ Full PM&DC Paper',
    defaultDuration: 210,
    defaultSubject: 'mixed',
    docType: 'FLP_TEST',
  },
  {
    id: 'ONLINE_STANDARD_TEST',
    label: 'Mock / Standard Test PDF',
    shortDesc: 'Timed Online Assessment',
    defaultDuration: 45,
    defaultSubject: 'mixed',
    docType: 'MOCK_TEST',
  },
  {
    id: 'ONLINE_CHAPTER_TEST',
    label: 'Chapter Test PDF',
    shortDesc: 'Single Chapter Practice Exam',
    defaultDuration: 30,
    defaultSubject: 'biology',
    docType: 'CHAPTER_TEST',
  },
  {
    id: 'ONLINE_SUBJECT_TEST',
    label: 'Subject Test PDF',
    shortDesc: 'Full Subject Grand Test',
    defaultDuration: 60,
    defaultSubject: 'biology',
    docType: 'SUBJECT_TEST',
  },
];

async function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const AdminPdfTestFlpUploader: React.FC<AdminPdfTestFlpUploaderProps> = ({ onPublished }) => {
  const [destination, setDestination] = useState<UploadTestDestination>('ONLINE_FLP');
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<SubjectId | 'mixed'>('mixed');
  const [chapterTitle, setChapterTitle] = useState('Full PM&DC MDCAT Syllabus');
  const [durationMinutes, setDurationMinutes] = useState<number>(210);
  const [answerVisibilityMode, setAnswerVisibilityMode] = useState<AnswerVisibilityMode>('END_OF_TEST');
  const [googleFormUrl, setGoogleFormUrl] = useState<string>(OFFICIAL_MTS_TEST_GOOGLE_FORM_URL);
  const [showEmbeddedForm, setShowEmbeddedForm] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [primaryFileName, setPrimaryFileName] = useState('');
  const [primaryText, setPrimaryText] = useState('');
  const [answerKeyFileName, setAnswerKeyFileName] = useState('');
  const [answerKeyText, setAnswerKeyText] = useState('');
  const [explanationFileName, setExplanationFileName] = useState('');
  const [explanationText, setExplanationText] = useState('');
  const [showRawPaste, setShowRawPaste] = useState(false);

  const [extractingSlot, setExtractingSlot] = useState<'primary' | 'key' | 'exp' | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [analyzedUpload, setAnalyzedUpload] = useState<IntelligentUploadRecord | null>(null);
  const [editableQuestions, setEditableQuestions] = useState<MergedMcqPreviewItem[]>([]);
  const [publishedTests, setPublishedTests] = useState<ManagedOnlineTest[]>([]);
  const [loadingTests, setLoadingTests] = useState(false);

  const loadPublishedTests = useCallback(async () => {
    setLoadingTests(true);
    try {
      const res = await fetch('/api/tests');
      if (res.ok) {
        const data = await res.json();
        setPublishedTests(Array.isArray(data.tests) ? data.tests : []);
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingTests(false);
    }
  }, []);

  useEffect(() => {
    loadPublishedTests();
  }, [loadPublishedTests]);

  const handleSelectDestination = (nextDest: UploadTestDestination) => {
    setDestination(nextDest);
    const preset = DESTINATION_PRESETS.find((p) => p.id === nextDest);
    if (preset) {
      setDurationMinutes(preset.defaultDuration);
      setSubjectId(preset.defaultSubject);
      if (nextDest === 'ONLINE_FLP') {
        setChapterTitle('Full PM&DC MDCAT Syllabus');
      }
    }
  };

  const handleCopyFormLink = async () => {
    try {
      await navigator.clipboard.writeText(googleFormUrl || OFFICIAL_MTS_TEST_GOOGLE_FORM_URL);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleFileUpload = async (file: File, slot: 'primary' | 'key' | 'exp') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setExtractingSlot(slot);
    try {
      const base64Content = await readFileAsBase64(file);
      const res = await fetch('/api/admin/intelligent-upload/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, base64Content }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to extract text from ${file.name}`);
      }
      const extracted = String(data.extractedText || '');
      if (slot === 'primary') {
        setPrimaryFileName(file.name);
        setPrimaryText(extracted);
        if (!title.trim()) {
          setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
        }
      } else if (slot === 'key') {
        setAnswerKeyFileName(file.name);
        setAnswerKeyText(extracted);
      } else {
        setExplanationFileName(file.name);
        setExplanationText(extracted);
      }
      setSuccessMsg(
        `Extracted ${extracted.length.toLocaleString()} characters from ${file.name} (${data.fileType || 'PDF'}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF extraction failed.');
    } finally {
      setExtractingSlot(null);
    }
  };

  const handleAnalyzePdf = async () => {
    if (!primaryText.trim()) {
      setErrorMsg('Please upload a Test or FLP PDF file (or paste MCQ text) first.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setAnalyzing(true);
    try {
      const preset = DESTINATION_PRESETS.find((p) => p.id === destination);
      const ext = (primaryFileName.split('.').pop() || 'PDF').toUpperCase();
      const res = await fetch('/api/admin/intelligent-upload/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || primaryFileName.replace(/\.[^.]+$/, '') || 'MTS Online Test',
          fileName: primaryFileName || `${title.trim() || 'MTS_Test'}.pdf`,
          fileType: ext,
          rawText: primaryText,
          separateAnswerKeyText: answerKeyText,
          separateExplanationText: explanationText,
          manualTypeOverride: preset?.docType || 'FLP_TEST',
          manualSubjectOverride: subjectId,
          manualChapterOverride: chapterTitle.trim() || 'Full PM&DC MDCAT Syllabus',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not analyze uploaded test PDF.');
      }
      const upload: IntelligentUploadRecord = data.upload;
      setAnalyzedUpload(upload);
      setEditableQuestions(upload.analysisReport?.extractedQuestions || []);
      setSuccessMsg(
        `Verified ${upload.analysisReport?.mcqCount || 0} MCQs (${upload.analysisReport?.validMcqCount || 0} complete with A–D options & answer keys). Review below and click Publish Live.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePublishTest = async () => {
    if (!analyzedUpload) return;
    const validQs = editableQuestions.filter(
      (q) => q.questionText.trim() && q.optionA.trim() && q.optionB.trim() && q.optionC.trim() && q.optionD.trim() && q.correctOption
    );
    if (validQs.length === 0) {
      setErrorMsg('At least 1 complete MCQ with options A–D and a verified correct option is required before publishing.');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setPublishing(true);
    try {
      const preset = DESTINATION_PRESETS.find((p) => p.id === destination);
      const res = await fetch(`/api/admin/intelligent-upload/${encodeURIComponent(analyzedUpload.id)}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvedTitle: title.trim() || analyzedUpload.title,
          approvedType: preset?.docType || 'FLP_TEST',
          destinationRoute: destination,
          subjectId,
          chapterTitle: chapterTitle.trim() || 'Full PM&DC MDCAT Syllabus',
          editedQuestions: editableQuestions,
          answerVisibilityMode,
          durationMinutes: Math.max(10, Number(durationMinutes) || 30),
          googleFormUrl: googleFormUrl.trim() || OFFICIAL_MTS_TEST_GOOGLE_FORM_URL,
          skipDuplicates: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Publish failed.');
      }
      setSuccessMsg(
        `Published "${title.trim() || analyzedUpload.title}" live to the Student Online Test Centre with ${validQs.length} MCQs and Official MTS Google Form link!`
      );
      setAnalyzedUpload(null);
      setEditableQuestions([]);
      setPrimaryFileName('');
      setPrimaryText('');
      setAnswerKeyFileName('');
      setAnswerKeyText('');
      setExplanationFileName('');
      setExplanationText('');
      setTitle('');
      await loadPublishedTests();
      onPublished?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not publish test.');
    } finally {
      setPublishing(false);
    }
  };

  const updateQuestionField = (idx: number, patch: Partial<MergedMcqPreviewItem>) => {
    setEditableQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const removeQuestionAt = (idx: number) => {
    setEditableQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const validEditableCount = editableQuestions.filter(
    (q) => q.questionText.trim() && q.optionA.trim() && q.optionB.trim() && q.optionC.trim() && q.optionD.trim() && q.correctOption
  ).length;

  return (
    <div className="space-y-6 text-slate-900">
      {/* HEADER + OFFICIAL GOOGLE FORM PORTAL CARD */}
      <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-[#071A3D] via-[#0B2A63] to-[#0D47C9] p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-lg bg-amber-400/20 border border-amber-300/40 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200">
              <Upload className="h-3.5 w-3.5" />
              Dedicated PDF Tests &amp; FLPs Publishing Portal
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Upload PDF Tests &amp; Full-Length Papers (FLPs)
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              Upload any Test PDF or 180-MCQ FLP PDF (plus optional separate Answer Key &amp; Explanations PDFs), verify
              every MCQ, and publish straight to the Student Online Test Hub with the Official MTS Google Form attached.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={googleFormUrl || OFFICIAL_MTS_TEST_GOOGLE_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-[#071A3D] hover:bg-amber-300 transition shadow-sm"
            >
              <ExternalLink className="h-4 w-4" />
              Open Official MTS Google Form
            </a>
            <button
              type="button"
              onClick={handleCopyFormLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? 'Link Copied' : 'Copy Form Link'}
            </button>
            <button
              type="button"
              onClick={() => setShowEmbeddedForm((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
            >
              {showEmbeddedForm ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showEmbeddedForm ? 'Hide Form Preview' : 'Open Form Inside Portal'}
            </button>
          </div>
        </div>

        {/* Exact Official Google Form URL Strip */}
        <div className="mt-4 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0 flex-1">
            <span className="font-bold text-amber-200 mr-2">Official MTS Test &amp; FLP Google Form:</span>
            <a
              href={OFFICIAL_MTS_TEST_GOOGLE_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] text-blue-100 underline break-all hover:text-white"
            >
              {OFFICIAL_MTS_TEST_GOOGLE_FORM_URL}
            </a>
          </div>
          <span className="rounded bg-emerald-500/25 border border-emerald-300/40 px-2 py-0.5 text-[10px] font-bold text-emerald-200 shrink-0">
            Auto-Linked to Every Uploaded Test &amp; FLP
          </span>
        </div>

        {showEmbeddedForm && (
          <div className="mt-4 overflow-hidden rounded-xl border border-white/25 bg-white">
            <iframe
              src={googleFormUrl || OFFICIAL_MTS_TEST_GOOGLE_FORM_URL}
              title="Official MTS Test & FLP Google Form"
              className="h-[540px] w-full"
            />
          </div>
        )}
      </div>

      {/* STATUS ALERTS */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* STEP 1: CHOOSE TEST / FLP TYPE & UPLOAD PDFs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-[#071A3D]">
              Step 1 — Select Test / FLP Type &amp; Upload PDF Files
            </h2>
            <p className="text-xs text-slate-500">
              Supports PDF, DOCX, CSV, XLSX, and TXT question papers with optional separate Answer Key and Explanations PDFs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRawPaste((s) => !s)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            {showRawPaste ? 'Hide Raw Text Editor' : 'Or Paste MCQs Manually'}
          </button>
        </div>

        {/* 4 Test / FLP Mode Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DESTINATION_PRESETS.map((preset) => {
            const active = destination === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectDestination(preset.id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#0D47C9] bg-blue-50 ring-2 ring-[#0D47C9]/20'
                    : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#071A3D]">{preset.label}</span>
                  {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D47C9]" />}
                </div>
                <div className="mt-1 text-[11px] text-slate-600">{preset.shortDesc}</div>
                <div className="mt-1.5 text-[10px] font-bold text-[#0D47C9]">
                  Default Timer: {preset.defaultDuration} min
                </div>
              </button>
            );
          })}
        </div>

        {/* 3 PDF Upload Drop Zones */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Primary Test / FLP PDF */}
          <label className="flex cursor-pointer flex-col justify-between rounded-xl border-2 border-dashed border-[#0D47C9]/50 bg-blue-50/40 p-4 hover:bg-blue-50 transition">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#071A3D]">
                <FileText className="h-4 w-4 text-[#0D47C9]" />
                1. Test / FLP Question Paper PDF *
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Upload the main Test or Full-Length Paper PDF (.pdf, .docx, .csv, .txt).
              </p>
            </div>
            <div className="mt-3">
              <input
                type="file"
                accept=".pdf,.docx,.xlsx,.csv,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f, 'primary');
                }}
              />
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#071A3D] px-3 py-1.5 text-xs font-bold text-white">
                {extractingSlot === 'primary' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Extracting PDF...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" /> {primaryFileName ? 'Replace PDF' : 'Choose Test / FLP PDF'}
                  </>
                )}
              </div>
              {primaryFileName && (
                <div className="mt-2 truncate text-[11px] font-semibold text-emerald-700">
                  Loaded: {primaryFileName} ({primaryText.length.toLocaleString()} chars)
                </div>
              )}
            </div>
          </label>

          {/* Optional Separate Answer Key PDF */}
          <label className="flex cursor-pointer flex-col justify-between rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-4 hover:border-emerald-400 hover:bg-emerald-50/30 transition">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#071A3D]">
                <ClipboardCheck className="h-4 w-4 text-emerald-600" />
                2. Answer Key PDF (Optional)
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Attach a separate answer key sheet if answers are not inside the main PDF.
              </p>
            </div>
            <div className="mt-3">
              <input
                type="file"
                accept=".pdf,.docx,.xlsx,.csv,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f, 'key');
                }}
              />
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800">
                {extractingSlot === 'key' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Extracting...
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="h-3.5 w-3.5" /> {answerKeyFileName ? 'Replace Key' : 'Upload Answer Key'}
                  </>
                )}
              </div>
              {answerKeyFileName && (
                <div className="mt-2 truncate text-[11px] font-semibold text-emerald-700">
                  Loaded: {answerKeyFileName}
                </div>
              )}
            </div>
          </label>

          {/* Optional Separate Explanations PDF */}
          <label className="flex cursor-pointer flex-col justify-between rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-4 hover:border-amber-400 hover:bg-amber-50/30 transition">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#071A3D]">
                <Award className="h-4 w-4 text-amber-600" />
                3. Explanations PDF (Optional)
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Attach a solutions/explanations PDF to auto-align Q1→Q200 explanations.
              </p>
            </div>
            <div className="mt-3">
              <input
                type="file"
                accept=".pdf,.docx,.xlsx,.csv,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f, 'exp');
                }}
              />
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800">
                {extractingSlot === 'exp' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Extracting...
                  </>
                ) : (
                  <>
                    <FileText className="h-3.5 w-3.5" /> {explanationFileName ? 'Replace File' : 'Upload Explanations'}
                  </>
                )}
              </div>
              {explanationFileName && (
                <div className="mt-2 truncate text-[11px] font-semibold text-emerald-700">
                  Loaded: {explanationFileName}
                </div>
              )}
            </div>
          </label>
        </div>

        {/* Optional Raw Text Paste Area */}
        {showRawPaste && (
          <div className="grid gap-3 md:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Test / FLP Questions Text (Q1. ... A) ... B) ... C) ... D) ... Answer: B)
              </label>
              <textarea
                rows={6}
                value={primaryText}
                onChange={(e) => setPrimaryText(e.target.value)}
                placeholder="1. Which enzyme functions optimally at pH 2.0?&#10;A. Pepsin&#10;B. Trypsin&#10;C. Amylase&#10;D. Lipase&#10;Answer: A"
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Separate Answer Key Text (Optional: 1. A  2. C  3. D...)
              </label>
              <textarea
                rows={6}
                value={answerKeyText}
                onChange={(e) => setAnswerKeyText(e.target.value)}
                placeholder="1. A&#10;2. B&#10;3. C"
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-800"
              />
            </div>
          </div>
        )}

        {/* Test & FLP Metadata Fields */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Test / FLP Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., MTS Official FLP #21 — PM&DC 2026"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value as SubjectId | 'mixed')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="mixed">All Subjects (PM&amp;DC Full Paper)</option>
              <option value="biology">Biology</option>
              <option value="chemistry">Chemistry</option>
              <option value="physics">Physics</option>
              <option value="english">English</option>
              <option value="logical-reasoning">Logical Reasoning</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Chapter / Syllabus Scope</label>
            <input
              type="text"
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              placeholder="e.g., Enzymes or Full PM&DC Syllabus"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Exam Duration (Minutes)</label>
            <input
              type="number"
              min={10}
              max={300}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Answer Key Visibility</label>
            <select
              value={answerVisibilityMode}
              onChange={(e) => setAnswerVisibilityMode(e.target.value as AnswerVisibilityMode)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="END_OF_TEST">End of Test (Exam Protected)</option>
              <option value="IMMEDIATE">Immediate Answer (Practice Mode)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Attached Official Google Form URL</label>
            <input
              type="url"
              value={googleFormUrl}
              onChange={(e) => setGoogleFormUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-blue-50/50 px-3 py-2 text-xs font-mono text-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={analyzing || !primaryText.trim()}
            onClick={handleAnalyzePdf}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D47C9] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#071A3D] disabled:opacity-50 transition"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />}
            {analyzing ? 'Extracting & Verifying MCQs...' : 'Extract & Verify Test / FLP MCQs'}
          </button>
        </div>
      </div>

      {/* STEP 2: REVIEW EXTRACTED MCQs & PUBLISH LIVE */}
      {analyzedUpload && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-[#071A3D]">
                Step 2 — Verify Extracted MCQs ({validEditableCount} Ready / {editableQuestions.length} Total)
              </h2>
              <p className="text-xs text-slate-500">
                Inspect questions, options A–D, answer keys, and explanations before publishing live to Student Online Test Hub.
              </p>
            </div>
            <button
              type="button"
              disabled={publishing || validEditableCount === 0}
              onClick={handlePublishTest}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm"
            >
              {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {publishing ? 'Publishing Live...' : `Publish Live (${validEditableCount} MCQs)`}
            </button>
          </div>

          <div className="max-h-[460px] overflow-y-auto space-y-3 pr-1">
            {editableQuestions.map((q, idx) => (
              <div key={`${q.questionNumber}_${idx}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#071A3D] px-2 py-0.5 font-mono text-xs font-bold text-white">
                    Q{q.questionNumber || idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700">Correct Key:</label>
                    <select
                      value={q.correctOption || ''}
                      onChange={(e) =>
                        updateQuestionField(idx, {
                          correctOption: (e.target.value || undefined) as 'A' | 'B' | 'C' | 'D' | undefined,
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-[#071A3D]"
                    >
                      <option value="">Select</option>
                      <option value="A">Option A</option>
                      <option value="B">Option B</option>
                      <option value="C">Option C</option>
                      <option value="D">Option D</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeQuestionAt(idx)}
                      className="rounded-lg border border-rose-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
                      title="Remove question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={q.questionText}
                  onChange={(e) => updateQuestionField(idx, { questionText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                />

                <div className="grid gap-2 sm:grid-cols-2">
                  {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                    const key = `option${opt}` as 'optionA' | 'optionB' | 'optionC' | 'optionD';
                    return (
                      <div key={opt} className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-500 w-4">{opt}.</span>
                        <input
                          type="text"
                          value={q[key]}
                          onChange={(e) => updateQuestionField(idx, { [key]: e.target.value })}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                        />
                      </div>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={q.explanation || ''}
                  onChange={(e) => updateQuestionField(idx, { explanation: e.target.value })}
                  placeholder="Explanation (optional)"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LIVE PUBLISHED TESTS & FLPs REGISTRY (WITH DIRECT GOOGLE FORM LINKS) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#071A3D]">
              Published Online Tests &amp; FLPs ({publishedTests.length})
            </h2>
            <p className="text-xs text-slate-500">
              Every uploaded PDF Test &amp; FLP is live in the Student Online Test Hub and linked to the Official MTS Google Form.
            </p>
          </div>
          <button
            type="button"
            onClick={loadPublishedTests}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#071A3D] hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingTests ? 'animate-spin' : ''}`} />
            Refresh List
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-[#071A3D] text-white">
              <tr>
                <th className="px-3.5 py-2.5 font-bold">Code</th>
                <th className="px-3.5 py-2.5 font-bold">Test / FLP Title</th>
                <th className="px-3.5 py-2.5 font-bold">Type</th>
                <th className="px-3.5 py-2.5 font-bold">MCQs · Timer</th>
                <th className="px-3.5 py-2.5 font-bold">Status</th>
                <th className="px-3.5 py-2.5 font-bold">Official Google Form</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {publishedTests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    No custom PDF tests uploaded yet. Upload your first Test or FLP PDF above.
                  </td>
                </tr>
              ) : (
                publishedTests.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5 font-mono font-bold text-[#0D47C9] whitespace-nowrap">
                      {t.testCode}
                    </td>
                    <td className="px-3.5 py-2.5 font-bold text-[#071A3D]">{t.title}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-[#0D47C9]">
                        {t.category.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {t.totalQuestions} Q · {t.durationMinutes} min
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                        {t.publicationStatus}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <a
                        href={t.googleFormUrl || OFFICIAL_MTS_TEST_GOOGLE_FORM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 font-bold text-amber-950 hover:bg-amber-200 transition"
                      >
                        Open Form <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
