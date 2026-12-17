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
  Menu,
} from 'lucide-react';
import type {
  BookSection,
  ExamNoticeItem,
  PlatformSettings,
  StudentAccount,
  StudentAchievement,
  SubjectId,
  SubscriptionApplication,
  WebsiteCmsConfig,
  WebsiteFaqItem,
} from '../types/mts';
import { HallOfAchievementSection } from './HallOfAchievementSection';
import { ZenoSection } from './ZenoSection';
import { ZenoCTA } from './ZenoCTA';
import { MTS_ZENO_PRODUCT } from '../integrations/botpress/botpressConfig';
import { openZenoChat } from '../integrations/botpress/botpressLoader';
import {
  OFFICIAL_MTS_LOGO_PATH,
  OFFICIAL_WHATSAPP_NUMBER,
  OFFICIAL_WHATSAPP_URL,
} from './NotesReaderModal';
import { useMtsAuth } from '../context/AuthContext';
import { requestPasswordReset, type MtsUserProfile } from '../services/mtsAuthService';
import { safeParseJsonResponse } from '../utils/authErrorMapper';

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
  websiteCmsContent?: WebsiteCmsConfig | null;
  authenticatedUser?: MtsUserProfile | null;
  onOpenAuthorizedPortal?: () => void;
  onStudentAuthenticated: (profile: MtsUserProfile) => void;
  onOpenStaffLogin: () => void;
  onOpenAdminLogin: () => void;
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  stats,
  settings,
  bookSections,
  achievements = [],
  websiteFaqs = [],
  examNotices = [],
  websiteCmsContent = null,
  authenticatedUser = null,
  onOpenAuthorizedPortal,
  onStudentAuthenticated,
  onOpenStaffLogin,
  onOpenAdminLogin,
}) => {
  const { signInStudent, registerStudent } = useMtsAuth();
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [premiumGateOpen, setPremiumGateOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroAvatarFailed, setHeroAvatarFailed] = useState(false);
  const [heroPreviewAchiever, setHeroPreviewAchiever] = useState<StudentAchievement | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Firebase Password Reset inside Login Modal
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  // Student ID Recovery inside Login Modal
  const [showIdRecovery, setShowIdRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [recoveryResult, setRecoveryResult] = useState<{ found: boolean; message: string; studentId?: string } | null>(null);
  const [recoveringId, setRecoveringId] = useState(false);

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
  const [submittedIdentityNotice, setSubmittedIdentityNotice] = useState<string | null>(null);

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!identifier.trim() || !password.trim()) {
      setLoginError('Please enter both your Student Email / Student ID and Password.');
      return;
    }
    setLoggingIn(true);
    try {
      const profile = await signInStudent(identifier, password);
      setLoginModalOpen(false);
      onStudentAuthenticated(profile);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Incorrect email/ID or password. Please try again.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const { profile } = await registerStudent({
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
      });
      setLoginModalOpen(false);
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      onStudentAuthenticated(profile);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to register student account. Please try again.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleStudentPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback(null);
    setSendingReset(true);
    try {
      const message = await requestPasswordReset(
        resetEmail || (identifier.includes('@') ? identifier : '')
      );
      setResetFeedback({ ok: true, message });
    } catch (err) {
      setResetFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to send password reset email right now.',
      });
    } finally {
      setSendingReset(false);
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
      const parsed = await safeParseJsonResponse<{
        application?: SubscriptionApplication;
        identityResolution?: { noticeMessage?: string };
        error?: string;
      }>(resp);
      if (!parsed.isJson) {
        setSubError(`Direct online verification requires the live MTS API server. Please send your JazzCash receipt directly on MTS WhatsApp Support (${OFFICIAL_WHATSAPP_NUMBER}).`);
      } else if (!parsed.ok || !parsed.data?.application) {
        setSubError(parsed.data?.error || 'Failed to submit application.');
      } else {
        setSubmittedApplication(parsed.data.application);
        setSubmittedIdentityNotice(parsed.data.identityResolution?.noticeMessage || null);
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

  const handleRecoverStudentId = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryResult(null);
    if (!recoveryEmail.trim() && !recoveryPhone.trim()) {
      setRecoveryResult({
        found: false,
        message: 'Enter your registered email address or WhatsApp phone number.',
      });
      return;
    }
    setRecoveringId(true);
    try {
      const resp = await fetch('/api/students/recover-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recoveryEmail.trim(), phone: recoveryPhone.trim() }),
      });
      const parsed = await safeParseJsonResponse<{
        found?: boolean;
        message?: string;
        studentId?: string;
        error?: string;
      }>(resp);
      if (!parsed.isJson) {
        setRecoveryResult({
          found: false,
          message: `You can sign in directly with your registered Email address, or contact MTS WhatsApp Support (${OFFICIAL_WHATSAPP_NUMBER}) for your permanent Student ID.`,
        });
      } else if (parsed.ok && parsed.data?.found) {
        setRecoveryResult({
          found: true,
          message: parsed.data.message || 'Student ID found.',
          studentId: parsed.data.studentId,
        });
        if (parsed.data.studentId) setIdentifier(parsed.data.studentId);
      } else {
        setRecoveryResult({
          found: false,
          message: parsed.data?.error || `No matching Student ID found. Contact WhatsApp Support: ${OFFICIAL_WHATSAPP_NUMBER}`,
        });
      }
    } catch {
      setRecoveryResult({ found: false, message: 'Unable to reach recovery service.' });
    } finally {
      setRecoveringId(false);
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
    <div className="min-h-screen flex flex-col bg-[#F6F8FC] dark:bg-[#071A3D] text-[#111827] dark:text-slate-100">
      {/* Live CMS Announcement Banner */}
      {websiteCmsContent?.announcementActive && websiteCmsContent.announcementBanner && (
        <div className="bg-[#0D47C9] text-white text-xs py-2 px-4 text-center font-medium">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span>{websiteCmsContent.announcementBanner}</span>
            <a
              href={OFFICIAL_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-bold text-[#F4B728] hover:text-white whitespace-nowrap"
            >
              MTS WhatsApp Support: {OFFICIAL_WHATSAPP_NUMBER}
            </a>
          </div>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract + Accessible Mobile Drawer */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#071A3D]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4 lg:gap-8 px-3 sm:px-6 lg:px-12 py-3">
          {/* Zone 1: Official Institutional Logo + Wordmark */}
          <a
            href="#top"
            className="flex items-center gap-2 sm:gap-2.5 text-xs sm:text-base lg:text-lg font-bold tracking-tight text-[#071A3D] dark:text-white whitespace-nowrap shrink-0"
          >
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MDCAT TESTING SERVICE Official Logo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
            <span>MDCAT TESTING SERVICE</span>
          </a>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 xl:gap-7 text-sm font-medium text-[#64748B] dark:text-slate-300"
          >
            <a href="#subjects" className="hover:text-[#0D47C9] dark:hover:text-[#F4B728] transition-colors whitespace-nowrap shrink-0">
              MDCAT Prep
            </a>
            <a href="#qbank" className="hover:text-[#0D47C9] dark:hover:text-[#F4B728] transition-colors whitespace-nowrap shrink-0">
              QBank
            </a>
            <a href="#mts-book" className="hover:text-[#0D47C9] dark:hover:text-[#F4B728] transition-colors whitespace-nowrap shrink-0">
              MTS Books
            </a>
            <a href="#hall-of-achievement" className="hover:text-[#0D47C9] dark:hover:text-[#F4B728] transition-colors whitespace-nowrap shrink-0">
              Achievements
            </a>
            <a href="#ask-zeno" className="hover:text-[#0D47C9] dark:hover:text-[#F4B728] transition-colors whitespace-nowrap shrink-0">
              Ask Zeno
            </a>
          </nav>

          {/* Zone 3: 1 primary action (+ mobile/tablet menu button below lg) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (authenticatedUser && onOpenAuthorizedPortal) {
                  onOpenAuthorizedPortal();
                } else {
                  setLoginModalOpen(true);
                }
              }}
              className="hidden sm:inline-flex items-center px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#0D47C9] hover:bg-[#0A3BA8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              {authenticatedUser ? 'Open My Portal' : 'Start Preparing'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-[#071A3D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Navigation Panel */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071A3D] px-5 py-4 space-y-1"
          >
            {[
              { href: '#top', label: 'Home' },
              { href: '#ask-zeno', label: 'Ask Zeno' },
              { href: '#subjects', label: 'MDCAT Preparation' },
              { href: '#qbank', label: 'QBank' },
              { href: '#mock-tests', label: 'Mock Tests' },
              { href: '#mts-book', label: 'MTS Books' },
              { href: '#past-papers', label: 'Past Papers' },
              { href: '#hall-of-achievement', label: 'Achievements' },
              { href: '#about-mts', label: 'About MTS' },
              { href: '#subscription', label: 'Enrollment & Plans' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#111827] dark:text-slate-100 hover:bg-[#F6F8FC] dark:hover:bg-[#0D2857] transition-colors"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLoginModalOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0D47C9] hover:bg-[#0A3BA8] text-white text-xs font-semibold cursor-pointer"
              >
                Start Preparing / Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void openZenoChat();
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#071A3D] dark:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                Open MTS Zeno Live Chat
              </button>
            </div>
          </nav>
        )}
      </header>

      {/* Hero Section */}
      <main id="top" className="flex-1">
        <section className="bg-[#071A3D] text-white border-b border-[#163060]">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column: Headline, Subheadline & Primary/Secondary CTAs */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-7">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/475764043_122134056476400182_3494934248737561544_n_ade5df42.jpg"
                    alt="MDCAT Testing Service Official Emblem"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover border border-[#F4B728]/60 bg-white p-0.5 shrink-0"
                  />
                  <div className="text-xs font-semibold text-[#F4B728] tracking-wide">
                    {websiteCmsContent?.heroEyebrow || 'MDCAT Testing Service · Learn. Prepare. Excel.'}
                  </div>
                </div>

                <h1
                  className="font-display text-3xl sm:text-4xl lg:text-[3.1rem] font-bold tracking-tight text-white leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  {websiteCmsContent?.heroHeadline || 'Your MDCAT Dream Starts With the Right Preparation.'}
                </h1>

                <p className="text-base sm:text-lg text-blue-100/90 max-w-2xl leading-relaxed">
                  {websiteCmsContent?.heroSubheadline ||
                    'Prepare smarter. Practice with purpose. Move closer to your medical dream with MDCAT Testing Service.'}
                </p>

                <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                  {websiteCmsContent?.heroDescription ||
                    'Prepare Smarter. Practice Better. Aim Higher. Explore PM&DC-aligned MCQs, 20 Full-Length Practice Papers, the 424-Page MTS Digital Book, and MTS Zeno — Your AI-Powered MDCAT Guide.'}
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => setLoginModalOpen(true)}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#F4B728] hover:bg-[#e5a81c] text-[#071A3D] text-xs sm:text-sm font-bold tracking-wide transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span>START PREPARING</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <ZenoCTA
                    label="ASK ZENO AI"
                    variant="outline-light"
                    size="lg"
                  />
                </div>

                <div className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
                  <span>PM&DC Uniform Curriculum (180 MCQs · 180 Mins · Zero Negative Marking)</span>
                  <span aria-hidden="true">·</span>
                  <span>MTS Digital Book · QBank · 20 FLPs · MTS Zeno</span>
                </div>
              </div>
            </div>

            {/* Right Column: Premium MTS Zeno Product Visual + Achiever Trust Strip */}
            <div className="lg:col-span-5 bg-[#0D2552] border border-[#1E3F7A] rounded-2xl p-6 flex flex-col gap-5 shadow-xl">
              <div className="flex items-center justify-between gap-3 border-b border-[#1E3F7A] pb-3.5">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F4B728]">
                    Zeno by MTS
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {MTS_ZENO_PRODUCT.name} — {MTS_ZENO_PRODUCT.tagline}
                  </div>
                </div>
                <a
                  href="#ask-zeno"
                  className="text-xs font-semibold text-blue-200 hover:text-white hover:underline whitespace-nowrap shrink-0"
                >
                  Explore Zeno →
                </a>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-5">
                <div className="w-40 h-40 sm:w-36 sm:h-36 lg:w-48 lg:h-48 rounded-2xl bg-[#041028] ring-2 ring-[#F4B728]/70 overflow-hidden flex items-center justify-center shrink-0 shadow-lg">
                  {!heroAvatarFailed ? (
                    <img
                      src={MTS_ZENO_PRODUCT.avatarUrl}
                      alt="MTS Zeno — Your AI-Powered MDCAT Guide"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-3xl font-bold text-[#F4B728]">MTS</span>
                  )}
                </div>

                <div className="space-y-3 text-center sm:text-left lg:text-center w-full">
                  <p className="text-sm font-semibold text-white">
                    {MTS_ZENO_PRODUCT.greeting}
                  </p>
                  <p className="text-xs text-blue-100/80 leading-relaxed">
                    {MTS_ZENO_PRODUCT.supportingText}
                  </p>
                  <ZenoCTA
                    label="Ask Zeno Now"
                    variant="primary"
                    size="md"
                    className="w-full"
                  />
                </div>
              </div>

              {/* Compact Verified Achievers Preview Strip */}
              <div className="pt-3.5 border-t border-[#1E3F7A] flex items-center justify-between gap-3">
                <div className="flex items-center -space-x-2">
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
                        className="w-9 h-9 rounded-full overflow-hidden border-2 border-[#0D2552] bg-[#071A3D] hover:scale-105 transition-transform cursor-pointer"
                      >
                        <img
                          src={ach.imageUrl}
                          alt={`${ach.studentName} — ${ach.achievementTitle}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                </div>
                <a
                  href="#hall-of-achievement"
                  className="text-xs font-medium text-blue-200 hover:text-[#F4B728] transition-colors whitespace-nowrap"
                >
                  Meet All {achievements.filter((a) => a.publicationStatus === 'PUBLISHED').length || 8} Achievers →
                </a>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Live Database Statistics Bar */}
          <div className="border-t border-[#163060] bg-[#05132E]">
            <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <div className="text-xs text-slate-300">Published QBank Records</div>
                <div className="text-2xl lg:text-3xl font-bold font-mono-tabular text-white mt-1">
                  {stats.publishedQuestionsCount.toLocaleString()}
                </div>
                <div className="text-[11px] text-[#F4B728] mt-0.5">Live verified database records</div>
              </div>
              <div>
                <div className="text-xs text-slate-300">MTS Coursebook Chapters</div>
                <div className="text-2xl lg:text-3xl font-bold font-mono-tabular text-white mt-1">
                  {stats.bookChaptersCount}
                </div>
                <div className="text-[11px] text-blue-200 mt-0.5">424 Pages · Provincial & Federal focus</div>
              </div>
              <div>
                <div className="text-xs text-slate-300">Full-Length Practice Papers</div>
                <div className="text-2xl lg:text-3xl font-bold font-mono-tabular text-white mt-1">
                  {stats.publishedFlpsCount} FLPs
                </div>
                <div className="text-[11px] text-blue-200 mt-0.5">180 MCQs each · 3,600 exam positions</div>
              </div>
              <div>
                <div className="text-xs text-slate-300">Verified Past Paper Items</div>
                <div className="text-2xl lg:text-3xl font-bold font-mono-tabular text-white mt-1">
                  {stats.verifiedPastPapersCount}
                </div>
                <div className="text-[11px] text-blue-200 mt-0.5">Provincial & National Board Archive</div>
              </div>
            </div>
          </div>
        </section>

        {/* Dedicated Meet Zeno — Your MTS AI Guide Section */}
        <ZenoSection />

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

        {/* QBank, Past Papers, 20 FLPs & MTS Zeno Highlights */}
        <section id="qbank" className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 py-16 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div id="past-papers" className="bg-white dark:bg-[#0D1E42] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <FileText className="w-6 h-6 text-[#0D47C9] dark:text-[#F4B728]" />
              <h3 className="text-lg font-bold text-[#111827] dark:text-white">
                {stats.publishedQuestionsCount.toLocaleString()}+ Unique QBank & Past Papers
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                Searchable by Subject, Chapter, Board (UHS, NUMS, ETEA, DUHS, LUMHS, SZABMU, PMC), and Difficulty. Protected by FNV-1a and token-similarity duplicate detection.
              </p>
            </div>

            <div id="mock-tests" className="bg-white dark:bg-[#0D1E42] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <Clock className="w-6 h-6 text-[#0D47C9] dark:text-[#F4B728]" />
              <h3 className="text-lg font-bold text-[#111827] dark:text-white">
                20 Full-Length Practice Papers (180 Mins)
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                Complete 180-question simulations strictly following the 2026 PM&DC blueprint (81 Bio, 45 Chem, 36 Phys, 9 Eng, 9 LR) with server-reconciled countdowns and automatic Mistake Notebook logging.
              </p>
            </div>

            <div id="mts-guide" className="bg-white dark:bg-[#0D1E42] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <Compass className="w-6 h-6 text-[#0D47C9] dark:text-[#F4B728]" />
                <h3 className="text-lg font-bold text-[#111827] dark:text-white">
                  MTS Zeno — Your AI-Powered MDCAT Guide
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                  Ask. Learn. Practice. Improve. Get real-time guidance on MDCAT subjects, chapter revision strategy, mock test preparation, and MTS resources.
                </p>
              </div>
              <ZenoCTA label="Ask Zeno Now" variant="primary" size="sm" className="w-fit" />
            </div>
          </div>
        </section>

        {/* About MTS: Verified Official Exam Notices & Frequently Asked Questions */}
        {(examNotices.some((n) => n.status === 'PUBLISHED') ||
          websiteFaqs.some((f) => f.published)) && (
          <section id="about-mts" className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 pb-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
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
                    Permanent Student ID:{' '}
                    <strong className="font-mono-tabular text-emerald-800 dark:text-emerald-300">
                      {submittedApplication.issuedStudentId || submittedApplication.desiredStudentId}
                    </strong>{' '}
                    · Support WhatsApp:{' '}
                    <a
                      href={OFFICIAL_WHATSAPP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold underline text-emerald-700"
                    >
                      {OFFICIAL_WHATSAPP_NUMBER}
                    </a>
                  </div>
                  {submittedIdentityNotice && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-xs text-[#071A3D] font-medium">
                      {submittedIdentityNotice}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedApplication(null);
                      setSubmittedIdentityNotice(null);
                    }}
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
                        placeholder="03XXXXXXXXX"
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
      <footer className="bg-[#071A3D] text-slate-300 border-t border-[#163060] py-10 px-5 sm:px-6 lg:px-12 text-xs pb-24 sm:pb-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/475764043_122134056476400182_3494934248737561544_n_ade5df42.jpg"
              alt="MTS Emblem"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover bg-white p-0.5 shrink-0"
            />
            <span>
              © 2026 MDCAT Testing Service (MTS) · MTS Zeno. WhatsApp Support:{' '}
              <a
                href={OFFICIAL_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#F4B728] hover:underline"
              >
                {OFFICIAL_WHATSAPP_NUMBER}
              </a>
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => void openZenoChat()}
              className="text-[#F4B728] hover:text-white font-semibold transition-colors cursor-pointer"
            >
              Ask Zeno AI
            </button>
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Student Portal Sign In
            </button>
            <button
              type="button"
              onClick={onOpenStaffLogin}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Staff / Teacher Portal
            </button>
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Admin Console
            </button>
          </div>
        </div>
      </footer>

      {/* Student Sign In Modal (MTS Email/Password & Student ID — No Google Sign-In) */}
      {loginModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-login-title"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-5 my-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-teal-600" />
                <h2 id="student-login-title" className="text-base font-bold text-slate-900 dark:text-white">
                  {authModalTab === 'login' ? 'MTS Student Login' : 'Create MTS Student Account'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close sign in dialog"
                onClick={() => setLoginModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('login');
                  setLoginError(null);
                }}
                className={`py-2 rounded-md transition-colors cursor-pointer ${
                  authModalTab === 'login'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('register');
                  setLoginError(null);
                  setShowPasswordReset(false);
                }}
                className={`py-2 rounded-md transition-colors cursor-pointer ${
                  authModalTab === 'register'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                New Student Register
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              {authModalTab === 'login' ? (
                <>
                  Sign in with your authorized <strong>MTS Student Email / Student ID</strong> and password.
                </>
              ) : (
                <>
                  Create your MTS account to receive a <strong>permanent MTS Student ID</strong> and immediate portal access.
                </>
              )}
            </p>

            {loginError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
              >
                {loginError}
              </div>
            )}

            {authModalTab === 'login' ? (
              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-id" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Student Email / Student ID
                  </label>
                  <input
                    id="login-id"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="student@email.com or MTS-2026-001"
                    className="w-full px-3.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="login-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPasswordReset((p) => !p);
                        setResetFeedback(null);
                        if (identifier.includes('@')) setResetEmail(identifier);
                      }}
                      className="text-[11px] font-semibold text-[#0D47C9] dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      {showPasswordReset ? 'Hide Reset' : 'Forgot Password'}
                    </button>
                  </div>
                  <input
                    id="login-pass"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#101B33] dark:bg-teal-600 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {loggingIn ? 'Signing In…' : 'Sign In'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleStudentRegister} className="space-y-3.5">
                <div>
                  <label htmlFor="modal-reg-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    id="modal-reg-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="modal-reg-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email Address
                  </label>
                  <input
                    id="modal-reg-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="modal-reg-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    WhatsApp Phone Number
                  </label>
                  <input
                    id="modal-reg-phone"
                    type="tel"
                    autoComplete="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="03XXXXXXXXX"
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="modal-reg-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Create Password (minimum 8 characters)
                  </label>
                  <input
                    id="modal-reg-pass"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Choose a strong password"
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {loggingIn ? 'Creating Account…' : 'Create Student Account'}
                  </button>
                </div>
              </form>
            )}

            {showPasswordReset && (
              <form
                onSubmit={handleStudentPasswordReset}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2.5"
              >
                <div className="text-xs font-bold text-[#071A3D] dark:text-white">
                  Reset Account Password
                </div>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Enter your registered MTS email"
                  className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                />
                <button
                  type="submit"
                  disabled={sendingReset}
                  className="w-full py-1.5 rounded-md bg-[#0D47C9] text-white text-xs font-semibold hover:bg-[#0A3BA8] disabled:opacity-50 cursor-pointer"
                >
                  {sendingReset ? 'Sending Reset Link…' : 'Send Password Reset Email'}
                </button>
                {resetFeedback && (
                  <div
                    className={`rounded-md p-2 text-xs ${
                      resetFeedback.ok
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {resetFeedback.message}
                  </div>
                )}
              </form>
            )}

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowIdRecovery((p) => !p);
                    setRecoveryResult(null);
                  }}
                  className="font-semibold text-[#0D47C9] dark:text-teal-400 hover:underline cursor-pointer"
                >
                  {showIdRecovery ? 'Hide Student ID Lookup' : 'Recover Permanent Student ID'}
                </button>
                <a
                  href={OFFICIAL_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  WhatsApp: {OFFICIAL_WHATSAPP_NUMBER}
                </a>
              </div>

              {showIdRecovery && (
                <form onSubmit={handleRecoverStudentId} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-[#071A3D] dark:text-white">
                    Permanent Student ID Lookup
                  </div>
                  <input
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="Registered email address"
                    className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  />
                  <input
                    type="tel"
                    value={recoveryPhone}
                    onChange={(e) => setRecoveryPhone(e.target.value)}
                    placeholder="Or registered WhatsApp number (03XXXXXXXXX)"
                    className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={recoveringId}
                    className="w-full py-1.5 rounded-md bg-[#0D47C9] text-white text-xs font-semibold hover:bg-[#0A3BA8] disabled:opacity-50 cursor-pointer"
                  >
                    {recoveringId ? 'Searching Records...' : 'Recover My Permanent Student ID'}
                  </button>
                  {recoveryResult && (
                    <div
                      className={`rounded-md p-2 text-xs ${
                        recoveryResult.found
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {recoveryResult.message}
                    </div>
                  )}
                </form>
              )}
            </div>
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
                MTS WHATSAPP SUPPORT: 03013634695
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
