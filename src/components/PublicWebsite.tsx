import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Compass,
  FileText,
  Clock,
  Lock,
  Phone,
  LogIn,
  X,
  Send,
  ExternalLink,
  Award,
} from 'lucide-react';
import type {
  BookSection,
  ExamNoticeItem,
  PlatformSettings,
  StudentAccount,
  StudentAchievement,
  SubjectId,
  SubscriptionApplication,
  WebsiteFaqItem,
} from '../types/mts';
import { HallOfAchievementSection } from './HallOfAchievementSection';

interface PublicWebsiteProps {
  stats: {
    publishedQuestionsCount: number;
    verifiedPastPapersCount: number;
    generatedQuestionsCount: number;
    bookChaptersCount: number;
    interactiveBookSectionsCount: number;
    publishedFlpsCount: number;
    subjectCounts: Record<SubjectId, number>;
  };
  settings: PlatformSettings;
  bookSections: BookSection[];
  achievements?: StudentAchievement[];
  websiteFaqs?: WebsiteFaqItem[];
  examNotices?: ExamNoticeItem[];
  onStudentAuthenticated: (student: StudentAccount) => void;
  onOpenAdminLogin: () => void;
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  stats,
  settings,
  bookSections,
  achievements = [],
  websiteFaqs = [],
  examNotices = [],
  onStudentAuthenticated,
  onOpenAdminLogin,
}) => {
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [premiumGateOpen, setPremiumGateOpen] = useState(false);
  const [heroPreviewAchiever, setHeroPreviewAchiever] = useState<StudentAchievement | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Interactive book preview state on public page
  const [previewSectionId, setPreviewSectionId] = useState<string>(bookSections[0]?.id || 'bio-ch-01');

  // Subscription application form state
  const [applicantName, setApplicantName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [submittingSub, setSubmittingSub] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [submittedApplication, setSubmittedApplication] = useState<SubscriptionApplication | null>(null);

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!identifier.trim() || !password.trim()) {
      setLoginError('Please enter both your Student ID (or Email) and Password.');
      return;
    }
    setLoggingIn(true);
    try {
      const resp = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.student) {
        setLoginError(data.error || 'Authentication failed.');
      } else {
        setLoginModalOpen(false);
        onStudentAuthenticated(data.student);
      }
    } catch {
      setLoginError('Unable to reach authentication server.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSubscriptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubError(null);
    if (!applicantName.trim() || !email.trim() || !phone.trim() || !transactionId.trim()) {
      setSubError('Please complete all required fields including your JazzCash Transaction ID.');
      return;
    }
    setSubmittingSub(true);
    try {
      const resp = await fetch('/api/subscriptions/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicantName,
          email,
          phone,
          transactionId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.application) {
        setSubError(data.error || 'Failed to submit application.');
      } else {
        setSubmittedApplication(data.application);
        setApplicantName('');
        setEmail('');
        setPhone('');
        setTransactionId('');
      }
    } catch {
      setSubError('Network error while submitting application.');
    } finally {
      setSubmittingSub(false);
    }
  };

  const activePreviewBook =
    bookSections.find((b) => b.id === previewSectionId) || bookSections[0];

  const subjectCards: {
    id: SubjectId;
    name: string;
    weight: string;
    flpAllocation: string;
    accentBorder: string;
    accentText: string;
    description: string;
  }[] = [
    {
      id: 'biology',
      name: 'Biology',
      weight: '45% Syllabus Weight',
      flpAllocation: '81 MCQs per FLP',
      accentBorder: 'hover:border-emerald-500',
      accentText: 'text-emerald-600 dark:text-emerald-400',
      description:
        '23 comprehensive coursebook chapters covering Cell Biology, Biological Molecules, Enzymes, Bioenergetics, Human Physiology, Genetics, and Recombinant DNA Biotechnology.',
    },
    {
      id: 'chemistry',
      name: 'Chemistry',
      weight: '25% Syllabus Weight',
      flpAllocation: '45 MCQs per FLP',
      accentBorder: 'hover:border-purple-500',
      accentText: 'text-purple-600 dark:text-purple-400',
      description:
        '24 chapters spanning Stoichiometry, Atomic Structure, Chemical Equilibrium, Buffer Kinetics, Electrochemistry, d-Block Transition Complexes, and Organic Reaction Mechanisms.',
    },
    {
      id: 'physics',
      name: 'Physics',
      weight: '20% Syllabus Weight',
      flpAllocation: '36 MCQs per FLP',
      accentBorder: 'hover:border-amber-500',
      accentText: 'text-amber-600 dark:text-amber-400',
      description:
        '25 chapters mastering Dimensional Analysis, Projectile Kinematics, Fluid Dynamics, Thermodynamics, Electromagnetism, AC Resonance, and Quantum/Nuclear Physics.',
    },
    {
      id: 'english',
      name: 'English',
      weight: '5% Syllabus Weight',
      flpAllocation: '9 MCQs per FLP',
      accentBorder: 'hover:border-blue-500',
      accentText: 'text-blue-600 dark:text-blue-400',
      description:
        'Prescriptive MDCAT grammar concord, subjunctive mood, modifier attachment, voice & narration transformations, high-register PM&DC lexicon, and scientific comprehension.',
    },
    {
      id: 'logical-reasoning',
      name: 'Logical Reasoning',
      weight: '5% Syllabus Weight',
      flpAllocation: '9 MCQs per FLP',
      accentBorder: 'hover:border-indigo-500',
      accentText: 'text-indigo-600 dark:text-indigo-400',
      description:
        'Categorical syllogisms, Modus Tollens contrapositives, critical argument flaws, Cause-and-Effect chains, Course of Action evaluation, and alphanumeric analytical puzzles.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC] dark:bg-[#0B1324] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#101B33]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-8 px-6 lg:px-12 py-4">
        {/* Zone 1: Official Institutional Wordmark */}
        <a
          href="#top"
          className="text-lg font-bold tracking-tight text-[#101B33] dark:text-white whitespace-nowrap shrink-0"
        >
          MDCAT TESTING SERVICE
        </a>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a href="#hall-of-achievement" className="hover:text-teal-600 transition-colors whitespace-nowrap shrink-0">
            Achievers
          </a>
          <a href="#subjects" className="hover:text-teal-600 transition-colors whitespace-nowrap shrink-0">
            Subjects
          </a>
          <a href="#mts-book" className="hover:text-teal-600 transition-colors whitespace-nowrap shrink-0">
            MTS Book
          </a>
          <a href="#qbank" className="hover:text-teal-600 transition-colors whitespace-nowrap shrink-0">
            QBank
          </a>
          <a href="#subscription" className="hover:text-teal-600 transition-colors whitespace-nowrap shrink-0">
            Subscription
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLoginModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#101B33] dark:bg-teal-600 rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
          >
            Student Sign In
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top" className="flex-1">
        <section className="bg-[#101B33] text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-6 lg:px-12 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column: Official Headline, Secondary Headline, Supporting Text & CTAs */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-7">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/475764043_122134056476400182_3494934248737561544_n_ade5df42.jpg"
                    alt="MDCAT Testing Service Official Emblem"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-[#E5C158]/50 bg-white p-0.5 shrink-0"
                  />
                  <div className="text-xs font-semibold text-[#E5C158] tracking-[0.12em] uppercase">
                    MDCAT TESTING SERVICE · YOUR SUCCESS, OUR FIRST PRIORITY
                  </div>
                </div>

                <h1
                  className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-white leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  {settings.heroHeadline || 'YOUR MEDICAL DREAM STARTS WITH THE RIGHT PREPARATION.'}
                </h1>

                <p className="text-lg sm:text-xl font-semibold text-teal-300 leading-snug">
                  {settings.heroSecondaryHeadline ||
                    'Behind Every Achievement Is a Story of Determination.'}
                </p>

                <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                  {settings.heroSubheadline ||
                    'Prepare smarter. Practice with purpose. Move closer to your dream with MDCAT TESTING SERVICE.'}
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setLoginModalOpen(true)}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#E5C158] hover:bg-[#d6b249] text-[#0B1324] text-xs font-bold tracking-wide uppercase transition-colors whitespace-nowrap"
                  >
                    <span>{settings.primaryCtaLabel || 'START PREPARING'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <a
                    href="#hall-of-achievement"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-slate-500 hover:border-teal-300 text-white text-xs font-bold tracking-wide uppercase transition-colors whitespace-nowrap"
                  >
                    <Award className="w-4 h-4 text-[#E5C158]" />
                    <span>{settings.secondaryCtaLabel || 'MEET OUR ACHIEVERS'}</span>
                  </a>
                </div>

                <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                  <span>Official PM&DC Uniform Curriculum (180 MCQs · 180 Mins · Zero Negative Marking)</span>
                  <span aria-hidden="true">·</span>
                  <span>MTS Digital Book · QBank · 20 FLPs · MTS Guide</span>
                </div>
              </div>
            </div>

            {/* Right Column: Institutional Student Achievement Visual Composition */}
            <div className="lg:col-span-6 bg-[#142544] border border-slate-700/80 rounded-2xl p-5 flex flex-col gap-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-700/80 pb-3">
                <div>
                  <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#E5C158]">
                    MTS HALL OF ACHIEVEMENT · FEATURED ACHIEVERS
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">
                    Real Students. Authentic Success Stories.
                  </div>
                </div>
                <a
                  href="#hall-of-achievement"
                  className="text-xs font-semibold text-teal-300 hover:underline whitespace-nowrap"
                >
                  View All {achievements.filter((a) => a.publicationStatus === 'PUBLISHED').length || 8} →
                </a>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {achievements
                  .filter((a) => a.publicationStatus === 'PUBLISHED')
                  .sort((a, b) => Number(b.featured) - Number(a.featured) || a.displayOrder - b.displayOrder)
                  .slice(0, 4)
                  .map((ach) => (
                    <button
                      key={ach.id}
                      type="button"
                      onClick={() => setHeroPreviewAchiever(ach)}
                      aria-label={`Inspect ${ach.studentName} — ${ach.achievementTitle}`}
                      className="group bg-[#0B1324] border border-slate-700/80 hover:border-[#E5C158] rounded-xl p-2 flex flex-col gap-2 text-left transition-colors cursor-zoom-in"
                    >
                      <div className="w-full aspect-square rounded-lg bg-[#101B33] overflow-hidden flex items-center justify-center p-1">
                        <img
                          src={ach.imageUrl}
                          alt={`${ach.studentName} — ${ach.achievementTitle} | MDCAT TESTING SERVICE`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain rounded transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="px-1 pb-0.5">
                        <div className="text-xs font-bold text-white truncate">{ach.studentName}</div>
                        <div className="text-[11px] text-teal-300 truncate">{ach.achievementTitle}</div>
                      </div>
                    </button>
                  ))}
              </div>

              <div className="text-[11px] text-slate-300 flex items-center justify-between pt-1 border-t border-slate-700/70">
                <span>Click any poster to open full-size preview</span>
                <span className="text-[#E5C158] font-semibold">Many More Coming Soon</span>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Live Database Statistics Bar */}
          <div className="border-t border-slate-800 bg-[#0D172B]">
            <div className="max-w-7xl mx-auto px-6 lg:px-12 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <div className="text-xs text-slate-400">Published QBank Records</div>
                <div className="text-2xl lg:text-3xl font-bold font-mono-tabular text-white mt-1">
                  {stats.publishedQuestionsCount.toLocaleString()}
                </div>
                <div className="text-[11px] text-teal-400 mt-0.5">Actual database records · Zero duplicates</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">MTS Coursebook Chapters</div>
                <div className="text-2xl lg:text-3xl font-bold font-mono-tabular text-white mt-1">
                  {stats.bookChaptersCount}
                </div>
                <div className="text-[11px] text-teal-400 mt-0.5">424 Pages · Sindh, Punjab & Federal focus</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Full-Length Practice Papers</div>
                <div className="text-2xl lg:text-3xl font-bold font-mono-tabular text-white mt-1">
                  {stats.publishedFlpsCount} FLPs
                </div>
                <div className="text-[11px] text-teal-400 mt-0.5">180 MCQs each · 3,600 exam positions</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Verified Past Paper Items</div>
                <div className="text-2xl lg:text-3xl font-bold font-mono-tabular text-white mt-1">
                  {stats.verifiedPastPapersCount}
                </div>
                <div className="text-[11px] text-teal-400 mt-0.5">Provincial & National Board Archive</div>
              </div>
            </div>
          </div>
        </section>

        {/* Dedicated Institutional MTS Hall of Achievement Section */}
        <HallOfAchievementSection
          achievements={achievements}
          facebookAnnouncementUrl={settings.facebookAnnouncementUrl}
          facebookPageUrl={settings.facebookPageUrl}
          onStartPreparation={() => setLoginModalOpen(true)}
          externalPreviewAchievement={heroPreviewAchiever}
          onClearExternalPreview={() => setHeroPreviewAchiever(null)}
        />

        {/* Five MDCAT Subjects Section */}
        <section id="subjects" className="max-w-7xl mx-auto px-6 lg:px-12 py-16 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                OFFICIAL PM&DC 2026 CURRICULUM DISTRIBUTION
              </div>
              <h2 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mt-1">
                Five Core MDCAT Disciplines
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md">
              Every subject integrates the MTS Coursebook, Provincial Board Focus Points, Chapterwise Past Papers, and Dynamic Question Generation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {subjectCards.map((subj) => (
              <div
                key={subj.id}
                className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ${subj.accentBorder} rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors`}
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                    <span className={`font-semibold ${subj.accentText}`}>{subj.weight}</span>
                    <span aria-hidden="true">·</span>
                    <span>{subj.flpAllocation}</span>
                    <span aria-hidden="true">·</span>
                    <span>{stats.subjectCounts[subj.id] || 0} Qs</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">{subj.name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {subj.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPremiumGateOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-teal-400 hover:underline w-fit"
                >
                  Explore {subj.name} Module
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive MTS Digital Coursebook Preview Section */}
        <section id="mts-book" className="bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800 py-16">
          <div className="max-w-7xl mx-auto px-6 lg:px-12 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                  PRIORITY #1 · INTERACTIVE DIGITAL COURSEBOOK
                </div>
                <h2 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mt-1">
                  Inside the 424-Page MTS Digital Book
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bookSections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setPreviewSectionId(sec.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      activePreviewBook?.id === sec.id
                        ? 'bg-slate-900 text-white dark:bg-teal-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {sec.subjectName}: {sec.title}
                  </button>
                ))}
              </div>
            </div>

            {activePreviewBook && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                <div className="lg:col-span-7 space-y-4">
                  <div className="text-xs text-slate-500 font-mono-tabular">
                    {activePreviewBook.partLabel} · Chapter {activePreviewBook.chapterNumber} · MTS Book pp.{' '}
                    {activePreviewBook.sourcePageStart}–{activePreviewBook.sourcePageEnd}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {activePreviewBook.title}
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {activePreviewBook.descriptiveNotes[0]?.content}
                  </p>
                  <div className="space-y-1.5 pt-2">
                    <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                      MTS Memory Locks & High-Yield Points:
                    </div>
                    {activePreviewBook.highYieldPoints.map((pt, i) => (
                      <div key={i} className="text-xs text-slate-600 dark:text-slate-300">
                        • {pt}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {activePreviewBook.flowcharts[0]?.title || 'Process Flowchart'}
                    </div>
                    <div className="space-y-2">
                      {(activePreviewBook.flowcharts[0]?.steps || []).map((st, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          <div className="font-semibold text-teal-700 dark:text-teal-400">
                            {st.label}
                          </div>
                          <div className="text-slate-600 dark:text-slate-400 mt-0.5">{st.detail}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPremiumGateOpen(true)}
                    className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
                  >
                    Open Full Interactive Book & Voice Reader
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* QBank, Past Papers, 20 FLPs & MTS Guide Highlights */}
        <section id="qbank" className="max-w-7xl mx-auto px-6 lg:px-12 py-16 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <FileText className="w-6 h-6 text-teal-600" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {stats.publishedQuestionsCount.toLocaleString()}+ Unique QBank & Past Papers
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Searchable by Subject, Chapter, Board (UHS, NUMS, ETEA, DUHS, LUMHS, SZABMU, PMC), and Difficulty. Protected by FNV-1a and token-similarity duplicate detection.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <Clock className="w-6 h-6 text-teal-600" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                20 Full-Length Practice Papers (180 Mins)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Complete 180-question simulations strictly following the 2026 PM&DC blueprint (81 Bio, 45 Chem, 36 Phys, 9 Eng, 9 LR) with server-reconciled countdowns and automatic Mistake Notebook logging.
              </p>
            </div>

            <div id="mts-guide" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <Compass className="w-6 h-6 text-teal-600" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                MTS Guide + Voice Narration & PDF Notes
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Your patient MDCAT teacher fluent in English, Urdu, and Roman Urdu. Searches the MTS Book first, builds flowcharts & tables, reads explanations aloud, and exports downloadable PDF notes.
              </p>
            </div>
          </div>
        </section>

        {/* Verified Official Exam Notices & Frequently Asked Questions */}
        {(examNotices.some((n) => n.status === 'PUBLISHED') ||
          websiteFaqs.some((f) => f.published)) && (
          <section className="max-w-7xl mx-auto px-6 lg:px-12 pb-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4">
              <div>
                <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                  OFFICIAL PM&DC & INSTITUTIONAL NOTICES
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  Verified Exam Announcements
                </h2>
              </div>
              <div className="space-y-3">
                {examNotices
                  .filter((n) => n.status === 'PUBLISHED')
                  .slice(0, 4)
                  .map((notice) => (
                    <div
                      key={notice.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-slate-500 font-mono-tabular">
                        <span>{notice.noticeDate}</span>
                        {notice.sourceUrl && (
                          <a
                            href={notice.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-400 font-semibold hover:underline"
                          >
                            <span>Official Source</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {notice.title}
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        {notice.summary}
                      </p>
                    </div>
                  ))}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div>
                <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                  STUDENT & PARENT GUIDANCE
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  Frequently Asked Questions
                </h2>
              </div>
              <div className="space-y-3">
                {websiteFaqs
                  .filter((f) => f.published)
                  .slice(0, 5)
                  .map((faq) => (
                    <div
                      key={faq.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1 text-xs"
                    >
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {faq.question}
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          </section>
        )}

        {/* Subscription & JazzCash Enrollment Section */}
        <section id="subscription" className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-16">
          <div className="max-w-7xl mx-auto px-6 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left Pricing & Payment Details */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                  OFFICIAL ENROLLMENT · FULL PLATFORM ACCESS
                </div>
                <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-1">
                  {settings.subscriptionPlanName} — PKR {settings.subscriptionPricePkr.toLocaleString()}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                  Validity Period: <strong>{settings.subscriptionDurationDays} Days (Full MDCAT Session)</strong> · Unlocks all 20 Student Portal modules.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <div className="font-semibold text-slate-900 dark:text-white text-sm">
                  JazzCash Payment & Verification Instructions
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <div className="text-slate-500">Payment Method</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5">JazzCash</div>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <div className="text-slate-500">Recipient Name</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {settings.jazzCashRecipientName}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <div className="text-slate-500">Subscription Fee</div>
                    <div className="font-mono-tabular font-bold text-teal-600 dark:text-teal-400 mt-0.5">
                      PKR {settings.subscriptionPricePkr.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <div className="text-slate-500">WhatsApp 24/7 Support</div>
                    <div className="font-mono-tabular font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-teal-600" />
                      {settings.whatsappSupport}
                    </div>
                  </div>
                </div>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                {[
                  'Full 424-Page Interactive MTS Digital Book',
                  'Unlimited Searchable QBank & Past Papers (1998–2026)',
                  'All 20 Full-Length Practice Papers (180 MCQs each)',
                  'MTS Guide Teacher + Voice TTS & Study PDF Generator',
                  '10-Step Custom Test Builder & Mistake Notebook',
                  'Flashcards, Spaced Revision Lab & Analytics',
                ].map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Right Subscription Application Form */}
            <div className="lg:col-span-6 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Submit Subscription Verification Application
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                After transferring PKR {settings.subscriptionPricePkr.toLocaleString()} via JazzCash to{' '}
                <strong>{settings.jazzCashRecipientName}</strong>, submit your Transaction ID below for Admin account activation.
              </p>

              {submittedApplication ? (
                <div className="mt-6 p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-3 text-xs">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    Application Submitted — Status: {submittedApplication.status}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">
                    Thank you, <strong>{submittedApplication.applicantName}</strong>. Your JazzCash Transaction ID{' '}
                    <code className="font-mono-tabular font-semibold">{submittedApplication.transactionId}</code> has been queued for Admin verification.
                  </p>
                  <div className="text-slate-600 dark:text-slate-400">
                    Assigned Student ID (Pending Approval):{' '}
                    <strong className="font-mono-tabular">{submittedApplication.desiredStudentId}</strong> · Support WhatsApp:{' '}
                    <strong>{settings.whatsappSupport}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubmittedApplication(null)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 text-xs font-medium"
                  >
                    Submit Another Application
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubscriptionSubmit} className="mt-5 space-y-4">
                  {subError && (
                    <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-300">
                      {subError}
                    </div>
                  )}

                  <div>
                    <label htmlFor="sub-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Student Full Name
                    </label>
                    <input
                      id="sub-name"
                      type="text"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder="e.g., Hamza Ali Khan"
                      className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Email Address
                      </label>
                      <input
                        id="sub-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="student@example.com"
                        className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        WhatsApp Number
                      </label>
                      <input
                        id="sub-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="03001234567"
                        className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sub-tid" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      JazzCash Transaction ID (TID)
                    </label>
                    <input
                      id="sub-tid"
                      type="text"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="e.g., TID-09482716542"
                      className="w-full px-3.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingSub}
                    className="w-full py-3 rounded-lg bg-[#101B33] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    {submittingSub ? 'Submitting Verification...' : 'Submit Subscription Application'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Clean Institutional Footer */}
      <footer className="bg-[#101B33] text-slate-400 border-t border-slate-800 py-10 px-6 lg:px-12 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/475764043_122134056476400182_3494934248737561544_n_ade5df42.jpg"
              alt="MTS Emblem"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover bg-white p-0.5"
            />
            <span>
              © 2026 MDCAT TESTING SERVICE (MTS MDCAT MASTERY). WhatsApp Support: {settings.whatsappSupport}
            </span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              className="hover:text-white transition-colors"
            >
              Student Portal Sign In
            </button>
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="hover:text-white transition-colors"
            >
              Staff Operations Console
            </button>
          </div>
        </div>
      </footer>

      {/* Student Sign In Modal (No Google Login, Admin-Approved Credentials Only) */}
      {loginModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-login-title"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-teal-600" />
                <h2 id="student-login-title" className="text-base font-bold text-slate-900 dark:text-white">
                  MTS Student Portal Sign In
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close sign in dialog"
                onClick={() => setLoginModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              Enter your Admin-approved <strong>Student ID</strong> (or email) and password. Public self-registration and social sign-in are disabled for institutional security.
            </p>

            {loginError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-300">
                {loginError}
              </div>
            )}

            <form onSubmit={handleStudentLogin} className="space-y-4">
              <div>
                <label htmlFor="login-id" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Student ID or Approved Email
                </label>
                <input
                  id="login-id"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="MTS-2026-001"
                  className="w-full px-3.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div>
                <label htmlFor="login-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Password
                </label>
                <input
                  id="login-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#101B33] dark:bg-teal-600 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {loggingIn ? 'Signing In...' : 'Sign In to Student Portal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Protected Non-Logged-In MTS Premium Access Gate */}
      {premiumGateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mts-premium-gate-title"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-600" />
                <h2 id="mts-premium-gate-title" className="text-base font-bold text-slate-900 dark:text-white">
                  MTS PREMIUM ACCESS
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close premium access dialog"
                onClick={() => setPremiumGateOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Your MTS learning workspace is available after account activation.
            </p>

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPremiumGateOpen(false);
                  setLoginModalOpen(true);
                }}
                className="w-full py-2.5 rounded-lg bg-[#101B33] dark:bg-teal-600 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
              >
                SIGN IN
              </button>
              <a
                href="#subscription"
                onClick={() => setPremiumGateOpen(false)}
                className="w-full py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-center text-xs font-bold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                GET MTS PREMIUM (PKR {settings.subscriptionPricePkr.toLocaleString()})
              </a>
              <a
                href="https://wa.me/923013634695"
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-center text-xs font-bold text-white transition-colors"
              >
                CHAT ON WHATSAPP ({settings.whatsappSupport})
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
