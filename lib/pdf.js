// Abre en el dispositivo los PDF que no se pueden enviar tal cual (con contrasena, protegidos,
// muy pesados o con datos antes del encabezado) y los convierte en imagenes. La contrasena nunca sale del navegador.
import { MAX_BYTES } from "./documents";

let lib = null;
const load = () => (lib ||= import(/* turbopackIgnore: true */ /* webpackIgnore: true */ "/pdf/pdf.min.mjs").then((m) => { m.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs"; return m; }).catch((e) => { lib = null; throw e; }));

// { locked, wrong } si falta la contrasena, { files } con el original o { files, total } con imagenes.
export async function openPdf(file, password, room = 8) {
  const m = await load();
  const task = m.getDocument({ data: new Uint8Array(await file.arrayBuffer()), password, useWasm: false, wasmUrl: "/pdf/wasm/", standardFontDataUrl: "/pdf/standard_fonts/", cMapUrl: "/pdf/cmaps/", cMapPacked: true });
  try {
    const pdf = await task.promise;
    const { info } = await pdf.getMetadata();
    const clean = (await file.slice(0, 5).text()) === "%PDF-";
    if (clean && password === undefined && !info.EncryptFilterName && file.size <= MAX_BYTES) return { files: [file] };
    const files = [], n = Math.min(pdf.numPages, room), budget = (MAX_BYTES * 0.95) / room;
    for (let i = 1; i <= n; i++) {
      const page = await pdf.getPage(i), one = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1800 / Math.max(one.width, one.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      let blob;
      for (const q of [0.85, 0.7, 0.5]) { blob = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", q)); if (blob && blob.size <= budget) break; }
      if (!blob) throw new Error("imagen");
      files.push(new File([blob], `Página ${i}`, { type: "image/jpeg" }));
      canvas.width = canvas.height = 0;
    }
    return { files, total: pdf.numPages };
  } catch (e) {
    if (e?.name === "PasswordException") return { locked: true, wrong: password !== undefined };
    throw e;
  } finally { task.destroy(); }
}
