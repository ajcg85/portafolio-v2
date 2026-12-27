"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { breakdown, rate } from "../lib/calc";
import { MAX_BYTES, RETIREMENT, matchInstitution, plan } from "../lib/documents";
import { openPdf } from "../lib/pdf";
import { TERM } from "../lib/horizon";
import { BETA, blockedText } from "../lib/plan";
import { fetchAll, supabase, errorText } from "../lib/supabase";
import { NOW_KINDS, sameAccount, ASSETS, KINDS, money, qty, today } from "../lib/ui";
import { useApp } from "./Provider";
import Icon from "./Icon";
import Sheet, { Currency, Money } from "./Sheet";
import PolicyFields, { cleanPolicy } from "./PolicyFields";

let known = null;
export function useDocs() {
  const [on, setOn] = useState(known);
  useEffect(() => { if (known === null) fetch("/api/documents").then((r) => r.json()).then((d) => { known = !!d.on; setOn(known); }).catch(() => setOn(false)); }, []);
  return on;
}

// Reduce fotos antes de enviarlas: pesan menos y se leen igual.
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(new File([b], "foto.jpg", { type: "image/jpeg" })) : no(new Error("imagen"))), "image/jpeg", 0.82));
}

const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const n = (v) => (v === "" || v == null ? null : Number(v));

export default function DocFlow({ kind, inst, item, onClose, onBack, onManual }) {
  const { user, data, items: accounts, reload, setToast, fx } = useApp();
  const router = useRouter();
  const allowed = data.consents.some((c) => c.document === "lectura_ia");
  const [ok, setOk] = useState(allowed);
  const [file, setFile] = useState(null); // un solo documento: { name, files }
  const [step, setStep] = useState("pick");
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(null); // PDF que espera su contrasena
  const [pass, setPass] = useState("");
  const [wrong, setWrong] = useState(false);
  const [opening, setOpening] = useState(false);
  const [stop, setStop] = useState("");
  const place = item ? item.account.institution_id : inst?.id || null;
  // Un documento al mes por producto. El servidor lo vuelve a revisar.
  useEffect(() => {
    if (BETA) return;
    const d = new Date(), from = new Date(d.getFullYear(), d.getMonth(), 1);
    fetchAll("document_reads", ["created_at", "id"]).then((l) => { if (l.some((x) => x.ok_at && x.kind === kind && (x.institution_id || null) === (place || null) && new Date(x.created_at) >= from)) setStop(blockedText("done")); }).catch(() => {});
  }, [kind, place]);
  const errRef = useRef(null), passRef = useRef(null);
  // El aviso siempre queda a la vista.
  useEffect(() => { if (error) errRef.current?.scrollIntoView({ block: "center" }); }, [error, step]);
  useEffect(() => { if (locked) { passRef.current?.scrollIntoView({ block: "center" }); passRef.current?.focus({ preventScroll: true }); } }, [locked]);
  const fileRef = useRef(null), imgRef = useRef(null), camRef = useRef(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const options = data.institutions.filter((i) => KINDS[kind].cat.includes(i.category));

  const take = (name, r) => setFile({ name, files: r.files, cut: r.total > r.files.length ? `Tomamos las primeras ${r.files.length} de ${r.total} páginas. Si tus montos están después, sube mejor una captura de esa página.` : "" });
  const add = async (e) => {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    setError(""); setFile(null); setLocked(null); setPass(""); setWrong(false); setOpening(true);
    try {
      if (!isPdf(f)) take("Tu foto", { files: [await shrink(f)] });
      else { const r = await openPdf(f); if (r.locked) setLocked(f); else take(f.name, r); }
    } catch { setError(isPdf(f) ? "No pudimos abrir ese PDF. Prueba con una captura de pantalla." : "No pudimos abrir esa imagen. Prueba con una captura de pantalla."); }
    setOpening(false);
  };
  const unlock = async (e) => {
    e.preventDefault(); setError(""); setWrong(false); setOpening(true);
    try {
      const r = await openPdf(locked, pass);
      if (r.locked) setWrong(true); else { take(locked.name, r); setLocked(null); setPass(""); }
    } catch { setError("No pudimos abrir ese PDF. Prueba con una captura de pantalla."); }
    setOpening(false);
  };
  const read = async () => {
    setError("");
    if (file.files.reduce((s, f) => s + f.size, 0) > MAX_BYTES) return setError("El archivo pesa demasiado. Sube una captura de la página con los montos.");
    setStep("reading");
    try {
      if (!allowed) {
        const { error } = await supabase.from("consents").upsert([{ document: "lectura_ia", version: "beta-1" }], { onConflict: "user_id,document,version", ignoreDuplicates: true });
        if (error) throw error;
      }
      const { data: s } = await supabase.auth.getSession();
      const body = new FormData();
      body.set("kind", kind); body.set("today", today()); if (place) body.set("institution", place);
      for (const f of file.files) body.append("files", f);
      const r = await fetch("/api/documents", { method: "POST", body, headers: { authorization: `Bearer ${s.session?.access_token}` } });
      const d = await r.json().catch(() => ({}));
      if (!alive.current) return;
      if (!r.ok) { setError(d.error || "No se pudo leer. Intenta de nuevo."); setStep("pick"); return; }
      setFile(null);
      const seen = item ? null : matchInstitution(d.institution, options), chosen = options.find((o) => o.id === place), known = chosen || seen;
      if (chosen && seen && seen.id !== chosen.id) d.warnings.push(`Elegiste ${chosen.name}, pero el documento parece ser de ${seen.name}. Revisa la institución.`);
      setDoc({ ...d, inst: known?.id || "", name: known?.name || d.institution || KINDS[kind].label, items: d.items.map((i, k) => ({ ...i, key: k, value: i.value ?? "", quantity: i.quantity ?? "", price: i.cost !== null && i.quantity ? Math.round((i.cost / i.quantity) * 1e6) / 1e6 : "", cost: i.cost ?? "" })) });
      setStep("review");
    } catch (e) { if (alive.current) { setError(errorText(e)); setStep("pick"); } }
  };

  if (step === "reading") return <Sheet title="Leyendo tu documento" onClose={onClose}><div className="center" style={{ minHeight: 220 }}><span className="spin" aria-hidden="true" /><p role="status">Buscamos solo los montos. Puede tardar hasta un minuto.</p></div></Sheet>;
  if (step === "review") return <Review {...{ kind, item, doc, setDoc, options, accounts, user, reload, setToast, router, fx, onClose }} again={() => { setDoc(null); setStep("pick"); }} />;

  return (
    <Sheet title={item ? `Actualizar ${item.account.name}` : kind === "seguro" ? "Sube tu póliza" : "Sube tu estado de cuenta"} onClose={onClose} onBack={onBack}><div className="stack">
      {error && <p ref={errRef} className="note bad" role="alert">{error}</p>}
      <section className="card stack">
        <h3>Antes de subirlo</h3>
        <ul className="tips">
          <li><Icon n="layers" /><span><b>Lo más fácil: una foto o captura</b> de la página donde vienen {kind === "seguro" ? "la suma asegurada y el costo" : "tus saldos"}. Con un documento al mes estás al día.</span></li>
          <li><Icon n="shield" /><span>Una IA lo lee y llena tus datos. <b>No guardamos el archivo</b> ni tu CURP, RFC, NSS o domicilio.</span></li>
          <li><Icon n="check" /><span>Tú revisas y corriges todo antes de guardar.</span></li>
          <li><Icon n="edit" /><span>Puedes tapar tus datos personales. Solo necesitamos los montos.</span></li>
          {kind === "seguro" && <li><Icon n="leaf" /><span><b>Sube solo la carátula.</b> No incluyas cuestionarios médicos ni padecimientos.</span></li>}
        </ul>
        {!allowed && <label className="choice"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>Acepto que se procese mi documento como dice el <Link href="/privacidad" target="_blank">aviso de privacidad</Link>.</span></label>}
      </section>
      {stop && <p className="note">{stop}</p>}
      {file && <div className="card rows"><div className="row" style={{ minHeight: 54 }}><Icon n="layers" /><span className="grow">{file.name}{file.files.length > 1 && <small>{file.files.length} páginas</small>}</span><button type="button" className="link down" onClick={() => setFile(null)}>Quitar</button></div></div>}
      {file?.cut && <p className="note">{file.cut}</p>}
      {opening && !locked && <p className="hint" role="status">Abriendo tu archivo…</p>}
      {locked && <form className="card" onSubmit={unlock}>
        <h3>Este PDF tiene contraseña</h3>
        <label>Contraseña de {locked.name}<input ref={passRef} type="password" required autoComplete="off" data-1p-ignore="" value={pass} onChange={(e) => { setPass(e.target.value); setWrong(false); }} />
          {wrong ? <small className="down" role="alert">Esa contraseña no abre el PDF. Revisa mayúsculas y números.</small> : <small>Se abre aquí, en tu dispositivo. No guardamos ni enviamos tu contraseña. Suele venir explicada en el correo o la app donde bajaste el archivo.</small>}</label>
        <button className="btn primary" disabled={opening}>{opening ? "Abriendo…" : "Abrir PDF"}</button>
        <button type="button" className="link" style={{ justifySelf: "center" }} onClick={() => { setLocked(null); setPass(""); setWrong(false); }}>Quitar este archivo</button>
      </form>}
      <input ref={fileRef} type="file" hidden accept="application/pdf" onChange={add} data-doc="file" />
      <input ref={imgRef} type="file" hidden accept="image/*" onChange={add} />
      <input ref={camRef} type="file" hidden accept="image/*" capture="environment" onChange={add} />
      {file ? <button type="button" className="btn primary" disabled={!ok || opening} onClick={read}>Leer documento</button> : !locked && !stop && <>
        <div className="two" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <button type="button" className="btn primary" disabled={!ok || opening} onClick={() => imgRef.current.click()}>Elegir foto</button>
          <button type="button" className="btn" disabled={!ok || opening} onClick={() => camRef.current.click()}>Tomar foto</button></div>
        <button type="button" className="link" style={{ justifySelf: "center" }} disabled={!ok || opening} onClick={() => fileRef.current.click()}>Prefiero subir un PDF</button></>}
      {onManual && <button type="button" className="link" style={{ justifySelf: "center" }} onClick={onManual}>Escribirlo a mano</button>}
    </div></Sheet>
  );
}

function Review({ kind, item, doc, setDoc, options, accounts, user, reload, setToast, router, fx, onClose, again }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const seguro = kind === "seguro";
  // Un segundo documento de la misma institucion actualiza la cuenta que ya existe.
  const target = item || (["afore", "ppr"].includes(kind) && doc.inst ? accounts.find((i) => i.account.kind === kind && i.account.institution_id === doc.inst) : null) || (NOW_KINDS.includes(kind) ? sameAccount(accounts, doc.inst) : null);
  const rows = plan(doc.items.map((i) => ({ ...i, quantity: n(i.quantity) })), target?.assets || []);
  const set = (k, x) => setDoc({ ...doc, items: doc.items.map((i) => (i.key === k ? { ...i, ...x } : i)) });
  const cur = doc.currency;
  const sum = doc.items.reduce((s, i) => s + (n(i.value) ?? n(i.cost) ?? 0), 0);

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    const name = target?.account.name || (doc.inst ? options.find((o) => o.id === doc.inst).name : doc.name.trim());
    const run = async (q) => { const { error } = await q; if (error) throw error; };
    try {
      const all = rows.map((i) => {
        const units = ASSETS[i.asset_type].qty === "si", q = units ? i.quantity : null;
        return { old: i.old, name: i.name.trim(), asset_type: i.asset_type, market: i.market, currency: cur, matures_on: i.matures_on || null, quantity: q, value: n(i.value), cost: units ? (n(i.price) === null ? null : r4(q * n(i.price))) : n(i.cost) };
      });
      const fresh = all.filter((i) => !i.old).map(({ old, ...i }) => i);
      if (seguro && target) await run(target.policy ? supabase.from("insurance_policies").update(cleanPolicy(doc.policy)).eq("id", target.policy.id) : supabase.from("insurance_policies").insert({ account_id: target.account.id, currency: target.account.currency, ...cleanPolicy(doc.policy) }));
      else if (!target) await run(supabase.rpc("create_account", { p_institution_id: doc.inst || null, p_name: name, p_kind: kind, p_currency: cur, p_as_of: doc.as_of, p_policy: seguro ? cleanPolicy(doc.policy) : null, p_assets: seguro ? null : fresh }));
      else {
        const old = all.filter((i) => i.old && i.value !== null).map((i) => { const x = target.assets.find((a) => a.id === i.old), k = rate(cur, x.currency, fx); if (!k) throw Object.assign(new Error(), { text: "No tenemos el tipo de cambio ahora. Intenta en unos minutos." }); return { account_id: target.account.id, asset_id: i.old, as_of: doc.as_of, value: r4(i.value * k) }; });
        if (old.length) await run(supabase.from("balance_snapshots").upsert(old, { onConflict: "account_id,asset_id,as_of" }));
        for (const i of all.filter((i) => i.old && i.matures_on)) await run(supabase.from("assets").update({ matures_on: i.matures_on }).eq("id", i.old));
        if (fresh.length) {
          const k = rate(cur, target.account.currency, fx) || 0, rest = target.rest;
          const b = rest?.value > 0 ? (RETIREMENT.includes(fresh[0].asset_type) ? { remaining: 0, transfer: null } : breakdown(rest, fresh.map((i) => ({ value: (i.value ?? i.cost ?? 0) * k, cost: i.cost === null ? null : i.cost * k })))) : {};
          await run(supabase.rpc("add_assets", { p_account_id: target.account.id, p_assets: fresh, p_as_of: doc.as_of, p_remaining: b.remaining ?? null, p_transfer: b.transfer ?? null }));
        }
      }
      await reload(); onClose(); setToast(`${target ? "Actualizado" : "Guardado en"} ${name}`); router.push("/");
    } catch (err) { setError(err.text || errorText(err)); setBusy(false); }
  };

  return (
    <Sheet title="Esto encontramos" onClose={onClose}><form onSubmit={save}>
      <p className="hint">Compáralo con tu documento y corrige lo que haga falta.</p>
      {doc.warnings.map((w) => <p key={w} className="note bad" role="alert">{w}</p>)}
      {target && !item && <p className="note">Ya tienes {target.account.name}. Vamos a actualizarla, no a duplicarla.</p>}
      <div className="card stack">
        {!item && <label>Institución<select value={doc.inst} onChange={(e) => setDoc({ ...doc, inst: e.target.value })}><option value="">Otra</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
        {!item && !doc.inst && <label>Nombre<input required maxLength={80} pattern=".*\S.*" value={doc.name} onChange={(e) => setDoc({ ...doc, name: e.target.value })} /></label>}
        {!seguro && <label>Fecha del documento<input type="date" required max={today()} value={doc.as_of} onChange={(e) => setDoc({ ...doc, as_of: e.target.value })} /></label>}
        {kind !== "afore" && !(seguro && item) && <Currency value={cur} onChange={(currency) => setDoc({ ...doc, currency })} />}
      </div>
      {seguro ? <div className="card stack"><PolicyFields value={doc.policy} currency={cur} onChange={(policy) => setDoc({ ...doc, policy })} /></div>
        : rows.map((i) => { const t = ASSETS[i.asset_type], units = t.qty === "si", ret = RETIREMENT.includes(i.asset_type); return (
          <fieldset key={i.key} className="card asset" data-item={i.name}>
            <div className="head2" style={{ margin: 0 }}><b>{ret ? i.name : t.one}</b><button type="button" className="link down" onClick={() => setDoc({ ...doc, items: doc.items.filter((x) => x.key !== i.key) })}>Quitar</button></div>
            {!ret && <label>{t.code ? "Clave" : "Nombre"}<input required maxLength={80} pattern=".*\S.*" value={i.name} onChange={(e) => set(i.key, { name: t.code ? e.target.value.toUpperCase() : e.target.value })} /></label>}
            {units && <div className="two" style={{ gridTemplateColumns: "1fr 1fr" }}><label>¿Cuántas?<input name="quantity" type="number" inputMode="decimal" step="any" min="0.0000000001" required value={i.quantity ?? ""} onChange={(e) => set(i.key, { quantity: e.target.value })} /></label>
              <Money name="price" label="Precio de compra" currency="" value={i.price} onChange={(e) => set(i.key, { price: e.target.value })} /></div>}
            <Money name="value" label={ret ? "Saldo" : "Valor total"} currency={cur} required={ret} value={i.value} onChange={(e) => set(i.key, { value: e.target.value })} />
            {TERM.includes(i.asset_type) && <label>¿Cuándo vence?<input name="due" type="date" value={i.matures_on || ""} onChange={(e) => set(i.key, { matures_on: e.target.value })} /><small>Si falta más de un año va a largo plazo. Si no lo sabes, déjala vacía.</small></label>}
            {i.differs && <p className="note">Aquí tienes {qty(i.had)} y el documento dice {qty(i.quantity)}. Actualizamos el valor; registra la compra o venta que falta.</p>}
          </fieldset>); })}
      {!seguro && <p className="row" style={{ padding: "0 4px", minHeight: 0 }}><span className="grow">Suma</span><b>{money(sum, cur)}</b></p>}
      {error && <p className="note bad" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy || (!seguro && !rows.length)}>{busy ? "Guardando…" : "Está bien, guardar"}</button>
      <button type="button" className="link" style={{ justifySelf: "center" }} onClick={again}>Subir otro documento</button>
    </form></Sheet>
  );
}
