// The PDF reader runs in a web worker that the browser loads as a plain file, so it is
// copied into public/ and must match the installed pdfjs-dist version exactly.
import { copyFileSync, existsSync } from "node:fs";

const from = "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs";
if (existsSync(from)) copyFileSync(from, "public/pdf.worker.min.mjs");
