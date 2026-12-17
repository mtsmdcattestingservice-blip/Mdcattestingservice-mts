import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  FileCheck,
  History,
  Layers,
  Lock,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  Globe,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Star,
} from 'lucide-react';
import type {
  AchievementCategory,
  AuditLogEntry,
  CanonicalQuestion,
  CurriculumVersion,
  ExamNoticeItem,
  GenerationJob,
  LockedExamPaper,
  McqAnalysisReport,
  PlatformSettings,
  QuestionDifficulty,
  StudentAchievement,
  SubjectId,
  WebsiteFaqItem,
} from '../types/mts';

export type AdminIntelligenceTab =
  | 'achievements'
  | 'intelligence'
  | 'analyzer'
  | 'paper-maker'
  | 'website-cms'
  | 'audit-chain';

interface AdminIntelligenceSuiteProps {
  activeTab: AdminIntelligenceTab;
  settings: PlatformSettings;
  onRefreshBootstrap: () => void;
}

interface IntelligenceOverviewPayload {
  curriculum: CurriculumVersion;
  specialistRoles: {
    id?: number;
    number?: number;
    name: string;
    domain: string;
    responsibility?: string;
    backingModule?: string;
    activeModule?: string;
    status: string;
  }[];
  generationJob: GenerationJob;
  subjectActualDistribution: Record<SubjectId, { total: number; Easy: number; Moderate: number; Difficult: number }>;
  historicalIntelligence: {
    totalVerifiedHistoricalRecords?: number;
    verifiedCount?: number;
    earliestVerifiedYear?: number | null;
    latestVerifiedYear?: number | null;
    yearCoverageStart?: number | null;
    yearCoverageEnd?: number | null;
    yearsWithVerifiedSources?: number[];
    availableYears?: number[];
    missingEraNotice?: string;
    missingYearsNote?: string;
    byExamBody?: Record<string, number>;
    byBoard?: Record<string, number>;
    bySubject: Record<SubjectId, number>;
    topRecurringTopics: { topic: string; subjectId: SubjectId; count: number }[];
  };
  duplicateReportsCount: number;
  lockedPapersCount: number;
  whatsappConfig: { configured: boolean; missingKeys: string[]; adminNumber: string };
  canvaConfig: { configured: boolean; missingKeys: string[]; provider: string };
  auditChainIntegrity: { intact: boolean; checkedCount: number; brokenAtIndex?: number };
  databaseIntegrity: {
    totalQuestions: number;
    publishedQuestions: number;
    uniquePublishedHashes: number;
    exactDuplicateCountInPublished: number;
    studentsCount: number;
    achievementsCount: number;
    backupFileExists: boolean;
  };
}

const PAPER_TYPES = [
  'Full MDCAT Mock Examination',
  'Subject-Wise Test',
  'Unit / Chapter Test',
  'Topic Practice Quiz',
  'Difficulty-Focused Test (Easy / Moderate / Hard)',
  'Weak-Area Remediation Paper',
  'Diagnostic Assessment Paper',
  'Past-Paper Style Model Test',
  'High-Yield Revision Paper',
  'Timed Speed-Drill Test',
  'Concept-Trap Evaluation Test',
  'Numerical & Calculation Special Paper',
  'English Grammar & Comprehension Paper',
  'Logical Reasoning Intensive Paper',
  'Grand Pre-MDCAT Final Simulation',
];

const ACHIEVEMENT_CATEGORIES: AchievementCategory[] = [
  'MBBS Selection',
  'BDS Selection',
  'Medical Admission',
  'ISSB Recommendation',
  'PAF Selection',
  'Other Verified Achievements',
];

export const AdminIntelligenceSuite: React.FC<AdminIntelligenceSuiteProps> = ({
  activeTab,
  settings,
  onRefreshBootstrap,
}) => {
  // 1. Hall of Achievement Manager state
  const [achievements, setAchievements] = useState<StudentAchievement[]>([]);
  const [achStatusMsg, setAchStatusMsg] = useState<string | null>(null);
  const [newAchName, setNewAchName] = useState('');
  const [newAchTitle, setNewAchTitle] = useState('Selected in MBBS');
  const [newAchCategory, setNewAchCategory] = useState<AchievementCategory>('MBBS Selection');
  const [newAchDesc, setNewAchDesc] = useState('');
  const [newAchImageUrl, setNewAchImageUrl] = useState('');
  const [newAchSourceUrl, setNewAchSourceUrl] = useState(
    settings.facebookAnnouncementUrl ||
      'https://www.facebook.com/photo?fbid=122194431890400182&set=a.122105057870400182'
  );
  const [newAchDate, setNewAchDate] = useState('');
  const [newAchFeatured, setNewAchFeatured] = useState(false);
  const [newAchPermission, setNewAchPermission] = useState(false);
  const [newAchPublishNow, setNewAchPublishNow] = useState(true);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [fbPageUrlInput, setFbPageUrlInput] = useState(settings.facebookPageUrl || '');

  // 2. Intelligence Overview (Curriculum, 30 Roles, 1000-MCQ Job, Historical, Integrations)
  const [overview, setOverview] = useState<IntelligenceOverviewPayload | null>(null);
  const [batchSubject, setBatchSubject] = useState<SubjectId>('biology');
  const [batchDifficulty, setBatchDifficulty] = useState<QuestionDifficulty>('Moderate');
  const [batchSize, setBatchSize] = useState<number>(5);
  const [runningBatch, setRunningBatch] = useState(false);
  const [batchResultMsg, setBatchResultMsg] = useState<string | null>(null);

  // 3. MCQ Analyzer & Review Queue state
  const [bankAudit, setBankAudit] = useState<{
    auditedCount: number;
    totalQuestionsInDb: number;
    avgQualityScore: number;
    passCount: number;
    reviewCount: number;
    rejectedCount: number;
    duplicateFlagsCount: number;
    reports: McqAnalysisReport[];
  } | null>(null);
  const [runningAudit, setRunningAudit] = useState(false);
  const [singleStem, setSingleStem] = useState('');
  const [singleOptA, setSingleOptA] = useState('');
  const [singleOptB, setSingleOptB] = useState('');
  const [singleOptC, setSingleOptC] = useState('');
  const [singleOptD, setSingleOptD] = useState('');
  const [singleExpl, setSingleExpl] = useState('');
  const [singleResult, setSingleResult] = useState<{
    report: McqAnalysisReport;
    duplicateMatch: { reason: string; similarityScore: number; matchedQuestionId: string } | null;
  } | null>(null);
  const [reviewQueue, setReviewQueue] = useState<CanonicalQuestion[]>([]);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  // 4. Paper Maker state
  const [papers, setPapers] = useState<LockedExamPaper[]>([]);
  const [paperTitle, setPaperTitle] = useState('MTS PM&DC 2026 Verified Model Test');
  const [paperType, setPaperType] = useState(PAPER_TYPES[0]);
  const [paperSubject, setPaperSubject] = useState<SubjectId | 'ALL'>('ALL');
  const [paperCount, setPaperCount] = useState(30);
  const [paperDuration, setPaperDuration] = useState(30);
  const [paperMsg, setPaperMsg] = useState<string | null>(null);

  // 5. Website Content Manager state
  const [faqs, setFaqs] = useState<WebsiteFaqItem[]>([]);
  const [examNotices, setExamNotices] = useState<ExamNoticeItem[]>([]);
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeDate, setNoticeDate] = useState(new Date().toISOString().slice(0, 10));
  const [noticeSourceUrl, setNoticeSourceUrl] = useState('https://www.pmdc.pk');
  const [noticeSummary, setNoticeSummary] = useState('');
  const [cmsMsg, setCmsMsg] = useState<string | null>(null);

  // 6. Audit Chain Dashboard state
  const [auditRecords, setAuditRecords] = useState<AuditLogEntry[]>([]);
  const [auditIntegrity, setAuditIntegrity] = useState<{
    intact: boolean;
    checkedCount: number;
    brokenAtIndex?: number;
  } | null>(null);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditEntityFilter, setAuditEntityFilter] = useState('ALL');

  const fetchAchievements = useCallback(async () => {
    try {
      const resp = await fetch('/api/admin/achievements');
      const data = await resp.json();
      setAchievements(data.achievements || []);
      if (typeof data.facebookPageUrl === 'string') setFbPageUrlInput(data.facebookPageUrl);
    } catch {
      // ignore
    }
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      const resp = await fetch('/api/intelligence/overview');
      const data = await resp.json();
      setOverview(data);
    } catch {
      // ignore
    }
  }, []);

  const fetchReviewQueue = useCallback(async () => {
    try {
      const resp = await fetch('/api/admin/review-queue');
      const data = await resp.json();
      setReviewQueue(data.questions || []);
    } catch {
      // ignore
    }
  }, []);

  const fetchPapers = useCallback(async () => {
    try {
      const resp = await fetch('/api/admin/papers');
      const data = await resp.json();
      setPapers(data.papers || []);
    } catch {
      // ignore
    }
  }, []);

  const fetchWebsiteContent = useCallback(async () => {
    try {
      const resp = await fetch('/api/website-content');
      const data = await resp.json();
      setFaqs(data.faqs || []);
      setExamNotices(data.examNotices || []);
      if (data.settings?.facebookPageUrl !== undefined) {
        setFbPageUrlInput(data.settings.facebookPageUrl || '');
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchAuditChain = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (auditEntityFilter !== 'ALL') params.set('entityType', auditEntityFilter);
      if (auditSearch.trim()) params.set('search', auditSearch.trim());
      const resp = await fetch(`/api/admin/audit-chain?${params.toString()}`);
      const data = await resp.json();
      setAuditRecords(data.records || []);
      setAuditIntegrity(data.integrity || null);
    } catch {
      // ignore
    }
  }, [auditEntityFilter, auditSearch]);

  useEffect(() => {
    if (activeTab === 'achievements') fetchAchievements();
    if (activeTab === 'intelligence' || activeTab === 'website-cms' || activeTab === 'paper-maker') {
      fetchOverview();
    }
    if (activeTab === 'analyzer') fetchReviewQueue();
    if (activeTab === 'paper-maker') fetchPapers();
    if (activeTab === 'website-cms') fetchWebsiteContent();
    if (activeTab === 'audit-chain') fetchAuditChain();
  }, [
    activeTab,
    fetchAchievements,
    fetchOverview,
    fetchReviewQueue,
    fetchPapers,
    fetchWebsiteContent,
    fetchAuditChain,
  ]);

  const handleUploadPosterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPoster(true);
    setAchStatusMsg(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const resp = await fetch('/api/admin/achievements/upload-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            dataUrl: String(reader.result || ''),
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setAchStatusMsg(`Upload Error: ${data.error}`);
        } else {
          setNewAchImageUrl(data.imageUrl);
          setAchStatusMsg(`Uploaded durable poster to ${data.imageUrl}. Ready to save achievement.`);
        }
      } catch {
        setAchStatusMsg('Network error uploading poster image.');
      } finally {
        setUploadingPoster(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAchStatusMsg(null);
    const resp = await fetch('/api/admin/achievements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: newAchName,
        achievementTitle: newAchTitle,
        category: newAchCategory,
        description: newAchDesc,
        imageUrl: newAchImageUrl,
        originalSourceUrl: newAchSourceUrl,
        achievementDate: newAchDate || undefined,
        featured: newAchFeatured,
        permissionConfirmed: newAchPermission,
        publicationStatus: newAchPublishNow ? 'PUBLISHED' : 'DRAFT',
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setAchStatusMsg(`Blocked: ${data.error}`);
    } else {
      setAchStatusMsg(
        `Saved Hall of Achievement record for ${data.achievement.studentName} (${data.achievement.publicationStatus}).`
      );
      setNewAchName('');
      setNewAchDesc('');
      setNewAchImageUrl('');
      setNewAchPermission(false);
      fetchAchievements();
      onRefreshBootstrap();
    }
  };

  const handleUpdateAchievement = async (id: string, patch: Partial<StudentAchievement>) => {
    setAchStatusMsg(null);
    const resp = await fetch(`/api/admin/achievements/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setAchStatusMsg(`Error: ${data.error}`);
    } else {
      setAchStatusMsg(`Updated achievement record: ${data.achievement.studentName}.`);
      fetchAchievements();
      onRefreshBootstrap();
    }
  };

  const handleSaveFacebookPageUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setAchStatusMsg(null);
    setCmsMsg(null);
    const resp = await fetch('/api/admin/website-content', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ facebookPageUrl: fbPageUrlInput }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      const msg = `Error: ${data.error}`;
      setAchStatusMsg(msg);
      setCmsMsg(msg);
    } else {
      const msg = fbPageUrlInput.trim()
        ? `Saved verified FACEBOOK_PAGE_URL (${fbPageUrlInput.trim()}). Public "FOLLOW US ON FACEBOOK" CTA is now active.`
        : 'Cleared FACEBOOK_PAGE_URL. Public page now shows only the verified original announcement link.';
      setAchStatusMsg(msg);
      setCmsMsg(msg);
      onRefreshBootstrap();
    }
  };

  // =========================================================================
  // 1. HALL OF ACHIEVEMENT MANAGER
  // =========================================================================
  if (activeTab === 'achievements') {
    const sorted = [...achievements].sort((a, b) => a.displayOrder - b.displayOrder);
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
              MDCAT TESTING SERVICE · PUBLIC HOMEPAGE SHOWCASE
            </div>
            <h1 className="text-2xl font-bold mt-0.5">MTS Hall of Achievement Manager</h1>
            <p className="text-xs text-slate-400 mt-1">
              Manage durable student achievement posters, enforce photo permission approval before public release, reorder cards, and configure the official Facebook Page URL.
            </p>
          </div>
          <div className="text-xs font-mono-tabular px-3 py-1.5 rounded-lg bg-[#101B33] border border-slate-700 text-teal-300">
            Total Records: {achievements.length} · Published:{' '}
            {achievements.filter((a) => a.publicationStatus === 'PUBLISHED').length}
          </div>
        </div>

        {achStatusMsg && (
          <div className="p-3.5 rounded-lg bg-teal-950/70 border border-teal-600 text-xs text-teal-200 font-mono-tabular">
            {achStatusMsg}
          </div>
        )}

        {/* Official Facebook Page URL Setting */}
        <form
          onSubmit={handleSaveFacebookPageUrl}
          className="bg-[#101B33] border border-slate-800 rounded-xl p-5 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Official Facebook Page URL (FACEBOOK_PAGE_URL)</h2>
              <p className="text-slate-400 mt-0.5">
                Leave blank until an official Page URL is confirmed (do not paste a Facebook search-results URL). The verified announcement link remains active automatically.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              aria-label="Official Facebook Page URL"
              value={fbPageUrlInput}
              onChange={(e) => setFbPageUrlInput(e.target.value)}
              placeholder="https://www.facebook.com/YourVerifiedOfficialPage"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold whitespace-nowrap"
            >
              Save Facebook Page URL
            </button>
          </div>
        </form>

        {/* Add New Student Achievement Form */}
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-teal-400" />
            Add New Student Achievement Poster
          </h2>

          <form onSubmit={handleAddAchievement} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-slate-300 mb-1">Student Name *</label>
                <input
                  type="text"
                  required
                  value={newAchName}
                  onChange={(e) => setNewAchName(e.target.value)}
                  placeholder="e.g., Ayesha Siddiqui"
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Achievement Title *</label>
                <input
                  type="text"
                  required
                  value={newAchTitle}
                  onChange={(e) => setNewAchTitle(e.target.value)}
                  placeholder="e.g., Selected in MBBS"
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Category *</label>
                <select
                  value={newAchCategory}
                  onChange={(e) => setNewAchCategory(e.target.value as AchievementCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                >
                  {ACHIEVEMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-300 mb-1">
                  Upload Poster Image (JPG/PNG/WEBP — Stored Durably) *
                </label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-semibold cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 text-teal-400" />
                    {uploadingPoster ? 'Uploading...' : 'Choose Poster File'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUploadPosterFile}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    required
                    value={newAchImageUrl}
                    onChange={(e) => setNewAchImageUrl(e.target.value)}
                    placeholder="/assets/achievements/..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 mb-1">
                  Optional Source Link / Announcement URL
                </label>
                <input
                  type="url"
                  value={newAchSourceUrl}
                  onChange={(e) => setNewAchSourceUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-slate-300 mb-1">Short Description</label>
                <input
                  type="text"
                  value={newAchDesc}
                  onChange={(e) => setNewAchDesc(e.target.value)}
                  placeholder="Verified student achievement — do not invent unverified college names or scores."
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Optional Date</label>
                <input
                  type="date"
                  value={newAchDate}
                  onChange={(e) => setNewAchDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-amber-300 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAchPermission}
                  onChange={(e) => setNewAchPermission(e.target.checked)}
                  className="rounded border-slate-600"
                />
                <span>
                  I confirm student photo & publication permission is approved (Required to Publish)
                </span>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAchFeatured}
                  onChange={(e) => setNewAchFeatured(e.target.checked)}
                />
                <span>Feature in Homepage Hero</span>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAchPublishNow}
                  onChange={(e) => setNewAchPublishNow(e.target.checked)}
                />
                <span>Publish Immediately (otherwise save as DRAFT)</span>
              </label>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
            >
              Save Student Achievement
            </button>
          </form>
        </div>

        {/* Existing Achievers Registry */}
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold">
            Stored Achievement Posters ({sorted.length})
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {sorted.map((item, idx) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 flex gap-4 text-xs"
              >
                <div className="w-24 h-24 rounded-lg bg-slate-900 border border-slate-700 p-1 shrink-0 flex items-center justify-center">
                  <img
                    src={item.imageUrl}
                    alt={item.studentName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded"
                  />
                </div>
                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm text-white truncate">
                      #{item.displayOrder} · {item.studentName}
                    </div>
                    <span
                      className={`font-mono-tabular font-bold ${
                        item.publicationStatus === 'PUBLISHED'
                          ? 'text-emerald-400'
                          : item.publicationStatus === 'DRAFT'
                            ? 'text-amber-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {item.publicationStatus}
                    </span>
                  </div>
                  <div className="text-teal-300 font-semibold">
                    {item.achievementTitle} · <span className="text-slate-400">{item.category}</span>
                  </div>
                  <div className="text-slate-400 line-clamp-2">{item.description}</div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateAchievement(item.id, {
                          publicationStatus:
                            item.publicationStatus === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED',
                          permissionConfirmed: item.permissionConfirmed,
                        })
                      }
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white font-semibold"
                    >
                      {item.publicationStatus === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateAchievement(item.id, { featured: !item.featured })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold ${
                        item.featured
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      {item.featured ? 'Featured' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        handleUpdateAchievement(item.id, {
                          displayOrder: Math.max(1, item.displayOrder - 1),
                        })
                      }
                      aria-label={`Move ${item.studentName} up`}
                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sorted.length - 1}
                      onClick={() =>
                        handleUpdateAchievement(item.id, {
                          displayOrder: item.displayOrder + 1,
                        })
                      }
                      aria-label={`Move ${item.studentName} down`}
                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {item.publicationStatus !== 'ARCHIVED' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateAchievement(item.id, { publicationStatus: 'ARCHIVED' })
                        }
                        className="px-2.5 py-1 rounded border border-rose-800 text-rose-300 hover:bg-rose-950/60"
                      >
                        Archive
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. PM&DC 2026 CURRICULUM, 1,000-MCQ JOB & 30 AI SPECIALIST ROLES
  // =========================================================================
  if (activeTab === 'intelligence') {
    const job = overview?.generationJob;
    const curriculum = overview?.curriculum;
    const pctDone = job
      ? Math.min(100, Math.round((job.approvedCount / Math.max(1, job.requestedTotal)) * 100))
      : 0;

    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold text-teal-400 uppercase tracking-wider">
            PM&DC UNIFORM CURRICULUM INTELLIGENCE & RESUMABLE 1,000-MCQ ENGINE
          </div>
          <h1 className="text-2xl font-bold mt-0.5">
            PM&DC 2026 Blueprint, 1,000-MCQ Job & 30 Specialist Roles
          </h1>
        </div>

        {/* Official PM&DC Curriculum Engine */}
        {curriculum && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white">{curriculum.title}</h2>
                <div className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
                  Code: {curriculum.code} · {curriculum.totalQuestions} MCQs · {curriculum.durationMinutes} Mins · Negative Marking: {curriculum.negativeMarking ? 'Yes' : 'Zero (0)'}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {curriculum.officialReferences.map((ref, i) => (
                  <a
                    key={i}
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1324] border border-slate-700 text-teal-300 hover:border-teal-500"
                  >
                    <span>{ref.label}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              {(Object.keys(curriculum.subjectWeights) as SubjectId[]).map((sid) => {
                const w = curriculum.subjectWeights[sid];
                return (
                  <div key={sid} className="p-3.5 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-slate-400 uppercase font-semibold">{sid}</div>
                    <div className="text-lg font-bold font-mono-tabular text-white mt-1">
                      {w.mcqs} MCQs
                    </div>
                    <div className="text-teal-400 font-mono-tabular">{w.weightPct}% Weight</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Resumable 1,000-MCQ Generation Job */}
        {job && overview && (
          <div className="bg-[#101B33] border border-teal-800/70 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono-tabular text-teal-400 font-bold">
                  RESUMABLE BATCH JOB · {job.jobCode} · STATUS: {job.status}
                </div>
                <h2 className="text-lg font-bold text-white mt-0.5">
                  1,000+ Verified PM&DC 2026 MCQ Target Matrix
                </h2>
              </div>
              <div className="text-right text-xs font-mono-tabular">
                <div className="text-emerald-400 font-bold text-base">
                  {job.approvedCount.toLocaleString()} / {job.requestedTotal.toLocaleString()} Published ({pctDone}%)
                </div>
                <div className="text-slate-400">
                  Under Review: {job.underReviewCount} · Rejected: {job.rejectedCount} · Unique Hashes:{' '}
                  {overview.databaseIntegrity.uniquePublishedHashes}
                </div>
              </div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-teal-400 transition-all"
                style={{ width: `${pctDone}%` }}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono-tabular">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 px-3">Subject</th>
                    <th className="py-2 px-3">1,000 Target (E/M/D)</th>
                    <th className="py-2 px-3">Live Published Total</th>
                    <th className="py-2 px-3">Actual Easy / Mod / Diff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {(Object.keys(job.targetBySubject) as SubjectId[]).map((sid) => {
                    const target = job.targetBySubject[sid];
                    const actual = overview.subjectActualDistribution[sid];
                    return (
                      <tr key={sid}>
                        <td className="py-2.5 px-3 font-sans font-semibold capitalize text-white">
                          {sid.replace('-', ' ')}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">
                          {target.total} ({target.Easy}/{target.Moderate}/{target.Difficult})
                        </td>
                        <td className="py-2.5 px-3 text-teal-400 font-bold">{actual.total}</td>
                        <td className="py-2.5 px-3 text-slate-300">
                          {actual.Easy} / {actual.Moderate} / {actual.Difficult}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Batch Runner Controls */}
            <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-3 text-xs">
              <div className="font-bold text-white">
                Run Next Resumable Generation Batch (Routes Output to Human Review Queue)
              </div>
              {batchResultMsg && (
                <div className="p-2.5 rounded bg-teal-950/60 border border-teal-700 text-teal-200 font-mono-tabular">
                  {batchResultMsg}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={batchSubject}
                  onChange={(e) => setBatchSubject(e.target.value as SubjectId)}
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                >
                  <option value="biology">Biology</option>
                  <option value="chemistry">Chemistry</option>
                  <option value="physics">Physics</option>
                  <option value="english">English</option>
                  <option value="logical-reasoning">Logical Reasoning</option>
                </select>
                <select
                  value={batchDifficulty}
                  onChange={(e) => setBatchDifficulty(e.target.value as QuestionDifficulty)}
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                >
                  <option value="Easy">Easy</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Difficult">Difficult</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={batchSize}
                  onChange={(e) => setBatchSize(Number(e.target.value))}
                  className="w-24 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
                />
                <button
                  type="button"
                  disabled={runningBatch}
                  onClick={async () => {
                    setRunningBatch(true);
                    setBatchResultMsg(null);
                    try {
                      const resp = await fetch(
                        `/api/admin/generation-jobs/${job.jobCode}/run-batch`,
                        {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            subjectId: batchSubject,
                            difficulty: batchDifficulty,
                            batchSize,
                          }),
                        }
                      );
                      const data = await resp.json();
                      setBatchResultMsg(
                        data.aiConfigured
                          ? `Batch complete: generated ${data.createdCount} new original MCQs into Review Queue (skipped ${data.skippedDuplicates} duplicates).`
                          : `Batch executed honestly: GEMINI_API_KEY is not configured in server .env, so 0 AI MCQs were fabricated. Existing ${data.job.approvedCount} verified DB MCQs remain intact.`
                      );
                      fetchOverview();
                      onRefreshBootstrap();
                    } finally {
                      setRunningBatch(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
                >
                  {runningBatch ? 'Running Batch...' : 'Run Resumable Batch'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 30 Specialized AI Roles Registry */}
        {overview && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold">
              30 Specialized Educational AI Roles & Backend Service Mapping
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {(overview.specialistRoles || []).map((role, idx) => {
                const roleNum = role.number ?? role.id ?? idx + 1;
                const modName = role.backingModule || role.activeModule || 'Active Engine';
                return (
                  <div
                    key={roleNum}
                    className="p-3.5 rounded-lg bg-[#0B1324] border border-slate-800 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-teal-400 font-bold">
                        #{String(roleNum).padStart(2, '0')} · {role.domain}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-emerald-400">
                        {role.status}
                      </span>
                    </div>
                    <div className="font-bold text-white">{role.name}</div>
                    <div className="text-[11px] font-mono-tabular text-slate-400">
                      Module: {modName}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 3. ADVANCED MCQ ANALYZER, DUPLICATE DETECTOR & REVIEW QUEUE
  // =========================================================================
  if (activeTab === 'analyzer') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-teal-400 uppercase tracking-wider">
              8-DIMENSION QUALITY SCORING & 5-LAYER ZERO-REPETITION ENGINE
            </div>
            <h1 className="text-2xl font-bold mt-0.5">
              MCQ Analyzer, Duplicate Detector & Human Review Queue
            </h1>
          </div>
          <button
            type="button"
            disabled={runningAudit}
            onClick={async () => {
              setRunningAudit(true);
              try {
                const resp = await fetch('/api/admin/mcq-analyzer/audit', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ auditSampleSize: 50 }),
                });
                const data = await resp.json();
                setBankAudit(data);
              } finally {
                setRunningAudit(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold"
          >
            <RefreshCw className={`w-4 h-4 ${runningAudit ? 'animate-spin' : ''}`} />
            {runningAudit ? 'Auditing Question Bank...' : 'Run Live Bank Quality Audit'}
          </button>
        </div>

        {/* Bank Audit Results */}
        {bankAudit && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs font-mono-tabular">
              <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                <div className="text-slate-400">Audited / Total DB</div>
                <div className="text-lg font-bold text-white mt-1">
                  {bankAudit.auditedCount} / {bankAudit.totalQuestionsInDb}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                <div className="text-slate-400">Avg Quality Score</div>
                <div className="text-lg font-bold text-teal-400 mt-1">
                  {bankAudit.avgQualityScore} / 100
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                <div className="text-slate-400">Passed</div>
                <div className="text-lg font-bold text-emerald-400 mt-1">
                  {bankAudit.passCount}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                <div className="text-slate-400">Needs Review</div>
                <div className="text-lg font-bold text-amber-400 mt-1">
                  {bankAudit.reviewCount}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                <div className="text-slate-400">Duplicate Flags</div>
                <div className="text-lg font-bold text-rose-400 mt-1">
                  {bankAudit.duplicateFlagsCount}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Single Candidate MCQ Quality & Multi-Layer Duplicate Check */}
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <h2 className="text-base font-bold">Analyze Candidate MCQ Before Publication</h2>
          <div className="space-y-3">
            <textarea
              rows={2}
              value={singleStem}
              onChange={(e) => setSingleStem(e.target.value)}
              placeholder="Paste candidate MCQ question stem..."
              className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={singleOptA}
                onChange={(e) => setSingleOptA(e.target.value)}
                placeholder="Option A"
                className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
              <input
                type="text"
                value={singleOptB}
                onChange={(e) => setSingleOptB(e.target.value)}
                placeholder="Option B"
                className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
              <input
                type="text"
                value={singleOptC}
                onChange={(e) => setSingleOptC(e.target.value)}
                placeholder="Option C"
                className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
              <input
                type="text"
                value={singleOptD}
                onChange={(e) => setSingleOptD(e.target.value)}
                placeholder="Option D"
                className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
            </div>
            <input
              type="text"
              value={singleExpl}
              onChange={(e) => setSingleExpl(e.target.value)}
              placeholder="Explanation (checked for scientific rigor & completeness)"
              className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
            />
            <button
              type="button"
              onClick={async () => {
                if (!singleStem.trim()) return;
                const resp = await fetch('/api/admin/mcq-analyzer/audit', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    candidateQuestion: {
                      questionText: singleStem,
                      optionA: singleOptA,
                      optionB: singleOptB,
                      optionC: singleOptC,
                      optionD: singleOptD,
                      explanation: singleExpl,
                    },
                  }),
                });
                const data = await resp.json();
                setSingleResult(data);
              }}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
            >
              Score 8 Dimensions & Check Multi-Layer Duplicates
            </button>
          </div>

          {singleResult && (
            <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-700 space-y-2 font-mono-tabular">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-white">
                  Quality Score: {singleResult.report.qualityScore}/100 · Decision:{' '}
                  <span
                    className={
                      singleResult.report.status === 'PASS'
                        ? 'text-emerald-400'
                        : singleResult.report.status === 'REJECTED'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                    }
                  >
                    {singleResult.report.status}
                  </span>
                </span>
                <span className="text-slate-400">
                  Duplicate Risk: {(singleResult.report.duplicateRiskScore * 100).toFixed(0)}%
                </span>
              </div>
              {singleResult.duplicateMatch && (
                <div className="text-rose-300">
                  DUPLICATE DETECTED: {singleResult.duplicateMatch.reason} (matches{' '}
                  {singleResult.duplicateMatch.matchedQuestionId})
                </div>
              )}
              {(singleResult.report?.flags || []).length > 0 && (
                <div className="text-amber-300">
                  Flags: {(singleResult.report?.flags || []).join(' | ')}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Review Queue */}
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">
              Human Review Queue ({reviewQueue.length} Pending)
            </h2>
            {reviewMsg && <span className="text-xs text-teal-300 font-mono-tabular">{reviewMsg}</span>}
          </div>
          {reviewQueue.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#0B1324] border border-slate-800 text-xs text-slate-400">
              No MCQs currently awaiting human review. Run a generation batch or upload a document to queue new items.
            </div>
          ) : (
            <div className="space-y-3">
              {reviewQueue.map((q) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400 font-mono-tabular">
                    <span>
                      {q.subjectName} · {q.topic} · {q.difficulty} · Quality:{' '}
                      {q.qualityScore ?? 'N/A'}/100
                    </span>
                    <span>{q.id}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">{q.questionText}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-slate-300">
                    <div>A) {q.optionA}</div>
                    <div>B) {q.optionB}</div>
                    <div>C) {q.optionC}</div>
                    <div>D) {q.optionD}</div>
                  </div>
                  <div className="text-emerald-400">
                    Key: {q.correctOption} — {q.explanation}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {(['APPROVE', 'REJECT', 'ARCHIVE'] as const).map((dec) => (
                      <button
                        key={dec}
                        type="button"
                        onClick={async () => {
                          const resp = await fetch(`/api/admin/questions/${q.id}/review`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ decision: dec }),
                          });
                          if (resp.ok) {
                            setReviewMsg(`Applied ${dec} on ${q.id}.`);
                            fetchReviewQueue();
                            onRefreshBootstrap();
                          }
                        }}
                        className={`px-3 py-1.5 rounded font-bold ${
                          dec === 'APPROVE'
                            ? 'bg-emerald-600 text-white'
                            : dec === 'REJECT'
                              ? 'bg-rose-700 text-white'
                              : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {dec}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. 50-YEAR HISTORICAL INTELLIGENCE & INTELLIGENT PAPER MAKER
  // =========================================================================
  if (activeTab === 'paper-maker') {
    const hist = overview?.historicalIntelligence;
    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold text-teal-400 uppercase tracking-wider">
            HISTORICAL ARCHIVE INTELLIGENCE & VERSION-LOCKED PAPER MAKER
          </div>
          <h1 className="text-2xl font-bold mt-0.5">
            50-Year Past Paper Intelligence & 15-Type Paper Maker
          </h1>
        </div>

        {/* Honest Historical Intelligence */}
        {hist && (
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-teal-400" />
                Verified Historical Past Paper Intelligence (Zero Fabricated Years)
              </h2>
              <span className="font-mono-tabular text-teal-300 font-bold">
                Verified Past Paper Records:{' '}
                {hist.totalVerifiedHistoricalRecords ?? hist.verifiedCount ?? 0}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0B1324] border border-amber-700/50 text-amber-200">
              <strong>Honest Provenance Notice:</strong>{' '}
              {hist.missingEraNotice || hist.missingYearsNote}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-2">
                <div className="font-bold text-white">Verified Exam Bodies & Boards</div>
                <div className="flex flex-wrap gap-2 font-mono-tabular">
                  {Object.entries(hist.byExamBody || hist.byBoard || {}).map(([board, count]) => (
                    <span
                      key={board}
                      className="px-2.5 py-1 rounded bg-slate-800 text-teal-300"
                    >
                      {board}: {count}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-2">
                <div className="font-bold text-white">Highest-Yield Recurring Topics</div>
                <div className="space-y-1">
                  {(hist.topRecurringTopics || []).slice(0, 6).map((t, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <span className="text-slate-300 truncate">{t.topic}</span>
                      <span className="font-mono-tabular text-teal-400">{t.count} items</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 15-Type Intelligent Paper Maker */}
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <h2 className="text-base font-bold flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-emerald-400" />
            Intelligent Paper Maker (Pre-Publish Verification & Version Locking)
          </h2>

          {paperMsg && (
            <div className="p-3 rounded-lg bg-teal-950/70 border border-teal-600 text-teal-200 font-mono-tabular">
              {paperMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 mb-1">Paper Title</label>
              <input
                type="text"
                value={paperTitle}
                onChange={(e) => setPaperTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Paper Type (15 Supported)</label>
              <select
                value={paperType}
                onChange={(e) => setPaperType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              >
                {PAPER_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Subject Scope</label>
              <select
                value={paperSubject}
                onChange={(e) => setPaperSubject(e.target.value as SubjectId | 'ALL')}
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              >
                <option value="ALL">All 5 MDCAT Subjects (PM&DC Proportions)</option>
                <option value="biology">Biology Only</option>
                <option value="chemistry">Chemistry Only</option>
                <option value="physics">Physics Only</option>
                <option value="english">English Only</option>
                <option value="logical-reasoning">Logical Reasoning Only</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Total MCQs</label>
              <input
                type="number"
                min={5}
                max={180}
                value={paperCount}
                onChange={(e) => setPaperCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Duration (Minutes)</label>
              <input
                type="number"
                min={5}
                max={180}
                value={paperDuration}
                onChange={(e) => setPaperDuration(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={async () => {
                  setPaperMsg(null);
                  const resp = await fetch('/api/admin/papers', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      title: paperTitle,
                      paperType,
                      subjectId: paperSubject,
                      totalQuestions: paperCount,
                      durationMinutes: paperDuration,
                    }),
                  });
                  const data = await resp.json();
                  if (resp.ok && data.paper) {
                    setPaperMsg(
                      `Created ${data.paper.paperCode} (${data.paper.totalQuestions} MCQs, status=${data.paper.status}, locked=${data.paper.locked}).`
                    );
                    fetchPapers();
                  }
                }}
                className="w-full px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
              >
                Build, Validate & Lock Exam Paper
              </button>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="font-bold text-slate-300">
              Locked & Draft Papers Registry ({papers.length})
            </div>
            {papers.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-white">
                    {p.paperCode} v{p.version} — {p.title}
                  </div>
                  <div className="font-mono-tabular text-teal-400">
                    {p.totalQuestions} MCQs · {p.durationMinutes} Mins · {p.status}{' '}
                    {p.locked ? '· LOCKED' : ''}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.validationChecks.map((chk, idx) => (
                    <span
                      key={idx}
                      className={`px-2 py-0.5 rounded font-mono-tabular text-[11px] ${
                        chk.passed
                          ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-800'
                          : 'bg-amber-950/70 text-amber-300 border border-amber-800'
                      }`}
                    >
                      {chk.passed ? 'PASS' : 'WARN'}: {chk.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 5. WEBSITE CONTENT MANAGER & INTEGRATIONS HEALTH (WHATSAPP + CANVA)
  // =========================================================================
  if (activeTab === 'website-cms') {
    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold text-teal-400 uppercase tracking-wider">
            PUBLIC WEBSITE CMS & SERVER-SIDE INTEGRATIONS HEALTH
          </div>
          <h1 className="text-2xl font-bold mt-0.5">
            Website Content Manager, Exam Notices, FAQs & External Integrations
          </h1>
        </div>

        {cmsMsg && (
          <div className="p-3 rounded-lg bg-teal-950/70 border border-teal-600 text-xs text-teal-200 font-mono-tabular">
            {cmsMsg}
          </div>
        )}

        {/* Honest External Integrations Status (WhatsApp + Canva) */}
        {overview && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-sm">WhatsApp Cloud API</span>
                <span
                  className={`font-mono-tabular font-bold ${
                    overview.whatsappConfig.configured ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {overview.whatsappConfig.configured ? 'CONFIGURED' : 'NOT CONFIGURED'}
                </span>
              </div>
              <div className="text-slate-400">
                Missing server env keys:{' '}
                <code className="text-slate-200">
                  {overview.whatsappConfig.missingKeys.join(', ') || 'None'}
                </code>
              </div>
            </div>

            <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-sm">Canva Connect API</span>
                <span
                  className={`font-mono-tabular font-bold ${
                    overview.canvaConfig.configured ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {overview.canvaConfig.configured ? 'CONFIGURED' : 'NOT CONFIGURED'}
                </span>
              </div>
              <div className="text-slate-400">
                Missing server env keys:{' '}
                <code className="text-slate-200">
                  {overview.canvaConfig.missingKeys.join(', ') || 'None'}
                </code>
              </div>
            </div>
          </div>
        )}

        {/* Exam Notices & FAQs Publishers */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Globe className="w-4 h-4 text-teal-400" />
              Official Exam Notices (Draft → Publish Workflow)
            </h2>
            <div className="space-y-3">
              <input
                type="text"
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="Official Notice Title"
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={noticeDate}
                  onChange={(e) => setNoticeDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
                />
                <input
                  type="url"
                  value={noticeSourceUrl}
                  onChange={(e) => setNoticeSourceUrl(e.target.value)}
                  placeholder="https://www.pmdc.pk"
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white font-mono-tabular"
                />
              </div>
              <textarea
                rows={2}
                value={noticeSummary}
                onChange={(e) => setNoticeSummary(e.target.value)}
                placeholder="Verified official notice summary..."
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  const resp = await fetch('/api/admin/website-content', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      newNotice: {
                        title: noticeTitle,
                        noticeDate,
                        sourceUrl: noticeSourceUrl,
                        summary: noticeSummary,
                        status: 'DRAFT',
                      },
                    }),
                  });
                  if (resp.ok) {
                    setNoticeTitle('');
                    setNoticeSummary('');
                    setCmsMsg('Saved Official Exam Notice as DRAFT. Review and click Publish below.');
                    fetchWebsiteContent();
                    onRefreshBootstrap();
                  }
                }}
                className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
              >
                Save Exam Notice as Draft
              </button>
            </div>

            <div className="space-y-2 pt-2">
              {examNotices.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-lg bg-[#0B1324] border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-white">{n.title}</div>
                    <div className="text-slate-400">
                      {n.noticeDate} · {n.status}
                    </div>
                  </div>
                  {n.status === 'DRAFT' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/admin/website-content', {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ publishNoticeId: n.id }),
                        });
                        setCmsMsg(`Published notice "${n.title}" to public website.`);
                        fetchWebsiteContent();
                        onRefreshBootstrap();
                      }}
                      className="px-3 py-1.5 rounded bg-emerald-600 text-white font-bold"
                    >
                      Publish Live
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-400" />
              Public Website FAQs ({faqs.length})
            </h2>
            <div className="space-y-3">
              <input
                type="text"
                value={faqQuestion}
                onChange={(e) => setFaqQuestion(e.target.value)}
                placeholder="FAQ Question"
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
              <textarea
                rows={2}
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                placeholder="Verified FAQ Answer"
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  const resp = await fetch('/api/admin/website-content', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      newFaq: { question: faqQuestion, answer: faqAnswer, published: true },
                    }),
                  });
                  if (resp.ok) {
                    setFaqQuestion('');
                    setFaqAnswer('');
                    setCmsMsg('Published new FAQ item to the Public Website.');
                    fetchWebsiteContent();
                    onRefreshBootstrap();
                  }
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                Publish FAQ Item
              </button>
            </div>

            <div className="space-y-2 pt-2">
              {faqs.map((f) => (
                <div key={f.id} className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="font-bold text-white">{f.question}</div>
                  <div className="text-slate-400 mt-0.5">{f.answer}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. IMMUTABLE SHA-256 HASH-CHAINED AUDIT SYSTEM
  // =========================================================================
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-teal-400 uppercase tracking-wider">
            APPEND-ONLY SHA-256 TAMPER-EVIDENT AUDIT TRAIL
          </div>
          <h1 className="text-2xl font-bold mt-0.5">Immutable Audit Chain Dashboard</h1>
        </div>

        {auditIntegrity && (
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono-tabular font-bold border ${
              auditIntegrity.intact
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : 'bg-rose-950/60 border-rose-700 text-rose-300'
            }`}
          >
            {auditIntegrity.intact ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            <span>
              CHAIN {auditIntegrity.intact ? 'VERIFIED INTACT' : 'INTEGRITY ALERT'} (
              {auditIntegrity.checkedCount} Hash-Linked Entries)
            </span>
          </div>
        )}
      </div>

      <div className="bg-[#101B33] border border-slate-800 rounded-xl p-5 flex flex-wrap items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
            placeholder="Filter by Student ID, action, actor, or detail..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
          />
        </div>
        <select
          value={auditEntityFilter}
          onChange={(e) => setAuditEntityFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-white"
        >
          <option value="ALL">All Entity Types</option>
          <option value="STUDENT_ACCESS_ID">STUDENT_ACCESS_ID</option>
          <option value="STUDENT_ACCOUNT">STUDENT_ACCOUNT</option>
          <option value="STUDENT_DOCUMENT">STUDENT_DOCUMENT</option>
          <option value="STUDENT_ACHIEVEMENT">STUDENT_ACHIEVEMENT</option>
          <option value="MCQ">MCQ</option>
          <option value="EXAM_PAPER">EXAM_PAPER</option>
          <option value="GENERATION_JOB">GENERATION_JOB</option>
          <option value="WEBSITE_CONTENT">WEBSITE_CONTENT</option>
        </select>
        <button
          type="button"
          onClick={fetchAuditChain}
          className="px-4 py-2 rounded-lg bg-teal-500 text-slate-950 font-bold"
        >
          Refresh Chain
        </button>
      </div>

      <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-2.5 text-xs font-mono-tabular">
        {auditRecords.map((r) => (
          <div
            key={r.id}
            className="p-3.5 rounded-lg bg-[#0B1324] border border-slate-800 space-y-1"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-teal-400 font-bold">[{r.action}]</span>{' '}
                <span className="text-amber-300">
                  {r.entity_type}:{r.entity_id}
                </span>{' '}
                · Actor: <span className="text-white">{r.actor_id}</span>
              </div>
              <span className="text-slate-500">{r.timestamp}</span>
            </div>
            <div className="text-slate-300 font-sans">{r.detail}</div>
            {(r.before_state || r.after_state) && (
              <div className="text-[11px] text-slate-400">
                Before: {r.before_state || '—'} → After: {r.after_state || '—'}
              </div>
            )}
            <div className="text-[10px] text-slate-500 flex items-center gap-2">
              <Lock className="w-3 h-3 text-emerald-500" />
              <span>
                SHA-256: {r.entry_hash.slice(0, 20)}… · Prev: {r.prev_hash.slice(0, 14)}…
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
