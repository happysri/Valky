import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import type { PDFDocument } from "pdf-lib";
import { Platform } from "react-native";

/** A resume the student already has as a PDF. Held in memory while the screen is open; never stored or uploaded. */
export type OwnPdf = { name: string; bytes: Uint8Array; pages: number };

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PAGES = 6;
const A4: [number, number] = [595.28, 841.89];
const MM = 72 / 25.4;

type Lib = typeof import("pdf-lib");
/**
 * Loaded only when a PDF is chosen. This is the library's single-file build: it carries its
 * own helpers, which the app bundler cannot resolve from the split build.
 */
async function lib(): Promise<Lib> {
  // @ts-expect-error the prebuilt file has no type declarations of its own
  const m = (await import("pdf-lib/dist/pdf-lib.min")) as Lib & { default?: Lib };
  return m.default?.PDFDocument ? m.default : m;
}

/** Opens the phone's file chooser for a PDF. null when the student backs out. */
export async function pickResumePdf(): Promise<OwnPdf | { error: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true, multiple: false });
  if (res.canceled) return null;
  const a = res.assets[0];
  if (!a) return null;
  try {
    let bytes: Uint8Array;
    if (Platform.OS === "web") {
      if (!a.file) return { error: "Could not open that file." };
      bytes = new Uint8Array(await a.file.arrayBuffer());
    } else {
      const { File } = await import("expo-file-system");
      bytes = await new File(a.uri).bytes();
    }
    if (bytes.length > MAX_BYTES) return { error: "That PDF is over 5 MB. Choose a smaller file." };
    const doc = await (await lib()).PDFDocument.load(bytes);
    const pages = doc.getPageCount();
    if (pages > MAX_PAGES) return { error: `That PDF has ${pages} pages. A fresher resume should be 1 or 2 pages; choose a file of ${MAX_PAGES} pages or fewer.` };
    return { name: a.name || "Resume.pdf", bytes, pages };
  } catch {
    return { error: "That file could not be read as a PDF. A password-protected PDF will not work." };
  }
}

async function embed(doc: PDFDocument, dataUri: string) {
  // The photo picker hands back JPEG in most cases; PNG is tried when that fails.
  try {
    return await doc.embedJpg(dataUri);
  } catch {
    return await doc.embedPng(dataUri);
  }
}

/** The student's own PDF, then a page with the photo ID copy, then a page with two passport photos. */
export async function mergePack(own: OwnPdf, idUri: string | null, photoUri: string | null): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await lib();
  const doc = await PDFDocument.load(own.bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const grey = rgb(0.35, 0.4, 0.47);
  if (idUri) {
    const img = await embed(doc, idUri);
    const page = doc.addPage(A4);
    const scale = Math.min((A4[0] - 96) / img.width, 380 / img.height, 1);
    const w = img.width * scale;
    const h = img.height * scale;
    page.drawText("Photo ID copy", { x: 48, y: A4[1] - 60, size: 12, font, color: grey });
    page.drawImage(img, { x: (A4[0] - w) / 2, y: A4[1] - 84 - h, width: w, height: h });
  }
  if (photoUri) {
    const img = await embed(doc, photoUri);
    const page = doc.addPage(A4);
    // Passport size: 35 x 45 mm, two copies side by side with room to cut.
    const w = 35 * MM;
    const h = 45 * MM;
    page.drawText("Passport photos (35 x 45 mm): cut along the edges", { x: 48, y: A4[1] - 60, size: 12, font, color: grey });
    for (const i of [0, 1]) page.drawImage(img, { x: 48 + i * (w + 28), y: A4[1] - 84 - h, width: w, height: h });
  }
  return doc.save();
}

/** Hands the finished PDF to the share sheet (a download in a browser). */
export async function sharePdfBytes(bytes: Uint8Array, fileName: string) {
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return;
  }
  const { File, Paths } = await import("expo-file-system");
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", dialogTitle: "Gate Print Pack", UTI: "com.adobe.pdf" });
}
