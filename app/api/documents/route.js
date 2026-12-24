// Lee un estado de cuenta con IA. El archivo solo pasa por memoria: no se guarda
// ni se escribe en registros. Los errores se registran sin contenido.
import { PDFDocument } from "pdf-lib";
import { KINDS } from "../../../lib/ui";
import { MAX_BYTES, MAX_FILES, MAX_PAGES, clean, promptFor, schemaFor } from "../../../lib/documents";
import { BETA, DOC_TRIES, blockedText, docsAllowed } from "../../../lib/plan";

export const maxDuration = 120;
const KEY = process.env.ANTHROPIC_API_KEY;
const API = process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com";
const DB = process.env.NEXT_PUBLIC_SUPABASE_URL, PUB = process.env.NEXT_PUBLIC_SUPABASE_KEY;
const MODELS = ["claude-haiku-5-5", "claude-sonnet-5-6"]; // el segundo solo si el primero no lee bien
const send = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const SAY = {
  locked: "Este PDF tiene contraseña. Sube fotos o capturas de pantalla.",
  unreadable: "No pudimos leer los montos. Sube una foto más clara, con toda la página y buena luz.",
  wrong: "Este documento no parece ser del tipo que elegiste. Revisa que sea el correcto.",
  busy: "La lectura no está disponible en este momento. Intenta en unos minutos.",
};

export async function GET() { return send({ on: !!KEY }); }

async function toBlock(file) {
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString() === "%PDF-") {
    let pdf;
    try { pdf = await PDFDocument.load(bytes); } catch (e) { throw Object.assign(new Error("pdf"), { say: /encrypt/i.test(e.message) ? SAY.locked : SAY.unreadable }); }
    let data = bytes, cut = false;
    if (pdf.getPageCount() > MAX_PAGES) {
      const short = await PDFDocument.create();
      for (const p of await short.copyPages(pdf, Array.from({ length: MAX_PAGES }, (_, i) => i))) short.addPage(p);
      data = Buffer.from(await short.save()); cut = true;
    }
    return { cut, block: { type: "document", source: { type: "base64", media_type: "application/pdf", data: data.toString("base64") } } };
  }
  const type = bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : bytes.subarray(1, 4).toString() === "PNG" ? "image/png" : null;
  if (!type) throw Object.assign(new Error("tipo"), { say: "Sube un PDF, una foto o una captura de pantalla." });
  return { block: { type: "image", source: { type: "base64", media_type: type, data: bytes.toString("base64") } } };
}

async function read(model, kind, blocks) {
  const r = await fetch(`${API}/v1/messages`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(55_000),
    headers: { "content-type": "application/json", "x-api-key": KEY, "anthropic-version": "2026-10-21" },
    body: JSON.stringify({ model, max_tokens: 8000, messages: [{ role: "user", content: [...blocks, { type: "text", text: promptFor(kind) }] }], output_config: { format: { type: "json_schema", schema: schemaFor(kind) } } }),
  });
  if (!r.ok) throw new Error(`ia ${r.status}`);
  const d = await r.json();
  if (d.stop_reason !== "end_turn") throw new Error(`ia ${d.stop_reason}`);
  return JSON.parse(d.content.find((c) => c.type === "text").text);
}

export async function POST(req) {
  if (!KEY) return send({ error: SAY.busy }, 503);
  const authorization = req.headers.get("authorization") || "";
  const headers = { apikey: PUB, authorization, "content-type": "application/json" };
  if (Number(req.headers.get("content-length")) > MAX_BYTES + 100_000) return send({ error: "El archivo es muy pesado. Sube menos páginas o fotos." }, 413);
  try {
    const who = authorization && (await fetch(`${DB}/auth/v1/user`, { headers, cache: "no-store" }));
    if (!who?.ok) return send({ error: "Tu sesión terminó. Entra de nuevo." }, 401);
    const form = await req.formData();
    const kind = form.get("kind"), files = form.getAll("files").filter((f) => typeof f !== "string");
    const today = /^\d{4}-\d{2}-\d{2}$/.test(form.get("today")) ? form.get("today") : new Date().toISOString().slice(0, 10);
    const institution = /^[a-z0-9_-]{1,60}$/i.test(form.get("institution") || "") ? form.get("institution") : null;
    if (!Object.hasOwn(KINDS, kind) || !files.length || files.length > MAX_FILES) return send({ error: `Sube de 1 a ${MAX_FILES} archivos.` }, 400);
    if (files.reduce((s, f) => s + f.size, 0) > MAX_BYTES) return send({ error: "Los archivos son muy pesados. Sube menos páginas o fotos." }, 413);
    const parts = [];
    for (const f of files) parts.push(await toBlock(f));

    const use = await fetch(`${DB}/rest/v1/rpc/begin_document_read`, { method: "POST", headers, body: JSON.stringify({ p_kind: kind, p_institution_id: institution, p_enforce: !BETA, p_tries: DOC_TRIES }), cache: "no-store" });
    if (!use.ok) throw new Error(`conteo ${use.status}`);
    const count = await use.json();
    if (!count.consent) return send({ error: "Falta tu permiso para leer el documento." }, 403);
    if (count.blocked) return send({ error: blockedText(count.blocked) }, 429);
    const full = docsAllowed(count);
    if (full) return send({ error: full }, 429);

    let best = null, failed = null;
    for (const model of MODELS) {
      try {
        const d = clean(kind, await read(model, kind, parts.map((p) => p.block)), today);
        if (d.error) best ||= d; else if (!best || best.error || !d.mismatch) best = d;
        if (!d.error && !d.mismatch) break;
      } catch (e) { failed = e.message; }
    }
    if (!best) { console.error("documentos:", failed); return send({ error: SAY.busy }, 502); }
    if (best.error) console.warn("documentos: sin leer,", kind, best.error);
    if (best.error) return send({ error: SAY[best.error] }, 422);
    if (parts.some((p) => p.cut)) best.warnings.push(`Leímos solo las primeras ${MAX_PAGES} páginas.`);
    await fetch(`${DB}/rest/v1/rpc/finish_document_read`, { method: "POST", headers, body: JSON.stringify({ p_id: count.id }), cache: "no-store" }).catch(() => null);
    return send(best);
  } catch (e) {
    if (e.say) console.warn("documentos: archivo rechazado,", Object.keys(SAY).find((k) => SAY[k] === e.say) || "tipo"); // sin contenido
    if (e.say) return send({ error: e.say }, 422);
    console.error("documentos:", e.name, e.message?.slice(0, 80));
    return send({ error: SAY.busy }, 502);
  }
}
