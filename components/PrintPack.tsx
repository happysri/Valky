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
import { useDrivePick } from "./DrivePicker";
import { Icon, type IconName } from "./icons";
import { DataNote, btnPrimary } from "./ui";

type SlotKey = "resume" | "id" | "photo";
/** The three pages of the pack, in print order, named the way they are listed on the card. */
const SLOTS: { key: SlotKey; name: string; what: string; want: "pdf" | "image"; icon: IconName }[] = [
  { key: "resume", name: "Resume.pdf", what: "Your resume", want: "pdf", icon: "file" },
  { key: "id", name: "Aadhaar_ID.jpg", what: "Photo of your Aadhaar or other photo ID", want: "image", icon: "user" },
  { key: "photo", name: "Passport_Photo.jpg", what: "Passport-size photo", want: "image", icon: "user" },
];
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

  return (
    <div className="grid gap-4 print:hidden">
      <section id="print-pack" data-testid="print-pack" aria-labelledby="pack-heading" className="card scroll-mt-4 rounded-3xl p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-tint text-royal">
            <Icon name="printer" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="pack-heading" className="text-base font-extrabold">
              1-Click Gate Print Pack
            </h2>
            <p className="text-[13px] text-slate-600">Three files become one print-ready PDF.</p>
            <DataNote where="device" className="mt-1.5">Your resume, ID and photo are merged inside this browser. They are never uploaded, and no AI reads them.</DataNote>
          </div>
        </div>

        <ol aria-label="Files in the pack" className="mt-4 grid gap-2">
          {SLOTS.map((slot, i) => {
            const file = files[slot.key];
            const auto = slot.key === "resume" && !file && ownResume;
            const on = Boolean(file) || auto;
            return (
              <li key={slot.key} data-testid="pack-slot" data-filled={on} className={`flex items-center gap-3 rounded-2xl border p-3 ${on ? "border-emerald-200 bg-emerald-50" : "border-line bg-white"}`}>
                <span className={`num flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${on ? "bg-verified text-white" : "bg-tint text-royal"}`}>{on ? <Icon name="check" className="size-4" /> : i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="break-all text-sm font-bold text-ink">{slot.name}</p>
                  <p className="break-words text-xs text-slate-600">{file ? `${file.name} · ${formatBytes(file.size)}` : auto ? "From your Valky resume (Classic)" : slot.what}</p>
                </div>
                {file && (
                  <button type="button" aria-label={`Remove ${slot.name}`} onClick={() => clear(slot.key)} className="flex size-10 shrink-0 items-center justify-center rounded-full text-slate-600 hover:text-red-600">
                    <Icon name="x" className="size-4" />
                  </button>
                )}
                <button type="button" onClick={() => inputs.current[slot.key]?.click()} className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-line bg-white px-3.5 text-[13px] font-semibold text-royal">
                  {on ? "Change" : "Choose"}
                </button>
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

        <button type="button" onClick={build} disabled={busy || count === 0} data-testid="pack-build" className={`${btnPrimary} mt-4 min-h-12 w-full text-[15px]`}>
          {busy ? "Merging…" : "Generate Print Pack PDF →"}
        </button>

        {error && (
          <p role="alert" className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {error}
          </p>
        )}
        {result && (
          <div role="status" className="mt-3 rounded-2xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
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
    <section data-testid="print-shop" aria-labelledby="shop-heading" className="card rounded-3xl p-4">
      <h2 id="shop-heading" className="text-base font-extrabold">
        Nearest ₹{PRINT_MAX_RATE}/Page Print Shop
      </h2>
      {nearest ? (
        <a href={mapsPlaceUrl(nearest.place)} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-mist p-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
            <Icon name="pin" className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 break-words text-sm font-bold text-ink">{nearest.place.name}</span>
            <span className="block break-words text-xs text-slate-600">
              <span translate="no">{nearest.place.detail} · {nearest.place.hours}</span>
            </span>
          </span>
          <span className="num shrink-0 text-right">
            <span className="block rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-sm font-bold text-verified-ink">₹{nearest.place.price}/page</span>
            <span className="mt-1 block text-xs text-slate-600">≈ {formatKm(nearest.km)}</span>
          </span>
        </a>
      ) : (
        <p className="mt-2 text-sm text-slate-600">No print shop is listed near you yet.</p>
      )}
      <p className="mt-2 text-xs text-slate-600">{nearest && from ? `Distance from ${from}. ` : ""}Check opening hours before you rely on a shop.</p>
      <Link href="/nearby" className="mt-1 inline-flex min-h-10 items-center text-[13px] font-semibold text-royal">
        See all print shops and budget food →
      </Link>
    </section>
  );
}
