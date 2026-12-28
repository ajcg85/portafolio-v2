"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, errorText } from "../lib/supabase";
import { KINDS, NOW_KINDS, initials, sameAccount, today } from "../lib/ui";
import { useApp } from "./Provider";
import Icon from "./Icon";
import Sheet, { Money } from "./Sheet";
import AssetEditor, { blank, collect } from "./AssetEditor";
import AssetsSheet from "./AssetsSheet";
import DocFlow, { useDocs } from "./DocFlow";
import { DOC_FIRST, MANUAL } from "../lib/documents";
import PolicyFields, { cleanPolicy, emptyPolicy } from "./PolicyFields";

export default function AddAccount({ onClose }) {
  const { data, items, reload, setToast } = useApp();
  const router = useRouter();
  const [kind, setKind] = useState(null);
  const [inst, setInst] = useState(null);
  const [f, setF] = useState({ name: "", currency: "MXN", value: "", contributed: "", policy: emptyPolicy });
  const [mode, setMode] = useState("assets");
  const [assets, setAssets] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const docs = useDocs();
  const [doc, setDoc] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const options = kind ? data.institutions.filter((i) => KINDS[kind].cat.includes(i.category)) : [];
  const choose = (k) => { setKind(k); setDoc(false); setError(""); setMode(k === "afore" ? "total" : "assets"); if (k !== "seguro") setAssets({ items: [], draft: blank(k) }); setInst(k === "otro" ? { id: null } : null); setF({ ...f, name: "" }); };
  const pick = (i) => { setDoc(!!docs && DOC_FIRST.includes(kind)); setInst(i || { id: null }); setF({ ...f, name: i ? i.name : "", currency: i?.country === "US" ? "USD" : "MXN" }); };

  // Una sola cuenta por institucion: si ya existe, lo nuevo se agrega ahi.
  const same = inst && NOW_KINDS.includes(kind) ? sameAccount(items, inst.id) : null;

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (!inst.id && items.some((i) => i.account.name.trim().toLowerCase() === f.name.trim().toLowerCase())) return setError(`Ya tienes una cuenta llamada ${f.name.trim()}. Ábrela y toca “Agregar activos”.`);
    const seguro = kind === "seguro", detail = !seguro && mode === "assets", plain = !seguro && !detail;
    const got = detail ? collect(assets) : null;
    if (got?.error) return setError(got.error);
    setBusy(true);
    try {
      const { error } = await supabase.rpc("create_account", {
        p_institution_id: inst.id, p_name: f.name.trim(), p_kind: kind, p_currency: f.currency,
        p_contributed: plain && f.contributed !== "" ? Number(f.contributed) : null, p_value: plain && f.value !== "" ? Number(f.value) : null,
        p_as_of: today(), p_policy: seguro ? cleanPolicy(f.policy) : null, p_assets: detail ? got.items : null,
      });
      if (error?.code === "23505") { await reload(); throw Object.assign(new Error(), { text: "Ya tenías esta institución. Agrégalo ahí." }); } // la creó en otra pestaña
      if (error) throw error;
      await reload(); onClose(); setToast(`Guardado en ${f.name.trim()}`); router.push("/");
    } catch (err) { setError(err.text || errorText(err)); setBusy(false); }
  };

  if (!kind) return (
    <Sheet title="Agregar" onClose={onClose}><ul className="card picks">{Object.entries(KINDS).map(([k, v]) => (
      <li key={k}><button className="row pick" onClick={() => choose(k)}><span className="ava sm" style={{ "--k": "var(--accent)" }}><Icon n={v.icon} /></span><span className="grow"><b>{v.label}</b><small>{v.text}</small></span><Icon n="next" className="chev" /></button></li>
    ))}</ul></Sheet>
  );
  if (doc) return <DocFlow kind={kind} inst={inst} item={same || undefined} onClose={onClose} onBack={() => { setDoc(false); if (DOC_FIRST.includes(kind)) setInst(null); }} onManual={MANUAL && DOC_FIRST.includes(kind) ? () => setDoc(false) : undefined} />;
  if (!inst) return (
    <Sheet title="¿En dónde está?" onClose={onClose} onBack={() => setKind(null)}><ul className="card picks">
      {options.map((i) => <li key={i.id}><button className="row pick" onClick={() => pick(i)}><span className="ava sm">{initials(i.name.replace(/^(Afore|Seguros) /, ""))}</span><span className="grow">{i.name}</span><Icon n="next" className="chev" /></button></li>)}
      <li><button className="row pick" onClick={() => pick(null)}><span className="ava sm"><Icon n="plus" /></span><span className="grow">Otra institución</span><Icon n="next" className="chev" /></button></li></ul></Sheet>
  );
  const upload = docs && kind !== "otro" && <button type="button" className="card row docbtn" onClick={() => setDoc(true)}><span className="ava sm" style={{ "--k": "var(--accent)" }}><Icon n="layers" /></span><span className="grow"><b>{kind === "seguro" ? "Subir póliza" : "Subir estado de cuenta"}</b><small>Lo leemos y llenamos tus datos</small></span><Icon n="next" className="chev" /></button>;
  if (same) return <AssetsSheet a={same.account} item={same} kind={kind} onBack={() => setInst(null)} onClose={onClose} top={<><p className="note" style={{ marginBottom: 16 }}>Ya tienes {same.account.name}. Lo que agregues queda en esa misma cuenta.</p>{upload}</>} />;
  return (
    <Sheet title={inst.id ? data.institutions.find((i) => i.id === inst.id).name : KINDS[kind].label} onClose={onClose} onBack={() => (kind === "otro" ? setKind(null) : setInst(null))}>
      {upload}
      <form onSubmit={save}>
        {(!inst.id || kind === "seguro" || mode === "total") && <div className="card two">
          {!inst.id && <label>Nombre<input required maxLength={80} pattern=".*\S.*" value={f.name} onChange={set("name")} placeholder="Ej. Mis acciones" /></label>}
          {(kind === "seguro" || mode === "total") && <label>Moneda<select value={f.currency} onChange={set("currency")}><option value="MXN">Pesos</option><option value="USD">Dólares</option></select></label>}
        </div>}
        {kind === "seguro" ? <div className="card stack"><PolicyFields value={f.policy} currency={f.currency} onChange={(policy) => setF({ ...f, policy })} /></div> : <>
          <div className="seg" role="radiogroup" aria-label="Cómo registrarla">
            <label><input type="radio" name="mode" checked={mode === "assets"} onChange={() => setMode("assets")} /><span>Lo que tengo dentro</span></label>
            <label><input type="radio" name="mode" checked={mode === "total"} onChange={() => setMode("total")} /><span>Solo el total</span></label>
          </div>
          {mode === "assets" ? <AssetEditor kind={kind} currency={f.currency} state={assets} onChange={setAssets} onError={setError} /> : <div className="card stack">
            <Money label="¿Cuánto vale hoy?" currency={f.currency} value={f.value} onChange={set("value")} required hint="Puedes desglosarla después." />
            <Money label="¿Cuánto has aportado en total?" currency={f.currency} value={f.contributed} onChange={set("contributed")} hint="Opcional. Sirve para calcular tu ganancia." />
          </div>}
        </>}
        {error && <p className="note bad" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? "Guardando…" : "Guardar cuenta"}</button>
      </form>
    </Sheet>
  );
}
