import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import bundledFirebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface ResolvedFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
  firestoreDatabaseId: string;
  source: 'vite_env' | 'firebase_applet_config';
}

function readEnv(key: string): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const val = metaEnv?.[key];
  return typeof val === 'string' ? val.trim() : '';
}

function resolveFirebaseConfig(): ResolvedFirebaseConfig {
  const envApiKey = readEnv('VITE_FIREBASE_API_KEY');
  const envAuthDomain = readEnv('VITE_FIREBASE_AUTH_DOMAIN');
  const envProjectId = readEnv('VITE_FIREBASE_PROJECT_ID');
  const envAppId = readEnv('VITE_FIREBASE_APP_ID');
  const envStorageBucket = readEnv('VITE_FIREBASE_STORAGE_BUCKET');
  const envMessagingSenderId = readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID');
  const envDatabaseId = readEnv('VITE_FIREBASE_DATABASE_ID');

  // Only switch to Vite env overrides when the complete core quartet is present
  // so partial env configuration can never silently mix two Firebase projects.
  const hasCompleteEnvConfig = Boolean(envApiKey && envAuthDomain && envProjectId && envAppId);

  if (hasCompleteEnvConfig) {
    return {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      storageBucket: envStorageBucket || bundledFirebaseConfig.storageBucket || '',
      messagingSenderId: envMessagingSenderId || bundledFirebaseConfig.messagingSenderId || '',
      appId: envAppId,
      firestoreDatabaseId: envDatabaseId || bundledFirebaseConfig.firestoreDatabaseId || '(default)',
      source: 'vite_env',
    };
  }

  return {
    apiKey: bundledFirebaseConfig.apiKey,
    authDomain: bundledFirebaseConfig.authDomain,
    projectId: bundledFirebaseConfig.projectId,
    storageBucket: bundledFirebaseConfig.storageBucket,
    messagingSenderId: bundledFirebaseConfig.messagingSenderId,
    appId: bundledFirebaseConfig.appId,
    measurementId: bundledFirebaseConfig.measurementId || undefined,
    firestoreDatabaseId: bundledFirebaseConfig.firestoreDatabaseId || '(default)',
    source: 'firebase_applet_config',
  };
}

export const resolvedFirebaseConfig: ResolvedFirebaseConfig = resolveFirebaseConfig();

export const firebaseApp: FirebaseApp =
  getApps().length > 0
    ? getApp()
    : initializeApp({
        apiKey: resolvedFirebaseConfig.apiKey,
        authDomain: resolvedFirebaseConfig.authDomain,
        projectId: resolvedFirebaseConfig.projectId,
        storageBucket: resolvedFirebaseConfig.storageBucket,
        messagingSenderId: resolvedFirebaseConfig.messagingSenderId,
        appId: resolvedFirebaseConfig.appId,
      });

export const auth: Auth = getAuth(firebaseApp);

// Enforce secure Firebase Auth browser session persistence (tokens managed by Firebase SDK; zero passwords stored)
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('[MTS Auth] Could not set browserLocalPersistence:', err?.code || err?.message);
});

function createFirestoreInstance(): Firestore {
  const databaseId =
    resolvedFirebaseConfig.firestoreDatabaseId &&
    resolvedFirebaseConfig.firestoreDatabaseId !== '(default)'
      ? resolvedFirebaseConfig.firestoreDatabaseId
      : undefined;

  try {
    return databaseId
      ? initializeFirestore(firebaseApp, { experimentalForceLongPolling: true }, databaseId)
      : initializeFirestore(firebaseApp, { experimentalForceLongPolling: true });
  } catch {
    return databaseId ? getFirestore(firebaseApp, databaseId) : getFirestore(firebaseApp);
  }
}

export const db: Firestore = createFirestoreInstance();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Mandatory startup connectivity check against provisioned Firestore database
async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('[MTS Firebase] Firestore backend unreachable (offline or blocked network); retrying automatically when online.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}
