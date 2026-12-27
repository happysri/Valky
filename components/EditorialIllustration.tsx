"use client";

import { useEffect, useState } from "react";
import { AutoArt, BikeArt, GradArt, HighFiveArt, PasteArt, PrinterArt, StudentArt, TrainArt } from "./art";

export type IllustrationName = "paste-drive-hero" | "refer-friends-hero" | "print-pack-hero" | "schedule-hero" | "ready-graduate" | "metro-icon" | "auto-bike-icon";

/** The drawn stand-in for each slot, with the box it is drawn in. Used only while a PNG is missing. */
const FALLBACK: Record<IllustrationName, { w: number; h: number; draw: (w: number, h: number, focus?: "left" | "right") => React.ReactNode }> = {
  "paste-drive-hero": { w: 284, h: 130, draw: (w, h) => <PasteArt width={w} height={h} /> },
  "refer-friends-hero": { w: 300, h: 130, draw: (w, h) => <HighFiveArt width={w} height={h} /> },
  "print-pack-hero": { w: 130, h: 100, draw: (w, h) => <PrinterArt width={w} height={h} /> },
  "schedule-hero": { w: 96, h: 110, draw: (w, h) => <StudentArt width={w} height={h} /> },
  "ready-graduate": { w: 76, h: 86, draw: (w, h) => <GradArt width={w} height={h} /> },
  "metro-icon": { w: 50, h: 50, draw: (w) => <TrainArt size={w} /> },
  "auto-bike-icon": { w: 50, h: 50, draw: (w, _h, focus) => (focus === "right" ? <BikeArt size={w} /> : <AutoArt size={w} />) },
};

/** Whether /illustrations/[name].png exists, asked once per name per visit. */
const probed = new Map<string, Promise<boolean>>();
const hasPng = (name: string) => {
  let p = probed.get(name);
  if (!p) {
    p = new Promise<boolean>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth > 0);
      img.onerror = () => resolve(false);
      img.src = `/illustrations/${name}.png`;
    });
    probed.set(name, p);
  }
  return p;
};

/**
 * An illustration slot: /illustrations/[name].png from public/illustrations/. `fill` stretches it across
 * its card; `focus` shows one side of a picture that holds two things (the auto on the left, the bike on
 * the right). Decorative: hidden from screen readers.
 */
export function EditorialIllustration({ name, width, className = "", fill = false, focus }: { name: IllustrationName; width?: number; className?: string; fill?: boolean; focus?: "left" | "right" }) {
  const f = FALLBACK[name];
  const w = width ?? f.w;
  const h = Math.round((w * f.h) / f.w);
  const [png, setPng] = useState(true);
  useEffect(() => {
    let alive = true;
    void hasPng(name).then((ok) => alive && setPng(ok));
    return () => {
      alive = false;
    };
  }, [name]);
  const src = `/illustrations/${name}.png`;
  const box = fill ? { width: "100%", aspectRatio: `${f.w} / ${f.h}` } : { width: w, height: h };
  return (
    <span aria-hidden="true" data-illustration={name} data-source={png ? "png" : "svg"} className={`${fill ? "flex" : "inline-flex"} shrink-0 items-end justify-center ${className}`} style={box}>
      {!png ? (
        f.draw(w, h, focus)
      ) : focus ? (
        <span className="block size-full bg-no-repeat" style={{ backgroundImage: `url(${src})`, backgroundSize: focus === "right" ? "auto 150%" : "auto 100%", backgroundPosition: focus === "right" ? "right 70%" : "left center" }} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className={`size-full ${fill ? "object-cover" : "rounded-xl object-contain"}`} />
      )}
    </span>
  );
}
