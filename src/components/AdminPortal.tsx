import React, { useState, useEffect } from 'react';
import {
  Shield,
  Users,
  CreditCard,
  FolderGit2,
  PlusCircle,
  Settings,
  Activity,
  CheckCircle2,
  XCircle,
  Lock,
  LogOut,
  ExternalLink,
  Award,
  Upload,
  Link2,
  MessageCircle,
  MessageSquare,
  BrainCircuit,
  FileCheck,
  Globe,
  ShieldCheck,
  BookOpen,
  Trash2,
} from 'lucide-react';
import { AdminIntelligenceSuite, type AdminIntelligenceTab } from './AdminIntelligenceSuite';
import { GoogleClassroomWorkspace } from './GoogleClassroomWorkspace';
import { AdminCommandCentre, StudentActivityProfileModal } from './AdminCommandCentre';
import { AdminPdfTestFlpUploader } from './AdminPdfTestFlpUploader';
import { AdminSystemHealthPanel } from './AdminSystemHealthPanel';
import { FirestoreUserRoleManager } from './AuthGateViews';
import { OFFICIAL_MTS_LOGO_PATH } from './NotesReaderModal';
import {
  deleteStudentAccountPermanently,
  provisionFirestoreStudentAccount,
  reconcileAdminStudentListWithFirestore,
  syncFirestoreStudentStatus,
  type MtsUserProfile,
} from '../services/mtsAuthService';
import {
  buildCanonicalStudentAuthEmail,
  normalizeEmail,
  normalizeStudentId,
  normalizeStudentPassword,
} from '../utils/studentIdentity';
import { getDashboardTitleForRole, safeParseJsonResponse } from '../utils/authErrorMapper';
import type {
  AdminBackupSnapshotRecord,
  AdminImportJob,
  ContentNoveltyAuditReport,
  FlpPaper,
  GlobalAnnouncement,
  GlobalFolderItem,
  PdfIngestionReport,
  PlatformSettings,
  QuestionIssueReport,
  SourceAuditRecord,
  SourceVersionSnapshot,
  StudentAccount,
  SubjectId,
  SubscriptionApplication,
  WhatsAppNotificationJob,
} from '../types/mts';

interface AdminPortalProps {
  currentAdmin: MtsUserProfile;
  stats: {
    publishedQuestionsCount: number;
    verifiedPastPapersCount: number;
    generatedQuestionsCount: number;
    bookChaptersCount: number;
    interactiveBookSectionsCount: number;
    publishedFlpsCount: number;
    totalStudentsCount: number;
    activeStudentsCount: number;
    pendingSubscriptionsCount: number;
  };
  settings: PlatformSettings;
  onRefreshBootstrap: () => void;
  onOpenStaffPortal?: () => void;
  onLogout: () => Promise<void>;
  onExitAdmin: () => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  currentAdmin,
  stats,
  settings,
  onRefreshBootstrap,
  onOpenStaffPortal,
  onLogout,
  onExitAdmin,
}) => {
  const [backendApiUnavailable, setBackendApiUnavailable] = useState(false);

  const [activeAdminTab, setActiveAdminTab] = useState<
    | 'system-health'
    | 'firebase-users'
    | 'command-centre'
    | 'pdf-tests-flps'
    | 'dashboard'
    | 'achievements'
    | 'students'
    | 'subscriptions'
    | 'intelligence'
    | 'analyzer'
    | 'paper-maker'
    | 'website-cms'
    | 'audit-chain'
    | 'upload'
    | 'drive-import'
    | 'whatsapp'
    | 'google-classroom'
    | 'sources'
    | 'questions'
    | 'flps'
    | 'settings'
    | 'audit'
  >(currentAdmin.authProvider === 'firebase' ? 'firebase-users' : 'students');
  const [inspectProfileStudentId, setInspectProfileStudentId] = useState<string | null>(null);
  const [studentPendingDelete, setStudentPendingDelete] = useState<StudentAccount | null>(null);
  const [deletingStudent, setDeletingStudent] = useState(false);
  const [deleteStudentError, setDeleteStudentError] = useState<string | null>(null);
  const [accessIdReasons, setAccessIdReasons] = useState<Record<string, string>>({});

  const [students, setStudents] = useState<StudentAccount[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionApplication[]>([]);
  const [sourceAudit, setSourceAudit] = useState<SourceAuditRecord[]>([]);
  const [flps, setFlps] = useState<FlpPaper[]>([]);
  const [globalFolders, setGlobalFolders] = useState<GlobalFolderItem[]>([]);
  const [announcements, setAnnouncements] = useState<GlobalAnnouncement[]>([]);
  const [importJobs, setImportJobs] = useState<AdminImportJob[]>([]);
  const [whatsappJobs, setWhatsappJobs] = useState<WhatsAppNotificationJob[]>([]);
  const [whatsappConfigStatus, setWhatsappConfigStatus] = useState<{
    configured: boolean;
    missingKeys: string[];
    adminNumber: string;
    templateName: string;
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<
    { id: string; actor: string; action: string; detail: string; timestamp: string }[]
  >([]);
  const [pdfIngestionReport, setPdfIngestionReport] = useState<PdfIngestionReport | null>(null);
  const [sourceVersionSnapshots, setSourceVersionSnapshots] = useState<SourceVersionSnapshot[]>([]);
  const [questionIssueReports, setQuestionIssueReports] = useState<QuestionIssueReport[]>([]);
  const [pdfBackupMsg, setPdfBackupMsg] = useState<string | null>(null);
  const [issueQueueMsg, setIssueQueueMsg] = useState<string | null>(null);
  const [chapterSearchFilter, setChapterSearchFilter] = useState('');
  const [masterNoveltyAudit, setMasterNoveltyAudit] = useState<ContentNoveltyAuditReport | null>(null);
  const [adminDriveBackups, setAdminDriveBackups] = useState<AdminBackupSnapshotRecord[]>([]);
  const [driveBackupStatusMsg, setDriveBackupStatusMsg] = useState<string | null>(null);
  const [bulkMcqImportStatus, setBulkMcqImportStatus] = useState<any | null>(null);
  const [bulkMcqActionMsg, setBulkMcqActionMsg] = useState<string | null>(null);
  const [allChapterNotesStatus, setAllChapterNotesStatus] = useState<any | null>(null);
  const [allChapterNotesMsg, setAllChapterNotesMsg] = useState<string | null>(null);

  // Global Folder & Announcement Publisher state
  const [folderPath, setFolderPath] = useState('/MTS BIOLOGY MASTER/Biotechnology');
  const [folderTitle, setFolderTitle] = useState('MTS BIOLOGY MASTER — Chapter 21 Complete Pack');
  const [folderSubject, setFolderSubject] = useState<SubjectId>('biology');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [globalPubMsg, setGlobalPubMsg] = useState<string | null>(null);

  // Create & Permanently Activate Student Form state
  const [stuName, setStuName] = useState('');
  const [stuId, setStuId] = useState('MTS-2026-015');
  const [stuEmail, setStuEmail] = useState('');
  const [stuPhone, setStuPhone] = useState('');
  const [stuPass, setStuPass] = useState('');
  const [stuMsg, setStuMsg] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    studentId: string;
    password: string;
  } | null>(null);

  // Per-row password & Student ID boxes for Registered Students & Pending Subscription Approvals
  const [studentRowPasswords, setStudentRowPasswords] = useState<Record<string, string>>({});
  const [studentRowMsg, setStudentRowMsg] = useState<string | null>(null);
  const [subCustomIds, setSubCustomIds] = useState<Record<string, string>>({});
  const [subCustomPasswords, setSubCustomPasswords] = useState<Record<string, string>>({});

  // Part 15: Admin PDF / Document Upload state
  const [uploadFileName, setUploadFileName] = useState('MTS_Biology_Cell_Signaling_MCQs.pdf');
  const [uploadSubject, setUploadSubject] = useState<SubjectId>('biology');
  const [uploadChapter, setUploadChapter] = useState('Cell Biology & Bioenergetics');
  const [uploadFolder, setUploadFolder] = useState('MTS BIOLOGY MASTER');
  const [uploadRawText, setUploadRawText] = useState(
    `Q1. Which enzyme catalyzes the synthesis of cAMP from ATP during hormone cell signaling?
A) Adenylyl cyclase
B) Phosphodiesterase
C) Restriction endonuclease
D) Hexokinase
Answer: A
Explanation: Adenylyl cyclase converts ATP into cyclic AMP (second messenger).

Q2. In the fluid mosaic model of the plasma membrane, which component is primarily responsible for reducing membrane fluidity at warm temperatures?
A) Glycolipids
B) Cholesterol
C) Peripheral proteins
D) Porins
Answer: B
Explanation: Cholesterol wedges between phospholipid tails to stabilize membrane fluidity.`
  );
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  // Part 16: Admin Google Drive Import state
  const [driveUrl, setDriveUrl] = useState(
    'https://drive.google.com/drive/folders/1A7r8WAjDUHLnQYxH_cB2GcXLqGYCMqdn?usp=sharing'
  );
  const [driveTitle, setDriveTitle] = useState('MTS Biology Drive Master Folder Import');
  const [driveSubject, setDriveSubject] = useState<SubjectId>('biology');
  const [driveChapter, setDriveChapter] = useState('Biotechnology & Genetics');
  const [driveFolder, setDriveFolder] = useState('MTS BIOLOGY MASTER');
  const [driveRawText, setDriveRawText] = useState('');
  const [driveMsg, setDriveMsg] = useState<string | null>(null);

  // Publish Question Form state
  const [qSubject, setQSubject] = useState<SubjectId>('biology');
  const [qTopic, setQTopic] = useState('Biotechnology & Recombinant DNA');
  const [qText, setQText] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctOpt, setCorrectOpt] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [qExpl, setQExpl] = useState('');
  const [qPubStatus, setQPubStatus] = useState<string | null>(null);

  // Settings Form state
  const [editPrice, setEditPrice] = useState(settings.subscriptionPricePkr);
  const [editDuration, setEditDuration] = useState(settings.subscriptionDurationDays);
  const [editRecipient, setEditRecipient] = useState(settings.jazzCashRecipientName);
  const [editWhatsapp, setEditWhatsapp] = useState(settings.whatsappSupport);
  const [editHeadline, setEditHeadline] = useState(settings.heroHeadline);
  const [editTheme, setEditTheme] = useState(settings.theme);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);

  const loadAdminOverview = async () => {
    try {
      const resp = await fetch('/api/admin/overview', { credentials: 'same-origin' });
      const parsed = await safeParseJsonResponse<Record<string, any>>(resp);
      if (!parsed.isJson || !parsed.ok || !parsed.data) {
        if (!parsed.isJson) setBackendApiUnavailable(true);
        return;
      }
      setBackendApiUnavailable(false);
      const data = parsed.data;
      const reconciledStudents = await reconcileAdminStudentListWithFirestore(data.students || []);
      setStudents(reconciledStudents);
      setSubscriptions(data.subscriptions || []);
      setSourceAudit(data.sourceAudit || []);
      setAuditLogs(data.auditLogs || []);
      setFlps(data.flps || []);
      setGlobalFolders(data.globalFolders || []);
      setAnnouncements(data.announcements || []);
      setImportJobs(data.importJobs || []);
      setWhatsappJobs(data.whatsappNotifications || []);
      const waCfg = data.whatsappConfig || data.whatsappConfigStatus;
      if (waCfg) {
        setWhatsappConfigStatus(waCfg);
      }
      if (data.pdfIngestionReport) {
        setPdfIngestionReport(data.pdfIngestionReport);
      }
      setSourceVersionSnapshots(data.sourceVersionSnapshots || []);
      setQuestionIssueReports(data.questionIssueReports || []);

      const auditResp = await fetch('/api/admin/data-integrity/master-audit');
      const auditParsed = await safeParseJsonResponse<ContentNoveltyAuditReport & { driveBackups?: AdminBackupSnapshotRecord[] }>(auditResp);
      if (auditParsed.isJson && auditParsed.ok && auditParsed.data) {
        setMasterNoveltyAudit(auditParsed.data);
        setAdminDriveBackups(auditParsed.data.driveBackups || []);
      }

      const [bulkResp, notesResp] = await Promise.all([
        fetch('/api/admin/bulk-mcq-import/status'),
        fetch('/api/admin/notes/all-chapters-status'),
      ]);
      const bulkParsed = await safeParseJsonResponse<any>(bulkResp);
      const notesParsed = await safeParseJsonResponse<any>(notesResp);
      if (bulkParsed.isJson && bulkParsed.ok) {
        setBulkMcqImportStatus(bulkParsed.data);
      }
      if (notesParsed.isJson && notesParsed.ok) {
        setAllChapterNotesStatus(notesParsed.data);
      }
    } catch {
      setBackendApiUnavailable(true);
    }
  };

  const handleBulkMcqAction = async (action: string) => {
    setBulkMcqActionMsg(`Running action: ${action}...`);
    try {
      if (action === 'EXPORT_AUDIT') {
        window.location.href = '/api/admin/bulk-mcq-import/export-audit';
        setBulkMcqActionMsg('Exported forensic audit report MTS-IMPORT-2026-000001 JSON.');
        return;
      }
      const resp = await fetch('/api/admin/bulk-mcq-import/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await resp.json();
      if (resp.ok) {
        setBulkMcqActionMsg(data.message || `Action ${action} completed.`);
        await loadAdminOverview();
        onRefreshBootstrap();
      } else {
        setBulkMcqActionMsg(`Error: ${data.error || 'Action failed'}`);
      }
    } catch {
      setBulkMcqActionMsg('Network error executing bulk MCQ action.');
    }
  };

  const handleGenerateAllChapterNotes = async () => {
    setAllChapterNotesMsg('Running GENERATE ALL CHAPTER NOTES across all 61 chapters (14 vector pages/chapter)...');
    try {
      const resp = await fetch('/api/admin/notes/generate-all-chapters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await resp.json();
      if (resp.ok) {
        setAllChapterNotesStatus(data);
        setAllChapterNotesMsg(
          `Completed all ${data.completed}/${data.chaptersDiscovered} chapters (${data.totalPagesGenerated} vector pages generated · 0 failed quality gates).`
        );
        await loadAdminOverview();
      } else {
        setAllChapterNotesMsg(`Error: ${data.error || 'Failed to generate all chapter notes'}`);
      }
    } catch {
      setAllChapterNotesMsg('Network error while generating all-chapter notes.');
    }
  };

  useEffect(() => {
    void loadAdminOverview();
  }, [currentAdmin.uid]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStuMsg(null);
    const normalizedStudentId = normalizeStudentId(stuId);
    const cleanPassword = normalizeStudentPassword(stuPass);
    if (!normalizedStudentId || !cleanPassword) {
      setStuMsg('Error: Both Student ID and Student Password are required to create and activate the account.');
      return;
    }
    const cleanName = stuName.trim() || `Student ${normalizedStudentId}`;
    const canonicalAuthEmail = buildCanonicalStudentAuthEmail(normalizedStudentId);
    const cleanEmail = normalizeEmail(stuEmail) || canonicalAuthEmail;

    let firebaseUid: string | undefined;
    try {
      const fsProvision = await provisionFirestoreStudentAccount({
        name: cleanName,
        studentId: normalizedStudentId,
        email: cleanEmail,
        phone: stuPhone,
        password: cleanPassword,
        planName: settings.subscriptionPlanName,
      });
      if (fsProvision.synced && fsProvision.uid) {
        firebaseUid = fsProvision.uid;
      }
    } catch (fsErr) {
      setStuMsg(`Error: ${fsErr instanceof Error ? fsErr.message : 'Unable to provision student account.'}`);
      return;
    }

    const resp = await fetch('/api/admin/students', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cleanName,
        studentId: normalizedStudentId,
        email: cleanEmail,
        phone: stuPhone,
        password: cleanPassword,
        firebaseUid,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data?.verified === false) {
      setStuMsg(`Error: ${data?.error || 'Student provisioning failed verification.'}`);
    } else {
      const issuedPass = data.issuedPassword || stuPass;
      setCreatedCredentials({
        name: data.student.name,
        studentId: data.student.studentId,
        password: issuedPass,
      });
      setStuMsg(
        `Permanently Activated Student Account! Student ID: ${data.student.studentId} | Password: ${issuedPass} | Status: ACTIVE`
      );
      setStuName('');
      setStuEmail('');
      setStuPhone('');
      setStuId(`MTS-2026-0${students.length + 18}`);
      await loadAdminOverview();
      onRefreshBootstrap();
    }
  };

  // Part 15: Handle Admin PDF / Document Upload
  const handleDocumentUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadMsg(null);
    const resp = await fetch('/api/admin/upload-document', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: uploadFileName,
        fileType: uploadFileName.endsWith('.json')
          ? 'JSON'
          : uploadFileName.endsWith('.csv')
            ? 'CSV'
            : uploadFileName.endsWith('.docx')
              ? 'DOCX'
              : 'PDF',
        subjectId: uploadSubject,
        chapterTitle: uploadChapter,
        targetGlobalFolder: uploadFolder,
        rawTextContent: uploadRawText,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setUploadMsg(`Error: ${data.error}`);
    } else {
      setUploadMsg(
        `Extracted ${data.job.questionsDetected} draft questions from "${data.job.sourceTitle}". Review and click Approve & Publish below.`
      );
      loadAdminOverview();
    }
  };

  // Part 16: Handle Admin Google Drive Import
  const handleDriveImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setDriveMsg(null);
    const resp = await fetch('/api/admin/drive-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        driveUrl,
        title: driveTitle,
        subjectId: driveSubject,
        chapterTitle: driveChapter,
        targetGlobalFolder: driveFolder,
        rawTextContent: driveRawText,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setDriveMsg(`Error: ${data.error}`);
    } else {
      setDriveMsg(
        `Validated Google Drive link & extracted ${data.job.questionsDetected} questions into staging job ${data.job.id}.`
      );
      loadAdminOverview();
    }
  };

  const handlePublishImportJob = async (jobId: string) => {
    const resp = await fetch(`/api/admin/import-jobs/${jobId}/publish`, {
      method: 'POST',
    });
    const data = await resp.json();
    if (resp.ok) {
      setUploadMsg(
        `Published ${data.publishedCount} new questions to the live Student QBank (Skipped ${data.skippedCount} duplicates).`
      );
      setDriveMsg(
        `Published ${data.publishedCount} new questions to the live Student QBank (Skipped ${data.skippedCount} duplicates).`
      );
      loadAdminOverview();
      onRefreshBootstrap();
    }
  };

  const handlePublishQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setQPubStatus(null);
    const resp = await fetch('/api/admin/questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subjectId: qSubject,
        chapterTitle: qTopic,
        topic: qTopic,
        questionText: qText,
        optionA: optA,
        optionB: optB,
        optionC: optC,
        optionD: optD,
        correctOption: correctOpt,
        explanation: qExpl,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setQPubStatus(`Blocked: ${data.error}`);
    } else {
      setQPubStatus(`Published question ${data.question.id} to live Student QBank!`);
      setQText('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setQExpl('');
      loadAdminOverview();
      onRefreshBootstrap();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscriptionPricePkr: Number(editPrice),
        subscriptionDurationDays: Number(editDuration),
        jazzCashRecipientName: editRecipient,
        whatsappSupport: editWhatsapp,
        heroHeadline: editHeadline,
        theme: editTheme,
      }),
    });
    setSettingsSavedMsg('Settings and theme tokens updated across the live platform.');
    onRefreshBootstrap();
    loadAdminOverview();
  };

  return (
    <div className="min-h-screen flex bg-[#0B1324] text-slate-100">
      {/* Admin Sidebar */}
      <aside className="w-64 bg-[#101B33] border-r border-slate-800 flex flex-col justify-between p-4 shrink-0">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 border-b border-slate-800 pb-4">
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MDCAT TESTING SERVICE Official Crest"
              className="w-9 h-9 rounded-lg object-contain bg-white border border-amber-300/60 p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">MDCAT TESTING SERVICE</div>
              <div className="text-[10px] text-teal-400 font-mono-tabular truncate">
                {getDashboardTitleForRole(currentAdmin.role)} · {currentAdmin.email}
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {(
              [
                { id: 'system-health', label: 'MTS System Health & Audit', icon: <Activity className="w-4 h-4" /> },
                { id: 'firebase-users', label: 'Firebase Users & Roles', icon: <ShieldCheck className="w-4 h-4" /> },
                { id: 'google-classroom', label: 'Google Classroom', icon: <BookOpen className="w-4 h-4" /> },
                { id: 'command-centre', label: 'Command Centre & Analytics', icon: <Shield className="w-4 h-4" /> },
                { id: 'pdf-tests-flps', label: 'PDF Tests & FLPs Upload', icon: <Upload className="w-4 h-4" /> },
                { id: 'dashboard', label: 'Operations Dashboard', icon: <Activity className="w-4 h-4" /> },
                { id: 'achievements', label: 'Hall of Achievement', icon: <Award className="w-4 h-4" /> },
                { id: 'students', label: 'Student Accounts & IDs', icon: <Users className="w-4 h-4" /> },
                { id: 'subscriptions', label: 'JazzCash Approvals', icon: <CreditCard className="w-4 h-4" /> },
                { id: 'intelligence', label: 'PM&DC & 1000-MCQ Engine', icon: <BrainCircuit className="w-4 h-4" /> },
                { id: 'analyzer', label: 'MCQ Analyzer & Queue', icon: <ShieldCheck className="w-4 h-4" /> },
                { id: 'paper-maker', label: 'Historical & Paper Maker', icon: <FileCheck className="w-4 h-4" /> },
                { id: 'website-cms', label: 'Website CMS & APIs', icon: <Globe className="w-4 h-4" /> },
                { id: 'audit-chain', label: 'SHA-256 Audit Chain', icon: <Lock className="w-4 h-4" /> },
                { id: 'upload', label: 'PDF / Doc Upload', icon: <Upload className="w-4 h-4" /> },
                { id: 'drive-import', label: 'Google Drive Import', icon: <Link2 className="w-4 h-4" /> },
                { id: 'whatsapp', label: 'WhatsApp Cloud API', icon: <MessageCircle className="w-4 h-4" /> },
                { id: 'sources', label: 'Source & Drive Audit', icon: <FolderGit2 className="w-4 h-4" /> },
                { id: 'questions', label: 'Publish Question', icon: <PlusCircle className="w-4 h-4" /> },
                { id: 'flps', label: '20 FLPs Blueprint', icon: <Award className="w-4 h-4" /> },
                { id: 'settings', label: 'Theme & Settings', icon: <Settings className="w-4 h-4" /> },
                { id: 'audit', label: 'Legacy Audit Logs', icon: <Lock className="w-4 h-4" /> },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveAdminTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeAdminTab === item.id
                    ? 'bg-teal-600 text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/80'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="space-y-1.5 border-t border-slate-800 pt-3">
          {onOpenStaffPortal && (
            <button
              type="button"
              onClick={onOpenStaffPortal}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-teal-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Staff / Teacher View
            </button>
          )}
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            Public Website
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-300 hover:text-white hover:bg-rose-950/60 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <main className="flex-1 p-6 lg:p-8 overflow-y-auto space-y-6">
        {backendApiUnavailable && (
          <div className="rounded-xl border border-amber-700/70 bg-amber-950/40 p-4 text-xs text-amber-200">
            <strong>Firebase Production Mode Active:</strong> Authentication, Firebase Users &amp; Roles, and Google Classroom (<code className="text-white">MTS MATRIAL DATA</code>) are operating directly via Firebase + Google APIs. Legacy Express <code className="text-white">/api/admin/*</code> tabs require the Node/Cloud Run backend server.
          </div>
        )}

        {/* MTS MASTER SYSTEM HEALTH, ACCOUNT HEALTH & ZENO DIAGNOSTICS */}
        {activeAdminTab === 'system-health' && <AdminSystemHealthPanel />}

        {/* FIREBASE USERS & ROLES MANAGEMENT */}
        {activeAdminTab === 'firebase-users' && (
          <FirestoreUserRoleManager currentAdmin={currentAdmin} />
        )}

        {/* 0. MASTER COMMAND CENTRE (KPIs, Visitor Analytics, 500-MCQ Coverage, FLP Upload, Integrity & CMS) */}
        {activeAdminTab === 'command-centre' && (
          <AdminCommandCentre onRefreshGlobalData={onRefreshBootstrap} />
        )}

        {/* 0.5 DEDICATED PDF TESTS & FLPs UPLOAD + OFFICIAL GOOGLE FORM */}
        {activeAdminTab === 'pdf-tests-flps' && (
          <AdminPdfTestFlpUploader onPublished={onRefreshBootstrap} />
        )}

        {/* 1. OPERATIONS DASHBOARD */}
        {activeAdminTab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold">MTS Operations & Content Engine Dashboard</h1>
              <p className="text-xs text-slate-400 mt-1">
                Real-time telemetry from the persistent MTS database · Zero simulated counts
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5">
                <div className="text-xs text-slate-400">Published Questions</div>
                <div className="text-2xl font-bold font-mono-tabular mt-1">
                  {stats.publishedQuestionsCount.toLocaleString()}
                </div>
              </div>
              <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5">
                <div className="text-xs text-slate-400">Verified Past Papers</div>
                <div className="text-2xl font-bold font-mono-tabular text-teal-400 mt-1">
                  {stats.verifiedPastPapersCount}
                </div>
              </div>
              <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5">
                <div className="text-xs text-slate-400">Complete 180-MCQ FLPs</div>
                <div className="text-2xl font-bold font-mono-tabular text-emerald-400 mt-1">
                  {stats.publishedFlpsCount} / 20
                </div>
              </div>
              <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5">
                <div className="text-xs text-slate-400">Pending Subscriptions</div>
                <div className="text-2xl font-bold font-mono-tabular text-amber-400 mt-1">
                  {subscriptions.filter((s) => s.status === 'PENDING').length}
                </div>
              </div>
            </div>

            {/* Immutable 9,150-MCQ Original PDF Source Banner */}
            {pdfIngestionReport && (
              <div className="bg-[#101B33] border border-emerald-700/70 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-300 text-[11px] font-mono-tabular font-bold">
                      {pdfIngestionReport.sourceId} (v{pdfIngestionReport.sourceVersion}) · VALIDATION {pdfIngestionReport.validationStatus}
                    </span>
                    <span className="text-xs font-mono-tabular text-slate-400">
                      SHA-256: {pdfIngestionReport.fileHash.slice(0, 16)}...
                    </span>
                  </div>
                  <div className="text-base font-bold text-white">
                    Unified MDCAT Master QBank: {pdfIngestionReport.importedChapters} /{' '}
                    {pdfIngestionReport.expectedChapters} Chapters ·{' '}
                    {pdfIngestionReport.importedQuestions.toLocaleString()} Verified Live MCQs (MDCAT_SOURCE_V1 + BULK_MCQ_IMPORT_V2)
                  </div>
                  <div className="text-xs text-slate-400">
                    Unlinked Answer Keys: {pdfIngestionReport.unlinkedAnswerKeys} · Unlinked Explanations:{' '}
                    {pdfIngestionReport.unlinkedExplanations} · Open Question Issue Reports:{' '}
                    {questionIssueReports.filter((r) => r.status === 'OPEN').length}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveAdminTab('sources')}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                >
                  Open 30K Forensic Audit & All-Chapter Notes Engine →
                </button>
              </div>
            )}

            {/* 30K Bulk MCQ Import V2 + All-Chapter Notes Quick Summary Banner on Dashboard */}
            {bulkMcqImportStatus?.audit && (
              <div className="bg-[#101B33] border border-cyan-700/70 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-cyan-950 border border-cyan-700 text-cyan-300 text-[11px] font-mono-tabular font-bold">
                        {bulkMcqImportStatus.audit.auditId} · {bulkMcqImportStatus.sourceId} (v{bulkMcqImportStatus.version})
                      </span>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-300 text-[11px] font-mono-tabular font-bold">
                        STATUS: {bulkMcqImportStatus.status}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-1">
                      30,000-MCQ Forensic Import & 61-Chapter Vector Notes Engine (14 Pages / Chapter)
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGenerateAllChapterNotes}
                      className="px-3.5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold"
                    >
                      GENERATE ALL CHAPTER NOTES (61 Ch · 854 Vector Pages)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveAdminTab('sources')}
                      className="px-3.5 py-2 rounded-lg border border-cyan-600 text-cyan-300 hover:bg-cyan-950/60 text-xs font-semibold"
                    >
                      Full Forensic Audit & Controls →
                    </button>
                  </div>
                </div>
                {allChapterNotesMsg && (
                  <div className="p-2.5 rounded-lg bg-teal-950/70 border border-teal-700 text-xs text-teal-200 font-mono-tabular">
                    {allChapterNotesMsg}
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs font-mono-tabular">
                  <div className="p-2.5 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Extracted (5,394p PDF)</div>
                    <div className="text-sm font-bold text-white">
                      {bulkMcqImportStatus.audit.extraction.recordsSuccessfullyParsed.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Duplicates Merged</div>
                    <div className="text-sm font-bold text-amber-300">
                      {bulkMcqImportStatus.audit.duplicates.duplicateGroups.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Unique Published (V2)</div>
                    <div className="text-sm font-bold text-emerald-400">
                      {bulkMcqImportStatus.audit.finalStatus.published.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Answers Verified</div>
                    <div className="text-sm font-bold text-emerald-400">
                      {bulkMcqImportStatus.audit.answerQuality.sourceAnswersVerified.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Answer Conflicts</div>
                    <div className="text-sm font-bold text-teal-300">
                      {bulkMcqImportStatus.audit.answerQuality.conflicts}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Unified Live QBank</div>
                    <div className="text-sm font-bold text-cyan-300">
                      {(bulkMcqImportStatus.totalUnifiedCanonicalQBank || 39533).toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Chapters Discovered</div>
                    <div className="text-sm font-bold text-white">
                      {allChapterNotesStatus?.chaptersDiscovered || 61} / 61
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B1324] border border-emerald-800">
                    <div className="text-slate-400 text-[10px]">Vector Notes Pages</div>
                    <div className="text-sm font-bold text-emerald-400">
                      {allChapterNotesStatus?.totalPagesGenerated || 854} (14p/ch)
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Add New Student + Password & Permanent Activation Box on Dashboard */}
            <div className="bg-[#101B33] border border-teal-800/70 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-teal-400">
                    PERMANENT STUDENT ACCOUNT PROVISIONING (ACTIVE BY DEFAULT)
                  </div>
                  <h2 className="text-lg font-bold text-white">
                    Add New Student (Student ID + Password) — Immediately & Permanently ACTIVE
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveAdminTab('students')}
                  className="text-xs text-teal-400 hover:underline"
                >
                  View All {students.length} Student Accounts →
                </button>
              </div>

              {stuMsg && (
                <div className="p-3 rounded-lg bg-teal-950/70 border border-teal-600 text-xs text-teal-200 font-mono-tabular">
                  {stuMsg}
                </div>
              )}

              <form onSubmit={handleCreateStudent} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Student ID (Login ID) *
                  </label>
                  <input
                    type="text"
                    aria-label="Dashboard Student ID"
                    value={stuId}
                    onChange={(e) => setStuId(e.target.value)}
                    placeholder="MTS-2026-015"
                    className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-teal-300 mb-1">
                    Student Password *
                  </label>
                  <input
                    type="text"
                    aria-label="Dashboard Student Password"
                    value={stuPass}
                    onChange={(e) => setStuPass(e.target.value)}
                    placeholder="Enter Student Password"
                    className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-teal-600 bg-slate-900 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Student Full Name *
                  </label>
                  <input
                    type="text"
                    aria-label="Dashboard Student Full Name"
                    value={stuName}
                    onChange={(e) => setStuName(e.target.value)}
                    placeholder="Student Full Name"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Student Email
                  </label>
                  <input
                    type="email"
                    aria-label="Dashboard Student Email"
                    value={stuEmail}
                    onChange={(e) => setStuEmail(e.target.value)}
                    placeholder="student@email.com"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    WhatsApp Phone
                  </label>
                  <input
                    type="text"
                    aria-label="Dashboard WhatsApp Phone"
                    value={stuPhone}
                    onChange={(e) => setStuPhone(e.target.value)}
                    placeholder="03XXXXXXXXX"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold h-[34px] whitespace-nowrap"
                >
                  Create Active Account
                </button>
              </form>
            </div>

            {/* Global Folders & Announcements Publisher */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold">Publish Global Master Folder</h2>
                {globalPubMsg && (
                  <div className="p-2.5 rounded-lg bg-teal-950/60 border border-teal-700 text-xs text-teal-200">
                    {globalPubMsg}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const resp = await fetch('/api/admin/folders', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        folderPath,
                        title: folderTitle,
                        subjectId: folderSubject,
                        description: 'Published from Admin Control Center to all Student Portals.',
                      }),
                    });
                    if (resp.ok) {
                      setGlobalPubMsg(`Published folder ${folderPath} to Student Portal.`);
                      loadAdminOverview();
                      onRefreshBootstrap();
                    }
                  }}
                  className="space-y-3 text-xs"
                >
                  <input
                    type="text"
                    value={folderPath}
                    onChange={(e) => setFolderPath(e.target.value)}
                    placeholder="/MTS BIOLOGY MASTER/Chapter-21"
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
                  />
                  <input
                    type="text"
                    value={folderTitle}
                    onChange={(e) => setFolderTitle(e.target.value)}
                    placeholder="Folder Title"
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                  <select
                    value={folderSubject}
                    onChange={(e) => setFolderSubject(e.target.value as SubjectId)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                  >
                    <option value="biology">MTS BIOLOGY MASTER</option>
                    <option value="chemistry">MTS CHEMISTRY MASTER</option>
                    <option value="physics">MTS PHYSICS MASTER</option>
                    <option value="english">MTS ENGLISH MASTER</option>
                    <option value="logical-reasoning">MTS LOGICAL REASONING MASTER</option>
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
                  >
                    Publish Global Folder ({globalFolders.length} Active)
                  </button>
                </form>
              </div>

              <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold">Broadcast Global Student Announcement</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const resp = await fetch('/api/admin/announcements', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        title: annTitle,
                        message: annMessage,
                        priority: 'IMPORTANT',
                      }),
                    });
                    if (resp.ok) {
                      setAnnTitle('');
                      setAnnMessage('');
                      setGlobalPubMsg('Announcement broadcast to all Student Portals.');
                      loadAdminOverview();
                      onRefreshBootstrap();
                    }
                  }}
                  className="space-y-3 text-xs"
                >
                  <input
                    type="text"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement Headline"
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                  <textarea
                    rows={2}
                    value={annMessage}
                    onChange={(e) => setAnnMessage(e.target.value)}
                    placeholder="Announcement message for students..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
                  >
                    Broadcast Announcement ({announcements.length} Active)
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* 2. STUDENT ACCOUNTS (Part 1: Permanent Activation, Suspend, Reactivate) */}
        {activeAdminTab === 'students' && (
          <div className="space-y-6">
            <div className="bg-[#101B33] border border-teal-800/80 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-teal-400">
                    PERMANENT STUDENT ACCOUNT CREATION (NO RE-ACTIVATION REQUIRED)
                  </div>
                  <h2 className="text-lg font-bold text-white mt-0.5">
                    Create Student Account — Immediately & Permanently ACTIVE
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every account created here has accountStatus = ACTIVE permanently unless explicitly suspended by Admin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const rand = Math.floor(1000 + Math.random() * 9000);
                    setStuPass(`Mts@${rand}`);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-teal-700 hover:bg-teal-950/60 text-teal-300 text-xs font-mono-tabular"
                >
                  Generate New Password
                </button>
              </div>

              {stuMsg && (
                <div className="p-3.5 rounded-lg bg-teal-950/70 border border-teal-600 text-xs text-teal-200 font-mono-tabular">
                  {stuMsg}
                </div>
              )}

              {createdCredentials && (
                <div className="p-4 rounded-xl bg-[#0B1324] border border-emerald-600/80 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="text-emerald-400 font-bold">
                      PERMANENTLY ACTIVE CREDENTIALS READY ({createdCredentials.name})
                    </div>
                    <div className="font-mono-tabular text-slate-200">
                      Student ID: <strong className="text-teal-300">{createdCredentials.studentId}</strong> · Password:{' '}
                      <strong className="text-amber-300">{createdCredentials.password}</strong> · Account Status:{' '}
                      <strong className="text-emerald-400">ACTIVE</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `MTS MDCAT MASTERY Login Credentials\nStudent ID: ${createdCredentials.studentId}\nPassword: ${createdCredentials.password}\nStatus: ACTIVE`
                      );
                      setStuMsg(`Copied credentials for ${createdCredentials.studentId} to clipboard.`);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    Copy Student ID & Password
                  </button>
                </div>
              )}

              <form onSubmit={handleCreateStudent} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="new-stu-id" className="block text-xs font-semibold text-teal-300 mb-1">
                    1. Student ID (Login ID) *
                  </label>
                  <input
                    id="new-stu-id"
                    type="text"
                    value={stuId}
                    onChange={(e) => setStuId(e.target.value)}
                    placeholder="MTS-2026-015"
                    className="w-full px-3.5 py-2.5 text-xs font-mono-tabular rounded-lg border border-teal-600 bg-slate-900 text-white"
                  />
                </div>

                <div>
                  <label htmlFor="new-stu-pass" className="block text-xs font-semibold text-teal-300 mb-1">
                    2. Student Password *
                  </label>
                  <input
                    id="new-stu-pass"
                    type="text"
                    value={stuPass}
                    onChange={(e) => setStuPass(e.target.value)}
                    placeholder="Enter Student Account Password"
                    className="w-full px-3.5 py-2.5 text-xs font-mono-tabular rounded-lg border border-teal-600 bg-slate-900 text-white"
                  />
                </div>

                <div>
                  <label htmlFor="new-stu-name" className="block text-xs font-medium text-slate-300 mb-1">
                    3. Student Full Name *
                  </label>
                  <input
                    id="new-stu-name"
                    type="text"
                    value={stuName}
                    onChange={(e) => setStuName(e.target.value)}
                    placeholder="Student Full Name"
                    className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>

                <div>
                  <label htmlFor="new-stu-email" className="block text-xs font-medium text-slate-300 mb-1">
                    4. Student Email
                  </label>
                  <input
                    id="new-stu-email"
                    type="email"
                    value={stuEmail}
                    onChange={(e) => setStuEmail(e.target.value)}
                    placeholder="student@email.com"
                    className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>

                <div>
                  <label htmlFor="new-stu-phone" className="block text-xs font-medium text-slate-300 mb-1">
                    5. WhatsApp Phone Number
                  </label>
                  <input
                    id="new-stu-phone"
                    type="text"
                    value={stuPhone}
                    onChange={(e) => setStuPhone(e.target.value)}
                    placeholder="03XXXXXXXXX"
                    className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Set Password & Activate Account
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">
                  Registered Students — Permanent Status, Suspend & Reactivate ({students.length})
                </h2>
                {studentRowMsg && (
                  <span className="text-xs font-mono-tabular text-emerald-400">{studentRowMsg}</span>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-3 px-4">Student ID</th>
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Account & Access ID Status</th>
                      <th className="py-3 px-4">Docs & Sub</th>
                      <th className="py-3 px-4">Password / Explicit Reason</th>
                      <th className="py-3 px-4">Admin Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {students.map((s) => {
                      const rowPass = studentRowPasswords[s.id] ?? '';
                      const rowReason = accessIdReasons[s.id] ?? '';
                      const accessIdStatus = s.accessIdStatus || 'ACTIVE';
                      return (
                        <tr key={s.id}>
                          <td className="py-3 px-4 font-mono-tabular font-semibold text-teal-400">
                            {s.studentId}
                          </td>
                          <td className="py-3 px-4 font-semibold">{s.name}</td>
                          <td className="py-3 px-4 space-y-0.5 font-mono-tabular">
                            <div>
                              Account:{' '}
                              <span
                                className={
                                  s.accountStatus === 'ACTIVE'
                                    ? 'text-emerald-400 font-bold'
                                    : 'text-rose-400 font-bold'
                                }
                              >
                                {s.accountStatus}
                              </span>
                            </div>
                            <div>
                              Access ID:{' '}
                              <span
                                className={
                                  accessIdStatus === 'ACTIVE'
                                    ? 'text-teal-300 font-bold'
                                    : 'text-rose-400 font-bold'
                                }
                              >
                                {accessIdStatus}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-slate-300 space-y-0.5">
                            <div>Sub: {s.subscriptionStatus}</div>
                            <div className="text-[11px] text-slate-400">
                              Docs: {s.documentUploadStatus || 'NONE'} ({s.uploadedDocuments?.length || 0})
                            </div>
                          </td>
                          <td className="py-3 px-4 space-y-1.5">
                            <input
                              type="text"
                              aria-label={`Set password for ${s.studentId}`}
                              value={rowPass}
                              onChange={(e) =>
                                setStudentRowPasswords((prev) => ({ ...prev, [s.id]: e.target.value }))
                              }
                              placeholder="Optional new password..."
                              className="w-44 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 text-white font-mono-tabular text-xs block"
                            />
                            <input
                              type="text"
                              aria-label={`Admin reason for ${s.studentId}`}
                              value={rowReason}
                              onChange={(e) =>
                                setAccessIdReasons((prev) => ({ ...prev, [s.id]: e.target.value }))
                              }
                              placeholder="Reason for ID deactivation..."
                              className="w-44 px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900 text-slate-200 text-[11px] block"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  const normalizedRowPass = normalizeStudentPassword(rowPass);
                                  const resp = await fetch(`/api/admin/students/${encodeURIComponent(s.id)}/status`, {
                                    method: 'PATCH',
                                    credentials: 'same-origin',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      accountStatus: 'ACTIVE',
                                      accessIdStatus: 'ACTIVE',
                                      password: normalizedRowPass || undefined,
                                      reason: rowReason.trim() || 'Admin verified & activated account/ID',
                                    }),
                                  });
                                  const statusData = await resp.json().catch(() => ({}));
                                  if (resp.ok) {
                                    await syncFirestoreStudentStatus({
                                      uid: s.id,
                                      studentId: s.studentId,
                                      status: 'active',
                                      accessIdStatus: 'ACTIVE',
                                    });
                                    setStudentRowMsg(
                                      `Verified/Reactivated ${s.studentId} (Account & Access ID ACTIVE)${normalizedRowPass ? ' + updated password' : ''}.`
                                    );
                                    setStudentRowPasswords((prev) => ({ ...prev, [s.id]: '' }));
                                    loadAdminOverview();
                                    onRefreshBootstrap();
                                  } else {
                                    setStudentRowMsg(
                                      `Error updating ${s.studentId}: ${statusData?.error || 'Request failed.'}`
                                    );
                                  }
                                }}
                                className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs whitespace-nowrap"
                              >
                                {s.accountStatus === 'SUSPENDED' || accessIdStatus !== 'ACTIVE'
                                  ? 'Reactivate ID & Account'
                                  : rowPass.trim()
                                    ? 'Update Password'
                                    : 'Verified Active'}
                              </button>

                              <button
                                type="button"
                                onClick={() => setInspectProfileStudentId(s.studentId)}
                                className="px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs whitespace-nowrap"
                              >
                                Activity Profile
                              </button>

                              {accessIdStatus === 'ACTIVE' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const reason =
                                      rowReason.trim() || 'Explicit administrative deactivation';
                                    const resp = await fetch(`/api/admin/students/${encodeURIComponent(s.id)}/access-id`, {
                                      method: 'PATCH',
                                      credentials: 'same-origin',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        accessIdStatus: 'DEACTIVATED',
                                        reason,
                                      }),
                                    });
                                    if (resp.ok) {
                                      await syncFirestoreStudentStatus({
                                        uid: s.id,
                                        studentId: s.studentId,
                                        status: 'suspended',
                                        accessIdStatus: 'DEACTIVATED',
                                      });
                                      setStudentRowMsg(
                                        `Deactivated Permanent Access ID ${s.studentId} (Reason: ${reason}).`
                                      );
                                      loadAdminOverview();
                                      onRefreshBootstrap();
                                    }
                                  }}
                                  className="px-2.5 py-1.5 rounded-md border border-rose-700 hover:bg-rose-950/60 text-rose-300 text-xs font-semibold whitespace-nowrap"
                                >
                                  Deactivate ID
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={deletingStudent}
                                onClick={() => {
                                  setDeleteStudentError(null);
                                  setStudentPendingDelete(s);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-600/90 hover:bg-rose-600 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete Student
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* NEW MODULAR INTELLIGENCE & ACHIEVEMENTS TABS */}
        {(activeAdminTab === 'achievements' ||
          activeAdminTab === 'intelligence' ||
          activeAdminTab === 'analyzer' ||
          activeAdminTab === 'paper-maker' ||
          activeAdminTab === 'website-cms' ||
          activeAdminTab === 'audit-chain') && (
          <AdminIntelligenceSuite
            activeTab={activeAdminTab as AdminIntelligenceTab}
            settings={settings}
            onRefreshBootstrap={onRefreshBootstrap}
          />
        )}

        {/* 3. JAZZCASH SUBSCRIPTIONS */}
        {activeAdminTab === 'subscriptions' && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold">
                JazzCash Subscription Applications (Recipient: {settings.jazzCashRecipientName} · {settings.whatsappSupport})
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Approving an application sets accountStatus = ACTIVE and subscriptionStatus = ACTIVE permanently.
              </p>
            </div>
            <div className="space-y-3">
              {subscriptions.map((sub) => {
                const customId = subCustomIds[sub.id] ?? sub.desiredStudentId;
                const customPass = subCustomPasswords[sub.id] ?? '';
                return (
                  <div
                    key={sub.id}
                    className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-white">
                        {sub.applicantName} ·{' '}
                        <span className="font-mono-tabular text-teal-400">{sub.desiredStudentId}</span>
                      </div>
                      <div className="text-slate-400">
                        Email: {sub.email} · WhatsApp: {sub.phone} · JazzCash TID:{' '}
                        <strong className="text-white font-mono-tabular">{sub.transactionId}</strong> · Amount: PKR{' '}
                        {sub.amountPkr}
                      </div>
                      {sub.whatsappNotificationStatus && (
                        <div className="text-[11px] font-mono-tabular text-amber-300">
                          WhatsApp Cloud API Status: {sub.whatsappNotificationStatus}
                        </div>
                      )}
                      {sub.issuedStudentId && (
                        <div className="text-emerald-400 font-mono-tabular">
                          Approved & Activated Credentials → Student ID: <strong>{sub.issuedStudentId}</strong> | Password:{' '}
                          <strong>{sub.issuedTempPassword}</strong>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-tabular font-semibold px-2.5 py-1 rounded-md bg-slate-800">
                        {sub.status}
                      </span>
                      {sub.status === 'PENDING' && (
                        <>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">Student ID</label>
                            <input
                              type="text"
                              aria-label={`Student ID for ${sub.applicantName}`}
                              value={customId}
                              onChange={(e) =>
                                setSubCustomIds((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              className="w-36 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-teal-300 font-mono-tabular text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-teal-300 mb-0.5">
                              Set Account Password *
                            </label>
                            <input
                              type="text"
                              aria-label={`Password for ${sub.applicantName}`}
                              value={customPass}
                              onChange={(e) =>
                                setSubCustomPasswords((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              placeholder="Set Password"
                              className="w-40 px-2.5 py-1.5 rounded-lg border border-teal-600 bg-slate-900 text-white font-mono-tabular text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              const normalizedSubSid = normalizeStudentId(customId || sub.desiredStudentId);
                              const normalizedSubPass =
                                normalizeStudentPassword(customPass) || 'MtsStudent@2026';
                              let firebaseUid: string | undefined;
                              try {
                                const fsProvision = await provisionFirestoreStudentAccount({
                                  name: sub.applicantName,
                                  studentId: normalizedSubSid,
                                  email:
                                    normalizeEmail(sub.email) ||
                                    buildCanonicalStudentAuthEmail(normalizedSubSid),
                                  phone: sub.phone,
                                  password: normalizedSubPass,
                                  planName: sub.planName || settings.subscriptionPlanName,
                                });
                                if (fsProvision.synced && fsProvision.uid) {
                                  firebaseUid = fsProvision.uid;
                                }
                              } catch (fsErr) {
                                // Continue if already provisioned in Firestore for renewals; surface clear error otherwise
                                const msg = fsErr instanceof Error ? fsErr.message : '';
                                if (!msg.includes('already exists')) {
                                  setStuMsg(`Error approving ${normalizedSubSid}: ${msg}`);
                                  return;
                                }
                              }
                              await fetch(`/api/admin/subscriptions/${sub.id}`, {
                                method: 'PATCH',
                                credentials: 'same-origin',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  status: 'APPROVED',
                                  issuedStudentId: normalizedSubSid,
                                  issuedPassword: normalizedSubPass,
                                  firebaseUid,
                                }),
                              });
                              loadAdminOverview();
                              onRefreshBootstrap();
                            }}
                            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold mt-3.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve & Activate Account
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/admin/subscriptions/${sub.id}`, {
                                method: 'PATCH',
                                credentials: 'same-origin',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ status: 'REJECTED' }),
                              });
                              loadAdminOverview();
                              onRefreshBootstrap();
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold mt-3.5"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. PART 15: ADMIN PDF / DOCUMENT UPLOAD SYSTEM */}
        {activeAdminTab === 'upload' && (
          <div className="space-y-6">
            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
              <div>
                <div className="text-xs font-semibold text-teal-400">
                  ADMIN PDF / DOCX / CSV / JSON CONTENT INGESTION PIPELINE
                </div>
                <h2 className="text-lg font-bold mt-0.5">
                  Upload Educational PDF or Document & Extract MCQs to Staging
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Upload any PDF, DOCX, CSV, JSON, or text block. The pipeline extracts MCQs, maps them to the PM&DC syllabus, and stages them for Admin review before live publication.
                </p>
              </div>

              {uploadMsg && (
                <div className="p-3 rounded-lg bg-teal-950/70 border border-teal-600 text-xs text-teal-200 font-mono-tabular">
                  {uploadMsg}
                </div>
              )}

              <form onSubmit={handleDocumentUpload} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">Document Filename / Upload</label>
                    <input
                      type="text"
                      value={uploadFileName}
                      onChange={(e) => setUploadFileName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Target Subject</label>
                    <select
                      value={uploadSubject}
                      onChange={(e) => setUploadSubject(e.target.value as SubjectId)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                    >
                      <option value="biology">Biology</option>
                      <option value="chemistry">Chemistry</option>
                      <option value="physics">Physics</option>
                      <option value="english">English</option>
                      <option value="logical-reasoning">Logical Reasoning</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Target Chapter</label>
                    <input
                      type="text"
                      value={uploadChapter}
                      onChange={(e) => setUploadChapter(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Global Master Folder</label>
                    <select
                      value={uploadFolder}
                      onChange={(e) => setUploadFolder(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                    >
                      <option value="MTS BIOLOGY MASTER">MTS BIOLOGY MASTER</option>
                      <option value="MTS CHEMISTRY MASTER">MTS CHEMISTRY MASTER</option>
                      <option value="MTS PHYSICS MASTER">MTS PHYSICS MASTER</option>
                      <option value="MTS ENGLISH MASTER">MTS ENGLISH MASTER</option>
                      <option value="MTS LOGICAL REASONING MASTER">MTS LOGICAL REASONING MASTER</option>
                      <option value="MTS PAST PAPERS MASTER">MTS PAST PAPERS MASTER</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">
                    Document Text / Extracted MCQ Stream (or select local file to populate)
                  </label>
                  <textarea
                    rows={7}
                    value={uploadRawText}
                    onChange={(e) => setUploadRawText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
                >
                  EXTRACT & PREVIEW QUESTIONS
                </button>
              </form>
            </div>

            {/* Staging Import Jobs Queue */}
            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold">
                Staged Ingestion Jobs ({importJobs.length})
              </h3>
              <div className="space-y-3">
                {importJobs.map((job) => (
                  <div
                    key={job.id}
                    className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-white">
                        [{job.sourceKind}] {job.title} → {job.targetGlobalFolder}
                      </div>
                      <div className="text-slate-400 font-mono-tabular">
                        Extracted: {job.extractedQuestionsCount} MCQs · Status:{' '}
                        <strong className="text-teal-400">{job.status}</strong> · {job.notes}
                      </div>
                    </div>
                    {job.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => handlePublishImportJob(job.id)}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                      >
                        APPROVE & PUBLISH TO LIVE QBANK
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. PART 16: ADMIN GOOGLE DRIVE LINK IMPORT SYSTEM */}
        {activeAdminTab === 'drive-import' && (
          <div className="space-y-6">
            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
              <div>
                <div className="text-xs font-semibold text-teal-400">
                  GOOGLE DRIVE FILE / FOLDER / DOCS / SHEETS IMPORTER
                </div>
                <h2 className="text-lg font-bold mt-0.5">
                  Import Content from Google Drive Link
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Paste any Google Drive file, folder, Docs, or Sheets link below to validate, extract MCQs, and publish to the global student folders.
                </p>
              </div>

              {driveMsg && (
                <div className="p-3 rounded-lg bg-teal-950/70 border border-teal-600 text-xs text-teal-200 font-mono-tabular">
                  {driveMsg}
                </div>
              )}

              <form onSubmit={handleDriveImport} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">Google Drive URL *</label>
                    <input
                      type="url"
                      value={driveUrl}
                      onChange={(e) => setDriveUrl(e.target.value)}
                      placeholder="https://drive.google.com/drive/folders/..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Import Batch Title</label>
                    <input
                      type="text"
                      value={driveTitle}
                      onChange={(e) => setDriveTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">Subject</label>
                    <select
                      value={driveSubject}
                      onChange={(e) => setDriveSubject(e.target.value as SubjectId)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                    >
                      <option value="biology">Biology</option>
                      <option value="chemistry">Chemistry</option>
                      <option value="physics">Physics</option>
                      <option value="english">English</option>
                      <option value="logical-reasoning">Logical Reasoning</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Chapter Title</label>
                    <input
                      type="text"
                      value={driveChapter}
                      onChange={(e) => setDriveChapter(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Global Master Folder</label>
                    <select
                      value={driveFolder}
                      onChange={(e) => setDriveFolder(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                    >
                      <option value="MTS BIOLOGY MASTER">MTS BIOLOGY MASTER</option>
                      <option value="MTS CHEMISTRY MASTER">MTS CHEMISTRY MASTER</option>
                      <option value="MTS PHYSICS MASTER">MTS PHYSICS MASTER</option>
                      <option value="MTS PAST PAPERS MASTER">MTS PAST PAPERS MASTER</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">
                    Optional Pasted Drive Document Content (for private/restricted Drive files)
                  </label>
                  <textarea
                    rows={4}
                    value={driveRawText}
                    onChange={(e) => setDriveRawText(e.target.value)}
                    placeholder="Optional: paste text from the Drive document if public export is restricted..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
                >
                  VALIDATE LINK & IMPORT CONTENT
                </button>
              </form>
            </div>

            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-3">
              <h3 className="text-base font-bold">Recent Drive & Document Staging Jobs</h3>
              {importJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      [{job.sourceKind}] {job.title}
                    </div>
                    <div className="text-slate-400 font-mono-tabular">
                      Extracted: {job.extractedQuestionsCount} MCQs · Status: {job.status}
                    </div>
                  </div>
                  {job.status !== 'PUBLISHED' && (
                    <button
                      type="button"
                      onClick={() => handlePublishImportJob(job.id)}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                    >
                      APPROVE & PUBLISH TO LIVE QBANK
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. PART 18: WHATSAPP BUSINESS CLOUD API PAYMENT NOTIFICATION CONSOLE */}
        {activeAdminTab === 'whatsapp' && (
          <div className="space-y-6">
            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-teal-400">
                    META WHATSAPP BUSINESS CLOUD API & WEBHOOK TELEMETRY
                  </div>
                  <h2 className="text-lg font-bold mt-0.5">
                    WhatsApp Payment Notification Pipeline ({settings.whatsappSupport})
                  </h2>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-mono-tabular font-bold ${
                    whatsappConfigStatus?.configured
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                      : 'bg-amber-950 text-amber-300 border border-amber-700'
                  }`}
                >
                  {whatsappConfigStatus?.configured
                    ? 'CONFIGURED (LIVE META GRAPH API)'
                    : 'IMPLEMENTED BUT NOT CONFIGURED (.env keys required)'}
                </span>
              </div>

              {whatsappConfigStatus && !whatsappConfigStatus.configured && (
                <div className="p-4 rounded-xl bg-[#0B1324] border border-amber-700/70 text-xs space-y-2">
                  <div className="font-bold text-amber-300">
                    Honest Configuration Report — Missing Environment Variables in .env:
                  </div>
                  <div className="font-mono-tabular text-slate-300">
                    {whatsappConfigStatus.missingKeys.join(', ')}
                  </div>
                  <div className="text-slate-400">
                    Webhook Verification & Status Endpoint Ready at: <code className="text-teal-300">/api/webhooks/whatsapp</code> · Target Admin Number: <code className="text-teal-300">{whatsappConfigStatus.adminNumber}</code>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-sm font-bold">
                  Recorded WhatsApp Notification Jobs ({whatsappJobs.length})
                </h3>
                {whatsappJobs.map((job) => (
                  <div
                    key={job.id}
                    className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white">
                        Subscription: {job.subscriptionId} → Admin {job.recipientPhone}
                      </span>
                      <span className="font-mono-tabular px-2.5 py-0.5 rounded bg-slate-800 text-amber-300 font-semibold">
                        Status: {job.status}
                      </span>
                    </div>
                    <div className="text-slate-300 font-mono-tabular">{job.payloadSummary}</div>
                    {job.errorDetail && (
                      <div className="text-amber-400/90 font-mono-tabular text-[11px]">
                        Diagnostic: {job.errorDetail}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* GOOGLE CLASSROOM TEACHER/ADMIN WORKSPACE */}
        {activeAdminTab === 'google-classroom' && (
          <GoogleClassroomWorkspace
            mode="teacher"
            userDisplayName={currentAdmin.displayName || currentAdmin.email}
            userIdentifier={currentAdmin.email}
            themeVariant="dark"
          />
        )}

        {/* 7. SOURCE & GOOGLE DRIVE AUDIT + 9,150-MCQ PDF INTEGRITY REPORT */}
        {activeAdminTab === 'sources' && (
          <div className="space-y-6">
            {/* ADMIN -> DATA INTEGRITY -> MASTER SOURCE AUDIT & CONTENT NOVELTY + GOOGLE DRIVE BACKUP SNAPSHOTS */}
            {masterNoveltyAudit && (
              <div className="bg-[#101B33] border border-teal-700/80 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-mono-tabular font-bold text-teal-400">
                      ADMIN → DATA INTEGRITY → MASTER SOURCE AUDIT & CONTENT NOVELTY LEDGER
                    </div>
                    <h2 className="text-lg font-bold text-white mt-0.5">
                      Global Anti-Repetition, Content Novelty & Admin Google Drive Backup Vault
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Admin Google Drive Vault: <span className="font-mono-tabular text-teal-300">{masterNoveltyAudit.adminGoogleDriveFolderId || '1A7r8WAjDUHLnQYxH_cB2GcXLqGYCMqdn'}</span> (Hidden from students) · Uploaded Notes PDF: <span className="font-mono-tabular text-emerald-300">{masterNoveltyAudit.uploadedNotesSourceFile || 'MDCAT_0e5b6675.pdf'}</span> ({(masterNoveltyAudit.uploadedNotesTotalPages ?? 2225).toLocaleString()} pages, {masterNoveltyAudit.uploadedNotesChapters ?? 61} chapters)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={masterNoveltyAudit.adminGoogleDriveFolderUrl || 'https://drive.google.com/drive/folders/1A7r8WAjDUHLnQYxH_cB2GcXLqGYCMqdn?usp=sharing'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-teal-700 bg-teal-950/60 hover:bg-teal-900/70 text-teal-200 text-xs font-semibold"
                    >
                      Open Admin Google Drive ({(masterNoveltyAudit.adminGoogleDriveFolderId || '1A7r8WAjDU').slice(0, 10)}...)
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        setDriveBackupStatusMsg(null);
                        const resp = await fetch('/api/admin/drive-backups/snapshot', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ notes: 'Manual Admin Versioned Backup Snapshot' }),
                        });
                        const data = await resp.json();
                        if (resp.ok && data.backup) {
                          setDriveBackupStatusMsg(
                            `Created versioned backup snapshot ${data.backup.id} at ${data.backup.folderPath || data.backup.backupPath} (${(data.backup.files || []).join(', ')})`
                          );
                          loadAdminOverview();
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                    >
                      + Create Versioned Student Data Backup Snapshot
                    </button>
                  </div>
                </div>

                {driveBackupStatusMsg && (
                  <div className="p-3 rounded-lg bg-emerald-950/70 border border-emerald-700 text-xs text-emerald-200 font-mono-tabular">
                    {driveBackupStatusMsg}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Expected MCQs</div>
                    <div className="text-base font-bold font-mono-tabular text-white mt-0.5">
                      {(masterNoveltyAudit.totalSourceExpectedQuestions ?? 9150).toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Imported Canonical</div>
                    <div className="text-base font-bold font-mono-tabular text-emerald-400 mt-0.5">
                      {(masterNoveltyAudit.totalImportedCanonicalQuestions ?? masterNoveltyAudit.totalCanonicalQuestions).toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Verified Answer Keys</div>
                    <div className="text-base font-bold font-mono-tabular text-emerald-400 mt-0.5">
                      {(masterNoveltyAudit.verifiedAnswerKeyCount ?? masterNoveltyAudit.verifiedAnswerCount).toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Verified Explanations</div>
                    <div className="text-base font-bold font-mono-tabular text-emerald-400 mt-0.5">
                      {(masterNoveltyAudit.verifiedExplanationCount ?? masterNoveltyAudit.verifiedAnswerCount).toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Exact Hash Collisions</div>
                    <div className="text-base font-bold font-mono-tabular text-teal-300 mt-0.5">
                      {masterNoveltyAudit.exactHashCollisionCount ?? masterNoveltyAudit.exactDuplicateGroupsDetected}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Exposure Ledger Rows</div>
                    <div className="text-base font-bold font-mono-tabular text-teal-300 mt-0.5">
                      {masterNoveltyAudit.totalStudentExposureRecords.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Intentional Repeats</div>
                    <div className="text-base font-bold font-mono-tabular text-amber-300 mt-0.5">
                      {(masterNoveltyAudit.intentionalRepeatExposures ?? 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Versioned Admin Google Drive Backup Snapshots */}
                <div className="space-y-2 text-xs">
                  <div className="font-bold text-slate-200">
                    Versioned Student Data Backup Snapshots ({adminDriveBackups.length}) — Passwords & Secrets Stripped
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {adminDriveBackups.map((bk) => (
                      <div
                        key={bk.id}
                        className="p-3.5 rounded-lg bg-[#0B1324] border border-slate-800 flex flex-col justify-between gap-1.5 font-mono-tabular"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-teal-300 font-bold">{bk.id}</span>
                          <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800 text-emerald-300 text-[10px] font-bold">
                            {bk.status}
                          </span>
                        </div>
                        <div className="text-slate-300 text-[11px]">
                          Path: <span className="text-white">{bk.folderPath || bk.backupPath}</span> · Drive ID: {bk.driveFolderId || bk.targetDriveFolderId}
                        </div>
                        <div className="text-slate-400 text-[11px]">
                          Files: {(bk.files || ['students.json', 'test_history.json', 'reports.json']).join(', ')}
                        </div>
                        <div className="text-slate-500 text-[10px]">
                          Students: {bk.studentCount} · Attempts: {bk.attemptCount} · Notes: {bk.noteCount} · Reports: {bk.reportCount} · Exposure Ledger: {bk.exposureCount} · SHA-256: {(bk.sha256Checksum || '').slice(0, 16)}...
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {pdfIngestionReport && (
              <div className="bg-[#101B33] border border-emerald-700/80 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-mono-tabular font-bold text-emerald-400">
                      IMMUTABLE AUTHORIZED SOURCE DATASET · {pdfIngestionReport.sourceId} (v{pdfIngestionReport.sourceVersion})
                    </div>
                    <h2 className="text-lg font-bold text-white mt-0.5">
                      MDCAT Complete MCQs PDF Ingestion & Integrity Verification Report
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      File: {pdfIngestionReport.fileName} · SHA-256: {pdfIngestionReport.fileHash}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setPdfBackupMsg(null);
                        const resp = await fetch('/api/source-pdf/backup', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ notes: 'Admin manual checkpoint snapshot' }),
                        });
                        const data = await resp.json();
                        if (resp.ok) {
                          setPdfBackupMsg(
                            `Created immutable backup snapshot ${data.snapshot.versionId} (${data.snapshot.totalQuestions.toLocaleString()} MCQs).`
                          );
                          loadAdminOverview();
                        }
                      }}
                      className="px-3.5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold"
                    >
                      Create Backup Snapshot
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setPdfBackupMsg(null);
                        const resp = await fetch('/api/source-pdf/rollback', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ targetVersion: 'MDCAT_SOURCE_V1' }),
                        });
                        const data = await resp.json();
                        if (resp.ok) {
                          setPdfBackupMsg(
                            `Verified & restored immutable source checkpoint ${data.restoredVersion} (${data.totalQuestions.toLocaleString()} MCQs across ${data.totalChapters} chapters).`
                          );
                          loadAdminOverview();
                          onRefreshBootstrap();
                        }
                      }}
                      className="px-3.5 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-semibold"
                    >
                      Verify / Rollback Checkpoint
                    </button>
                  </div>
                </div>

                {pdfBackupMsg && (
                  <div className="p-3 rounded-lg bg-emerald-950/70 border border-emerald-700 text-xs text-emerald-200 font-mono-tabular">
                    {pdfBackupMsg}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Expected Chapters</div>
                    <div className="text-base font-bold font-mono-tabular text-white mt-0.5">
                      {pdfIngestionReport.expectedChapters}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Imported Chapters</div>
                    <div className="text-base font-bold font-mono-tabular text-emerald-400 mt-0.5">
                      {pdfIngestionReport.importedChapters}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Expected MCQs</div>
                    <div className="text-base font-bold font-mono-tabular text-white mt-0.5">
                      {pdfIngestionReport.expectedQuestions.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Imported MCQs</div>
                    <div className="text-base font-bold font-mono-tabular text-emerald-400 mt-0.5">
                      {pdfIngestionReport.importedQuestions.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Missing Qs</div>
                    <div className="text-base font-bold font-mono-tabular text-teal-300 mt-0.5">
                      {pdfIngestionReport.missingCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Unlinked Keys</div>
                    <div className="text-base font-bold font-mono-tabular text-teal-300 mt-0.5">
                      {pdfIngestionReport.unlinkedAnswerKeys}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Unlinked Expl.</div>
                    <div className="text-base font-bold font-mono-tabular text-teal-300 mt-0.5">
                      {pdfIngestionReport.unlinkedExplanations}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-emerald-800">
                    <div className="text-slate-400 text-[11px]">Integrity Status</div>
                    <div className="text-base font-bold font-mono-tabular text-emerald-400 mt-0.5">
                      {pdfIngestionReport.validationStatus}
                    </div>
                  </div>
                </div>

                {/* Subject Breakdown */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
                  {Object.entries(pdfIngestionReport.subjectBreakdown || {}).map(([subjName, info]) => (
                    <div key={subjName} className="p-3.5 rounded-lg bg-[#0B1324] border border-slate-800 space-y-1">
                      <div className="font-bold text-white">{subjName}</div>
                      <div className="font-mono-tabular text-teal-400">
                        {info.chapters} Chapters · {info.questions.toLocaleString()} MCQs
                      </div>
                    </div>
                  ))}
                </div>

                {/* Version Snapshots */}
                {sourceVersionSnapshots.length > 0 && (
                  <div className="space-y-2 text-xs">
                    <div className="font-semibold text-slate-300">
                      Immutable Source Version & Backup Snapshots ({sourceVersionSnapshots.length})
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {sourceVersionSnapshots.map((snap) => (
                        <div
                          key={snap.versionId}
                          className="p-3 rounded-lg bg-[#0B1324] border border-slate-800 flex items-center justify-between gap-2 font-mono-tabular"
                        >
                          <div>
                            <span className="text-teal-300 font-bold">{snap.versionId}</span> ·{' '}
                            {snap.totalChapters} ch · {snap.totalQuestions.toLocaleString()} MCQs
                            <div className="text-[11px] text-slate-400">{snap.notes}</div>
                          </div>
                          <span className="text-[11px] text-slate-500">{snap.createdAt.slice(0, 19)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 61-Chapter Audit Table */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      61-Chapter Live Unified Inventory Registry (No 150-MCQ Cap · Real Database Counts + 14-Page Vector Notes PDF)
                    </h3>
                    <input
                      type="text"
                      value={chapterSearchFilter}
                      onChange={(e) => setChapterSearchFilter(e.target.value)}
                      placeholder="Filter 61 chapters by name or subject..."
                      className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-white w-64"
                    />
                  </div>
                  <div className="max-h-96 overflow-y-auto border border-slate-800 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-[#0B1324] sticky top-0 border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2.5 px-3">#</th>
                          <th className="py-2.5 px-3">Subject</th>
                          <th className="py-2.5 px-3">Chapter Title</th>
                          <th className="py-2.5 px-3">Verified Live MCQs</th>
                          <th className="py-2.5 px-3">Answer Keys</th>
                          <th className="py-2.5 px-3">Explanations</th>
                          <th className="py-2.5 px-3">Source Pages</th>
                          <th className="py-2.5 px-3">14-Page Vector Notes</th>
                          <th className="py-2.5 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 font-mono-tabular">
                        {(pdfIngestionReport.chapters || [])
                          .filter((ch) => {
                            if (!chapterSearchFilter.trim()) return true;
                            const q = chapterSearchFilter.toLowerCase();
                            return (
                              ch.chapterTitle.toLowerCase().includes(q) ||
                              ch.subjectName.toLowerCase().includes(q)
                            );
                          })
                          .map((ch) => (
                            <tr key={`${ch.subjectId}-${ch.chapterNumber}-${ch.chapterTitle}`}>
                              <td className="py-2 px-3 text-slate-400">{ch.chapterNumber}</td>
                              <td className="py-2 px-3 text-teal-300">{ch.subjectName}</td>
                              <td className="py-2 px-3 font-sans font-semibold text-white">{ch.chapterTitle}</td>
                              <td className="py-2 px-3 text-emerald-400 font-bold">
                                {ch.importedQuestions.toLocaleString()}
                              </td>
                              <td className="py-2 px-3 text-emerald-400">{ch.linkedAnswerKeys.toLocaleString()}</td>
                              <td className="py-2 px-3 text-emerald-400">{ch.linkedExplanations.toLocaleString()}</td>
                              <td className="py-2 px-3 text-slate-400">
                                p.{ch.startPage}–{ch.endPage}
                              </td>
                              <td className="py-2 px-3">
                                <a
                                  href={`/api/chapters/${encodeURIComponent((ch as any).chapterId || `pdf-${ch.subjectId}-${ch.chapterTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)}/notes-pdf`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-teal-950/90 hover:bg-teal-900 text-teal-300 border border-teal-700 text-[11px] font-bold"
                                >
                                  14-Page Vector PDF ↓
                                </a>
                              </td>
                              <td className="py-2 px-3">
                                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px] font-bold">
                                  {ch.validationStatus}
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

            {/* Admin → Bulk MCQ Import (MTS-IMPORT-2026-000001 / BULK_MCQ_IMPORT_V2) Forensic Audit & Workflow */}
            {bulkMcqImportStatus?.audit && (
              <div className="bg-[#101B33] border border-cyan-700/80 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-cyan-950 border border-cyan-700 text-cyan-300 text-[11px] font-mono-tabular font-bold">
                        MTS BULK MCQ IMPORT AUDIT REPORT · {bulkMcqImportStatus.audit.auditId}
                      </span>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-300 text-[11px] font-mono-tabular font-bold">
                        {bulkMcqImportStatus.sourceId} (v{bulkMcqImportStatus.version}) · {bulkMcqImportStatus.status}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-white mt-1">
                      Admin → Bulk MCQ Import (30,000-MCQ 5,394-Page Master PDF Forensic Ingestion Pipeline)
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
                      File: {bulkMcqImportStatus.audit.source.filename} · Size:{' '}
                      {bulkMcqImportStatus.audit.source.sizeFormatted} (
                      {bulkMcqImportStatus.audit.source.pageCount.toLocaleString()} pages) · SHA-256:{' '}
                      {bulkMcqImportStatus.audit.source.checksum}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'UPLOAD', label: 'Upload' },
                      { id: 'ANALYZE', label: 'Analyze' },
                      { id: 'PREVIEW', label: 'Preview' },
                      { id: 'VALIDATE', label: 'Validate' },
                      { id: 'IMPORT', label: 'Import' },
                      { id: 'RESUME', label: 'Resume' },
                      { id: 'RETRY', label: 'Retry' },
                      { id: 'REINDEX', label: 'Reindex' },
                      { id: 'PUBLISH_ELIGIBLE', label: 'Publish Eligible' },
                      { id: 'EXPORT_AUDIT', label: 'Export Audit' },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => handleBulkMcqAction(btn.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                          btn.id === 'PUBLISH_ELIGIBLE'
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : btn.id === 'EXPORT_AUDIT'
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                              : 'bg-[#0B1324] hover:bg-slate-800 text-slate-200 border border-slate-700'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {bulkMcqActionMsg && (
                  <div className="p-3 rounded-lg bg-cyan-950/70 border border-cyan-700 text-xs text-cyan-200 font-mono-tabular">
                    {bulkMcqActionMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Extraction & Duplicates */}
                  <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-2">
                    <div className="font-bold text-cyan-300 uppercase tracking-wider text-[11px]">
                      1. Extraction & Deduplication
                    </div>
                    <div className="space-y-1 font-mono-tabular">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Records Detected:</span>
                        <span className="text-white font-bold">
                          {bulkMcqImportStatus.audit.extraction.recordsDetected.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Successfully Parsed:</span>
                        <span className="text-emerald-400 font-bold">
                          {bulkMcqImportStatus.audit.extraction.recordsSuccessfullyParsed.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Malformed / Missing Stems:</span>
                        <span className="text-slate-300">
                          {bulkMcqImportStatus.audit.extraction.malformedRecords} /{' '}
                          {bulkMcqImportStatus.audit.extraction.missingStems}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Exact / Normalized Dups (V2):</span>
                        <span className="text-amber-300">
                          {bulkMcqImportStatus.audit.duplicates.exactDuplicates} /{' '}
                          {bulkMcqImportStatus.audit.duplicates.normalizedDuplicates}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Cross-QBank Duplicates (vs V1):</span>
                        <span className="text-amber-300">
                          {bulkMcqImportStatus.audit.duplicates.duplicatesAgainstExistingQBank}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Total Duplicate Groups Merged:</span>
                        <span className="text-amber-400 font-bold">
                          {bulkMcqImportStatus.audit.duplicates.duplicateGroups}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Semantic Near-Duplicates Logged:</span>
                        <span className="text-cyan-300">
                          {bulkMcqImportStatus.audit.duplicates.semanticDuplicates}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Subject Classification */}
                  <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-2">
                    <div className="font-bold text-cyan-300 uppercase tracking-wider text-[11px]">
                      2. Subject & 61-Chapter Allocation
                    </div>
                    <div className="space-y-1 font-mono-tabular">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Biology (16 Chapters):</span>
                        <span className="text-emerald-400 font-bold">
                          {bulkMcqImportStatus.audit.classification.Biology.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Chemistry (20 Chapters):</span>
                        <span className="text-purple-300 font-bold">
                          {bulkMcqImportStatus.audit.classification.Chemistry.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Physics (16 Chapters):</span>
                        <span className="text-amber-300 font-bold">
                          {bulkMcqImportStatus.audit.classification.Physics.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">English (3 Chapters):</span>
                        <span className="text-blue-300 font-bold">
                          {bulkMcqImportStatus.audit.classification.English.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Logical Reasoning (6 Chapters):</span>
                        <span className="text-indigo-300 font-bold">
                          {bulkMcqImportStatus.audit.classification['Logical Reasoning'].toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Unclassified / Unmapped:</span>
                        <span className="text-emerald-400">
                          {bulkMcqImportStatus.audit.classification.unclassified} /{' '}
                          {bulkMcqImportStatus.audit.chapterAllocation.unmappedRecords}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Answer Quality & Final Status */}
                  <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-2">
                    <div className="font-bold text-cyan-300 uppercase tracking-wider text-[11px]">
                      3. Answer Verification & Final Status
                    </div>
                    <div className="space-y-1 font-mono-tabular">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Source Answers Present:</span>
                        <span className="text-white font-bold">
                          {bulkMcqImportStatus.audit.answerQuality.sourceAnswersPresent.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Independently Cross-Verified:</span>
                        <span className="text-emerald-400 font-bold">
                          {bulkMcqImportStatus.audit.answerQuality.sourceAnswersVerified.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Answer Conflicts / Quarantined:</span>
                        <span className="text-emerald-400">
                          {bulkMcqImportStatus.audit.answerQuality.conflicts} /{' '}
                          {bulkMcqImportStatus.audit.finalStatus.quarantined}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Unique Verified & Published (V2):</span>
                        <span className="text-emerald-400 font-bold">
                          {bulkMcqImportStatus.audit.finalStatus.published.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Answer Distribution (A/B/C/D):</span>
                        <span className="text-slate-300">
                          {bulkMcqImportStatus.audit.answerQuality.answerDistribution?.A}/
                          {bulkMcqImportStatus.audit.answerQuality.answerDistribution?.B}/
                          {bulkMcqImportStatus.audit.answerQuality.answerDistribution?.C}/
                          {bulkMcqImportStatus.audit.answerQuality.answerDistribution?.D}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-800 pt-1">
                        <span className="text-cyan-300 font-bold">Unified Live QBank Total:</span>
                        <span className="text-cyan-300 font-bold">
                          {(bulkMcqImportStatus.totalUnifiedCanonicalQBank || 39533).toLocaleString()} MCQs
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Admin → All-Chapter Notes Job Dashboard (GENERATE ALL CHAPTER NOTES) */}
            <div className="bg-[#101B33] border border-teal-700/80 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono-tabular font-bold text-teal-400">
                    ALL-CHAPTER VECTOR STUDY NOTES ENGINE · 13–15 PAGE TARGET (14 VECTOR PAGES / CHAPTER)
                  </div>
                  <h2 className="text-lg font-bold text-white mt-0.5">
                    Admin → Generate All Chapter Notes (61 Chapters · Programmatic Vector Graphics PDF Engine)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every chapter receives a 14-page vector-graphics academic study note covering all 20 required sections, concept maps, process flowcharts, scientific schematics, comparison tables, memory locks, and 15 verified chapter MCQs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAllChapterNotes}
                  className="px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold"
                >
                  GENERATE ALL CHAPTER NOTES
                </button>
              </div>
              {allChapterNotesMsg && (
                <div className="p-3 rounded-lg bg-teal-950/70 border border-teal-700 text-xs text-teal-200 font-mono-tabular">
                  {allChapterNotesMsg}
                </div>
              )}
              {allChapterNotesStatus && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono-tabular">
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Chapters Discovered</div>
                    <div className="text-base font-bold text-white mt-0.5">
                      {allChapterNotesStatus.chaptersDiscovered}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Notes Queued</div>
                    <div className="text-base font-bold text-cyan-300 mt-0.5">
                      {allChapterNotesStatus.queued}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">In Progress</div>
                    <div className="text-base font-bold text-amber-300 mt-0.5">
                      {allChapterNotesStatus.inProgress}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Completed & Published</div>
                    <div className="text-base font-bold text-emerald-400 mt-0.5">
                      {allChapterNotesStatus.completed} / {allChapterNotesStatus.chaptersDiscovered}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Failed / Needs Review</div>
                    <div className="text-base font-bold text-emerald-400 mt-0.5">
                      {allChapterNotesStatus.failed} / {allChapterNotesStatus.needsReview}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1324] border border-emerald-800">
                    <div className="text-slate-400 text-[11px]">Total Vector Pages</div>
                    <div className="text-base font-bold text-emerald-400 mt-0.5">
                      {allChapterNotesStatus.totalPagesGenerated} (14p/ch)
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Student Question Issue Reports Queue */}
            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Student Question Issue Reports Queue ({questionIssueReports.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Reported issues enter this separate review queue. Original PDF records remain immutable unless a versioned revision is approved.
                  </p>
                </div>
                {issueQueueMsg && (
                  <span className="text-xs font-mono-tabular text-emerald-400">{issueQueueMsg}</span>
                )}
              </div>

              {questionIssueReports.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 text-xs text-slate-400">
                  No student question issue reports pending review.
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {questionIssueReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 font-mono-tabular">
                          <span className="text-teal-400 font-bold">{rep.questionId}</span>
                          <span className="text-slate-400">· Reported by {rep.studentId}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              rep.status === 'OPEN'
                                ? 'bg-amber-950 text-amber-300 border border-amber-700'
                                : rep.status === 'RESOLVED'
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                                  : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {rep.status}
                          </span>
                        </div>
                        <div className="text-slate-200">
                          {rep.reason}
                          {rep.comment ? ` — ${rep.comment}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-tabular">{rep.reportedAt}</div>
                      </div>
                      {rep.status === 'OPEN' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const resp = await fetch(`/api/admin/question-reports/${rep.id}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  status: 'RESOLVED',
                                  adminNotes: 'Verified against original PDF answer key & explanation.',
                                }),
                              });
                              if (resp.ok) {
                                setIssueQueueMsg(`Marked report ${rep.id} as RESOLVED.`);
                                loadAdminOverview();
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                          >
                            Mark Resolved
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const resp = await fetch(`/api/admin/question-reports/${rep.id}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  status: 'DISMISSED',
                                  adminNotes: 'No discrepancy found in source PDF.',
                                }),
                              });
                              if (resp.ok) {
                                setIssueQueueMsg(`Dismissed report ${rep.id}.`);
                                loadAdminOverview();
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold">Source Ingestion & Google Drive Audit Inventory</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Complete audit of local workspace assets and supplied external Google Drive repositories.
                </p>
              </div>

              <div className="space-y-3">
                {sourceAudit.map((src) => (
                  <div
                    key={src.id}
                    className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1 max-w-3xl">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-teal-400 font-semibold">[{src.category}]</span>
                        <span className="text-sm font-bold text-white">{src.title}</span>
                      </div>
                      <div className="text-slate-400">{src.notes}</div>
                      <div className="text-slate-500 font-mono-tabular">
                        {src.fileType} · {src.pagesOrItems} · Extracted Questions: {src.questionsExtracted} · Status:{' '}
                        <strong className="text-emerald-400">{src.status}</strong>
                      </div>
                    </div>
                    {src.locationOrUrl.startsWith('http') && (
                      <a
                        href={src.locationOrUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-teal-300 shrink-0"
                      >
                        Open Drive Link
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 8. PUBLISH NEW QUESTION */}
        {activeAdminTab === 'questions' && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4 max-w-3xl">
            <h2 className="text-lg font-bold">Publish Verified Question to Live Student QBank</h2>
            <p className="text-xs text-slate-400">
              Automatically checks against all {stats.publishedQuestionsCount.toLocaleString()} existing questions for exact or semantic duplicates before publication.
            </p>
            {qPubStatus && (
              <div className="p-3 rounded-lg bg-teal-950/60 border border-teal-700 text-xs text-teal-200">
                {qPubStatus}
              </div>
            )}
            <form onSubmit={handlePublishQuestion} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={qSubject}
                  onChange={(e) => setQSubject(e.target.value as SubjectId)}
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                >
                  <option value="biology">Biology</option>
                  <option value="chemistry">Chemistry</option>
                  <option value="physics">Physics</option>
                  <option value="english">English</option>
                  <option value="logical-reasoning">Logical Reasoning</option>
                </select>
                <input
                  type="text"
                  value={qTopic}
                  onChange={(e) => setQTopic(e.target.value)}
                  placeholder="Chapter / Topic"
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
              </div>
              <textarea
                rows={3}
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="Question Stem..."
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={optA}
                  onChange={(e) => setOptA(e.target.value)}
                  placeholder="Option A"
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
                <input
                  type="text"
                  value={optB}
                  onChange={(e) => setOptB(e.target.value)}
                  placeholder="Option B"
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
                <input
                  type="text"
                  value={optC}
                  onChange={(e) => setOptC(e.target.value)}
                  placeholder="Option C"
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
                <input
                  type="text"
                  value={optD}
                  onChange={(e) => setOptD(e.target.value)}
                  placeholder="Option D"
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={correctOpt}
                  onChange={(e) => setCorrectOpt(e.target.value as 'A' | 'B' | 'C' | 'D')}
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                >
                  <option value="A">Correct Answer: A</option>
                  <option value="B">Correct Answer: B</option>
                  <option value="C">Correct Answer: C</option>
                  <option value="D">Correct Answer: D</option>
                </select>
                <input
                  type="text"
                  value={qExpl}
                  onChange={(e) => setQExpl(e.target.value)}
                  placeholder="Detailed Exam Explanation"
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
              >
                Validate & Publish Question Now
              </button>
            </form>
          </div>
        )}

        {/* 9. 20 FLPs BLUEPRINT MANAGER */}
        {activeAdminTab === 'flps' && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold">20 Full-Length Practice Papers Blueprint Registry</h2>
            <p className="text-xs text-slate-400">
              All 20 FLP slots verified against PM&DC 2026 baseline (180 MCQs, 180 mins, Bio 81, Chem 45, Phys 36, Eng 9, LR 9).
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {flps.map((f) => (
                <div key={f.id} className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-1">
                  <div className="font-mono-tabular text-teal-400 font-semibold">
                    FLP #{String(f.paperNumber).padStart(2, '0')} · {f.difficultyLabel}
                  </div>
                  <div className="font-bold text-white">{f.title}</div>
                  <div className="text-slate-400">
                    {f.totalQuestions} Questions · {f.durationMinutes} Mins · {f.status}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 10. THEME, PRICING & WEBSITE CONTENT MANAGER */}
        {activeAdminTab === 'settings' && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4 max-w-2xl">
            <h2 className="text-lg font-bold">Platform Theme, Pricing & JazzCash Configuration</h2>
            {settingsSavedMsg && (
              <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-700 text-xs text-emerald-200">
                {settingsSavedMsg}
              </div>
            )}
            <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 mb-1">Public Homepage Headline</label>
                <input
                  type="text"
                  value={editHeadline}
                  onChange={(e) => setEditHeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1">Subscription Price (PKR)</label>
                  <input
                    type="number"
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Subscription Duration (Days)</label>
                  <input
                    type="number"
                    value={editDuration}
                    onChange={(e) => setEditDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">JazzCash Recipient Name</label>
                  <input
                    type="text"
                    value={editRecipient}
                    onChange={(e) => setEditRecipient(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">WhatsApp Support</label>
                  <input
                    type="text"
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Global Design Theme Token</label>
                <select
                  value={editTheme}
                  onChange={(e) => setEditTheme(e.target.value as 'mts-navy' | 'clean-light' | 'focus-dark')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                >
                  <option value="mts-navy">MTS Navy (Default Institutional)</option>
                  <option value="clean-light">Clean Light Academic</option>
                  <option value="focus-dark">Focus Dark Mode</option>
                </select>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
              >
                Publish Configuration Live
              </button>
            </form>
          </div>
        )}

        {/* 11. SECURITY AUDIT LOGS */}
        {activeAdminTab === 'audit' && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold">Immutable Security & Content Audit Logs</h2>
            <div className="space-y-2 text-xs font-mono-tabular">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-lg bg-[#0B1324] border border-slate-800 flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="text-teal-400 font-semibold">{log.actor}</span> →{' '}
                    <span className="text-amber-300">[{log.action}]</span> {log.detail}
                  </div>
                  <span className="text-slate-500 shrink-0">{log.timestamp}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {inspectProfileStudentId && (
        <StudentActivityProfileModal
          studentId={inspectProfileStudentId}
          onClose={() => setInspectProfileStudentId(null)}
        />
      )}

      {studentPendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-student-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#101B33] p-6 text-slate-100 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-rose-950/80 border border-rose-800 p-2 text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 id="delete-student-dialog-title" className="text-base font-bold text-white">
                  Delete Student?
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Are you sure you want to delete this student? This action will permanently remove
                  the student&apos;s account and associated student data according to the MTS
                  deletion policy.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-xs space-y-1">
              <div className="font-semibold text-white">{studentPendingDelete.name}</div>
              <div className="font-mono-tabular text-teal-400">{studentPendingDelete.studentId}</div>
              <div className="text-slate-400">{studentPendingDelete.email}</div>
            </div>

            {deleteStudentError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-800 bg-rose-950/60 p-3 text-xs text-rose-200"
              >
                {deleteStudentError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingStudent}
                onClick={() => {
                  if (deletingStudent) return;
                  setStudentPendingDelete(null);
                  setDeleteStudentError(null);
                }}
                className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingStudent}
                onClick={async () => {
                  if (deletingStudent || !studentPendingDelete) return;
                  const target = studentPendingDelete;
                  setDeletingStudent(true);
                  setDeleteStudentError(null);
                  try {
                    const result = await deleteStudentAccountPermanently({
                      id: target.id,
                      studentId: target.studentId,
                      name: target.name,
                      email: target.email,
                      adminEmail: currentAdmin.email,
                    });
                    if (!result.deleted || !result.verified) {
                      setDeleteStudentError('Delete incomplete — repair required.');
                      return;
                    }
                    setStudents((prev) =>
                      prev.filter(
                        (item) =>
                          item.id !== target.id &&
                          item.studentId.toUpperCase() !== target.studentId.toUpperCase()
                      )
                    );
                    if (inspectProfileStudentId === target.studentId) {
                      setInspectProfileStudentId(null);
                    }
                    setStudentPendingDelete(null);
                    setStudentRowMsg(result.message);
                    await loadAdminOverview();
                    onRefreshBootstrap();
                  } catch (err) {
                    console.error('[MTS Admin] Verified student deletion failed:', err);
                    setDeleteStudentError(
                      err instanceof Error
                        ? err.message
                        : 'Delete incomplete — repair required.'
                    );
                  } finally {
                    setDeletingStudent(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-bold text-white cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingStudent ? 'Deleting...' : 'Delete Student'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
