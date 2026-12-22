"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, errorText } from "../lib/supabase";
import { KINDS, today } from "../lib/ui";
import { isMarket } from "../lib/calc";
import { useApp } from "./Provider";
import Sheet, { Money } from "./Sheet";
import PolicyFields, { cleanPolicy, emptyPolicy } from "./PolicyFields";

export default function AddAccount({ onClose }) {
  const { data, reload } = useApp();
  const router = useRouter();
  const [kind, setKind] = useState(null);
  const [inst, setInst] = useState(null);
  const [f, setF] = useState({ name: "", currency: "MXN", value: "", contributed: "", policy: emptyPolicy });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const options = kind ? data.institutions.filter((i) => KINDS[kind].cat.includes(i.category)) : [];
  const pick = (i) => { setInst(i || { id: null }); setF({ ...f, name: i ? i.name : "", currency: i?.country === "US" ? "USD" : "MXN" }); };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    const seguro = kind === "seguro";
    try {
      const { data: id, error } = await supabase.rpc("create_account", {
        p_institution_id: inst.id, p_name: f.name.trim(), p_kind: kind, p_currency: f.currency,
        p_contributed: !seguro && f.contributed !== "" ? Number(f.contributed) : null,
        p_value: !seguro && f.value !== "" ? Number(f.value) : null,
        p_as_of: today(), p_policy: seguro ? cleanPolicy(f.policy) : null,
      });
      if (error) throw error;
      await reload();
      onClose();
      router.push(`/cuenta/${id}`);
    } catch (err) { setError(errorText(err)); setBusy(false); }
  };

  if (!kind) return (
    <Sheet title="¿Qué quieres agregar?" onClose={onClose}>
      <div className="picks">{Object.entries(KINDS).map(([k, v]) => (
        <button key={k} className="btn pick" onClick={() => { setKind(k); if (k === "otro") setInst({ id: null }); }}><i style={{ background: v.color }} />{v.label}</button>
      ))}</div>
    </Sheet>
  );
  if (!inst) return (
    <Sheet title="¿En dónde está?" onClose={onClose}>
      <div className="picks">{options.map((i) => <button key={i.id} className="btn pick" onClick={() => pick(i)}>{i.name}</button>)}
        <button className="btn pick" onClick={() => pick(null)}>Otra institución</button></div>
      <div className="links"><button onClick={() => setKind(null)}>Regresar</button></div>
    </Sheet>
  );
  return (
    <Sheet title={KINDS[kind].label} onClose={onClose}>
      <form onSubmit={save}>
        <div className="two">
          <label>Nombre<input required maxLength={80} value={f.name} onChange={set("name")} placeholder="Ej. Fondo de emergencia" /></label>
          <label>Moneda<select value={f.currency} onChange={set("currency")}><option value="MXN">Pesos (MXN)</option><option value="USD">Dólares (USD)</option></select></label>
        </div>
        {kind === "seguro" ? <PolicyFields value={f.policy} currency={f.currency} onChange={(policy) => setF({ ...f, policy })} /> : <>
          <Money label="¿Cuánto vale hoy?" currency={f.currency} value={f.value} onChange={set("value")} required={!isMarket(kind)}
            hint={isMarket(kind) ? "Déjalo vacío si vas a registrar tus compras una por una." : undefined} />
          <Money label="¿Cuánto has aportado en total?" currency={f.currency} value={f.contributed} onChange={set("contributed")}
            hint={isMarket(kind) ? "Opcional. No lo llenes si vas a registrar tus compras: se contarían dos veces." : "Opcional. Sirve para calcular tu ganancia."} />
        </>}
        {error && <p className="note bad" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? "Guardando…" : "Agregar"}</button>
        {kind !== "otro" && <div className="links"><button type="button" onClick={() => setInst(null)}>Regresar</button></div>}
      </form>
    </Sheet>
  );
}
