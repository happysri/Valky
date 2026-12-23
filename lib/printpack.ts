/**
 * Gate Print Pack: merges a resume PDF and ID / photo images into one A4 PDF.
 * Everything happens in the browser's memory. No file is sent anywhere, and the
 * PDF library itself is only downloaded when the pack is built.
 */

export const PACK_MAX_FILES = 8;
export const PACK_MAX_BYTES = 15 * 1024 * 1024;
export const PACK_FILE_NAME = "valky-gate-print-pack.pdf";

export type PackItem =
  | { kind: "pdf"; name: string; bytes: Uint8Array }
  /** A JPEG, already turned upright and sized for print. */
  | { kind: "image"; name: string; bytes: Uint8Array; width: number; height: number };

export class PackError extends Error {}

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 36;
/** Images are printed at this density at most, so a small passport photo is not blown up to a full page. */
const PRINT_DPI = 150;

export const isPdf = (f: { type: string; name: string }) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
export const isImage = (f: { type: string; name: string }) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name);

export async function buildPack(items: PackItem[]): Promise<{ bytes: Uint8Array; pages: number }> {
  if (items.length === 0) throw new PackError("Choose at least one file.");
  const { PDFDocument } = await import("pdf-lib");
  const out = await PDFDocument.create();
  out.setTitle("Gate Print Pack");
  out.setCreator("Valky");

  for (const item of items) {
    if (item.kind === "pdf") {
      let src;
      try {
        src = await PDFDocument.load(item.bytes);
      } catch {
        throw new PackError(`“${item.name}” could not be read. If it has a password, save a copy without one and try again.`);
      }
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach((p) => out.addPage(p));
      continue;
    }
    const image = await out.embedJpg(item.bytes);
    const page = out.addPage(A4);
    const maxW = A4[0] - MARGIN * 2;
    const maxH = A4[1] - MARGIN * 2;
    const natural = 72 / PRINT_DPI;
    const scale = Math.min(maxW / item.width, maxH / item.height, natural);
    const w = item.width * scale;
    const h = item.height * scale;
    page.drawImage(image, { x: (A4[0] - w) / 2, y: (A4[1] - h) / 2, width: w, height: h });
  }

  const bytes = await out.save();
  return { bytes, pages: out.getPageCount() };
}

export function formatBytes(n: number) {
  return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
