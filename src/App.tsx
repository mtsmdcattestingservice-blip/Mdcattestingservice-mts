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
  StudentAccount,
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
import { ZenoLauncher } from './components/ZenoLauncher';
import { OfflineIndicator } from './components/PWAInstallControls';
import { closeZenoChat } from './integrations/botpress/botpressLoader';

const ACTIVE_STUDENT_STORAGE_KEY = 'mts_active_student_session';

export default function App() {
  const [routeMode, setRouteMode] = useState<'public' | 'student' | 'admin'>(() => {
    const path = window.location.pathname;
    const params = new URLSearchParams(window.location.search);
    if (path.startsWith('/admin') || params.get('view') === 'admin') return 'admin';
    if (path.startsWith('/app') || params.get('autostart') === '1' || params.get('view') === 'app') return 'student';
    return 'public';
  });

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
  const normalizeStudentAccount = (stu: StudentAccount | null): StudentAccount | null => {
    if (!stu) return null;
    return {
      ...stu,
      completedSectionIds: Array.isArray(stu.completedSectionIds) ? stu.completedSectionIds : [],
      bookmarkedSectionIds: Array.isArray(stu.bookmarkedSectionIds) ? stu.bookmarkedSectionIds : [],
      bookmarkedQuestionIds: Array.isArray(stu.bookmarkedQuestionIds) ? stu.bookmarkedQuestionIds : [],
      uploadedDocuments: Array.isArray(stu.uploadedDocuments) ? stu.uploadedDocuments : [],
    };
  };

  const [currentStudent, setCurrentStudent] = useState<StudentAccount | null>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_STUDENT_STORAGE_KEY);
      if (saved) {
        const parsed = normalizeStudentAccount(JSON.parse(saved) as StudentAccount);
        const accessAllowed =
          parsed &&
          parsed.accountStatus === 'ACTIVE' &&
          parsed.accessIdStatus !== 'DEACTIVATED' &&
          parsed.accessIdStatus !== 'SUSPENDED';
        if (accessAllowed) return parsed;
      }
    } catch {
      // ignore storage error
    }
    return null;
  });

  const saveStudentSession = (rawStu: StudentAccount | null) => {
    const stu = normalizeStudentAccount(rawStu);
    const accessAllowed =
      Boolean(stu) &&
      stu!.accountStatus === 'ACTIVE' &&
      stu!.accessIdStatus !== 'DEACTIVATED' &&
      stu!.accessIdStatus !== 'SUSPENDED';
    setCurrentStudent(accessAllowed ? stu : null);
    try {
      if (accessAllowed && stu) {
        localStorage.setItem(ACTIVE_STUDENT_STORAGE_KEY, JSON.stringify(stu));
      } else {
        localStorage.removeItem(ACTIVE_STUDENT_STORAGE_KEY);
      }
    } catch {
      // ignore storage error
    }
  };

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
      const data = await resp.json();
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

      // Verify permanent ACTIVE status of current student session
      if (currentStudent?.studentId) {
        const sessionResp = await fetch(
          `/api/auth/student-session/${encodeURIComponent(currentStudent.studentId)}`
        );
        if (sessionResp.ok) {
          const sessionData = await sessionResp.json();
          if (sessionData.student && sessionData.student.accountStatus === 'ACTIVE') {
            saveStudentSession(sessionData.student);
          }
        } else if (sessionResp.status === 403 || sessionResp.status === 404) {
          saveStudentSession(null);
          if (routeMode === 'student') {
            window.history.pushState({}, '', '/');
            setRouteMode('public');
          }
        }
      } else if (!currentStudent && data.sampleStudent && data.sampleStudent.accountStatus === 'ACTIVE') {
        saveStudentSession(data.sampleStudent);
      }
    } catch {
      // ignore initial offline error
    }
  }, [currentStudent?.studentId, routeMode]);

  useEffect(() => {
    fetchBootstrap();
  }, []);

  // Record real bot-filtered visitor analytics event on page view / mode switch
  useEffect(() => {
    try {
      let token = localStorage.getItem('mts_visitor_token');
      if (!token) {
        token = `vis_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        localStorage.setItem('mts_visitor_token', token);
      }
      const pathLabel =
        routeMode === 'admin' ? '/admin' : routeMode === 'student' ? '/app' : window.location.pathname || '/';
      fetch('/api/analytics/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorToken: token,
          studentId: currentStudent?.studentId || null,
          pagePath: pathLabel,
          resourceTag: routeMode === 'student' ? 'Student Portal' : routeMode === 'admin' ? 'Admin Console' : 'Public Homepage',
        }),
      }).catch(() => {});
    } catch {
      // ignore storage/network errors
    }
  }, [routeMode, currentStudent?.studentId]);

  // Keep Botpress webchat strictly scoped to public and student-facing views, never overlapping Admin Console
  useEffect(() => {
    const isAdmin = routeMode === 'admin';
    document.documentElement.classList.toggle('mts-admin-route', isAdmin);
    if (isAdmin) {
      closeZenoChat();
    }
    return () => {
      document.documentElement.classList.remove('mts-admin-route');
    };
  }, [routeMode]);

  const handleThemeChange = async (theme: 'mts-navy' | 'clean-light' | 'focus-dark') => {
    setSettings((prev) => ({ ...prev, theme }));
    applyThemeTokens(theme);
    try {
      await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme }),
      });
    } catch {
      // ignore
    }
  };

  if (routeMode === 'admin') {
    return (
      <AdminPortal
        stats={stats}
        settings={settings}
        onRefreshBootstrap={fetchBootstrap}
        onExitAdmin={() => {
          window.history.pushState({}, '', '/');
          setRouteMode('public');
        }}
      />
    );
  }

  if (routeMode === 'student' && currentStudent && currentStudent.accountStatus === 'ACTIVE') {
    return (
      <>
        <StudentPortal
          student={currentStudent}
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
          onUpdateStudent={(updated) => saveStudentSession(updated)}
          onChangeTheme={handleThemeChange}
          onRefreshBootstrap={fetchBootstrap}
          onLogout={() => {
            saveStudentSession(null);
            window.history.pushState({}, '', '/');
            setRouteMode('public');
          }}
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
        onStudentAuthenticated={(stu) => {
          saveStudentSession(stu);
          window.history.pushState({}, '', '/app');
          setRouteMode('student');
        }}
        onOpenAdminLogin={() => {
          window.history.pushState({}, '', '/admin');
          setRouteMode('admin');
        }}
      />
      <ZenoLauncher />
      <OfflineIndicator />
    </>
  );
}
