// Copia el lector de PDF a public/pdf para usarlo en el navegador con la misma version instalada.
import { cpSync, mkdirSync, rmSync } from "node:fs";
const from = new URL("../node_modules/pdfjs-dist/", import.meta.url), to = new URL("../public/pdf/", import.meta.url);
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const f of ["pdf.min.mjs", "pdf.renderer.min.mjs", "pdf.worker.min.mjs"]) cpSync(new URL("legacy/build/" + f, from), new URL(f, to));
for (const d of ["wasm", "standard_fonts", "cmaps"]) cpSync(new URL(d + "/", from), new URL(d + "/", to), { recursive: true });
