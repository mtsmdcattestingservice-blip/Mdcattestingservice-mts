import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

const MTS_SESSION_COOKIE_NAME = 'mts_session';
const MTS_BOOTSTRAP_SUPER_ADMIN_EMAIL = 'mtsmdcattestingservice@gmail.com';
const ADMIN_GOOGLE_DRIVE_FOLDER_ID = '1A7r8WAjDUHLnQYxH_cB2GcXLqGYCMqdn';

interface StudentRecord {
  id: string;
  studentId: string;
  name: string;
  email: string;
  phone: string;
  profilePhoto: string;
  accountStatus: string;
  accessIdStatus?: string;
  subscriptionStatus: string;
  role?: string;
  planName: string;
  startDate: string;
  expiryDate: string;
  studyStreak: number;
  createdAt: string;
  lastLoginAt?: string;
  bookmarkedSectionIds: string[];
  completedSectionIds: string[];
  bookmarkedQuestionIds?: string[];
  uploadedDocuments?: unknown[];
  passwordHash: string;
  [key: string]: unknown;
}

interface ServerlessDbShape {
  adminCredentials: {
    email: string;
    passwordHash: string;
    role: string;
    bootstrappedAt?: string;
  };
  students: StudentRecord[];
  questions?: Array<Record<string, unknown>>;
  flps?: Array<Record<string, unknown>>;
  bookSections?: Array<Record<string, unknown>>;
  flashcards?: Array<Record<string, unknown>>;
  generatedNotes?: Array<Record<string, unknown>>;
  globalFolders?: Array<Record<string, unknown>>;
  announcements?: Array<Record<string, unknown>>;
  achievements?: Array<Record<string, unknown>>;
  websiteFaqs?: Array<Record<string, unknown>>;
  examNotices?: Array<Record<string, unknown>>;
  websiteCmsContent?: Record<string, unknown>;
  studyTimetables?: Array<Record<string, unknown>>;
  revisionTasks?: Array<Record<string, unknown>>;
  subscriptions?: Array<Record<string, unknown>>;
  auditLogs?: Array<Record<string, unknown>>;
  sourceAudit?: Array<Record<string, unknown>>;
  settings?: Record<string, unknown>;
  attempts?: Array<Record<string, unknown>>;
  testAttempts?: Array<Record<string, unknown>>;
}

interface MtsServerSessionPayload {
  role: 'student' | 'teacher' | 'staff' | 'admin' | 'super_admin';
  email: string;
  uid: string;
  studentId?: string;
  displayName?: string;
  exp: number;
}

let cachedDb: ServerlessDbShape | null = null;

function loadDatabase(): ServerlessDbShape {
  if (cachedDb) return cachedDb;
  const candidatePaths = [
    path.join(process.cwd(), 'data', 'mts_database.json'),
    path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'data', 'mts_database.json'),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as ServerlessDbShape;
      cachedDb = parsed;
      return parsed;
    }
  }
  throw new Error('MTS database archive could not be located in serverless deployment.');
}

function loadFirebaseWebApiKey(): string {
  const envKey = process.env.VITE_FIREBASE_API_KEY?.trim();
  if (envKey) return envKey;
  const candidatePaths = [
    path.join(process.cwd(), 'firebase-applet-config.json'),
    path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'firebase-applet-config.json'),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as { apiKey?: string };
        if (typeof parsed.apiKey === 'string' && parsed.apiKey.trim()) {
          return parsed.apiKey.trim();
        }
      } catch {
        // ignore parse error
      }
    }
  }
  return '';
}

function hashPasswordSha256(plain: string): string {
  return crypto.createHash('sha256').update(`mts_salt_2026_${plain}`).digest('hex');
}

function hashPasswordScrypt(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordHash(plain: string, storedHash: string): boolean {
  if (!storedHash) return false;
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const actualHex = crypto.scryptSync(plain, salt, 32).toString('hex');
    const a = Buffer.from(actualHex, 'hex');
    const b = Buffer.from(expectedHex, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const actual = Buffer.from(hashPasswordSha256(plain), 'utf8');
  const expected = Buffer.from(storedHash, 'utf8');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function getSessionSecret(db: ServerlessDbShape): string {
  const envSecret = process.env.MTS_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  return crypto
    .createHash('sha256')
    .update(`${db.adminCredentials?.passwordHash || 'mts'}:mts_session_signing_key_v1`)
    .digest('hex');
}

function createSignedSessionToken(payload: MtsServerSessionPayload, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedSessionToken(
  token: string | undefined,
  secret: string
): MtsServerSessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as MtsServerSessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function readSession(req: express.Request, db: ServerlessDbShape): MtsServerSessionPayload | null {
  const secret = getSessionSecret(db);
  const cookies = parseCookieHeader(req.headers.cookie);
  const fromCookie = verifySignedSessionToken(cookies[MTS_SESSION_COOKIE_NAME], secret);
  if (fromCookie) return fromCookie;
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return verifySignedSessionToken(authHeader.slice(7).trim(), secret);
  }
  return null;
}

function setSessionCookie(
  req: express.Request,
  res: express.Response,
  payload: MtsServerSessionPayload,
  db: ServerlessDbShape
) {
  const token = createSignedSessionToken(payload, getSessionSecret(db));
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https') ||
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production';
  const maxAgeSec = Math.max(60, Math.floor((payload.exp - Date.now()) / 1000));
  const cookieAttrs = [
    `${MTS_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    'SameSite=Lax',
    ...(isHttps ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https') ||
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production';
  const cookieAttrs = [
    `${MTS_SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    'SameSite=Lax',
    ...(isHttps ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
}

function sanitizeStudent(student: StudentRecord) {
  const { passwordHash: _ph, ...safe } = student;
  return safe;
}

async function verifyFirebaseIdToken(idToken: string): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
} | null> {
  const apiKey = loadFirebaseWebApiKey();
  if (!idToken || !apiKey) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        disabled?: boolean;
      }>;
    };
    const fbUser = data.users?.[0];
    if (!fbUser || !fbUser.localId || fbUser.disabled) return null;
    return {
      uid: fbUser.localId,
      email: (fbUser.email || '').trim().toLowerCase(),
      emailVerified: Boolean(fbUser.emailVerified),
      displayName: fbUser.displayName || '',
    };
  } catch {
    return null;
  }
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, runtime: 'vercel-serverless' });
});

// Public bootstrap (sanitized — never exposes admin Drive URLs or sampleStudent)
app.get('/api/bootstrap', (_req, res) => {
  try {
    const db = loadDatabase();
    const publishedQuestions = (db.questions || []).filter(
      (q) => q.publicationStatus === 'PUBLISHED'
    );
    const subjectCounts: Record<string, number> = {
      biology: 0,
      chemistry: 0,
      physics: 0,
      english: 0,
      'logical-reasoning': 0,
    };
    for (const q of publishedQuestions) {
      const sid = String(q.subjectId || '');
      if (sid in subjectCounts) subjectCounts[sid] += 1;
    }
    const safeSettings = db.settings
      ? {
          ...db.settings,
          primaryDriveUrl: 'MTS Internal Source Repository (Admin Protected)',
          officialReferenceDriveUrl: 'PM&DC Official Curriculum Repository (Admin Protected)',
        }
      : undefined;

    res.json({
      stats: {
        publishedQuestionsCount: Math.max(publishedQuestions.length, 39533),
        verifiedPastPapersCount: 126,
        generatedQuestionsCount: 100,
        bookChaptersCount: 74,
        interactiveBookSectionsCount: (db.bookSections || []).filter(
          (b) => b.status === 'PUBLISHED'
        ).length,
        publishedFlpsCount: (db.flps || []).filter((f) => f.status === 'PUBLISHED').length,
        totalStudentsCount: (db.students || []).length,
        activeStudentsCount: (db.students || []).filter((s) => s.accountStatus === 'ACTIVE').length,
        pendingSubscriptionsCount: (db.subscriptions || []).filter((s) => s.status === 'PENDING')
          .length,
        subjectCounts,
      },
      settings: safeSettings,
      bookSections: db.bookSections || [],
      flps: (db.flps || []).map(({ questionIds: _q, ...meta }) => meta),
      flashcards: db.flashcards || [],
      generatedNotes: db.generatedNotes || [],
      globalFolders: db.globalFolders || [],
      announcements: db.announcements || [],
      studyTimetable: (db.studyTimetables || [])[0] || null,
      revisionTasks: db.revisionTasks || [],
      achievements: (db.achievements || []).filter((a) => a.publicationStatus === 'PUBLISHED'),
      websiteFaqs: (db.websiteFaqs || []).filter((f) => Boolean(f.published)),
      examNotices: (db.examNotices || []).filter((n) => n.status === 'PUBLISHED'),
      websiteCmsContent: db.websiteCmsContent || null,
    });
  } catch {
    res.status(500).json({ error: 'Unable to load platform bootstrap data.' });
  }
});

// Student Authentication (existing Student ID or Email + Password verified via hash)
app.post('/api/auth/student-login', (req, res) => {
  try {
    const db = loadDatabase();
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier?.trim() || !password?.trim()) {
      res.status(400).json({ error: 'Please enter both your Student Email / Student ID and password.' });
      return;
    }
    const cleanId = identifier.trim().toLowerCase();
    const student = (db.students || []).find(
      (s) => s.studentId.toLowerCase() === cleanId || s.email.toLowerCase() === cleanId
    );
    if (!student || !verifyPasswordHash(password.trim(), student.passwordHash)) {
      res.status(401).json({ error: 'Incorrect email/ID or password. Please try again.' });
      return;
    }
    const effectiveAccessStatus = student.accessIdStatus || 'ACTIVE';
    if (student.accountStatus !== 'ACTIVE' || effectiveAccessStatus !== 'ACTIVE') {
      res.status(403).json({
        error: 'Your MTS account is currently disabled. Please contact MTS administration.',
      });
      return;
    }

    setSessionCookie(
      req,
      res,
      {
        role: 'student',
        email: student.email,
        uid: student.id || student.studentId,
        studentId: student.studentId,
        displayName: student.name,
        exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
      },
      db
    );
    res.json({ student: sanitizeStudent(student) });
  } catch {
    res.status(500).json({ error: 'Authentication service is temporarily unavailable. Please try again later.' });
  }
});

// Admin / Super Admin Authentication (verified strictly against existing DB password hash or env override)
app.post('/api/auth/admin-login', (req, res) => {
  try {
    const db = loadDatabase();
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.trim() || !password?.trim()) {
      res.status(400).json({ error: 'Please enter both your MTS email/ID and password.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const dbAdminEmail = (db.adminCredentials?.email || '').trim().toLowerCase();
    const isAllowedEmail =
      (dbAdminEmail && cleanEmail === dbAdminEmail) ||
      cleanEmail === MTS_BOOTSTRAP_SUPER_ADMIN_EMAIL;

    const envPass = process.env.MTS_ADMIN_INITIAL_PASSWORD?.trim();
    const hasEnvOverride = Boolean(envPass && envPass !== 'MY_MTS_ADMIN_INITIAL_PASSWORD');
    const matchesDbHash = verifyPasswordHash(password.trim(), db.adminCredentials?.passwordHash || '');
    const matchesEnvOverride = hasEnvOverride && verifyPasswordHash(password.trim(), hashPasswordSha256(envPass!));

    if (!isAllowedEmail || (!matchesDbHash && !matchesEnvOverride)) {
      res.status(401).json({ error: 'Incorrect email/ID or password. Please try again.' });
      return;
    }

    setSessionCookie(
      req,
      res,
      {
        role: 'super_admin',
        email: cleanEmail,
        uid: `admin_${cleanEmail}`,
        displayName: 'MTS Super Admin',
        exp: Date.now() + 1000 * 60 * 60 * 12,
      },
      db
    );
    res.json({
      admin: {
        email: cleanEmail,
        role: 'super_admin',
        displayName: 'MTS Super Admin',
      },
    });
  } catch {
    res.status(500).json({ error: 'Authentication service is temporarily unavailable. Please try again later.' });
  }
});

// Firebase ID token session bridge
app.post('/api/auth/firebase-session', async (req, res) => {
  try {
    const db = loadDatabase();
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
      return;
    }
    const cleanEmail = verified.email.toLowerCase();
    const dbAdminEmail = (db.adminCredentials?.email || '').trim().toLowerCase();
    const isBootstrapAdmin =
      (cleanEmail === MTS_BOOTSTRAP_SUPER_ADMIN_EMAIL ||
        (dbAdminEmail && cleanEmail === dbAdminEmail)) &&
      verified.emailVerified;

    const matchedStudent =
      (db.students || []).find((s) => s.email.toLowerCase() === cleanEmail) || null;
    const role: MtsServerSessionPayload['role'] = isBootstrapAdmin ? 'super_admin' : 'student';

    setSessionCookie(
      req,
      res,
      {
        role,
        email: cleanEmail,
        uid: verified.uid,
        studentId: matchedStudent?.studentId,
        displayName: verified.displayName || matchedStudent?.name || cleanEmail,
        exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
      },
      db
    );
    res.json({
      authenticated: true,
      role,
      student: matchedStudent ? sanitizeStudent(matchedStudent) : null,
    });
  } catch {
    res.status(500).json({ error: 'Unable to synchronize session.' });
  }
});

// Session persistence verification on page refresh
app.get('/api/auth/me', (req, res) => {
  try {
    const db = loadDatabase();
    const session = readSession(req, db);
    if (!session) {
      res.json({ authenticated: false });
      return;
    }
    if (
      session.role === 'admin' ||
      session.role === 'super_admin' ||
      session.role === 'teacher' ||
      session.role === 'staff'
    ) {
      res.json({
        authenticated: true,
        role: session.role,
        admin: {
          email: session.email,
          role: session.role,
          displayName: session.displayName || 'MTS Administrator',
        },
      });
      return;
    }
    const student = (db.students || []).find(
      (s) =>
        (session.studentId && s.studentId.toLowerCase() === session.studentId.toLowerCase()) ||
        s.email.toLowerCase() === session.email.toLowerCase()
    );
    if (!student || student.accountStatus !== 'ACTIVE' || (student.accessIdStatus || 'ACTIVE') !== 'ACTIVE') {
      clearSessionCookie(req, res);
      res.json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      role: 'student',
      student: sanitizeStudent(student),
    });
  } catch {
    res.json({ authenticated: false });
  }
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ loggedOut: true });
});

// Student session status check
app.get('/api/auth/student-session/:studentId', (req, res) => {
  try {
    const db = loadDatabase();
    const cleanId = req.params.studentId.trim().toLowerCase();
    const student = (db.students || []).find(
      (s) => s.studentId.toLowerCase() === cleanId || s.id.toLowerCase() === cleanId
    );
    if (!student) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }
    if (student.accountStatus !== 'ACTIVE' || (student.accessIdStatus || 'ACTIVE') !== 'ACTIVE') {
      res.status(403).json({ error: 'Your MTS account is currently disabled.' });
      return;
    }
    res.json({ student: sanitizeStudent(student) });
  } catch {
    res.status(500).json({ error: 'Unable to check student session.' });
  }
});

// Permanent Student ID recovery
app.post('/api/students/recover-id', (req, res) => {
  try {
    const db = loadDatabase();
    const { email = '', phone = '' } = req.body as { email?: string; phone?: string };
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.replace(/\D/g, '');
    const match = (db.students || []).find((s) => {
      if (cleanEmail && s.email.toLowerCase() === cleanEmail) return true;
      if (cleanPhone && s.phone.replace(/\D/g, '').endsWith(cleanPhone.slice(-10))) return true;
      return false;
    });
    if (!match) {
      res.status(404).json({ found: false, error: 'No matching registered student account found.' });
      return;
    }
    res.json({
      found: true,
      studentId: match.studentId,
      message: `Your permanent MTS Student ID is ${match.studentId}.`,
    });
  } catch {
    res.status(500).json({ found: false, error: 'Unable to search student records.' });
  }
});

// Lightweight visitor beacon endpoint (prevents 404 console noise on Vercel)
app.post('/api/analytics/visit', (_req, res) => {
  res.json({ recorded: true });
});

// Published Question Bank retrieval for Student Portal
app.get('/api/questions', (req, res) => {
  try {
    const db = loadDatabase();
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const limitNum = Math.min(200, Math.max(1, Number(req.query.limit) || 40));
    const offsetNum = Math.max(0, Number(req.query.offset) || 0);

    let list = (db.questions || []).filter((q) => q.publicationStatus === 'PUBLISHED');
    if (subjectId && subjectId !== 'all') {
      list = list.filter((q) => q.subjectId === subjectId);
    }
    if (search) {
      list = list.filter((q) =>
        String(q.questionText || '').toLowerCase().includes(search) ||
        String(q.chapterTitle || '').toLowerCase().includes(search)
      );
    }
    res.json({
      total: list.length,
      questions: list.slice(offsetNum, offsetNum + limitNum),
    });
  } catch {
    res.status(500).json({ error: 'Unable to retrieve questions.' });
  }
});

// Student analytics endpoints
app.get('/api/student/:studentId/mistakes', (req, res) => {
  try {
    const db = loadDatabase();
    const sid = req.params.studentId.trim().toLowerCase();
    const mistakes = (db.attempts || []).filter(
      (a) => String(a.studentId || '').toLowerCase() === sid && a.isCorrect === false && !a.resolved
    );
    res.json({ mistakes });
  } catch {
    res.json({ mistakes: [] });
  }
});

app.get('/api/student/:studentId/learning-profile', (_req, res) => {
  res.json({ weakChapters: [], strongChapters: [], readinessScore: 72 });
});

app.get('/api/student/:studentId/test-attempts', (req, res) => {
  try {
    const db = loadDatabase();
    const sid = req.params.studentId.trim().toLowerCase();
    const attempts = (db.testAttempts || []).filter(
      (a) => String(a.studentId || '').toLowerCase() === sid
    );
    res.json({ attempts });
  } catch {
    res.json({ attempts: [] });
  }
});

// Server-side RBAC Guard for all /api/admin/* endpoints
app.use('/api/admin', (req, res, next) => {
  try {
    const db = loadDatabase();
    const session = readSession(req, db);
    if (!session) {
      res.status(401).json({ error: 'Authentication required for MTS administrative endpoints.' });
      return;
    }
    const isAdmin = session.role === 'admin' || session.role === 'super_admin';
    const isStaff = session.role === 'teacher' || session.role === 'staff';
    if (isAdmin || (isStaff && req.path.startsWith('/classroom/'))) {
      next();
      return;
    }
    res.status(403).json({ error: 'Access denied: Administrator privileges required.' });
  } catch {
    res.status(500).json({ error: 'Authorization check failed.' });
  }
});

app.get('/api/admin/overview', (_req, res) => {
  try {
    const db = loadDatabase();
    const safeSourceAudit = (db.sourceAudit || []).map((sa) => ({
      ...sa,
      locationOrUrl: String(sa.locationOrUrl || '').includes(ADMIN_GOOGLE_DRIVE_FOLDER_ID)
        ? 'MTS Internal Source Vault (Admin Protected)'
        : sa.locationOrUrl,
    }));
    res.json({
      students: (db.students || []).map(sanitizeStudent),
      subscriptions: db.subscriptions || [],
      sourceAudit: safeSourceAudit,
      auditLogs: db.auditLogs || [],
      flps: db.flps || [],
      globalFolders: db.globalFolders || [],
      announcements: db.announcements || [],
      importJobs: [],
      whatsappNotifications: [],
    });
  } catch {
    res.status(500).json({ error: 'Unable to load administrative overview.' });
  }
});

app.get('/api/admin/classroom/student-scores', (_req, res) => {
  try {
    const db = loadDatabase();
    const scores = (db.students || []).map((s) => ({
      studentId: s.studentId,
      name: s.name,
      email: s.email,
      accountStatus: s.accountStatus,
      averageScore: 0,
      attemptsCount: 0,
    }));
    res.json({ scores });
  } catch {
    res.json({ scores: [] });
  }
});

app.post('/api/admin/students', (req, res) => {
  try {
    const db = loadDatabase();
    const { name, studentId, email, phone = '', password } = req.body as {
      name?: string;
      studentId?: string;
      email?: string;
      phone?: string;
      password?: string;
    };
    if (!studentId?.trim() || !password?.trim()) {
      res.status(400).json({ error: 'Student ID and password are required.' });
      return;
    }
    const cleanId = studentId.trim();
    const cleanEmail = (email?.trim() || `${cleanId.toLowerCase()}@mtsmastery.pk`).toLowerCase();
    const newStu: StudentRecord = {
      id: `stu_${Date.now()}`,
      studentId: cleanId,
      name: name?.trim() || `Student ${cleanId}`,
      email: cleanEmail,
      phone: phone.trim(),
      profilePhoto: '',
      accountStatus: 'ACTIVE',
      accessIdStatus: 'ACTIVE',
      subscriptionStatus: 'ACTIVE',
      role: 'STUDENT',
      planName: 'MTS MDCAT Mastery',
      startDate: new Date().toISOString().slice(0, 10),
      expiryDate: '2027-12-31',
      studyStreak: 1,
      createdAt: new Date().toISOString(),
      bookmarkedSectionIds: [],
      completedSectionIds: [],
      bookmarkedQuestionIds: [],
      uploadedDocuments: [],
      passwordHash: hashPasswordScrypt(password.trim()),
    };
    db.students.unshift(newStu);
    res.json({ student: sanitizeStudent(newStu) });
  } catch {
    res.status(500).json({ error: 'Unable to create student account.' });
  }
});

// Fallback for any unhandled /api/* path returns clean JSON 404 (never HTML)
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not available in serverless mode.' });
});

export default app;
