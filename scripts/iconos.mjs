// Dibuja los iconos PNG del telefono a partir del logo. Se corre a mano cuando cambia: node scripts/iconos.mjs
// Usa playwright, que no es dependencia de la app.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(process.env.PW || import.meta.url)("playwright");
const svg = (r, k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#3A3C44"/><stop offset=".55" stop-color="#212228"/><stop offset="1" stop-color="#0F1013"/></linearGradient></defs><rect width="100" height="100" rx="${r}" fill="url(#g)"/><g transform="translate(50 50) scale(${k}) translate(-50 -50)"><rect x="19" y="14" width="20" height="72" rx="10" fill="#fff"/><rect x="-26" y="-10" width="52" height="20" rx="10" transform="translate(61 36) rotate(-45)" fill="#85CED1" fill-opacity=".86" stroke="#fff" stroke-opacity=".7"/><rect x="-26" y="-10" width="52" height="20" rx="10" transform="translate(61 64) rotate(45)" fill="#FF8A4C" fill-opacity=".92" stroke="#fff" stroke-opacity=".7"/></g></svg>`;
writeFileSync("app/icon.svg", svg(23, 0.9));
const b = await chromium.launch(), p = await b.newPage();
for (const [file, n, k] of [["app/apple-icon.png", 180, 0.86], ["public/icono-192.png", 192, 0.78], ["public/icono-512.png", 512, 0.78]]) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(`<body style="margin:0">${svg(0, k).replace("<svg", `<svg width="${n}" height="${n}" style="display:block"`)}`);
  await p.screenshot({ path: file });
}
await b.close();
