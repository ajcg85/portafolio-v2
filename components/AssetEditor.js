"use client";
import { ASSETS, KIND_ASSETS, money, qty } from "../lib/ui";
import { Money } from "./Sheet";

export const blank = (kind) => ({ asset_type: KIND_ASSETS[kind][0], name: "", quantity: "", value: "", cost: "" });
const dirty = (d) => d.name || d.quantity || d.value || d.cost;
const key = (a) => a.asset_type + "|" + a.name.trim().toLowerCase();

function parse(d, taken) {
  const t = ASSETS[d.asset_type];
  const name = t.code ? d.name.trim().toUpperCase() : d.name.trim();
  if (!name) return { error: t.code ? "Escribe la clave del activo." : "Escribe el nombre del activo." };
  if (t.qty === "si" && !(Number(d.quantity) > 0)) return { error: `Escribe cuánto tienes de ${name}.` };
  if (d.value === "" || !(Number(d.value) >= 0)) return { error: `Escribe cuánto vale hoy ${name}.` };
  if (taken.some((a) => key(a) === key({ ...d, name }))) return { error: `${name} ya está en esta cuenta. Si compraste más, registra el movimiento.` };
  return { asset: { asset_type: d.asset_type, name, quantity: t.qty && d.quantity !== "" ? Number(d.quantity) : null, value: Number(d.value), cost: d.cost === "" ? null : Number(d.cost) } };
}

// Al guardar tambien toma lo que quedo escrito sin darle "Agregar otro".
export function collect({ items, draft }, taken = []) {
  if (!dirty(draft)) return items.length ? { items } : { error: "Agrega al menos un activo." };
  const { asset, error } = parse(draft, [...taken, ...items]);
  return error ? { error } : { items: [...items, asset] };
}

export default function AssetEditor({ kind, currency, state, onChange, taken = [], onError }) {
  const { items, draft } = state;
  const t = ASSETS[draft.asset_type];
  const set = (k) => (e) => onChange({ items, draft: { ...draft, [k]: e.target.value } });
  const add = () => {
    const r = parse(draft, [...taken, ...items]);
    if (r.error) return onError(r.error);
    onError("");
    onChange({ items: [...items, r.asset], draft: { ...blank(kind), asset_type: draft.asset_type } });
  };
  return (
    <>
      {items.length > 0 && <ul className="added">{items.map((a, i) => (
        <li key={key(a)}><span><b>{a.name}</b><small>{ASSETS[a.asset_type].one}{a.quantity !== null ? `, ${qty(a.quantity)}` : ""}</small></span>
          <span className="right"><b>{money(a.value, currency)}</b><button type="button" className="text" onClick={() => onChange({ items: items.filter((_, j) => j !== i), draft })}>Quitar</button></span></li>
      ))}<li className="sum"><span>Suma</span><b>{money(items.reduce((s, a) => s + a.value, 0), currency)}</b></li></ul>}
      <fieldset className="asset">
        <legend>{items.length ? "Otro activo" : "Primer activo"}</legend>
        <div className="two">
          <label>Tipo<select value={draft.asset_type} onChange={set("asset_type")}>{KIND_ASSETS[kind].map((k) => <option key={k} value={k}>{ASSETS[k].one}</option>)}</select></label>
          <label>{t.code ? "Clave" : "Nombre"}<input maxLength={80} placeholder={t.ph} value={draft.name} onChange={set("name")} /></label>
        </div>
        {t.qty && <label>{t.qty === "si" ? "¿Cuánto tienes?" : "Títulos (opcional)"}<input type="number" inputMode="decimal" min="0" step="any" value={draft.quantity} onChange={set("quantity")} /></label>}
        <div className="two">
          <Money label="¿Cuánto vale hoy?" currency={currency} value={draft.value} onChange={set("value")} hint={t.qty ? "El total, no el precio de uno." : undefined} />
          <Money label="¿Cuánto pusiste?" currency={currency} value={draft.cost} onChange={set("cost")} hint="Opcional, para ver tu ganancia." />
        </div>
        <button type="button" className="btn" onClick={add}>Agregar y poner otro</button>
      </fieldset>
    </>
  );
}
