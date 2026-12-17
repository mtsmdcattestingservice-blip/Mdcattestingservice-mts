import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Box,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderUp,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminUploadCategory,
  AdminUploadCentreRecord,
  AnswerVisibilityMode,
  ChapterCoverageRow,
  ExamIntegrityIncident,
  ManagedTestAttempt,
  ManagedTestCategory,
  ManualTestQuestionInput,
  NoteActivityEvent,
  StudentAccount,
  StudentActivityRecord,
  SubjectId,
  VisitorAnalyticsSummary,
  WebsiteCmsConfig,
} from '../types/mts';
import { OFFICIAL_MTS_LOGO_PATH, OFFICIAL_WHATSAPP_NUMBER } from './NotesReaderModal';
import { IntelligentUploadCenter } from './IntelligentUploadCenter';
import { AdminAnatomyCms } from './AdminAnatomyCms';
import { AdminPdfTestFlpUploader } from './AdminPdfTestFlpUploader';

interface CommandCentrePayload {
  kpis: {
    totalRegisteredStudents: number;
    activeStudents: number;
    pendingStudentApplications: number;
    approvedStudents: number;
    suspendedStudents: number;
    totalWebsiteVisitors: number;
    uniqueVisitors: number;
    visitorsToday: number;
    visitorsThisMonth: number;
    totalTestsAttempted: number;
    totalCompletedTests: number;
    totalNotesDownloads: number;
    totalFlpAttempts: number;
    totalMcqs: number;
    totalPublishedNotes: number;
    totalUploadedQuestionPapers: number;
    newRegistrations: number;
  };
  visitorSummary: VisitorAnalyticsSummary;
  notesActivityCount: number;
  openIntegrityLocks: number;
  totalIntegrityIncidents: number;
}

interface CoveragePayload {
  targetPerChapter: number;
  totalChapters: number;
  chaptersMeetingTarget: number;
  totalVerifiedQuestions: number;
  totalDraftQuestions: number;
  rows: ChapterCoverageRow[];
}

interface StudentProfileResponse {
  student: StudentAccount;
  applications: Array<{ id: string; status: string; submittedAt: string; planName: string }>;
  flpHistory: Array<{ id: string; flpTitle: string; percentage: number; submittedAt: string }>;
  managedAttempts: ManagedTestAttempt[];
  noteActivity: NoteActivityEvent[];
  integrityEvents: ExamIntegrityIncident[];
  timeline: StudentActivityRecord[];
}

export const StudentActivityProfileModal: React.FC<{
  studentId: string;
  onClose: () => void;
}> = ({ studentId, onClose }) => {
  const [profile, setProfile] = useState<StudentProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');

  const [loadNonce, setLoadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/admin/students/${encodeURIComponent(studentId)}/profile`, {
      credentials: 'same-origin',
    })
      .then(async (res) => {
        let payload: any = null;
        try {
          payload = await res.json();
        } catch {
          payload = null;
        }
        if (!res.ok) {
          if (res.status === 401) {
            throw new Error('Your administrator session has expired. Please sign in again to inspect student profiles.');
          }
          if (res.status === 403) {
            throw new Error('Access denied: Administrator privileges are required to view student activity profiles.');
          }
          if (res.status === 404) {
            throw new Error(payload?.error || `Student record "${studentId}" was not found in the MTS database.`);
          }
          throw new Error(payload?.error || `Unable to load student profile (HTTP ${res.status}).`);
        }
        return payload as StudentProfileResponse;
      })
      .then((data: StudentProfileResponse) => {
        if (!active) return;
        setProfile(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load student profile due to a network error.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId, loadNonce]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Student Activity Profile — ${studentId}`}
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between bg-[#071A3D] px-6 py-4 text-white">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Individual Student Activity &amp; Audit Profile
            </div>
            <h3 className="text-lg font-extrabold">
              {profile?.student?.name || studentId} ({profile?.student?.studentId || studentId})
            </h3>
            {profile?.student && (
              <div className="mt-0.5 text-xs text-slate-300">
                {profile.student.email} {profile.student.phone ? `• ${profile.student.phone}` : ''}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/api/admin/students/${encodeURIComponent(studentId)}/export-csv`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/20 p-1.5 text-white hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading student record...</div>
          ) : error || !profile ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3">
              <span>{error || 'Student record could not be loaded.'}</span>
              <button
                type="button"
                onClick={() => setLoadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Permanent Student ID</div>
                  <div className="mt-1 font-mono text-sm font-extrabold text-[#071A3D]">
                    {profile.student.studentId}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Account / Access ID</div>
                  <div className="mt-1 text-sm font-bold text-emerald-700">
                    {profile.student.accountStatus} / {profile.student.accessIdStatus || 'ACTIVE'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Tests Completed</div>
                  <div className="mt-1 text-lg font-extrabold text-[#071A3D]">
                    {profile.flpHistory.length +
                      profile.managedAttempts.filter((a) => a.status === 'SUBMITTED').length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Copy Warnings / Locks</div>
                  <div className="mt-1 text-lg font-extrabold text-amber-700">
                    {profile.integrityEvents.length}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Notes Views &amp; Downloads ({profile.noteActivity.length})
                  </h4>
                  <div className="mt-2 max-h-44 overflow-y-auto space-y-2 text-xs">
                    {profile.noteActivity.length === 0 ? (
                      <div className="text-slate-400">No notes downloads or reader views logged yet.</div>
                    ) : (
                      profile.noteActivity.slice(0, 15).map((ev) => (
                        <div key={ev.id} className="rounded-lg bg-slate-50 p-2">
                          <span className="font-bold text-[#071A3D]">{ev.action}</span> — {ev.chapterTitle}{' '}
                          <span className="font-mono text-[10px] text-slate-500">[{ev.serialNumber}]</span>
                          <div className="text-[10px] text-slate-400">
                            {new Date(ev.timestamp).toLocaleString()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Applications &amp; Renewals ({profile.applications.length})
                  </h4>
                  <div className="mt-2 max-h-44 overflow-y-auto space-y-2 text-xs">
                    {profile.applications.length === 0 ? (
                      <div className="text-slate-400">Created directly by Super Admin.</div>
                    ) : (
                      profile.applications.map((app) => (
                        <div key={app.id} className="rounded-lg bg-slate-50 p-2">
                          <div className="font-bold text-[#071A3D]">
                            {app.planName} — {app.status}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(app.submittedAt).toLocaleString()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Chronological Activity Timeline ({profile.timeline.length})
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter Timeline Category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                    >
                      <option value="ALL">All Categories</option>
                      <option value="LOGIN">Logins</option>
                      <option value="APPLICATION">Applications</option>
                      <option value="TEST_STARTED">Tests Started</option>
                      <option value="TEST_COMPLETED">Tests Completed</option>
                      <option value="NOTE_VIEWED">Notes Viewed</option>
                      <option value="NOTE_DOWNLOADED">Notes Downloaded</option>
                      <option value="COPY_WARNING">Copy Warnings</option>
                      <option value="TEST_LOCKED">Test Locks</option>
                      <option value="ADMIN_ACTION">Admin Actions</option>
                    </select>
                    <input
                      type="date"
                      aria-label="Filter Timeline Date"
                      value={dateFilter}
                      onChange={(e) => setDateFilter(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700"
                    />
                    {(categoryFilter !== 'ALL' || dateFilter) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCategoryFilter('ALL');
                          setDateFilter('');
                        }}
                        className="text-xs font-bold text-[#0D47C9] hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                {(() => {
                  const filteredTimeline = profile.timeline.filter((ev) => {
                    if (categoryFilter !== 'ALL' && ev.category !== categoryFilter) return false;
                    if (dateFilter && !ev.timestamp.startsWith(dateFilter)) return false;
                    return true;
                  });
                  return (
                    <div className="mt-3 max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
                      {filteredTimeline.length === 0 ? (
                        <div className="py-3 text-slate-400">No timeline events match the selected filter.</div>
                      ) : (
                        filteredTimeline.map((ev) => (
                          <div key={ev.id} className="flex items-start justify-between gap-3 py-2">
                            <div>
                              <span className="mr-2 rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0D47C9]">
                                {ev.category}
                              </span>
                              <span className="text-slate-800">{ev.summary}</span>
                            </div>
                            <span className="shrink-0 text-[10px] text-slate-400">
                              {new Date(ev.timestamp).toLocaleString()}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  );
                })()}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface AdminCommandCentreProps {
  onRefreshGlobalData?: () => void;
}

export const AdminCommandCentre: React.FC<AdminCommandCentreProps> = ({ onRefreshGlobalData }) => {
  const [section, setSection] = useState<
    | 'kpis'
    | 'pdf-tests-flps'
    | 'intelligent-upload'
    | 'anatomy-cms'
    | 'coverage'
    | 'tests-upload'
    | 'notes-studio'
    | 'upload-centre'
    | 'integrity'
    | 'cms'
  >('kpis');

  const [cmdData, setCmdData] = useState<CommandCentrePayload | null>(null);
  const [coverageData, setCoverageData] = useState<CoveragePayload | null>(null);
  const [coverageSubject, setCoverageSubject] = useState<SubjectId | 'all'>('all');
  const [integrityData, setIntegrityData] = useState<{
    incidents: ExamIntegrityIncident[];
    lockedAttempts: ManagedTestAttempt[];
  }>({ incidents: [], lockedAttempts: [] });
  const [notesAnalytics, setNotesAnalytics] = useState<{
    totalDownloads: number;
    totalViews: number;
    topChapters: Array<{ chapterTitle: string; subjectId: SubjectId; views: number; downloads: number }>;
    recentEvents: NoteActivityEvent[];
  } | null>(null);
  const [cmsConfig, setCmsConfig] = useState<WebsiteCmsConfig | null>(null);
  const [uploadCentreRecords, setUploadCentreRecords] = useState<AdminUploadCentreRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Test & FLP Upload Studio State (Method A: Manual | Method B: File/Text Import)
  const [testAuthoringMethod, setTestAuthoringMethod] = useState<'file-import' | 'manual'>('file-import');
  const [testTitle, setTestTitle] = useState('');
  const [testCategory, setTestCategory] = useState<ManagedTestCategory>('FLP');
  const [testSubject, setTestSubject] = useState<SubjectId | 'mixed'>('biology');
  const [testDuration, setTestDuration] = useState<number>(30);
  const [testQuestionCount, setTestQuestionCount] = useState<number>(20);
  const [testMarksPerQ, setTestMarksPerQ] = useState<number>(1);
  const [testNegativeMarking, setTestNegativeMarking] = useState<boolean>(false);
  const [testQuestionOrder, setTestQuestionOrder] = useState<'SEQUENTIAL' | 'RANDOMIZED'>('SEQUENTIAL');
  const [testEligibility, setTestEligibility] = useState<'ALL_ACTIVE_STUDENTS' | 'PREMIUM_ONLY'>('ALL_ACTIVE_STUDENTS');
  const [testAnswerVisibility, setTestAnswerVisibility] = useState<AnswerVisibilityMode>('END_OF_TEST');
  const [rawQuestionText, setRawQuestionText] = useState('');
  const [separateAnswerKeyText, setSeparateAnswerKeyText] = useState('');
  const [extractingFileMsg, setExtractingFileMsg] = useState<string | null>(null);
  const [manualQuestions, setManualQuestions] = useState<ManualTestQuestionInput[]>([
    { questionText: '', optionA: '', optionB: '', optionC: '', optionD: '', correctOption: 'A', explanation: '' },
  ]);
  const [parsePreview, setParsePreview] = useState<{
    detectedCount: number;
    validCount: number;
    missingKeyCount: number;
    malformedCount: number;
    warnings: string[];
    extracted?: Array<{
      questionNumber: number;
      questionText: string;
      optionA: string;
      optionB: string;
      optionC: string;
      optionD: string;
      correctOption: string | null;
      confidence: string;
    }>;
  } | null>(null);

  // Part 12.2 Dedicated 10-Category Upload Centre State
  const [ucCategory, setUcCategory] = useState<AdminUploadCategory>('NOTES');
  const [ucTitle, setUcTitle] = useState('');
  const [ucSubject, setUcSubject] = useState<SubjectId | 'mixed'>('biology');
  const [ucChapter, setUcChapter] = useState('');
  const [ucDescription, setUcDescription] = useState('');
  const [ucFileMeta, setUcFileMeta] = useState<{
    fileName: string;
    fileType: string;
    sizeBytes: number;
    base64Content: string;
  } | null>(null);

  // Notes Upload Studio State
  const [noteSubject, setNoteSubject] = useState<SubjectId>('biology');
  const [noteChapterNum, setNoteChapterNum] = useState<number>(11);
  const [noteChapterTitle, setNoteChapterTitle] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBodyText, setNoteBodyText] = useState('');
  const [lastPublishedNotePdf, setLastPublishedNotePdf] = useState<string | null>(null);

  // Exam Unlock Reason State
  const [unlockReasons, setUnlockReasons] = useState<Record<string, string>>({});

  // CMS Editor State
  const [cmsDraft, setCmsDraft] = useState({
    heroEyebrow: '',
    heroHeadline: '',
    heroSubheadline: '',
    heroDescription: '',
    announcementBanner: '',
    announcementActive: true,
    featuredResourceSummary: '',
  });

  const loadAll = useCallback(async () => {
    const [cmd, cov, integ, nAnal, cmsRes, ucRes] = await Promise.all([
      fetch('/api/admin/command-centre').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/admin/qbank-coverage').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/admin/exam-integrity/incidents').then((r) =>
        r.ok ? r.json() : { incidents: [], lockedAttempts: [] }
      ),
      fetch('/api/admin/notes/analytics').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/cms/content').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/admin/upload-centre').then((r) => (r.ok ? r.json() : { uploads: [] })),
    ]);
    if (cmd) setCmdData(cmd);
    if (cov) setCoverageData(cov);
    setIntegrityData(integ);
    if (nAnal) setNotesAnalytics(nAnal);
    if (ucRes && Array.isArray(ucRes.uploads)) setUploadCentreRecords(ucRes.uploads);
    if (cmsRes?.cms) {
      const c: WebsiteCmsConfig = cmsRes.cms;
      setCmsConfig(c);
      const src = c.draftPreview || c;
      setCmsDraft({
        heroEyebrow: src.heroEyebrow || '',
        heroHeadline: src.heroHeadline || '',
        heroSubheadline: src.heroSubheadline || '',
        heroDescription: src.heroDescription || '',
        announcementBanner: src.announcementBanner || '',
        announcementActive: Boolean(src.announcementActive),
        featuredResourceSummary: src.featuredResourceSummary || '',
      });
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleExtractUploadedTestFile = async (
    file: File | null,
    target: 'questions' | 'answer-key'
  ) => {
    if (!file) return;
    setExtractingFileMsg(`Extracting text from ${file.name}...`);
    try {
      const base64Content = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/admin/tests/extract-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, base64Content }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExtractingFileMsg(`Error: ${data.error || 'Could not extract file.'}`);
        return;
      }
      if (target === 'questions') {
        setRawQuestionText(data.extractedText || '');
      } else {
        setSeparateAnswerKeyText(data.extractedText || '');
      }
      setExtractingFileMsg(
        data.isEmptyOrScanned
          ? `Notice: ${file.name} appears to be scanned/image-only (${data.characterCount} chars extracted). Please provide selectable text or review manually.`
          : `Extracted ${data.characterCount.toLocaleString()} characters from ${file.name} (${data.extractionMethod}). Click "Preview Question & Key Alignment" to inspect before publishing.`
      );
    } catch {
      setExtractingFileMsg('Failed to read or upload file.');
    }
  };

  const handlePreviewParse = async () => {
    setStatusMessage(null);
    const res = await fetch('/api/admin/tests/preview-parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawQuestionText, separateAnswerKeyText }),
    });
    const data = await res.json();
    setParsePreview(data);
  };

  const handleCreateManagedTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const res = await fetch('/api/admin/tests/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: testTitle,
        category: testCategory,
        subjectId: testSubject,
        durationMinutes: testDuration,
        questionCount: testQuestionCount,
        marksPerQuestion: testMarksPerQ,
        negativeMarking: testNegativeMarking,
        questionOrder: testQuestionOrder,
        eligibility: testEligibility,
        answerVisibilityMode: testAnswerVisibility,
        rawQuestionText: testAuthoringMethod === 'file-import' ? rawQuestionText : '',
        separateAnswerKeyText: testAuthoringMethod === 'file-import' ? separateAnswerKeyText : '',
        manualQuestions: testAuthoringMethod === 'manual' ? manualQuestions : [],
        publicationStatus: 'PUBLISHED',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMessage(`Error: ${data.error || 'Could not publish test.'}`);
      return;
    }
    setStatusMessage(
      `Published ${data.test.category} "${data.test.title}" (${data.test.totalQuestions} MCQs, ${data.test.totalMarks} marks, ${data.test.answerVisibilityMode}). Available immediately in Student Online Test Centre!`
    );
    setTestTitle('');
    setRawQuestionText('');
    setSeparateAnswerKeyText('');
    setParsePreview(null);
    setExtractingFileMsg(null);
    setManualQuestions([
      { questionText: '', optionA: '', optionB: '', optionC: '', optionD: '', correctOption: 'A', explanation: '' },
    ]);
    loadAll();
    onRefreshGlobalData?.();
  };

  const handleUploadCentreFileSelect = async (file: File | null) => {
    if (!file) return;
    const base64Content = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    setUcFileMeta({
      fileName: file.name,
      fileType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      base64Content,
    });
  };

  const handleUploadCentreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const res = await fetch('/api/admin/upload-centre', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: ucCategory,
        title: ucTitle,
        subjectId: ucSubject,
        chapterTitle: ucChapter,
        description: ucDescription,
        fileName: ucFileMeta?.fileName || `${ucTitle.toLowerCase().replace(/\s+/g, '_')}.txt`,
        fileType: ucFileMeta?.fileType || 'text/plain',
        sizeBytes: ucFileMeta?.sizeBytes || 0,
        base64Content: ucFileMeta?.base64Content || '',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMessage(`Error: ${data.error || 'Upload failed.'}`);
      return;
    }
    setStatusMessage(
      `Uploaded [${data.upload.category}] "${data.upload.title}" as DRAFT (never auto-published without review).`
    );
    setUcTitle('');
    setUcChapter('');
    setUcDescription('');
    setUcFileMeta(null);
    loadAll();
  };

  const handleUploadCentreStatus = async (
    id: string,
    workflowStatus: AdminUploadCentreRecord['workflowStatus']
  ) => {
    const res = await fetch(`/api/admin/upload-centre/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workflowStatus }),
    });
    if (res.ok) {
      setStatusMessage(`Upload status updated to ${workflowStatus} and logged in Admin Audit Chain.`);
      loadAll();
    }
  };

  const handlePublishNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const res = await fetch('/api/admin/notes/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subjectId: noteSubject,
        chapterNumber: noteChapterNum,
        chapterTitle: noteChapterTitle,
        title: noteTitle,
        customBodyText: noteBodyText,
        publicationStatus: 'PUBLISHED',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMessage(`Error: ${data.error || 'Could not publish notes.'}`);
      return;
    }
    setLastPublishedNotePdf(data.document.pdfUrl);
    setStatusMessage(
      `Published official branded notes ${data.document.notesDocumentId} ("${data.document.title}").`
    );
    setNoteChapterTitle('');
    setNoteTitle('');
    setNoteBodyText('');
    loadAll();
  };

  const handleUnlockAttempt = async (attemptId: string) => {
    const reason = (unlockReasons[attemptId] || '').trim() || 'Reviewed and authorised by MTS Super Admin';
    const res = await fetch(`/api/admin/exam-integrity/unlock/${encodeURIComponent(attemptId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      setStatusMessage(`Authorised unlock completed for attempt ${attemptId}.`);
      loadAll();
    }
  };

  const handleCmsAction = async (action: 'SAVE_DRAFT' | 'APPROVE_PREVIEW' | 'PUBLISH') => {
    const res = await fetch('/api/admin/cms/content', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...cmsDraft }),
    });
    const data = await res.json();
    if (res.ok && data.cms) {
      setCmsConfig(data.cms);
      setStatusMessage(
        action === 'PUBLISH'
          ? 'Website CMS changes are now LIVE on the public website.'
          : action === 'APPROVE_PREVIEW'
            ? 'CMS Preview marked APPROVED and ready for live publication.'
            : 'Saved CMS Draft Preview.'
      );
      onRefreshGlobalData?.();
    }
  };

  const kpiCards = cmdData
    ? [
        { label: 'Total Registered Students', value: cmdData.kpis.totalRegisteredStudents },
        { label: 'Active Students', value: cmdData.kpis.activeStudents },
        { label: 'Pending Applications', value: cmdData.kpis.pendingStudentApplications },
        { label: 'Approved Applications', value: cmdData.kpis.approvedStudents },
        { label: 'Suspended Students', value: cmdData.kpis.suspendedStudents },
        { label: 'Total Website Visitors', value: cmdData.kpis.totalWebsiteVisitors },
        { label: 'Unique Visitors', value: cmdData.kpis.uniqueVisitors },
        { label: 'Visitors Today', value: cmdData.kpis.visitorsToday },
        { label: 'Visitors This Month', value: cmdData.kpis.visitorsThisMonth },
        { label: 'Total Tests Attempted', value: cmdData.kpis.totalTestsAttempted },
        { label: 'Completed Tests', value: cmdData.kpis.totalCompletedTests },
        { label: 'Total Notes Downloads', value: cmdData.kpis.totalNotesDownloads },
        { label: 'Total FLP Attempts', value: cmdData.kpis.totalFlpAttempts },
        { label: 'Published Verified MCQs', value: cmdData.kpis.totalMcqs.toLocaleString() },
        { label: 'Published Branded Notes', value: cmdData.kpis.totalPublishedNotes },
        { label: 'Question Papers / Tests', value: cmdData.kpis.totalUploadedQuestionPapers },
        { label: 'New Registrations (7d)', value: cmdData.kpis.newRegistrations },
      ]
    : [];

  const filteredCoverageRows = (coverageData?.rows || []).filter(
    (r) => coverageSubject === 'all' || r.subjectId === coverageSubject
  );

  return (
    <div className="space-y-6 text-slate-900">
      {/* Branded Command Centre Header */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#071A3D] to-[#0D3880] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MDCAT TESTING SERVICE Crest"
              className="h-12 w-12 rounded-xl border border-amber-300/70 bg-white object-contain p-0.5"
            />
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
                MTS Administration Command Centre • Live Database Telemetry
              </div>
              <h2 className="text-xl font-extrabold">
                Governance, Visitor Analytics, 500-MCQ Coverage, FLP Upload &amp; Website CMS
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Live Metrics
          </button>
        </div>

        {/* Sub-module Switcher */}
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: 'kpis', label: '17 KPIs & Visitor Analytics', icon: BarChart3 },
            { id: 'pdf-tests-flps', label: 'PDF Tests & FLPs Upload', icon: Upload },
            { id: 'intelligent-upload', label: 'Intelligent Upload Center', icon: Sparkles },
            { id: 'anatomy-cms', label: '3D Anatomy CMS', icon: Box },
            { id: 'coverage', label: '500-MCQ Chapter Coverage', icon: ClipboardList },
            { id: 'tests-upload', label: 'FLP & Test Upload Studio', icon: Upload },
            { id: 'notes-studio', label: 'Branded Notes & Tracking', icon: BookOpen },
            {
              id: 'upload-centre',
              label: `10-Category Upload Centre (${uploadCentreRecords.length})`,
              icon: FolderUp,
            },
            {
              id: 'integrity',
              label: `Exam Integrity & Locks (${cmdData?.openIntegrityLocks || 0})`,
              icon: ShieldAlert,
            },
            { id: 'cms', label: 'Website CMS Workflow', icon: Globe },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id as typeof section)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active ? 'bg-white text-[#071A3D]' : 'bg-white/10 text-white/90 hover:bg-white/20'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 flex items-center justify-between gap-2">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="text-emerald-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* SUB-MODULE: DEDICATED PDF TESTS & FLPs UPLOAD + OFFICIAL GOOGLE FORM */}
      {section === 'pdf-tests-flps' && <AdminPdfTestFlpUploader onPublished={onRefreshGlobalData} />}

      {/* SUB-MODULE: INTELLIGENT ADMIN UPLOAD CENTER */}
      {section === 'intelligent-upload' && <IntelligentUploadCenter />}

      {/* SUB-MODULE: ADMIN 3D ANATOMY & PHYSIOLOGY CMS */}
      {section === 'anatomy-cms' && <AdminAnatomyCms />}

      {/* SUB-MODULE 1: 17 REAL KPIs & VISITOR ANALYTICS */}
      {section === 'kpis' && cmdData && (
        <div className="space-y-6">
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {kpiCards.map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="text-[11px] font-semibold text-slate-500">{kpi.label}</div>
                <div className="mt-1.5 text-xl font-extrabold text-[#071A3D] tabular-nums">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#071A3D]">
                  Real Bot-Filtered Visitor Analytics
                </h3>
                <span className="text-xs font-semibold text-slate-500">
                  Registered: {cmdData.visitorSummary.registeredVisits} • Anonymous:{' '}
                  {cmdData.visitorSummary.anonymousVisits}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Today</div>
                  <div className="text-lg font-extrabold text-[#071A3D]">
                    {cmdData.visitorSummary.visitorsToday}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Last 7 Days</div>
                  <div className="text-lg font-extrabold text-[#071A3D]">
                    {cmdData.visitorSummary.visitorsLast7Days}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Last 30 Days</div>
                  <div className="text-lg font-extrabold text-[#071A3D]">
                    {cmdData.visitorSummary.visitorsLast30Days}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <div className="text-xs font-bold text-slate-600">Most Visited Pages</div>
                {cmdData.visitorSummary.mostVisitedPages.length === 0 ? (
                  <div className="text-xs text-slate-400">No human visitor events recorded yet.</div>
                ) : (
                  cmdData.visitorSummary.mostVisitedPages.slice(0, 6).map((p) => (
                    <div key={p.pagePath} className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-700">{p.pagePath}</span>
                      <span className="font-bold text-[#071A3D]">{p.visits} visits</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#071A3D]">
                Monthly Visitor Trend &amp; Accessed Resources
              </h3>
              <div className="mt-4 space-y-2.5">
                {cmdData.visitorSummary.monthlyTrend.length === 0 ? (
                  <div className="text-xs text-slate-400">Monthly trend builds automatically from live traffic.</div>
                ) : (
                  cmdData.visitorSummary.monthlyTrend.map((m) => (
                    <div key={m.month} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-mono font-bold text-[#071A3D]">{m.month}</span>
                      <span className="text-slate-600">
                        <strong>{m.visits}</strong> visits ({m.uniqueVisitors} unique)
                      </span>
                    </div>
                  ))
                )}
              </div>
              {cmdData.visitorSummary.mostAccessedResources.length > 0 && (
                <div className="mt-4 space-y-1.5">
                  <div className="text-xs font-bold text-slate-600">Top Accessed Resources</div>
                  {cmdData.visitorSummary.mostAccessedResources.slice(0, 5).map((r) => (
                    <div key={r.resource} className="flex justify-between text-xs">
                      <span className="text-slate-700">{r.resource}</span>
                      <span className="font-bold text-[#0D47C9]">{r.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODULE 2: REAL 500-MCQ PER-CHAPTER COVERAGE DASHBOARD */}
      {section === 'coverage' && coverageData && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Syllabus Chapters</div>
              <div className="mt-1 text-2xl font-extrabold text-[#071A3D]">
                {coverageData.totalChapters}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <div className="text-xs text-emerald-800">Chapters Meeting 500 Target</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-900">
                {coverageData.chaptersMeetingTarget} / {coverageData.totalChapters}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Live Verified MCQs</div>
              <div className="mt-1 text-2xl font-extrabold text-[#0D47C9]">
                {coverageData.totalVerifiedQuestions.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <div className="text-xs text-amber-800">Verified Gap to 500/Chapter</div>
              <div className="mt-1 text-2xl font-extrabold text-amber-900">
                {coverageData.rows.reduce((sum, r) => sum + r.gapCount, 0).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <h3 className="text-sm font-bold text-[#071A3D]">
                Live Verified MCQ Inventory vs 500-Question Per-Chapter Target (Zero Fabricated Counts)
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'biology', 'chemistry', 'physics', 'english', 'logical-reasoning'] as const).map(
                  (subj) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => setCoverageSubject(subj)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold capitalize ${
                        coverageSubject === subj
                          ? 'bg-[#071A3D] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {subj === 'all' ? 'All' : subj.replace('-', ' ')}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="max-h-[480px] overflow-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="sticky top-0 bg-[#071A3D] text-white">
                  <tr>
                    <th className="px-3 py-2.5">Subject</th>
                    <th className="px-3 py-2.5">Chapter</th>
                    <th className="px-3 py-2.5">Verified MCQs</th>
                    <th className="px-3 py-2.5">Drafts</th>
                    <th className="px-3 py-2.5">Target</th>
                    <th className="px-3 py-2.5">Gap</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredCoverageRows.map((row) => (
                    <tr key={row.chapterId}>
                      <td className="px-3 py-2 font-semibold text-slate-700">{row.subjectName}</td>
                      <td className="px-3 py-2 font-medium text-[#071A3D]">
                        Ch {row.chapterNumber}: {row.chapterTitle}
                      </td>
                      <td className="px-3 py-2 font-extrabold tabular-nums text-[#0D47C9]">
                        {row.verifiedCount}
                      </td>
                      <td className="px-3 py-2 tabular-nums text-slate-500">{row.draftCount}</td>
                      <td className="px-3 py-2 tabular-nums text-slate-600">{row.targetCount}</td>
                      <td className="px-3 py-2 tabular-nums font-semibold text-amber-700">{row.gapCount}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.status === 'TARGET_MET'
                              ? 'bg-emerald-100 text-emerald-800'
                              : row.status === 'IN_PROGRESS'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {row.status.replace('_', ' ')} ({row.coveragePct}%)
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODULE 3: FLP & ONLINE TEST UPLOAD STUDIO (METHOD A: MANUAL | METHOD B: FILE/PASTE IMPORT) */}
      {section === 'tests-upload' && (
        <form onSubmit={handleCreateManagedTest} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#071A3D]">
                Create / Upload FLP or Online Test (File PDF/DOCX/CSV + Manual Builder + Answer Visibility Control)
              </h3>
              <p className="text-xs text-slate-500">
                Choose Method A (Manual Question Authoring) or Method B (Upload PDF/DOCX/CSV Question Paper &amp; Separate
                Answer-Key File, or leave blank to auto-assemble verified MCQs from the live QBank).
              </p>
            </div>
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setTestAuthoringMethod('file-import')}
                className={`rounded-lg px-3 py-1.5 transition ${
                  testAuthoringMethod === 'file-import' ? 'bg-[#071A3D] text-white' : 'text-slate-600'
                }`}
              >
                Method B: File / Paste Import
              </button>
              <button
                type="button"
                onClick={() => setTestAuthoringMethod('manual')}
                className={`rounded-lg px-3 py-1.5 transition ${
                  testAuthoringMethod === 'manual' ? 'bg-[#071A3D] text-white' : 'text-slate-600'
                }`}
              >
                Method A: Manual Builder ({manualQuestions.length})
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">Test / FLP Title *</label>
              <input
                type="text"
                required
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                placeholder="e.g., MTS Official FLP #21 (PM&DC 2026)"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Category</label>
              <select
                value={testCategory}
                onChange={(e) => setTestCategory(e.target.value as ManagedTestCategory)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              >
                <option value="FLP">Official Full-Length Paper (FLP)</option>
                <option value="MOCK_TEST">Mock Test</option>
                <option value="CHAPTER_TEST">Chapter Test</option>
                <option value="SUBJECT_TEST">Subject Test</option>
                <option value="ADMIN_UPLOADED">Admin-Uploaded Custom Test</option>
                <option value="PRACTICE_TEST">Practice Test</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Answer Visibility Mode</label>
              <select
                value={testAnswerVisibility}
                onChange={(e) => setTestAnswerVisibility(e.target.value as AnswerVisibilityMode)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              >
                <option value="END_OF_TEST">END_OF_TEST (Server-Side Hidden Until Submit)</option>
                <option value="IMMEDIATE">IMMEDIATE (Show Answer After Selection)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Subject</label>
              <select
                value={testSubject}
                onChange={(e) => setTestSubject(e.target.value as SubjectId | 'mixed')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              >
                <option value="mixed">Mixed MDCAT Blueprint</option>
                <option value="biology">Biology</option>
                <option value="chemistry">Chemistry</option>
                <option value="physics">Physics</option>
                <option value="english">English</option>
                <option value="logical-reasoning">Logical Reasoning</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Duration (Minutes)</label>
              <input
                type="number"
                min={5}
                max={300}
                value={testDuration}
                onChange={(e) => setTestDuration(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Marks / Question</label>
              <input
                type="number"
                min={1}
                max={10}
                value={testMarksPerQ}
                onChange={(e) => setTestMarksPerQ(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Question Order</label>
              <select
                value={testQuestionOrder}
                onChange={(e) => setTestQuestionOrder(e.target.value as 'SEQUENTIAL' | 'RANDOMIZED')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              >
                <option value="SEQUENTIAL">Sequential (Preserve Paper Order)</option>
                <option value="RANDOMIZED">Randomized Order</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Student Eligibility</label>
              <select
                value={testEligibility}
                onChange={(e) => setTestEligibility(e.target.value as 'ALL_ACTIVE_STUDENTS' | 'PREMIUM_ONLY')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              >
                <option value="ALL_ACTIVE_STUDENTS">All Active Approved Students</option>
                <option value="PREMIUM_ONLY">Premium Subscribers Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">
                QBank Count (auto-assemble fallback)
              </label>
              <input
                type="number"
                min={5}
                max={200}
                value={testQuestionCount}
                onChange={(e) => setTestQuestionCount(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <label className="flex items-center gap-2 pt-5 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={testNegativeMarking}
                onChange={(e) => setTestNegativeMarking(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              Enable Negative Marking
            </label>
          </div>

          {testAuthoringMethod === 'file-import' ? (
            <>
              {/* Real File Uploaders for PDF / DOCX / CSV / TXT Question Paper & Separate Answer Key */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#071A3D]">
                      1. Upload Question Paper File (.pdf, .docx, .csv, .txt)
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.docx,.csv,.txt"
                      onChange={(e) => handleExtractUploadedTestFile(e.target.files?.[0] || null, 'questions')}
                      className="text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-[#071A3D] file:px-2.5 file:py-1 file:text-xs file:font-bold file:text-white"
                    />
                  </div>
                  <textarea
                    rows={7}
                    value={rawQuestionText}
                    onChange={(e) => setRawQuestionText(e.target.value)}
                    placeholder={`1. Which chamber pumps oxygenated blood into the aorta?\nA) Right atrium\nB) Right ventricle\nC) Left atrium\nD) Left ventricle\n\n(Or upload a PDF / Word .docx / CSV file above)`}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#071A3D]">
                      2. Upload Separate Answer-Key File (.pdf, .docx, .csv, .txt)
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.docx,.csv,.txt"
                      onChange={(e) => handleExtractUploadedTestFile(e.target.files?.[0] || null, 'answer-key')}
                      className="text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-2.5 file:py-1 file:text-xs file:font-bold file:text-white"
                    />
                  </div>
                  <textarea
                    rows={7}
                    value={separateAnswerKeyText}
                    onChange={(e) => setSeparateAnswerKeyText(e.target.value)}
                    placeholder={`1. D\n2. B\n3. A\n\n(Or upload a separate Answer-Key PDF/TXT file above)`}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              </div>

              {extractingFileMsg && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800">
                  {extractingFileMsg}
                </div>
              )}

              {parsePreview && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-[#071A3D] space-y-3">
                  <div className="font-bold">
                    Extraction Preview: {parsePreview.detectedCount} detected • {parsePreview.validCount} complete with
                    all 4 options &amp; verified keys • {parsePreview.missingKeyCount} missing answer keys •{' '}
                    {parsePreview.malformedCount} needing review
                  </div>
                  {parsePreview.warnings.length > 0 && (
                    <ul className="list-disc pl-5 text-amber-800 space-y-0.5">
                      {parsePreview.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  )}
                  {parsePreview.extracted && parsePreview.extracted.length > 0 && (
                    <div className="max-h-56 overflow-y-auto space-y-2 pt-1">
                      {parsePreview.extracted.slice(0, 12).map((q) => (
                        <div key={q.questionNumber} className="rounded-lg border border-blue-200 bg-white p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#071A3D]">
                              Q{q.questionNumber}. {q.questionText}
                            </span>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                q.correctOption ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                              }`}
                            >
                              Key: {q.correctOption || 'MISSING'}
                            </span>
                          </div>
                          <div className="mt-1 grid grid-cols-2 gap-1 text-[11px] text-slate-600">
                            <span>A) {q.optionA || '—'}</span>
                            <span>B) {q.optionB || '—'}</span>
                            <span>C) {q.optionC || '—'}</span>
                            <span>D) {q.optionD || '—'}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            /* Method A: Manual Test Creation Builder */
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-[#071A3D]">
                  Method A — Manual MCQ Authoring ({manualQuestions.length} Question{manualQuestions.length === 1 ? '' : 's'})
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setManualQuestions((prev) => [
                      ...prev,
                      {
                        questionText: '',
                        optionA: '',
                        optionB: '',
                        optionC: '',
                        optionD: '',
                        correctOption: 'A',
                        explanation: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Question
                </button>
              </div>
              {manualQuestions.map((mq, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#071A3D]">Question #{idx + 1}</span>
                    {manualQuestions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setManualQuestions((prev) => prev.filter((_, i) => i !== idx))}
                        className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Enter full question stem..."
                    value={mq.questionText}
                    onChange={(e) =>
                      setManualQuestions((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, questionText: e.target.value } : item))
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                      const field = `option${letter}` as 'optionA' | 'optionB' | 'optionC' | 'optionD';
                      return (
                        <input
                          key={letter}
                          type="text"
                          required
                          placeholder={`Option ${letter}`}
                          value={mq[field]}
                          onChange={(e) =>
                            setManualQuestions((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, [field]: e.target.value } : item))
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                        />
                      );
                    })}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
                    <select
                      value={mq.correctOption}
                      onChange={(e) =>
                        setManualQuestions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, correctOption: e.target.value as 'A' | 'B' | 'C' | 'D' } : item
                          )
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                    >
                      <option value="A">Correct: Option A</option>
                      <option value="B">Correct: Option B</option>
                      <option value="C">Correct: Option C</option>
                      <option value="D">Correct: Option D</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Verified academic explanation / textbook rationale..."
                      value={mq.explanation || ''}
                      onChange={(e) =>
                        setManualQuestions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, explanation: e.target.value } : item))
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {testAuthoringMethod === 'file-import' && (
              <button
                type="button"
                onClick={handlePreviewParse}
                disabled={!rawQuestionText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#071A3D] px-4 py-2 text-xs font-bold text-[#071A3D] hover:bg-slate-50 disabled:opacity-40"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Question &amp; Key Alignment
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-5 py-2 text-xs font-bold text-white hover:bg-[#0D47C9]"
            >
              <Send className="h-3.5 w-3.5" />
              Approve &amp; Publish to Student Test Centre
            </button>
          </div>
        </form>
      )}

      {/* SUB-MODULE 4: BRANDED NOTES UPLOAD & DOWNLOAD ANALYTICS */}
      {section === 'notes-studio' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handlePublishNote} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-base font-bold text-[#071A3D]">Publish New Branded MTS Study Notes</h3>
            <p className="text-xs text-slate-500">
              Automatically assigns a unique <code>MTS-SUBJ-CHNN-2026-NNNNNN</code> ID and generates a publication-grade
              A4 branded PDF with the official MTS emblem in the upper-right corner.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">Subject</label>
                <select
                  value={noteSubject}
                  onChange={(e) => setNoteSubject(e.target.value as SubjectId)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                >
                  <option value="biology">Biology</option>
                  <option value="chemistry">Chemistry</option>
                  <option value="physics">Physics</option>
                  <option value="english">English</option>
                  <option value="logical-reasoning">Logical Reasoning</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Chapter Number</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={noteChapterNum}
                  onChange={(e) => setNoteChapterNum(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Chapter Title *</label>
              <input
                type="text"
                required
                value={noteChapterTitle}
                onChange={(e) => setNoteChapterTitle(e.target.value)}
                placeholder="e.g., Circulation"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Publication Title *</label>
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g., High-Yield Cardiac Cycle & Vascular Physiology Revision Guide"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Structured Academic Body</label>
              <textarea
                rows={5}
                value={noteBodyText}
                onChange={(e) => setNoteBodyText(e.target.value)}
                placeholder="Separate sections with a blank line..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#071A3D] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0D47C9]"
              >
                <Upload className="h-3.5 w-3.5" />
                Publish Branded Notes
              </button>
              {lastPublishedNotePdf && (
                <a
                  href={lastPublishedNotePdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline"
                >
                  Inspect Generated PDF <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-base font-bold text-[#071A3D]">Live Notes Views &amp; Watermarked Downloads</h3>
            {notesAnalytics ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-blue-50 p-4">
                    <div className="text-xs text-slate-600">Online Reader Views</div>
                    <div className="text-2xl font-extrabold text-[#071A3D]">{notesAnalytics.totalViews}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-4">
                    <div className="text-xs text-emerald-800">Watermarked PDF Downloads</div>
                    <div className="text-2xl font-extrabold text-emerald-900">
                      {notesAnalytics.totalDownloads}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-600">Recent Student Notes Activity</div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {notesAnalytics.recentEvents.length === 0 ? (
                      <div className="py-4 text-slate-400">No student notes activity logged yet.</div>
                    ) : (
                      notesAnalytics.recentEvents.map((ev) => (
                        <div key={ev.id} className="flex items-center justify-between gap-2 py-2">
                          <div>
                            <span className="font-bold text-[#071A3D]">{ev.studentId}</span>{' '}
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">
                              {ev.action}
                            </span>{' '}
                            {ev.chapterTitle}
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {new Date(ev.timestamp).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-400">Loading analytics...</div>
            )}
          </div>
        </div>
      )}

      {/* SUB-MODULE 4B: DEDICATED 10-CATEGORY ADMINISTRATIVE UPLOAD CENTRE (Part 12.2) */}
      {section === 'upload-centre' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleUploadCentreSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#071A3D]">
                Dedicated Administrative Upload Centre (10 Official Categories)
              </h3>
              <p className="text-xs text-slate-500">
                Every uploaded resource enters as <strong>DRAFT</strong> and follows{' '}
                <strong>Draft → Preview → Approved → Published</strong>. Unreviewed uploads are never auto-published.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">Upload Category *</label>
                <select
                  value={ucCategory}
                  onChange={(e) => setUcCategory(e.target.value as AdminUploadCategory)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                >
                  <option value="NOTES">1. Notes</option>
                  <option value="FLPS">2. FLPs</option>
                  <option value="STANDARD_TESTS">3. Standard Tests</option>
                  <option value="CUSTOM_TESTS">4. Custom Tests</option>
                  <option value="QUESTION_BANKS">5. Question Banks</option>
                  <option value="ANSWER_KEYS">6. Answer Keys</option>
                  <option value="STUDY_BOOKS">7. Study Books</option>
                  <option value="PAST_PAPERS">8. Past Papers</option>
                  <option value="WEBSITE_ASSETS">9. Images &amp; Website Assets</option>
                  <option value="ANNOUNCEMENTS">10. Announcements</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Subject Mapping</label>
                <select
                  value={ucSubject}
                  onChange={(e) => setUcSubject(e.target.value as SubjectId | 'mixed')}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                >
                  <option value="mixed">General / Multi-Subject</option>
                  <option value="biology">Biology</option>
                  <option value="chemistry">Chemistry</option>
                  <option value="physics">Physics</option>
                  <option value="english">English</option>
                  <option value="logical-reasoning">Logical Reasoning</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Resource Title *</label>
              <input
                type="text"
                required
                value={ucTitle}
                onChange={(e) => setUcTitle(e.target.value)}
                placeholder="e.g., PM&DC 2026 Verified Chemistry Past Paper Key"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">Chapter / Tag (Optional)</label>
                <input
                  type="text"
                  value={ucChapter}
                  onChange={(e) => setUcChapter(e.target.value)}
                  placeholder="e.g., Chapter 11: Circulation"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Attach File (PDF/DOCX/CSV/IMG)</label>
                <input
                  type="file"
                  accept=".pdf,.docx,.csv,.txt,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => handleUploadCentreFileSelect(e.target.files?.[0] || null)}
                  className="mt-1 w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-[#071A3D] file:px-2.5 file:py-1.5 file:text-xs file:font-bold file:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Academic Notes / Source Provenance</label>
              <textarea
                rows={3}
                value={ucDescription}
                onChange={(e) => setUcDescription(e.target.value)}
                placeholder="Document edition, verification source, or release notes..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#071A3D] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0D47C9]"
            >
              <FolderUp className="h-3.5 w-3.5" />
              Stage Upload as Draft for Review
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-base font-bold text-[#071A3D]">
              Staged &amp; Published Uploads ({uploadCentreRecords.length})
            </h3>
            {uploadCentreRecords.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                No Upload Centre items staged yet. Use the form to stage notes, FLPs, answer keys, past papers, or assets.
              </div>
            ) : (
              <div className="max-h-[440px] space-y-3 overflow-y-auto">
                {uploadCentreRecords.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="mr-2 rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0D47C9]">
                          {item.category}
                        </span>
                        <span className="font-bold text-[#071A3D]">{item.title}</span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.workflowStatus === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.workflowStatus === 'APPROVED'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.workflowStatus}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      File: {item.fileName} • {new Date(item.createdAt).toLocaleString()}
                    </div>
                    {item.extractedPreviewSnippet && (
                      <div className="rounded-lg bg-slate-50 p-2 font-mono text-[10px] text-slate-600 line-clamp-3">
                        {item.extractedPreviewSnippet}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(['PREVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'] as const).map((nextSt) => (
                        <button
                          key={nextSt}
                          type="button"
                          disabled={item.workflowStatus === nextSt}
                          onClick={() => handleUploadCentreStatus(item.id, nextSt)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          Mark {nextSt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-MODULE 5: EXAM INTEGRITY INCIDENT QUEUE & ADMIN UNLOCK */}
      {section === 'integrity' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-red-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-red-800">
                <Lock className="h-5 w-5" />
                Locked Exam Attempts Requiring Admin Review ({integrityData.lockedAttempts.length})
              </h3>
              <span className="text-xs text-slate-500">WhatsApp Support: {OFFICIAL_WHATSAPP_NUMBER}</span>
            </div>

            {integrityData.lockedAttempts.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
                No locked student test attempts currently pending unlock.
              </div>
            ) : (
              <div className="space-y-3">
                {integrityData.lockedAttempts.map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/40 p-4"
                  >
                    <div className="text-xs space-y-1">
                      <div className="text-sm font-bold text-[#071A3D]">
                        {att.studentId} — {att.testTitle}
                      </div>
                      <div className="text-red-700 font-semibold">
                        Copy Events: {att.copyEventCount} • {att.lockReason}
                      </div>
                      <div className="text-slate-500">
                        Locked at: {att.lockedAt ? new Date(att.lockedAt).toLocaleString() : '—'}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Authorised unlock reason..."
                        value={unlockReasons[att.id] || ''}
                        onChange={(e) => setUnlockReasons((p) => ({ ...p, [att.id]: e.target.value }))}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleUnlockAttempt(att.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        Authorised Unlock
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#071A3D]">
              All Exam Integrity &amp; Copy-Event Audit Log ({integrityData.incidents.length})
            </h3>
            <div className="mt-3 max-h-80 overflow-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-bold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Test</th>
                    <th className="px-3 py-2">Event</th>
                    <th className="px-3 py-2">Count</th>
                    <th className="px-3 py-2">Action Taken</th>
                    <th className="px-3 py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {integrityData.incidents.map((inc) => (
                    <tr key={inc.id}>
                      <td className="px-3 py-2 font-mono font-bold text-[#071A3D]">{inc.studentId}</td>
                      <td className="px-3 py-2">{inc.testTitle}</td>
                      <td className="px-3 py-2">{inc.eventType}</td>
                      <td className="px-3 py-2 font-bold">{inc.copyEventCount}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            inc.locked ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {inc.warningLevel}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-500">
                        {new Date(inc.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODULE 6: WEBSITE CMS WORKFLOW (DRAFT -> PREVIEW -> APPROVED -> PUBLISHED) */}
      {section === 'cms' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#071A3D]">
                Website Content Management System (CMS)
              </h3>
              <p className="text-xs text-slate-500">
                Structured workflow: <strong>DRAFT → PREVIEW → APPROVED → PUBLISHED</strong>. Published changes update
                the public MTS homepage immediately.
              </p>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#0D47C9]">
              Workflow Status: {cmsConfig?.workflowStatus || 'PUBLISHED'}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">Hero Eyebrow</label>
              <input
                type="text"
                value={cmsDraft.heroEyebrow}
                onChange={(e) => setCmsDraft((d) => ({ ...d, heroEyebrow: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Hero Headline</label>
              <input
                type="text"
                value={cmsDraft.heroHeadline}
                onChange={(e) => setCmsDraft((d) => ({ ...d, heroHeadline: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">Hero Subheadline</label>
            <input
              type="text"
              value={cmsDraft.heroSubheadline}
              onChange={(e) => setCmsDraft((d) => ({ ...d, heroSubheadline: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">Hero Description</label>
            <textarea
              rows={3}
              value={cmsDraft.heroDescription}
              onChange={(e) => setCmsDraft((d) => ({ ...d, heroDescription: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <div>
              <label className="block text-xs font-bold text-slate-700">Top Announcement Banner</label>
              <input
                type="text"
                value={cmsDraft.announcementBanner}
                onChange={(e) => setCmsDraft((d) => ({ ...d, announcementBanner: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <label className="flex items-center gap-2 pt-6 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={cmsDraft.announcementActive}
                onChange={(e) => setCmsDraft((d) => ({ ...d, announcementActive: e.target.checked }))}
                className="h-4 w-4 rounded"
              />
              Show Banner Live
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleCmsAction('SAVE_DRAFT')}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              1. Save Draft Preview
            </button>
            <button
              type="button"
              onClick={() => handleCmsAction('APPROVE_PREVIEW')}
              className="rounded-xl border border-amber-400 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              2. Mark Preview Approved
            </button>
            <button
              type="button"
              onClick={() => handleCmsAction('PUBLISH')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              3. Publish Live to Website
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
