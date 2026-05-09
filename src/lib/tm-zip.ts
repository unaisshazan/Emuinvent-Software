import JSZip from "jszip";

const REQUIRED = ["model.json", "metadata.json", "weights.bin"] as const;

function findFile(zip: JSZip, basename: string): JSZip.JSZipObject | null {
  const target = basename.toLowerCase();
  for (const path of Object.keys(zip.files)) {
    const entry = zip.files[path];
    if (entry.dir) continue;
    const base = path.split("/").pop()?.toLowerCase();
    if (base === target) return entry;
  }
  return null;
}

export class TeachableMachineZipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TeachableMachineZipError";
  }
}

/** Build File objects for tmImage.loadFromFiles(model, weights, metadata). */
export async function filesFromTeachableMachineZip(
  zipBuffer: ArrayBuffer,
): Promise<{ model: File; weights: File; metadata: File }> {
  const zip = await JSZip.loadAsync(zipBuffer);
  const missing = REQUIRED.filter((name) => !findFile(zip, name));
  if (missing.length) {
    throw new TeachableMachineZipError(
      `ZIP must include emuinvent model files: ${REQUIRED.join(", ")}. Missing: ${missing.join(", ")}`,
    );
  }
  const modelEntry = findFile(zip, "model.json")!;
  const weightsEntry = findFile(zip, "weights.bin")!;
  const metadataEntry = findFile(zip, "metadata.json")!;

  const [modelBlob, weightsBlob, metadataBlob] = await Promise.all([
    modelEntry.async("blob"),
    weightsEntry.async("blob"),
    metadataEntry.async("blob"),
  ]);

  return {
    model: new File([modelBlob], "model.json", { type: "application/json" }),
    weights: new File([weightsBlob], "weights.bin", {
      type: "application/octet-stream",
    }),
    metadata: new File([metadataBlob], "metadata.json", {
      type: "application/json",
    }),
  };
}

export async function zipFileToArrayBuffer(file: File): Promise<ArrayBuffer> {
  return file.arrayBuffer();
}
