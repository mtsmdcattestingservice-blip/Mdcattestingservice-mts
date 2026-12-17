import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GraduationCap,
  Loader2,
  LogOut,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ClassroomApiError,
  OFFICIAL_MTS_CLASSROOM_CODE,
  OFFICIAL_MTS_CLASSROOM_CONFIG,
  OFFICIAL_MTS_CLASSROOM_NAME,
  OFFICIAL_MTS_CLASSROOM_URL,
  clearGoogleClassroomAccessToken,
  createClassroomCourseWork,
  createClassroomCourseWorkMaterial,
  findOfficialMtsCourse,
  initGoogleClassroomAuth,
  listClassroomCourseWork,
  listClassroomCourseWorkMaterials,
  listClassroomCourses,
  listClassroomStudents,
  listClassroomSubmissions,
  patchStudentSubmissionGrade,
  signInWithGoogleClassroom,
  signOutGoogleClassroom,
  type ClassroomCourse,
  type ClassroomCourseWork,
  type ClassroomCourseWorkMaterial,
  type ClassroomRosterStudent,
  type ClassroomStudentSubmission,
} from '../services/googleClassroomAuth';
import type { SubjectId } from '../types/mts';

export type MtsClassroomResourceType =
  | 'CHAPTER_NOTES'
  | 'CHAPTER_MCQ_PRACTICE'
  | 'CHAPTER_TEST'
  | 'CUSTOM_TEST'
  | 'REVISION_PACK'
  | 'FLASHCARD_PACK'
  | 'DIFFICULT_TOPIC_LESSON';

const RESOURCE_TYPE_OPTIONS: Array<{
  id: MtsClassroomResourceType;
  label: string;
  isGradedAssignment: boolean;
  defaultMaxPoints: number;
  actionSlug: string;
}> = [
  { id: 'CHAPTER_NOTES', label: 'Chapter Notes', isGradedAssignment: false, defaultMaxPoints: 0, actionSlug: 'notes' },
  { id: 'CHAPTER_MCQ_PRACTICE', label: 'Chapter MCQ Practice', isGradedAssignment: true, defaultMaxPoints: 25, actionSlug: 'qbank' },
  { id: 'CHAPTER_TEST', label: 'Chapter Test', isGradedAssignment: true, defaultMaxPoints: 25, actionSlug: 'chapter-test' },
  { id: 'CUSTOM_TEST', label: 'Custom Test', isGradedAssignment: true, defaultMaxPoints: 50, actionSlug: 'custom-test' },
  { id: 'REVISION_PACK', label: 'Revision Pack', isGradedAssignment: false, defaultMaxPoints: 0, actionSlug: 'revision-lab' },
  { id: 'FLASHCARD_PACK', label: 'Flashcard Pack', isGradedAssignment: false, defaultMaxPoints: 0, actionSlug: 'flashcards' },
  { id: 'DIFFICULT_TOPIC_LESSON', label: 'Difficult Topic Lesson', isGradedAssignment: false, defaultMaxPoints: 0, actionSlug: 'difficult-topics' },
];

const FEATURED_CHAPTERS_BY_SUBJECT: Record<SubjectId, string[]> = {
  biology: [
    'Enzymes',
    'Biological Molecules',
    'Circulation',
    'Respiration',
    'Homeostasis',
    'Cell Structure and Function',
    'Bioenergetics',
    'Coordination and Control',
    'Immunity',
    'Biotechnology',
  ],
  chemistry: [
    'Fundamental Concepts',
    'Atomic Structure',
    'Chemical Bonding',
    'Chemical Equilibrium',
    'Reaction Kinetics',
    'Thermochemistry',
    'Electrochemistry',
  ],
  physics: [
    'Force and Motion',
    'Work and Energy',
    'Waves',
    'Thermodynamics',
    'Electrostatics',
    'Current Electricity',
    'Nuclear Physics',
  ],
  english: ['Vocabulary', 'Grammar and Syntax', 'Sentence Correction', 'Reading Comprehension'],
  'logical-reasoning': ['Critical Thinking', 'Logical Deduction', 'Course of Action', 'Cause and Effect'],
};

interface MtsStudentScoreRow {
  attemptId: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  testTitle: string;
  score: number;
  maxScore: number;
  percentage: number;
  submittedAt: string;
}

interface GoogleClassroomWorkspaceProps {
  mode: 'student' | 'teacher';
  userDisplayName: string;
  userIdentifier: string;
  themeVariant?: 'dark' | 'adaptive';
}

export const GoogleClassroomWorkspace: React.FC<GoogleClassroomWorkspaceProps> = ({
  mode,
  userDisplayName,
  userIdentifier,
}) => {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Live Classroom API state
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [courseWork, setCourseWork] = useState<ClassroomCourseWork[]>([]);
  const [materials, setMaterials] = useState<ClassroomCourseWorkMaterial[]>([]);
  const [roster, setRoster] = useState<ClassroomRosterStudent[]>([]);
  const [loadingCourseDetail, setLoadingCourseDetail] = useState(false);
  const [apiNotice, setApiNotice] = useState<{ tone: 'info' | 'error' | 'success'; text: string } | null>(null);

  // Teacher Assignment Builder state
  const [resourceType, setResourceType] = useState<MtsClassroomResourceType>('CHAPTER_MCQ_PRACTICE');
  const [subjectId, setSubjectId] = useState<SubjectId>('biology');
  const [chapterTitle, setChapterTitle] = useState<string>('Enzymes');
  const [assignmentTitle, setAssignmentTitle] = useState<string>('Biology — Enzymes — 25 MCQ Practice');
  const [assignmentDescription, setAssignmentDescription] = useState<string>(
    'Complete this MTS activity using the MTS Student Portal.'
  );
  const [maxPoints, setMaxPoints] = useState<number>(25);
  const [pendingConfirmPublish, setPendingConfirmPublish] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Teacher Grade Sync state
  const [selectedWorkIdForSync, setSelectedWorkIdForSync] = useState<string>('');
  const [submissions, setSubmissions] = useState<ClassroomStudentSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [mtsStudentScores, setMtsStudentScores] = useState<MtsStudentScoreRow[]>([]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string>('');
  const [selectedScoreAttemptId, setSelectedScoreAttemptId] = useState<string>('');
  const [pendingConfirmGradeSync, setPendingConfirmGradeSync] = useState<{
    submission: ClassroomStudentSubmission;
    studentName: string;
    scoreRow: MtsStudentScoreRow;
    courseWorkTitle: string;
  } | null>(null);
  const [syncingGrade, setSyncingGrade] = useState(false);

  const selectedResourceMeta = useMemo(
    () => RESOURCE_TYPE_OPTIONS.find((r) => r.id === resourceType) || RESOURCE_TYPE_OPTIONS[1],
    [resourceType]
  );

  const activityUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mtsmdcat.app';
    const params = new URLSearchParams({
      mtsAction: selectedResourceMeta.actionSlug,
      subject: subjectId,
      chapter: chapterTitle,
      ...(selectedResourceMeta.isGradedAssignment ? { count: String(maxPoints || 25) } : {}),
    });
    return `${origin}/?${params.toString()}`;
  }, [selectedResourceMeta, subjectId, chapterTitle, maxPoints]);

  useEffect(() => {
    const subjLabel =
      subjectId === 'logical-reasoning'
        ? 'Logical Reasoning'
        : subjectId.charAt(0).toUpperCase() + subjectId.slice(1);
    const suffix = selectedResourceMeta.isGradedAssignment
      ? `${maxPoints || selectedResourceMeta.defaultMaxPoints} ${selectedResourceMeta.label.replace(/^Chapter\s+/i, '')}`
      : selectedResourceMeta.label;
    setAssignmentTitle(`${subjLabel} — ${chapterTitle} — ${suffix}`);
  }, [subjectId, chapterTitle, selectedResourceMeta, maxPoints]);

  useEffect(() => {
    const unsubscribe = initGoogleClassroomAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const loadCourses = useCallback(
    async (token: string) => {
      setLoadingCourses(true);
      setApiNotice(null);
      try {
        const list = await listClassroomCourses(token, mode === 'teacher' ? 'teacher' : undefined);
        setCourses(list);
        const official = findOfficialMtsCourse(list);
        if (official) {
          setSelectedCourseId(official.id);
        } else if (list.length > 0) {
          setSelectedCourseId(list[0].id);
        } else {
          setSelectedCourseId('');
        }
      } catch (err) {
        if (err instanceof ClassroomApiError && err.status === 401) {
          clearGoogleClassroomAccessToken();
          setNeedsAuth(true);
          setAccessToken(null);
          setAuthError('Your Google Classroom session expired. Please sign in with Google again.');
        } else {
          setApiNotice({
            tone: 'error',
            text:
              err instanceof Error
                ? `${err.message} (Status: GOOGLE_CLASSROOM_API_CONFIGURATION_REQUIRED if Classroom API is not yet enabled on your Google account.)`
                : 'Unable to load Google Classroom courses.',
          });
        }
      } finally {
        setLoadingCourses(false);
      }
    },
    [mode]
  );

  const loadCourseDetails = useCallback(
    async (token: string, courseId: string) => {
      if (!courseId) return;
      setLoadingCourseDetail(true);
      setApiNotice(null);
      try {
        const [workList, matList, studentList] = await Promise.all([
          listClassroomCourseWork(token, courseId).catch(() => []),
          listClassroomCourseWorkMaterials(token, courseId).catch(() => []),
          mode === 'teacher' ? listClassroomStudents(token, courseId).catch(() => []) : Promise.resolve([]),
        ]);
        setCourseWork(workList);
        setMaterials(matList);
        setRoster(studentList);
        if (workList.length > 0 && !selectedWorkIdForSync) {
          setSelectedWorkIdForSync(workList[0].id);
        }
      } catch (err) {
        if (err instanceof ClassroomApiError && err.status === 401) {
          clearGoogleClassroomAccessToken();
          setNeedsAuth(true);
          setAccessToken(null);
        } else {
          setApiNotice({
            tone: 'error',
            text: err instanceof Error ? err.message : 'Unable to fetch classwork from Google Classroom.',
          });
        }
      } finally {
        setLoadingCourseDetail(false);
      }
    },
    [mode, selectedWorkIdForSync]
  );

  useEffect(() => {
    if (accessToken && !needsAuth) {
      loadCourses(accessToken);
    }
  }, [accessToken, needsAuth, loadCourses]);

  useEffect(() => {
    if (accessToken && selectedCourseId) {
      loadCourseDetails(accessToken, selectedCourseId);
    }
  }, [accessToken, selectedCourseId, loadCourseDetails]);

  useEffect(() => {
    if (mode !== 'teacher') return;
    fetch('/api/admin/classroom/student-scores')
      .then((r) => (r.ok ? r.json() : { scores: [] }))
      .then((data) => {
        if (Array.isArray(data.scores)) {
          setMtsStudentScores(data.scores);
          if (data.scores[0]) setSelectedScoreAttemptId(data.scores[0].attemptId);
        }
      })
      .catch(() => {});
  }, [mode]);

  useEffect(() => {
    if (mode !== 'teacher' || !accessToken || !selectedCourseId || !selectedWorkIdForSync) {
      setSubmissions([]);
      return;
    }
    setLoadingSubmissions(true);
    listClassroomSubmissions(accessToken, selectedCourseId, selectedWorkIdForSync)
      .then((subs) => {
        setSubmissions(subs);
        if (subs[0]) setSelectedSubmissionId(subs[0].id);
      })
      .catch(() => setSubmissions([]))
      .finally(() => setLoadingSubmissions(false));
  }, [mode, accessToken, selectedCourseId, selectedWorkIdForSync]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const session = await signInWithGoogleClassroom();
      setGoogleUser(session.user);
      setAccessToken(session.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleClassroom();
    setGoogleUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setCourses([]);
    setCourseWork([]);
    setMaterials([]);
    setRoster([]);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_MTS_CLASSROOM_CODE);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const executeConfirmedPublish = async () => {
    if (!accessToken || !selectedCourseId) return;
    setPublishing(true);
    setApiNotice(null);
    try {
      let createdLink: string | undefined;
      let createdId: string;
      if (selectedResourceMeta.isGradedAssignment) {
        const created = await createClassroomCourseWork(accessToken, selectedCourseId, {
          title: assignmentTitle.trim(),
          description: assignmentDescription.trim(),
          maxPoints: Math.max(1, Number(maxPoints) || 25),
          activityUrl,
          activityLinkTitle: `Open in MTS Student Portal — ${chapterTitle}`,
        });
        createdId = created.id;
        createdLink = created.alternateLink;
      } else {
        const created = await createClassroomCourseWorkMaterial(accessToken, selectedCourseId, {
          title: assignmentTitle.trim(),
          description: assignmentDescription.trim(),
          activityUrl,
          activityLinkTitle: `Open in MTS Student Portal — ${chapterTitle}`,
        });
        createdId = created.id;
        createdLink = created.alternateLink;
      }

      // Record confirmed API creation in MTS backend audit log
      await fetch('/api/admin/classroom/sync-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: selectedResourceMeta.isGradedAssignment ? 'COURSEWORK_PUBLISHED' : 'MATERIAL_PUBLISHED',
          courseId: selectedCourseId,
          classroomItemId: createdId,
          title: assignmentTitle.trim(),
          resourceType,
          subjectId,
          chapterTitle,
          maxPoints: selectedResourceMeta.isGradedAssignment ? maxPoints : 0,
          alternateLink: createdLink,
          actor: userIdentifier,
        }),
      }).catch(() => {});

      setPendingConfirmPublish(false);
      setApiNotice({
        tone: 'success',
        text: `Confirmed by Google Classroom API: "${assignmentTitle.trim()}" is now live in ${selectedCourse?.name || OFFICIAL_MTS_CLASSROOM_NAME} (ID: ${createdId}).`,
      });
      await loadCourseDetails(accessToken, selectedCourseId);
    } catch (err) {
      setPendingConfirmPublish(false);
      setApiNotice({
        tone: 'error',
        text:
          err instanceof Error
            ? `Google Classroom rejected the request: ${err.message}`
            : 'Google Classroom assignment creation failed.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const executeConfirmedGradeSync = async () => {
    if (!accessToken || !selectedCourseId || !pendingConfirmGradeSync) return;
    setSyncingGrade(true);
    setApiNotice(null);
    try {
      const { submission, scoreRow, courseWorkTitle, studentName } = pendingConfirmGradeSync;
      const updated = await patchStudentSubmissionGrade(
        accessToken,
        selectedCourseId,
        submission.courseWorkId,
        submission.id,
        scoreRow.score
      );
      await fetch('/api/admin/classroom/sync-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GRADE_SYNCED',
          courseId: selectedCourseId,
          classroomItemId: submission.courseWorkId,
          submissionId: submission.id,
          studentId: scoreRow.studentId,
          studentName,
          score: scoreRow.score,
          maxScore: scoreRow.maxScore,
          percentage: scoreRow.percentage,
          title: courseWorkTitle,
          actor: userIdentifier,
        }),
      }).catch(() => {});

      setPendingConfirmGradeSync(null);
      setApiNotice({
        tone: 'success',
        text: `Confirmed by Google Classroom API: Synced ${updated.assignedGrade ?? scoreRow.score} / ${scoreRow.maxScore} (${scoreRow.percentage}%) for ${studentName} on "${courseWorkTitle}".`,
      });
      const refreshedSubs = await listClassroomSubmissions(accessToken, selectedCourseId, submission.courseWorkId);
      setSubmissions(refreshedSubs);
    } catch (err) {
      setPendingConfirmGradeSync(null);
      setApiNotice({
        tone: 'error',
        text:
          err instanceof Error
            ? `Google Classroom grade sync failed: ${err.message}`
            : 'Unable to sync grade to Google Classroom.',
      });
    } finally {
      setSyncingGrade(false);
    }
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || null;
  const studentNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const st of roster) {
      map.set(st.userId, st.profile?.name?.fullName || st.profile?.emailAddress || st.userId);
    }
    return map;
  }, [roster]);

  return (
    <div className="space-y-6">
      {/* OFFICIAL MTS GOOGLE CLASSROOM HEADER CARD */}
      <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-[#071A3D] via-[#0B2A63] to-[#0D47C9] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <GraduationCap className="h-3.5 w-3.5" />
              Official Google Classroom Integration · {mode === 'teacher' ? 'Teacher & Admin Console' : 'Student Portal'}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">{OFFICIAL_MTS_CLASSROOM_NAME}</h1>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              {OFFICIAL_MTS_CLASSROOM_CONFIG.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="rounded-lg bg-white/15 border border-white/20 px-3 py-1.5 font-semibold">
                Google Classroom Class Code:{' '}
                <strong className="font-mono text-amber-300 tracking-wider ml-1">
                  {OFFICIAL_MTS_CLASSROOM_CODE}
                </strong>
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-bold hover:bg-white/20 transition"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCode ? 'Copied' : 'Copy Code'}
              </button>
              <span className="text-[11px] text-blue-200">
                Section: <strong>{OFFICIAL_MTS_CLASSROOM_CONFIG.section}</strong> · Room:{' '}
                <strong>{OFFICIAL_MTS_CLASSROOM_CONFIG.room}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={OFFICIAL_MTS_CLASSROOM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-[#071A3D] hover:bg-amber-300 transition shadow-sm"
            >
              <ExternalLink className="h-4 w-4" />
              Open Google Classroom
            </a>
            <a
              href={OFFICIAL_MTS_CLASSROOM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
            >
              Join Class
            </a>
          </div>
        </div>

        {/* Official Classroom Configuration Reference Strip */}
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-white/15 bg-white/10 p-3 text-[11px]">
          <div>
            <span className="text-blue-200 block">Stream Posting</span>
            <strong className="text-white">{OFFICIAL_MTS_CLASSROOM_CONFIG.streamPermission}</strong>
          </div>
          <div>
            <span className="text-blue-200 block">Classwork on Stream</span>
            <strong className="text-white">{OFFICIAL_MTS_CLASSROOM_CONFIG.classworkOnStream}</strong>
          </div>
          <div>
            <span className="text-blue-200 block">Overall Grading</span>
            <strong className="text-white">{OFFICIAL_MTS_CLASSROOM_CONFIG.overallGrading} (Visible: ON)</strong>
          </div>
          <div>
            <span className="text-blue-200 block">Access &amp; Privacy</span>
            <strong className="text-emerald-200">Google OAuth Only · Never Uses Password</strong>
          </div>
        </div>
      </div>

      {/* LIVE GOOGLE CLASSROOM API WORKSPACE (GATED BY REAL GOOGLE OAUTH) */}
      {isCheckingAuth ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-[#0D47C9]" />
          Checking Google Classroom session...
        </div>
      ) : needsAuth ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0D47C9]">
              <ShieldCheck className="h-4 w-4" /> Secure Google Account Authorization
            </div>
            <h2 className="text-xl font-extrabold text-[#071A3D]">
              Connect Your Google Account to Live Google Classroom
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {mode === 'teacher'
                ? 'Sign in with your Google Teacher account to load your live classes (including MTS MATRIAL DATA), publish MTS Notes, MCQs, Tests, Revision Packs & Flashcards as real Classroom CourseWork/Materials, and sync verified student test grades.'
                : 'Sign in with your own Google account to view your enrolled MTS MATRIAL DATA assignments, study materials, and grades directly inside MTS. MTS never asks for your Google password.'}
            </p>
          </div>

          {authError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900">
              {authError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {/* Official Google Sign-In Button Styling */}
            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleSignIn}
              className="inline-flex items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50 disabled:opacity-60 transition cursor-pointer"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{signingIn ? 'Connecting to Google...' : 'Sign in with Google'}</span>
            </button>

            <span className="text-xs text-slate-500">
              Signed in to MTS as <strong>{userDisplayName}</strong> ({userIdentifier})
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Connected Account Bar + Course Picker */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 font-bold text-sm">
                {(googleUser?.displayName || googleUser?.email || 'G')[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-emerald-700">Connected to Google Classroom API</div>
                <div className="truncate text-sm font-bold text-[#071A3D]">
                  {googleUser?.displayName || googleUser?.email} ({googleUser?.email})
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {courses.length > 0 && (
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#071A3D]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.section ? `(${c.section})` : ''}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={loadingCourses}
                onClick={() => accessToken && loadCourses(accessToken)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingCourses ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Disconnect
              </button>
            </div>
          </div>

          {apiNotice && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-semibold flex items-start gap-2 ${
                apiNotice.tone === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : apiNotice.tone === 'error'
                    ? 'border-rose-300 bg-rose-50 text-rose-950'
                    : 'border-blue-200 bg-blue-50 text-[#071A3D]'
              }`}
            >
              {apiNotice.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <span>{apiNotice.text}</span>
            </div>
          )}

          {/* Empty state if signed-in Google account has not yet joined/created MTS MATRIAL DATA */}
          {!loadingCourses && courses.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-3">
              <p className="text-sm font-bold text-[#071A3D]">
                No active Google Classroom courses were returned for {googleUser?.email}.
              </p>
              <p className="text-xs text-slate-600 max-w-lg mx-auto">
                Join <strong>{OFFICIAL_MTS_CLASSROOM_NAME}</strong> using Class Code{' '}
                <strong className="font-mono">{OFFICIAL_MTS_CLASSROOM_CODE}</strong> or the official invite link below, then click Refresh.
              </p>
              <a
                href={OFFICIAL_MTS_CLASSROOM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-bold text-white hover:bg-[#0D47C9]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Join {OFFICIAL_MTS_CLASSROOM_NAME}
              </a>
            </div>
          )}

          {/* TEACHER / ADMIN MODE: ASSIGN TO GOOGLE CLASSROOM + REAL GRADE SYNC */}
          {mode === 'teacher' && selectedCourse && (
            <div className="grid gap-6 lg:grid-cols-2">
              {/* 1. Assign MTS Resource to Google Classroom */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="border-b border-slate-200 pb-3">
                  <h2 className="text-base font-extrabold text-[#071A3D]">Assign MTS Resource to Google Classroom</h2>
                  <p className="text-xs text-slate-500">
                    Publishes a real CourseWork Assignment or Study Material into <strong>{selectedCourse.name}</strong>.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">MTS Activity Type</label>
                    <select
                      value={resourceType}
                      onChange={(e) => {
                        const next = e.target.value as MtsClassroomResourceType;
                        setResourceType(next);
                        const meta = RESOURCE_TYPE_OPTIONS.find((r) => r.id === next);
                        if (meta && meta.defaultMaxPoints > 0) setMaxPoints(meta.defaultMaxPoints);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      {RESOURCE_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label} ({opt.isGradedAssignment ? 'Graded CourseWork' : 'Study Material'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
                    <select
                      value={subjectId}
                      onChange={(e) => {
                        const nextSubj = e.target.value as SubjectId;
                        setSubjectId(nextSubj);
                        setChapterTitle(FEATURED_CHAPTERS_BY_SUBJECT[nextSubj][0]);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      <option value="biology">Biology</option>
                      <option value="chemistry">Chemistry</option>
                      <option value="physics">Physics</option>
                      <option value="english">English</option>
                      <option value="logical-reasoning">Logical Reasoning</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Chapter</label>
                    <select
                      value={chapterTitle}
                      onChange={(e) => setChapterTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      {FEATURED_CHAPTERS_BY_SUBJECT[subjectId].map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedResourceMeta.isGradedAssignment && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Maximum Score (Points)</label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={maxPoints}
                        onChange={(e) => setMaxPoints(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Assignment / Material Title</label>
                  <input
                    type="text"
                    value={assignmentTitle}
                    onChange={(e) => setAssignmentTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Instructions</label>
                  <textarea
                    rows={2}
                    value={assignmentDescription}
                    onChange={(e) => setAssignmentDescription(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  />
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-600 break-all">
                  <strong className="text-[#071A3D]">Live MTS Activity Deep Link:</strong> {activityUrl}
                </div>

                <button
                  type="button"
                  disabled={!assignmentTitle.trim() || publishing}
                  onClick={() => setPendingConfirmPublish(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#071A3D] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#0D47C9] disabled:opacity-50 transition"
                >
                  <Send className="h-3.5 w-3.5" />
                  Assign to Google Classroom
                </button>
              </div>

              {/* 2. Authorized Grade Synchronization (MTS Actual Result -> Classroom StudentSubmission) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="border-b border-slate-200 pb-3">
                  <h2 className="text-base font-extrabold text-[#071A3D]">
                    Sync Verified MTS Grades to Classroom
                  </h2>
                  <p className="text-xs text-slate-500">
                    Matches real MTS student test results to Classroom StudentSubmissions (only updates upon API confirmation).
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      1. Classroom CourseWork Assignment ({courseWork.length})
                    </label>
                    <select
                      value={selectedWorkIdForSync}
                      onChange={(e) => setSelectedWorkIdForSync(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      {courseWork.length === 0 && <option value="">No graded assignments in this class yet</option>}
                      {courseWork.map((cw) => (
                        <option key={cw.id} value={cw.id}>
                          {cw.title} {cw.maxPoints ? `(${cw.maxPoints} pts)` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      2. Classroom Student Submission ({loadingSubmissions ? 'Loading...' : submissions.length})
                    </label>
                    <select
                      value={selectedSubmissionId}
                      onChange={(e) => setSelectedSubmissionId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      {submissions.length === 0 && <option value="">No student submissions available</option>}
                      {submissions.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {studentNameById.get(sub.userId) || sub.userId} — {sub.state || 'CREATED'}
                          {typeof sub.assignedGrade === 'number' ? ` (Current: ${sub.assignedGrade})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      3. Verified MTS Test Result ({mtsStudentScores.length} recorded)
                    </label>
                    <select
                      value={selectedScoreAttemptId}
                      onChange={(e) => setSelectedScoreAttemptId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      {mtsStudentScores.length === 0 && (
                        <option value="">Not enough verified student test attempts yet</option>
                      )}
                      {mtsStudentScores.map((row) => (
                        <option key={row.attemptId} value={row.attemptId}>
                          {row.studentName} ({row.studentId}) — {row.testTitle}: {row.score}/{row.maxScore} ({row.percentage}%)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!selectedSubmissionId || !selectedScoreAttemptId || syncingGrade}
                  onClick={() => {
                    const sub = submissions.find((s) => s.id === selectedSubmissionId);
                    const scoreRow = mtsStudentScores.find((r) => r.attemptId === selectedScoreAttemptId);
                    const cw = courseWork.find((w) => w.id === selectedWorkIdForSync);
                    if (sub && scoreRow) {
                      setPendingConfirmGradeSync({
                        submission: sub,
                        studentName: studentNameById.get(sub.userId) || scoreRow.studentName,
                        scoreRow,
                        courseWorkTitle: cw?.title || 'Selected CourseWork',
                      });
                    }
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
                >
                  <Award className="h-3.5 w-3.5" />
                  Sync Verified Score to Classroom
                </button>

                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  Enrolled Roster Loaded: <strong>{roster.length}</strong> students in {selectedCourse.name}.
                </div>
              </div>
            </div>
          )}

          {/* LIVE CLASSWORK & STUDY MATERIALS LIST (BOTH STUDENT & TEACHER) */}
          {selectedCourse && (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#071A3D] flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-[#0D47C9]" />
                    Live Classroom Assignments ({courseWork.length})
                  </h3>
                  {loadingCourseDetail && <Loader2 className="h-4 w-4 animate-spin text-[#0D47C9]" />}
                </div>
                {courseWork.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No published CourseWork assignments in {selectedCourse.name} yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {courseWork.map((cw) => (
                      <div key={cw.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-xs sm:text-sm text-[#071A3D]">{cw.title}</div>
                          {typeof cw.maxPoints === 'number' && (
                            <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-[#0D47C9] shrink-0">
                              {cw.maxPoints} pts
                            </span>
                          )}
                        </div>
                        {cw.description && <p className="text-xs text-slate-600 line-clamp-2">{cw.description}</p>}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {cw.alternateLink && (
                            <a
                              href={cw.alternateLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D47C9] hover:underline"
                            >
                              Open in Classroom <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {cw.materials?.[0]?.link?.url && (
                            <a
                              href={cw.materials[0].link.url}
                              className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-200"
                            >
                              Open MTS Activity
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-extrabold text-[#071A3D] flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-emerald-600" />
                  Live Classroom Study Materials ({materials.length})
                </h3>
                {materials.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No published study materials in {selectedCourse.name} yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {materials.map((mat) => (
                      <div key={mat.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                        <div className="font-bold text-xs sm:text-sm text-[#071A3D]">{mat.title}</div>
                        {mat.description && <p className="text-xs text-slate-600 line-clamp-2">{mat.description}</p>}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {mat.alternateLink && (
                            <a
                              href={mat.alternateLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D47C9] hover:underline"
                            >
                              Open in Classroom <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {mat.materials?.[0]?.link?.url && (
                            <a
                              href={mat.materials[0].link.url}
                              className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-200"
                            >
                              Open MTS Resource
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MANDATORY CONFIRMATION DIALOG — PUBLISH COURSEWORK / MATERIAL */}
      {pendingConfirmPublish && selectedCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#071A3D]">Confirm Publish to Google Classroom</h3>
              <button type="button" onClick={() => setPendingConfirmPublish(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              This will publish a live{' '}
              <strong>{selectedResourceMeta.isGradedAssignment ? 'graded CourseWork assignment' : 'study material'}</strong>{' '}
              to <strong>{selectedCourse.name}</strong> in Google Classroom:
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <div><strong>Title:</strong> {assignmentTitle}</div>
              {selectedResourceMeta.isGradedAssignment && (
                <div><strong>Maximum Score:</strong> {maxPoints} points</div>
              )}
              <div className="break-all"><strong>Activity Link:</strong> {activityUrl}</div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setPendingConfirmPublish(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={executeConfirmedPublish}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0D47C9] disabled:opacity-50"
              >
                {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                {publishing ? 'Publishing...' : 'Confirm & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANDATORY CONFIRMATION DIALOG — SYNC STUDENT GRADE */}
      {pendingConfirmGradeSync && selectedCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#071A3D]">Confirm Classroom Grade Update</h3>
              <button type="button" onClick={() => setPendingConfirmGradeSync(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Confirm updating the Google Classroom StudentSubmission grade in <strong>{selectedCourse.name}</strong>:
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <div><strong>Student:</strong> {pendingConfirmGradeSync.studentName}</div>
              <div><strong>Assignment:</strong> {pendingConfirmGradeSync.courseWorkTitle}</div>
              <div>
                <strong>Verified MTS Result:</strong> {pendingConfirmGradeSync.scoreRow.score} /{' '}
                {pendingConfirmGradeSync.scoreRow.maxScore} ({pendingConfirmGradeSync.scoreRow.percentage}%)
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={syncingGrade}
                onClick={() => setPendingConfirmGradeSync(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={syncingGrade}
                onClick={executeConfirmedGradeSync}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {syncingGrade ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {syncingGrade ? 'Syncing...' : 'Confirm Grade Sync'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
