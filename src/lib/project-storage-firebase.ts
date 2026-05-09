import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  runTransaction,
  where,
} from "firebase/firestore";
import {
  deleteObject,
  getBytes,
  getStorage,
  ref,
  uploadBytes,
} from "firebase/storage";
import {
  ensureAnonymousAuth,
  getFirebaseApp,
  isFirebaseCloudSyncAvailable,
} from "@/lib/firebase";
import { normalizeRouteSlug } from "@/lib/slugify";
import type { ProjectManifestEntry, ProjectPayload } from "@/lib/project-types";

const COLLECTION = "tm_projects";

type ProjectDoc = {
  ownerUid: string;
  name: string;
  logoDataUrl: string | null;
  modelStoragePath: string;
  createdAt: number;
  updatedAt: number;
};

function modelRefPath(uid: string, slug: string) {
  return `tm_models/${uid}/${slug}.zip`;
}

export class ProjectSlugTakenError extends Error {
  constructor(slug: string) {
    super(
      `The URL /${slug} is already used in Firebase by someone else. Choose a different project name.`,
    );
    this.name = "ProjectSlugTakenError";
  }
}

export async function pushProjectToCloud(
  slug: string,
  payload: ProjectPayload,
): Promise<void> {
  if (!isFirebaseCloudSyncAvailable()) return;
  const app = getFirebaseApp();
  const user = await ensureAnonymousAuth();
  if (!app || !user) return;

  const keySlug = normalizeRouteSlug(slug);
  if (!keySlug) return;

  const db = getFirestore(app);
  const storage = getStorage(app);
  const path = modelRefPath(user.uid, keySlug);
  const storageReference = ref(storage, path);

  const zipBytes = new Uint8Array(payload.modelZip);
  await uploadBytes(storageReference, zipBytes, {
    contentType: "application/zip",
  });

  const now = Date.now();
  const docRef = doc(db, COLLECTION, keySlug);

  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(docRef);
    if (snap.exists()) {
      const prev = snap.data() as ProjectDoc;
      if (prev.ownerUid !== user.uid) {
        throw new ProjectSlugTakenError(keySlug);
      }
    }
    const next: ProjectDoc = {
      ownerUid: user.uid,
      name: payload.name,
      logoDataUrl: payload.logoDataUrl,
      modelStoragePath: path,
      createdAt: snap.exists()
        ? (snap.data() as ProjectDoc).createdAt
        : now,
      updatedAt: now,
    };
    transaction.set(docRef, next);
  });
}

export type CloudProjectFetch = {
  payload: ProjectPayload;
  createdAt: number;
};

export async function pullProjectFromCloud(
  slug: string,
): Promise<CloudProjectFetch | null> {
  if (!isFirebaseCloudSyncAvailable()) return null;
  const app = getFirebaseApp();
  if (!app) return null;

  const keySlug = normalizeRouteSlug(slug);
  if (!keySlug) return null;

  const db = getFirestore(app);
  const snap = await getDoc(doc(db, COLLECTION, keySlug));
  if (!snap.exists()) return null;

  const data = snap.data() as ProjectDoc;
  const storage = getStorage(app);
  const storageReference = ref(storage, data.modelStoragePath);
  const bytes = await getBytes(storageReference);
  const modelZip = new Uint8Array(bytes).buffer;

  const payload: ProjectPayload = {
    name: data.name,
    logoDataUrl: data.logoDataUrl,
    modelZip,
  };

  return { payload, createdAt: data.createdAt };
}

export async function listMyCloudProjects(): Promise<ProjectManifestEntry[]> {
  if (!isFirebaseCloudSyncAvailable()) return [];
  const app = getFirebaseApp();
  const user = await ensureAnonymousAuth();
  if (!app || !user) return [];

  const db = getFirestore(app);
  const q = query(
    collection(db, COLLECTION),
    where("ownerUid", "==", user.uid),
    orderBy("createdAt", "desc"),
  );
  const snap = await getDocs(q);
  const out: ProjectManifestEntry[] = [];
  snap.forEach((d) => {
    const row = d.data() as ProjectDoc;
    out.push({
      slug: d.id,
      name: row.name,
      createdAt: row.createdAt,
    });
  });
  return out;
}

export async function deleteProjectFromCloud(slug: string): Promise<void> {
  if (!isFirebaseCloudSyncAvailable()) return;
  const app = getFirebaseApp();
  const user = await ensureAnonymousAuth();
  if (!app || !user) return;

  const keySlug = normalizeRouteSlug(slug);
  if (!keySlug) return;

  const db = getFirestore(app);
  const docRef = doc(db, COLLECTION, keySlug);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return;

  const data = snap.data() as ProjectDoc;
  if (data.ownerUid !== user.uid) return;

  const storage = getStorage(app);
  try {
    await deleteObject(ref(storage, data.modelStoragePath));
  } catch {
    /* file may already be gone */
  }
  await deleteDoc(docRef);
}
