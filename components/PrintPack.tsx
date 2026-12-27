"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { areaPoint } from "@/lib/areas";
import { formatKm, mapsPlaceUrl, roadKm } from "@/lib/geo";
import { KEYS, useHydrated, useStored } from "@/lib/hooks";
import { PRINT_MAX_RATE, cityPlaces } from "@/lib/places";
import { PACK_FILE_NAME, PACK_MAX_BYTES, PackError, buildPack, formatBytes, isImage, isPdf, type PackItem } from "@/lib/printpack";
import { resumeReady } from "@/lib/referral";
import { buildResumePdf } from "@/lib/resumepdf";
import { EMPTY_RESUME } from "@/lib/review";
import type { Resume } from "@/lib/types";
import { DocThumb } from "./art";
import { useDrivePick } from "./DrivePicker";
import { EditorialIllustration } from "./EditorialIllustration";
import { Icon, type IconName } from "./icons";
import { DataNote, btnPrimary } from "./ui";

type SlotKey = "resume" | "id" | "photo";
/** The three pages of the pack, in print order, named the way they are listed on the card. */
const SLOTS: { key: SlotKey; name: string; what: string; want: "pdf" | "image"; icon: IconName }[] = [
  { key: "resume", name: "Resume_ATS.pdf", what: "Resume", want: "pdf", icon: "file" },
  { key: "id", name: "Photo_ID_Card.jpg", what: "Photo ID", want: "image", icon: "user" },
  { key: "photo", name: "Passport_Photo.jpg", what: "2x Passport Photo", want: "image", icon: "user" },
];
/** Thumbnail colours, as on the card: resume on blue, ID on yellow, photo on orange. */
const TONE: Record<SlotKey, string> = { resume: "#3b5bdb", id: "#f6b93b", photo: "#f08a24" };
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
 * 1-Click Gate Print Pack: resume + photo ID + passport photo merged into one print-ready PDF.
 * The files are read and merged in this browser tab with pdf-lib; nothing is uploaded or stored.
 */
export function PrintPack() {
  const hydrated = useHydrated();
  const [stored] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const resume = useMemo(() => ({ ...EMPTY_RESUME, ...stored }), [stored]);
  // A resume built in the Studio fills the first slot by itself, in the free Classic theme.
  const ownResume = hydrated && resumeReady(resume);
  const [files, setFiles] = useState<Partial<Record<SlotKey, File>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const inputs = useRef<Partial<Record<SlotKey, HTMLInputElement | null>>>({});

  // The finished PDF lives in memory only; release it when it is replaced or the screen closes.
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  const choose = (key: SlotKey, want: "pdf" | "image", file: File | undefined) => {
    if (!file) return;
    setError(null);
    setResult(null);
    if (!(want === "pdf" ? isPdf(file) : isImage(file))) return setError(`“${file.name}” is not ${want === "pdf" ? "a PDF" : "an image"}.`);
    if (file.size > PACK_MAX_BYTES) return setError(`“${file.name}” is larger than ${formatBytes(PACK_MAX_BYTES)}.`);
    setFiles((f) => ({ ...f, [key]: file }));
  };
  const clear = (key: SlotKey) => {
    setFiles((f) => ({ ...f, [key]: undefined }));
    setResult(null);
  };

  const filled = (key: SlotKey) => Boolean(files[key]) || (key === "resume" && ownResume);
  const count = SLOTS.filter((s) => filled(s.key)).length;

  const build = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const items: PackItem[] = [];
      if (files.resume) items.push({ kind: "pdf", name: files.resume.name, bytes: new Uint8Array(await files.resume.arrayBuffer()) });
      else if (ownResume) items.push({ kind: "pdf", name: "Resume.pdf", bytes: (await buildResumePdf(resume, "classic")).bytes });
      if (files.id) items.push(await toJpeg(files.id));
      if (files.photo) items.push(await toJpeg(files.photo));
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
      setError(err instanceof PackError ? err.message : "Could not build the pack on this device. Try smaller files.");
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

  const first = (resume.name.trim().split(/\s+/)[0] ?? "").replace(/[^A-Za-z0-9]/g, "");
  const label = (slot: (typeof SLOTS)[number]) => (slot.key === "resume" && first ? `${first}_${slot.name}` : slot.name);

  return (
    <div className="grid gap-4 print:hidden">
      <section data-testid="pack-banner" className="flex items-center gap-2 overflow-hidden rounded-2xl border border-amber-200/70 bg-linear-to-br from-[#fef3c7] to-[#fde3bd] py-3 pl-4 pr-2 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        <div className="min-w-0 flex-1">
          <h2 id="pack-heading" className="max-w-[9.5rem] text-[21px] font-extrabold leading-tight tracking-tight">
            1-Click Gate Print Pack
          </h2>
          <p className="mt-1 text-[13px] text-slate-700">Merged Resume + ID + Photo</p>
        </div>
        <EditorialIllustration name="print-pack-hero" width={124} />
      </section>

      <section id="print-pack" data-testid="print-pack" aria-labelledby="pack-heading" className="card scroll-mt-4 rounded-2xl border-dashed border-slate-300 p-4">
        <div className="flex items-center gap-3">
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${count > 0 ? "border-emerald-200 bg-emerald-50 text-verified" : "border-line bg-mist text-slate-500"}`}>
            <Icon name="check" className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="num text-[15px] font-bold leading-tight text-ink" data-testid="pack-count">
              {`Merged Print-Ready PDF (${result ? result.pages : count} ${(result ? result.pages : count) === 1 ? "Page" : "Pages"})`}
            </p>
            <p className="num text-xs text-slate-600">{result ? formatBytes(result.file.size) : "Three files become one print-ready PDF."}</p>
          </div>
        </div>

        <ol aria-label="Files in the pack" className="mt-3 grid grid-cols-3 gap-2.5">
          {SLOTS.map((slot, i) => {
            const file = files[slot.key];
            const auto = slot.key === "resume" && !file && ownResume;
            const on = Boolean(file) || auto;
            return (
              <li key={slot.key} data-testid="pack-slot" data-filled={on} className="relative min-w-0">
                <button type="button" aria-label={`${slot.what}: ${on ? "change file" : "choose file"}`} onClick={() => inputs.current[slot.key]?.click()} className="block w-full text-left">
                  <span className={`relative block overflow-hidden rounded-xl [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${on ? "" : "opacity-90"}`}>
                    <DocThumb kind={slot.key} tone={TONE[slot.key]} size={200} />
                    {on && (
                      <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-verified text-white ring-2 ring-white">
                        <Icon name="check" className="size-3" />
                      </span>
                    )}
                  </span>
                  <span translate="no" className="mt-1.5 block break-all text-[12px] font-semibold leading-tight text-ink">
                    {i + 1}. {file ? file.name : label(slot)}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-tight text-slate-600">{file ? formatBytes(file.size) : on ? slot.what : `${slot.what} · tap to add`}</span>
                </button>
                {file && (
                  <button type="button" aria-label={`Remove ${slot.what}`} onClick={() => clear(slot.key)} className="absolute left-1 top-1 flex size-7 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow">
                    <Icon name="x" className="size-3.5" />
                  </button>
                )}
                <input
                  ref={(el) => void (inputs.current[slot.key] = el)}
                  type="file"
                  accept={slot.want === "pdf" ? "application/pdf,.pdf" : "image/*"}
                  aria-label={slot.name}
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(e) => {
                    choose(slot.key, slot.want, e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </li>
            );
          })}
        </ol>
        {!filled("resume") && <p className="mt-2 text-xs text-slate-600">No resume PDF yet? Fill in the Edit tab and Valky adds it here for you.</p>}

        <button type="button" onClick={build} disabled={busy || count === 0} data-testid="pack-build" className={`${btnPrimary} mt-4 w-full`}>
          {busy ? "Merging…" : "Generate Print Pack PDF →"}
        </button>

        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {error}
          </p>
        )}
        {result && (
          <div role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
            <p className="num">
              <strong className="font-semibold">Pack ready:</strong> {result.pages} {result.pages === 1 ? "page" : "pages"} · {formatBytes(result.file.size)}. Saved to your downloads as {PACK_FILE_NAME}.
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
        <DataNote where="device" className="mt-3">Your resume, ID and photo are merged inside this browser. They are never uploaded, and no AI reads them.</DataNote>
      </section>

      <PrintShopCard />
    </div>
  );
}

/** The closest listed shop that prints at ₹2 a page or less, measured from the next drive or from home. */
function PrintShopCard() {
  const hydrated = useHydrated();
  const pick = useDrivePick();
  const [home] = useStored<string>(KEYS.home, "");
  const centre = pick.planned[0] ?? areaPoint(home) ?? pick.walkin;
  const from = pick.planned[0] ? pick.planned[0].company : areaPoint(home) ? home : pick.walkin?.company;
  const nearest = useMemo(() => {
    if (!hydrated || !centre) return null;
    return (
      cityPlaces()
        .filter((p) => p.kind === "print" && p.price <= PRINT_MAX_RATE)
        .map((p) => ({ place: p, km: roadKm(centre, p) }))
        .sort((a, b) => a.km - b.km)[0] ?? null
    );
  }, [hydrated, centre]);

  return (
    <section data-testid="print-shop" aria-labelledby="shop-heading">
      <h2 id="shop-heading" className="num mb-2 text-base font-bold tracking-tight">
        Nearest ₹{PRINT_MAX_RATE}/Page Print Shop
      </h2>
      <div className="card rounded-2xl p-4">
        {nearest ? (
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-mist text-slate-700">
              <Icon name="pin" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="num break-words text-sm font-bold leading-snug text-ink">
                <span translate="no">{nearest.place.name}</span>
                {` • ${formatKm(nearest.km)} away • ₹${nearest.place.price}/pg`}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <span translate="no" className="num rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-verified-ink">
                  {nearest.place.hours}
                </span>
                <a href={mapsPlaceUrl(nearest.place)} target="_blank" rel="noopener noreferrer" data-testid="shop-navigate" className="inline-flex min-h-9 items-center gap-1.5 text-sm font-bold text-royal">
                  <Icon name="navigate" className="size-4" />
                  Navigate
                </a>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600">No print shop is listed near you yet.</p>
        )}
        <p className="mt-2 text-xs text-slate-600">{nearest && from ? `Distance from ${from}. ` : ""}Check opening hours before you rely on a shop.</p>
        <Link href="/nearby" className="mt-1 inline-flex min-h-10 items-center text-[13px] font-semibold text-royal">
          See all print shops and budget food →
        </Link>
      </div>
    </section>
  );
}
