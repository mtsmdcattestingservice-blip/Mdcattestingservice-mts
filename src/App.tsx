import { useState, useEffect, useCallback } from 'react';
import type {
  BookSection,
  ExamNoticeItem,
  FlashcardItem,
  FlpPaper,
  GeneratedStudyNote,
  GlobalAnnouncement,
  GlobalFolderItem,
  PlatformSettings,
  PdfChapterSummary,
  RevisionTaskItem,
  StudentAchievement,
  StudyTimetablePlan,
  SubjectId,
  WebsiteCmsConfig,
  WebsiteFaqItem,
} from './types/mts';
import { INITIAL_BOOK_SECTIONS, INITIAL_FLASHCARDS, INITIAL_SETTINGS } from './data/mtsSeedData';
import { INITIAL_STUDENT_ACHIEVEMENTS } from './utils/intelligenceEngine';
import { PublicWebsite } from './components/PublicWebsite';
import { StudentPortal } from './components/StudentPortal';
import { AdminPortal } from './components/AdminPortal';
import {
  AccessDeniedScreen,
  AuthLoadingScreen,
  StaffAdminLoginView,
  StaffTeacherPortal,
  StudentRouteSignInView,
} from './components/AuthGateViews';
import { ZenoLauncher } from './components/ZenoLauncher';
import { OfflineIndicator } from './components/PWAInstallControls';
import { closeZenoChat } from './integrations/botpress/botpressLoader';
import { useMtsAuth } from './context/AuthContext';
import {
  getDefaultRouteForRole,
  isAdminRole,
  isStaffOrAdminRole,
  safeParseJsonResponse,
} from './utils/authErrorMapper';
import type { MtsUserProfile } from './services/mtsAuthService';

type AppRouteMode = 'public' | 'student' | 'staff' | 'admin';

function parseRouteFromWindow(): AppRouteMode {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (path.startsWith('/admin') || params.get('view') === 'admin') return 'admin';
  if (path.startsWith('/staff') || path.startsWith('/teacher') || params.get('view') === 'staff') {
    return 'staff';
  }
  if (path.startsWith('/app') || params.get('autostart') === '1' || params.get('view') === 'app') {
    return 'student';
  }
  return 'public';
}

export default function App() {
  const { status, user, studentAccount, updateStudentAccount, logout } = useMtsAuth();
  const [routeMode, setRouteMode] = useState<AppRouteMode>(parseRouteFromWindow);

  const navigateTo = useCallback((nextRoute: AppRouteMode) => {
    const pathMap: Record<AppRouteMode, string> = {
      public: '/',
      student: '/app',
      staff: '/staff',
      admin: '/admin',
    };
    const nextPath = pathMap[nextRoute];
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRouteMode(nextRoute);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRouteMode(parseRouteFromWindow());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [stats, setStats] = useState<{
    publishedQuestionsCount: number;
    verifiedPastPapersCount: number;
    generatedQuestionsCount: number;
    bookChaptersCount: number;
    interactiveBookSectionsCount: number;
    publishedFlpsCount: number;
    totalStudentsCount: number;
    activeStudentsCount: number;
    pendingSubscriptionsCount: number;
    subjectCounts: Record<SubjectId, number>;
  }>({
    publishedQuestionsCount: 39533,
    verifiedPastPapersCount: 126,
    generatedQuestionsCount: 100,
    bookChaptersCount: 74,
    interactiveBookSectionsCount: INITIAL_BOOK_SECTIONS.length,
    publishedFlpsCount: 20,
    totalStudentsCount: 9,
    activeStudentsCount: 9,
    pendingSubscriptionsCount: 2,
    subjectCounts: {
      biology: 16208,
      chemistry: 10543,
      physics: 8451,
      english: 1883,
      'logical-reasoning': 2448,
    },
  });

  const [settings, setSettings] = useState<PlatformSettings>(INITIAL_SETTINGS);
  const [bookSections, setBookSections] = useState<BookSection[]>(INITIAL_BOOK_SECTIONS);
  const [flps, setFlps] = useState<Omit<FlpPaper, 'questionIds'>[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>(INITIAL_FLASHCARDS);
  const [generatedNotes, setGeneratedNotes] = useState<GeneratedStudyNote[]>([]);
  const [globalFolders, setGlobalFolders] = useState<GlobalFolderItem[]>([]);
  const [announcements, setAnnouncements] = useState<GlobalAnnouncement[]>([]);
  const [achievements, setAchievements] = useState<StudentAchievement[]>(INITIAL_STUDENT_ACHIEVEMENTS);
  const [websiteFaqs, setWebsiteFaqs] = useState<WebsiteFaqItem[]>([]);
  const [examNotices, setExamNotices] = useState<ExamNoticeItem[]>([]);
  const [websiteCmsContent, setWebsiteCmsContent] = useState<WebsiteCmsConfig | null>(null);
  const [pdfChapters, setPdfChapters] = useState<PdfChapterSummary[]>([]);
  const [studyTimetable, setStudyTimetable] = useState<StudyTimetablePlan | null>(null);
  const [revisionTasks, setRevisionTasks] = useState<RevisionTaskItem[]>([]);

  const applyThemeTokens = (theme: 'mts-navy' | 'clean-light' | 'focus-dark') => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'focus-dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  };

  const fetchBootstrap = useCallback(async () => {
    try {
      const resp = await fetch('/api/bootstrap');
      const parsed = await safeParseJsonResponse<{
        stats?: typeof stats;
        settings?: PlatformSettings;
        bookSections?: BookSection[];
        flps?: Omit<FlpPaper, 'questionIds'>[];
        flashcards?: FlashcardItem[];
        generatedNotes?: GeneratedStudyNote[];
        globalFolders?: GlobalFolderItem[];
        announcements?: GlobalAnnouncement[];
        achievements?: StudentAchievement[];
        websiteFaqs?: WebsiteFaqItem[];
        examNotices?: ExamNoticeItem[];
        websiteCmsContent?: WebsiteCmsConfig;
        pdfChapters?: PdfChapterSummary[];
        studyTimetable?: StudyTimetablePlan;
        revisionTasks?: RevisionTaskItem[];
      }>(resp);

      if (!parsed.isJson || !parsed.ok || !parsed.data) return;
      const data = parsed.data;
      if (data.stats) setStats(data.stats);
      if (data.settings) {
        setSettings(data.settings);
        applyThemeTokens(data.settings.theme);
      }
      if (data.bookSections) setBookSections(data.bookSections);
      if (data.flps) setFlps(data.flps);
      if (data.flashcards) setFlashcards(data.flashcards);
      if (data.generatedNotes) setGeneratedNotes(data.generatedNotes);
      if (data.globalFolders) setGlobalFolders(data.globalFolders);
      if (data.announcements) setAnnouncements(data.announcements);
      if (Array.isArray(data.achievements) && data.achievements.length > 0) {
        setAchievements(data.achievements);
      }
      if (Array.isArray(data.websiteFaqs)) setWebsiteFaqs(data.websiteFaqs);
      if (Array.isArray(data.examNotices)) setExamNotices(data.examNotices);
      if (data.websiteCmsContent) setWebsiteCmsContent(data.websiteCmsContent);
      if (Array.isArray(data.pdfChapters)) setPdfChapters(data.pdfChapters);
      if (data.studyTimetable) setStudyTimetable(data.studyTimetable);
      if (data.revisionTasks) setRevisionTasks(data.revisionTasks);
    } catch {
      // Static Vercel deployment or offline mode falls back cleanly to bundled curriculum data
    }
  }, []);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  // Record real bot-filtered visitor analytics event on page view / mode switch (silently skipped when static host has no Express API)
  useEffect(() => {
    try {
      let token = localStorage.getItem('mts_visitor_token');
      if (!token) {
        token = `vis_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        localStorage.setItem('mts_visitor_token', token);
      }
      const pathLabel =
        routeMode === 'admin'
          ? '/admin'
          : routeMode === 'staff'
            ? '/staff'
            : routeMode === 'student'
              ? '/app'
              : window.location.pathname || '/';
      fetch('/api/analytics/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorToken: token,
          studentId: studentAccount?.studentId || null,
          pagePath: pathLabel,
          resourceTag:
            routeMode === 'student'
              ? 'Student Portal'
              : routeMode === 'staff'
                ? 'Staff & Teacher Portal'
                : routeMode === 'admin'
                  ? 'Admin Console'
                  : 'Public Homepage',
        }),
      }).catch(() => {});
    } catch {
      // ignore storage/network errors
    }
  }, [routeMode, studentAccount?.studentId]);

  // Keep Botpress webchat strictly scoped to public and student-facing views, never overlapping Admin or Staff consoles
  useEffect(() => {
    const isRestrictedConsole = routeMode === 'admin' || routeMode === 'staff';
    document.documentElement.classList.toggle('mts-admin-route', isRestrictedConsole);
    if (isRestrictedConsole) {
      closeZenoChat();
    }
    return () => {
      document.documentElement.classList.remove('mts-admin-route');
    };
  }, [routeMode]);

  const handleThemeChange = async (theme: 'mts-navy' | 'clean-light' | 'focus-dark') => {
    setSettings((prev) => ({ ...prev, theme }));
    applyThemeTokens(theme);
    if (!user || !isAdminRole(user.role)) return;
    try {
      await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme }),
      });
    } catch {
      // ignore when backend unavailable
    }
  };

  const handleRoleBasedRouteAfterLogin = (profile: MtsUserProfile) => {
    navigateTo(getDefaultRouteForRole(profile.role));
  };

  const handleLogoutAndExit = async () => {
    await logout();
    navigateTo('public');
  };

  // Protected routes wait for authoritative LOADING -> AUTHENTICATED | UNAUTHENTICATED resolution
  if (routeMode !== 'public' && status === 'LOADING') {
    return <AuthLoadingScreen />;
  }

  // ADMIN ROUTE GUARD (/admin): Strictly admin or super_admin ONLY
  if (routeMode === 'admin') {
    if (status === 'UNAUTHENTICATED' || !user) {
      return (
        <StaffAdminLoginView
          mode="admin"
          onAuthenticated={handleRoleBasedRouteAfterLogin}
          onExit={() => navigateTo('public')}
        />
      );
    }
    if (!isAdminRole(user.role)) {
      return (
        <AccessDeniedScreen
          user={user}
          attemptedArea="Admin Control Center"
          onGoToAuthorizedPortal={() => navigateTo(getDefaultRouteForRole(user.role))}
          onGoPublic={() => navigateTo('public')}
          onLogout={handleLogoutAndExit}
        />
      );
    }
    return (
      <AdminPortal
        key={user.uid}
        currentAdmin={user}
        stats={stats}
        settings={settings}
        onRefreshBootstrap={fetchBootstrap}
        onOpenStaffPortal={() => navigateTo('staff')}
        onLogout={handleLogoutAndExit}
        onExitAdmin={() => navigateTo('public')}
      />
    );
  }

  // STAFF / TEACHER ROUTE GUARD (/staff): Strictly teacher, staff, admin, or super_admin ONLY
  if (routeMode === 'staff') {
    if (status === 'UNAUTHENTICATED' || !user) {
      return (
        <StaffAdminLoginView
          mode="staff"
          onAuthenticated={handleRoleBasedRouteAfterLogin}
          onExit={() => navigateTo('public')}
        />
      );
    }
    if (!isStaffOrAdminRole(user.role)) {
      return (
        <AccessDeniedScreen
          user={user}
          attemptedArea="Staff & Teacher Portal"
          onGoToAuthorizedPortal={() => navigateTo(getDefaultRouteForRole(user.role))}
          onGoPublic={() => navigateTo('public')}
          onLogout={handleLogoutAndExit}
        />
      );
    }
    return (
      <StaffTeacherPortal
        key={user.uid}
        user={user}
        onOpenStudentPortal={() => navigateTo('student')}
        onOpenAdminPortal={isAdminRole(user.role) ? () => navigateTo('admin') : undefined}
        onExitPublic={() => navigateTo('public')}
        onLogout={handleLogoutAndExit}
      />
    );
  }

  // STUDENT ROUTE GUARD (/app): Strictly authenticated ACTIVE accounts ONLY
  if (routeMode === 'student') {
    if (status === 'UNAUTHENTICATED' || !user || !studentAccount || studentAccount.accountStatus !== 'ACTIVE') {
      return (
        <StudentRouteSignInView
          onAuthenticated={handleRoleBasedRouteAfterLogin}
          onExitPublic={() => navigateTo('public')}
        />
      );
    }
    return (
      <>
        <StudentPortal
          key={studentAccount.studentId || studentAccount.id}
          student={studentAccount}
          stats={stats}
          settings={settings}
          bookSections={bookSections}
          flps={flps}
          pdfChapters={pdfChapters}
          flashcards={flashcards}
          generatedNotes={generatedNotes}
          globalFolders={globalFolders}
          announcements={announcements}
          studyTimetable={studyTimetable}
          revisionTasks={revisionTasks}
          onUpdateStudent={updateStudentAccount}
          onChangeTheme={handleThemeChange}
          onRefreshBootstrap={fetchBootstrap}
          onLogout={handleLogoutAndExit}
        />
        <ZenoLauncher offsetForBottomNav />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <>
      <PublicWebsite
        stats={stats}
        settings={settings}
        bookSections={bookSections}
        achievements={achievements}
        websiteFaqs={websiteFaqs}
        examNotices={examNotices}
        websiteCmsContent={websiteCmsContent}
        authenticatedUser={status === 'AUTHENTICATED' ? user : null}
        onOpenAuthorizedPortal={() => {
          if (user) navigateTo(getDefaultRouteForRole(user.role));
        }}
        onStudentAuthenticated={(profile) => {
          handleRoleBasedRouteAfterLogin(profile);
        }}
        onOpenStaffLogin={() => navigateTo('staff')}
        onOpenAdminLogin={() => navigateTo('admin')}
      />
      <ZenoLauncher />
      <OfflineIndicator />
    </>
  );
}
