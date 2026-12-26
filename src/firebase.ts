import { initializeApp } from 'firebase/app';
import { doc, type Firestore, getDocFromServer, getFirestore } from 'firebase/firestore';

interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain?: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

const viteEnv: Record<string, string | undefined> | undefined =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Record<string, string | undefined>)
    : undefined;

const localConfigModules: Record<string, { default?: FirebaseAppletConfig }> =
  typeof import.meta !== 'undefined' && typeof import.meta.glob === 'function'
    ? (import.meta.glob('../firebase-applet-config.json', {
        eager: true,
      }) as Record<string, { default?: FirebaseAppletConfig }>)
    : {};

function resolveFirebaseConfig(): FirebaseAppletConfig | null {
  const rawJson = viteEnv?.VITE_FIREBASE_CONFIG;
  if (typeof rawJson === 'string' && rawJson.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<FirebaseAppletConfig>;
      if (parsed.apiKey && parsed.projectId && parsed.appId && parsed.firestoreDatabaseId) {
        return parsed as FirebaseAppletConfig;
      }
    } catch {
      console.error('Invalid VITE_FIREBASE_CONFIG JSON.');
    }
  }

  if (
    viteEnv?.VITE_FIREBASE_API_KEY &&
    viteEnv?.VITE_FIREBASE_PROJECT_ID &&
    viteEnv?.VITE_FIREBASE_APP_ID &&
    viteEnv?.VITE_FIREBASE_DATABASE_ID
  ) {
    return {
      apiKey: viteEnv.VITE_FIREBASE_API_KEY,
      authDomain: viteEnv.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: viteEnv.VITE_FIREBASE_PROJECT_ID,
      storageBucket: viteEnv.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: viteEnv.VITE_FIREBASE_APP_ID,
      firestoreDatabaseId: viteEnv.VITE_FIREBASE_DATABASE_ID,
    };
  }

  const localConfig = localConfigModules['../firebase-applet-config.json']?.default;
  if (localConfig?.apiKey && localConfig?.projectId && localConfig?.firestoreDatabaseId) {
    return localConfig;
  }

  return null;
}

const firebaseConfig = resolveFirebaseConfig();

export const isFirebaseConfigured: boolean = Boolean(firebaseConfig);
export const isDemoMode: boolean =
  !isFirebaseConfigured || viteEnv?.VITE_DEMO_MODE === 'true';

let cachedDb: Firestore | null = null;

function initFirestore(): Firestore | null {
  if (!firebaseConfig || isDemoMode) return null;
  if (cachedDb) return cachedDb;
  const app = initializeApp(firebaseConfig);
  cachedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  return cachedDb;
}

export const db: Firestore = (initFirestore() ?? (null as unknown as Firestore));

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
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!isFirebaseConfigured || isDemoMode || !db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (isFirebaseConfigured && !isDemoMode) {
  testConnection();
}
