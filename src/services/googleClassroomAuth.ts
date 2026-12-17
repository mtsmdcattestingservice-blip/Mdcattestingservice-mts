import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const OFFICIAL_MTS_CLASSROOM_NAME = 'MTS MATRIAL DATA';
export const OFFICIAL_MTS_CLASSROOM_URL =
  'https://classroom.google.com/c/OTAzNzc5NDgyNzQz?cjc=572jfz6n';
export const OFFICIAL_MTS_CLASSROOM_CODE = '572jfz6n';
export const OFFICIAL_MTS_WHATSAPP_CHANNEL_URL =
  'https://whatsapp.com/channel/0029VbAwC9FEQIav7DPqJq06';

export const OFFICIAL_MTS_CLASSROOM_CONFIG = {
  className: OFFICIAL_MTS_CLASSROOM_NAME,
  description:
    'Official MTS MDCAT learning space for verified Notes, MCQs, chapter tests, announcements and MTS Student Portal learning activities.',
  section: 'MDCAT 2027 — Main Batch',
  subject: 'MDCAT / Pre-Medical',
  room: 'MTS Online',
  inviteLink: OFFICIAL_MTS_CLASSROOM_URL,
  classCode: OFFICIAL_MTS_CLASSROOM_CODE,
  streamPermission: 'Only teachers can post or comment',
  classworkOnStream: 'Show condensed notifications',
  deletedItemsStudentExposure: 'Disabled',
  overallGrading: 'Total points',
  showOverallGradeToStudents: true,
  missingAssignmentDefaultZero: false,
} as const;

export const GOOGLE_CLASSROOM_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
];

const CLASSROOM_API_BASE = 'https://classroom.googleapis.com/v1';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const classroomProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_CLASSROOM_SCOPES) {
  classroomProvider.addScope(scope);
}
classroomProvider.setCustomParameters({
  prompt: 'select_account',
});

// Strictly in-memory OAuth access token cache (never stored in localStorage or sessionStorage)
let isSigningIn = false;
let cachedClassroomAccessToken: string | null = null;

export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
  descriptionHeading?: string;
  description?: string;
  room?: string;
  courseState?: string;
  alternateLink?: string;
  enrollmentCode?: string;
  ownerId?: string;
}

export interface ClassroomCourseWork {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  state?: string;
  alternateLink?: string;
  creationTime?: string;
  updateTime?: string;
  maxPoints?: number;
  workType?: 'ASSIGNMENT' | 'SHORT_ANSWER_QUESTION' | 'MULTIPLE_CHOICE_QUESTION';
  materials?: Array<{ link?: { url: string; title?: string } }>;
}

export interface ClassroomCourseWorkMaterial {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  state?: string;
  alternateLink?: string;
  creationTime?: string;
  materials?: Array<{ link?: { url: string; title?: string } }>;
}

export interface ClassroomRosterStudent {
  courseId: string;
  userId: string;
  profile?: {
    id?: string;
    name?: { fullName?: string; givenName?: string; familyName?: string };
    emailAddress?: string;
  };
}

export interface ClassroomStudentSubmission {
  id: string;
  courseId: string;
  courseWorkId: string;
  userId: string;
  state?: string;
  assignedGrade?: number;
  draftGrade?: number;
  alternateLink?: string;
  updateTime?: string;
}

export class ClassroomApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code = 'CLASSROOM_API_ERROR') {
    super(message);
    this.name = 'ClassroomApiError';
    this.status = status;
    this.code = code;
  }
}

export function initGoogleClassroomAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedClassroomAccessToken) {
        onAuthSuccess?.(user, cachedClassroomAccessToken);
      } else if (!isSigningIn) {
        cachedClassroomAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedClassroomAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleClassroom(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, classroomProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in completed, but no Google Classroom access token was returned.');
    }
    cachedClassroomAccessToken = credential.accessToken;
    return {
      user: result.user,
      accessToken: cachedClassroomAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export function getGoogleClassroomAccessToken(): string | null {
  return cachedClassroomAccessToken;
}

export function clearGoogleClassroomAccessToken(): void {
  cachedClassroomAccessToken = null;
}

export async function signOutGoogleClassroom(): Promise<void> {
  cachedClassroomAccessToken = null;
  await auth.signOut();
}

async function classroomFetch<T>(token: string, endpoint: string, init: RequestInit = {}): Promise<T> {
  if (!token) {
    throw new ClassroomApiError('Google Classroom sign-in required.', 401, 'GOOGLE_OAUTH_CONFIGURATION_REQUIRED');
  }
  const res = await fetch(`${CLASSROOM_API_BASE}${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    const errObj = json.error as { message?: string; status?: string } | undefined;
    const apiMsg = errObj?.message || `Google Classroom API returned HTTP ${res.status}.`;
    if (res.status === 401) {
      cachedClassroomAccessToken = null;
    }
    throw new ClassroomApiError(
      apiMsg,
      res.status,
      res.status === 401
        ? 'AUTH_EXPIRED'
        : res.status === 403
          ? 'GOOGLE_CLASSROOM_API_CONFIGURATION_REQUIRED'
          : 'CLASSROOM_API_ERROR'
    );
  }
  return json as T;
}

export async function listClassroomCourses(
  token: string,
  roleFilter?: 'teacher' | 'student'
): Promise<ClassroomCourse[]> {
  const query = new URLSearchParams({ courseStates: 'ACTIVE', pageSize: '50' });
  if (roleFilter === 'teacher') query.set('teacherId', 'me');
  if (roleFilter === 'student') query.set('studentId', 'me');
  const data = await classroomFetch<{ courses?: ClassroomCourse[] }>(token, `/courses?${query.toString()}`);
  return Array.isArray(data.courses) ? data.courses : [];
}

export function findOfficialMtsCourse(courses: ClassroomCourse[]): ClassroomCourse | null {
  return (
    courses.find((c) => c.enrollmentCode?.toLowerCase() === OFFICIAL_MTS_CLASSROOM_CODE.toLowerCase()) ||
    courses.find((c) => c.name.trim().toLowerCase() === OFFICIAL_MTS_CLASSROOM_NAME.toLowerCase()) ||
    courses.find((c) => /mts\s+matr?ial\s+data/i.test(c.name)) ||
    null
  );
}

export async function listClassroomCourseWork(token: string, courseId: string): Promise<ClassroomCourseWork[]> {
  const data = await classroomFetch<{ courseWork?: ClassroomCourseWork[] }>(
    token,
    `/courses/${encodeURIComponent(courseId)}/courseWork?orderBy=updateTime%20desc&pageSize=30`
  );
  return Array.isArray(data.courseWork) ? data.courseWork : [];
}

export async function listClassroomCourseWorkMaterials(
  token: string,
  courseId: string
): Promise<ClassroomCourseWorkMaterial[]> {
  const data = await classroomFetch<{ courseWorkMaterial?: ClassroomCourseWorkMaterial[] }>(
    token,
    `/courses/${encodeURIComponent(courseId)}/courseWorkMaterials?orderBy=updateTime%20desc&pageSize=30`
  );
  return Array.isArray(data.courseWorkMaterial) ? data.courseWorkMaterial : [];
}

export async function createClassroomCourseWork(
  token: string,
  courseId: string,
  payload: {
    title: string;
    description: string;
    maxPoints: number;
    activityUrl: string;
    activityLinkTitle: string;
  }
): Promise<ClassroomCourseWork> {
  return classroomFetch<ClassroomCourseWork>(token, `/courses/${encodeURIComponent(courseId)}/courseWork`, {
    method: 'POST',
    body: JSON.stringify({
      title: payload.title,
      description: payload.description,
      workType: 'ASSIGNMENT',
      state: 'PUBLISHED',
      maxPoints: Math.max(1, Number(payload.maxPoints) || 25),
      materials: [
        {
          link: {
            url: payload.activityUrl,
            title: payload.activityLinkTitle,
          },
        },
      ],
    }),
  });
}

export async function createClassroomCourseWorkMaterial(
  token: string,
  courseId: string,
  payload: {
    title: string;
    description: string;
    activityUrl: string;
    activityLinkTitle: string;
  }
): Promise<ClassroomCourseWorkMaterial> {
  return classroomFetch<ClassroomCourseWorkMaterial>(
    token,
    `/courses/${encodeURIComponent(courseId)}/courseWorkMaterials`,
    {
      method: 'POST',
      body: JSON.stringify({
        title: payload.title,
        description: payload.description,
        state: 'PUBLISHED',
        materials: [
          {
            link: {
              url: payload.activityUrl,
              title: payload.activityLinkTitle,
            },
          },
        ],
      }),
    }
  );
}

export async function listClassroomStudents(token: string, courseId: string): Promise<ClassroomRosterStudent[]> {
  const data = await classroomFetch<{ students?: ClassroomRosterStudent[] }>(
    token,
    `/courses/${encodeURIComponent(courseId)}/students?pageSize=100`
  );
  return Array.isArray(data.students) ? data.students : [];
}

export async function listClassroomSubmissions(
  token: string,
  courseId: string,
  courseWorkId: string
): Promise<ClassroomStudentSubmission[]> {
  const data = await classroomFetch<{ studentSubmissions?: ClassroomStudentSubmission[] }>(
    token,
    `/courses/${encodeURIComponent(courseId)}/courseWork/${encodeURIComponent(courseWorkId)}/studentSubmissions?pageSize=100`
  );
  return Array.isArray(data.studentSubmissions) ? data.studentSubmissions : [];
}

export async function patchStudentSubmissionGrade(
  token: string,
  courseId: string,
  courseWorkId: string,
  submissionId: string,
  assignedGrade: number
): Promise<ClassroomStudentSubmission> {
  return classroomFetch<ClassroomStudentSubmission>(
    token,
    `/courses/${encodeURIComponent(courseId)}/courseWork/${encodeURIComponent(courseWorkId)}/studentSubmissions/${encodeURIComponent(submissionId)}?updateMask=assignedGrade,draftGrade`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        assignedGrade,
        draftGrade: assignedGrade,
      }),
    }
  );
}
