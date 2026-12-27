/**
 * PG notice-board poster: one A4 page with the user's referral QR code. Built in the
 * browser (pdf-lib + qrcode, both loaded only when asked for); nothing is uploaded.
 * The built-in PDF fonts cover Latin text only, so the copy avoids the rupee sign.
 */

export const POSTER_FILE_NAME = "valky-pg-notice-board-poster.pdf";

export const POSTER_POINTS = ["Today's verified walk-ins near you", "Metro / Auto fare saver for interview day", "Free AI resume check and mock interview"];

export async function buildPoster(url: string, code: string | null): Promise<Uint8Array> {
  const [{ PDFDocument, StandardFonts, rgb }, QRCode] = await Promise.all([import("pdf-lib"), import("qrcode")]);
  const doc = await PDFDocument.create();
  doc.setTitle("Valky: walk-in interviews near you");
  doc.setCreator("Valky");
  const W = 595.28;
  const H = 841.89;
  const page = doc.addPage([W, H]);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const royal = rgb(0x1d / 255, 0x4e / 255, 0xd8 / 255);
  const ink = rgb(0x0f / 255, 0x17 / 255, 0x2a / 255);
  const slate = rgb(0.39, 0.45, 0.55);
  const white = rgb(1, 1, 1);
  const centre = (text: string, y: number, size: number, font = regular, color = ink) =>
    page.drawText(text, { x: (W - font.widthOfTextAtSize(text, size)) / 2, y, size, font, color });

  // Header: the Valky logo (mark, name and tagline in one picture). Falls back to a text band offline.
  const logo = await fetch("/valky-logo.png")
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => (b ? doc.embedPng(b) : null))
    .catch(() => null);
  if (logo) {
    const side = 178;
    page.drawImage(logo, { x: (W - side) / 2, y: H - side - 6, width: side, height: side });
    page.drawRectangle({ x: 60, y: H - 190, width: W - 120, height: 2, color: royal });
  } else {
    page.drawRectangle({ x: 0, y: H - 150, width: W, height: 150, color: royal });
    centre("Valky", H - 85, 54, bold, white);
    centre("Walk  \u2022  Verify  \u2022  Print  \u2022  Travel", H - 120, 16, regular, white);
  }

  centre("Stop checking 10 WhatsApp groups!", H - 232, 28, bold);
  centre("Walk-in interviews for freshers, in one place.", H - 260, 15, regular, slate);

  let y = H - 304;
  for (const point of POSTER_POINTS) {
    const size = 17;
    const width = regular.widthOfTextAtSize(point, size) + 26;
    const x = (W - width) / 2;
    page.drawCircle({ x: x + 6, y: y + 6, size: 5, color: royal });
    page.drawText(point, { x: x + 26, y, size, font: regular, color: ink });
    y -= 32;
  }

  // QR code, drawn as vector squares so it prints sharp at any size.
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const quiet = 4;
  const box = 250;
  const cell = box / (n + quiet * 2);
  const left = (W - box) / 2;
  const bottom = 150;
  page.drawRectangle({ x: left - 10, y: bottom - 10, width: box + 20, height: box + 20, color: white, borderColor: royal, borderWidth: 2 });
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.modules.get(r, c)) continue;
      page.drawRectangle({ x: left + (c + quiet) * cell, y: bottom + box - (r + quiet + 1) * cell, width: cell + 0.2, height: cell + 0.2, color: ink });
    }
  }
  centre("Scan with your phone camera", bottom + box + 24, 16, bold, royal);
  centre(url.replace(/^https?:\/\//, ""), bottom - 34, 12, regular, slate);

  centre("Free to use. Never pay anyone to attend a walk-in.", 70, 13, bold);
  centre(code ? `Shared by a Valky user  \u2022  code ${code}` : "Shared by a Valky user", 48, 10, regular, slate);

  return doc.save();
}
