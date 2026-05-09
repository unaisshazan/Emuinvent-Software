import {
  type FirebaseApp,
  type FirebaseOptions,
  getApps,
  initializeApp,
} from "firebase/app";
import { type Analytics, getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, signInAnonymously, type User } from "firebase/auth";

/** EMUINVENT Firebase web app (public client config). Override with NEXT_PUBLIC_* in .env.local. */
const EMU_FIREBASE_DEFAULTS: FirebaseOptions = {
  apiKey: "AIzaSyDknU0eRjHnWe7xXXaQUbHPWjl11YEx9HE",
  authDomain: "emuinventproject.firebaseapp.com",
  projectId: "emuinventproject",
  storageBucket: "emuinventproject.firebasestorage.app",
  messagingSenderId: "616500133831",
  appId: "1:616500133831:web:a9d145932cfb08fbd6a3e2",
  measurementId: "G-63QPX88YXC",
};

function getClientConfig(): FirebaseOptions | null {
  const d = EMU_FIREBASE_DEFAULTS;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? d.apiKey;
  const authDomain =
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? d.authDomain;
  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? d.projectId;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? d.appId;
  const storageBucket =
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? d.storageBucket;
  const messagingSenderId =
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ??
    d.messagingSenderId;
  const measurementId =
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ?? d.measurementId;
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  const options: FirebaseOptions = {
    apiKey,
    authDomain,
    projectId,
    appId,
  };
  if (storageBucket) options.storageBucket = storageBucket;
  if (messagingSenderId) options.messagingSenderId = messagingSenderId;
  if (measurementId) options.measurementId = measurementId;
  return options;
}

let app: FirebaseApp | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (typeof window === "undefined") return null;
  const options = getClientConfig();
  if (!options) return null;
  if (!app) {
    app = getApps().length ? getApps()[0]! : initializeApp(options);
  }
  return app;
}

let analyticsPromise: Promise<Analytics | null> | null = null;

/** Call only from the browser (e.g. client component mount). */
export function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (analyticsPromise) return analyticsPromise;
  analyticsPromise = (async () => {
    const firebaseApp = getFirebaseApp();
    if (!firebaseApp || !getClientConfig()?.measurementId) return null;
    if (!(await isSupported())) return null;
    return getAnalytics(firebaseApp);
  })();
  return analyticsPromise;
}

/** Firestore + Storage need the Storage bucket in config. */
export function isFirebaseCloudSyncAvailable(): boolean {
  const c = getClientConfig();
  return Boolean(c?.projectId && c?.apiKey && c?.storageBucket);
}

/**
 * Anonymous sign-in so Storage/Firestore rules can use request.auth.uid.
 * Same browser profile reuses the same anonymous user on this origin.
 */
export async function ensureAnonymousAuth(): Promise<User | null> {
  if (typeof window === "undefined") return null;
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  const auth = getAuth(firebaseApp);
  if (auth.currentUser) return auth.currentUser;
  try {
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch {
    return null;
  }
}
