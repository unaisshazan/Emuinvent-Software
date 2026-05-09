export type ProjectManifestEntry = {
  slug: string;
  name: string;
  createdAt: number;
};

export type ProjectPayload = {
  name: string;
  logoDataUrl: string | null;
  modelZip: ArrayBuffer;
};
