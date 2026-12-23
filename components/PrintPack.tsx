"use client";

import { useEffect, useRef, useState } from "react";
import { PACK_FILE_NAME, PACK_MAX_BYTES, PACK_MAX_FILES, PackError, buildPack, formatBytes, isImage, isPdf, type PackItem } from "@/lib/printpack";
import { Icon } from "./icons";
import { btnGhost, btnPrimary } from "./ui";

type Picked = { id: string; file: File; kind: "pdf" | "image" };
type Result = { url: string; file: File; pages: number };

/** Long edge, in pixels, that phone photos are reduced to: sharp on A4, small enough to send. */
const MAX_EDGE = 2000;

/** Turns any image the browser can open into an upright JPEG on a white background. */
async function toJpeg(file: File): Promise<Extract<PackItem, { kind: "image" }>> {
  let source: ImageBitmap | HTMLImageElement;
  let url: string | null = null;
  try {
    source = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      throw new PackError(`“${file.name}” is not an image this browser can open. Use a JPG or PNG.`);
    }
    source = img;
  }
  const sw = "naturalWidth" in source ? source.naturalWidth : source.width;
  const sh = "naturalHeight" in source ? source.naturalHeight : source.height;
  const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PackError("This browser could not prepare the image.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  if ("close" in source) source.close();
  if (url) URL.revokeObjectURL(url);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new PackError(`“${file.name}” could not be prepared for print.`);
  return { kind: "image", name: file.name, bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
}

/**
 * Gate Print Pack: resume PDF + ID / photo images merged into one print-ready PDF.
 * The files are read and merged in this browser tab; nothing is uploaded or stored.
 */
export function PrintPack({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [picked, setPicked] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const resumeInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  // Closed until asked for, so the resume editor stays near the top. A link to #print-pack opens it.
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    if (window.location.hash === "#print-pack") setOpen(true);
  }, []);

  // The finished PDF lives in memory only; release it when it is replaced or the screen closes.
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  const hasResume = picked.some((p) => p.kind === "pdf");

  const add = (files: FileList | null, want: "pdf" | "image") => {
    if (!files?.length) return;
    setError(null);
    setResult(null);
    const problems: string[] = [];
    const fresh: Picked[] = [];
    for (const file of Array.from(files)) {
      const ok = want === "pdf" ? isPdf(file) : isImage(file);
      if (!ok) problems.push(`“${file.name}” is not ${want === "pdf" ? "a PDF" : "an image"}.`);
      else if (file.size > PACK_MAX_BYTES) problems.push(`“${file.name}” is larger than ${formatBytes(PACK_MAX_BYTES)}.`);
      else fresh.push({ id: `f${++seq.current}`, file, kind: want });
    }
    setPicked((list) => {
      // One resume: a newly chosen PDF replaces the earlier one and stays first.
      const kept = want === "pdf" && fresh.length ? list.filter((p) => p.kind !== "pdf") : list;
      const next = want === "pdf" ? [...fresh.slice(-1), ...kept] : [...kept, ...fresh];
      if (next.length > PACK_MAX_FILES) problems.push(`Only the first ${PACK_MAX_FILES} files are kept.`);
      return next.slice(0, PACK_MAX_FILES);
    });
    if (problems.length) setError(problems.join(" "));
  };

  const build = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const items: PackItem[] = [];
      for (const p of picked) {
        items.push(p.kind === "pdf" ? { kind: "pdf", name: p.file.name, bytes: new Uint8Array(await p.file.arrayBuffer()) } : await toJpeg(p.file));
      }
      const { bytes, pages } = await buildPack(items);
      const file = new File([bytes as BlobPart], PACK_FILE_NAME, { type: "application/pdf" });
      const url = URL.createObjectURL(file);
      setResult({ url, file, pages });
      const a = document.createElement("a");
      a.href = url;
      a.download = PACK_FILE_NAME;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setError(err instanceof PackError ? err.message : "Could not build the pack on this device. Try fewer or smaller files.");
    } finally {
      setBusy(false);
    }
  };

  const canShare = result !== null && typeof navigator !== "undefined" && "canShare" in navigator && navigator.canShare({ files: [result.file] });
  const share = async () => {
    if (!result) return;
    try {
      await navigator.share({ files: [result.file], title: "Gate Print Pack" });
    } catch {
      // Share sheet closed: the PDF is still in Downloads.
    }
  };

  return (
    <section id="print-pack" aria-labelledby="pack-heading" className="glass mb-4 scroll-mt-4 rounded-xl p-4 print:hidden">
      <h2 id="pack-heading">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-11 w-full items-center gap-3 text-left">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-royal/10 text-royal">
            <Icon name="file" />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Gate Print Pack</span>
            <span className="block text-xs font-normal text-slate-500">Resume + ID + photo merged into one print-ready PDF.</span>
          </span>
          <Icon name="chevron" className={`size-5 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      {open && (
        <>
      <p className="mt-3 text-sm text-slate-600">
        Pick the files from this device and get one PDF to hand to a print shop. It is made on this device: your files are never uploaded.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => resumeInput.current?.click()} className={btnGhost}>
          <Icon name="file" className="size-4" />
          {hasResume ? "Change resume PDF" : "Choose resume PDF"}
        </button>
        <button type="button" onClick={() => imageInput.current?.click()} className={btnGhost}>
          <Icon name="plus" className="size-4" />
          Add ID / photo images
        </button>
      </div>
      <input
        ref={resumeInput}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="Resume PDF"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          add(e.target.files, "pdf");
          e.target.value = "";
        }}
      />
      <input
        ref={imageInput}
        type="file"
        accept="image/*"
        multiple
        aria-label="ID and photo images"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          add(e.target.files, "image");
          e.target.value = "";
        }}
      />
      {!hasResume && (
        <p className="mt-2 text-xs text-slate-500">
          No resume PDF yet? Tap Print above and choose &ldquo;Save as PDF&rdquo;, then pick that file here.
        </p>
      )}

      {picked.length > 0 && (
        <ol aria-label="Pages in the pack" className="mt-3 grid gap-1.5">
          {picked.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-slate-50 py-1.5 pl-3 pr-1.5">
              <span className="w-5 shrink-0 text-xs font-semibold text-slate-400">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{p.file.name}</span>
                <span className="block text-xs text-slate-500">
                  {p.kind === "pdf" ? "Resume" : "Image, one page"} · {formatBytes(p.file.size)}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${p.file.name}`}
                onClick={() => {
                  setPicked((list) => list.filter((x) => x.id !== p.id));
                  setResult(null);
                }}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
              >
                <Icon name="x" className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      )}

      <button type="button" onClick={build} disabled={busy || picked.length === 0} className={`${btnPrimary} mt-3 w-full disabled:opacity-50`}>
        <Icon name="printer" className="size-4" />
        {busy ? "Merging…" : "Create Print Pack PDF"}
      </button>

      {error && (
        <p role="alert" className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {error}
        </p>
      )}
      {result && (
        <div role="status" className="mt-2 rounded-2xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
          <p>
            <strong className="font-semibold">Pack ready:</strong> {result.pages} {result.pages === 1 ? "page" : "pages"} · {formatBytes(result.file.size)}. Saved to
            your downloads as {PACK_FILE_NAME}.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <a href={result.url} download={PACK_FILE_NAME} className="inline-flex min-h-9 items-center font-semibold underline">
              Download again
            </a>
            {canShare && (
              <button type="button" onClick={share} className="inline-flex min-h-9 items-center font-semibold underline">
                Send to print shop
              </button>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
}
