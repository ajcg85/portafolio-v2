"use client";
import { useEffect, useState } from "react";
import { rate } from "../lib/calc";
import { ASSETS, KIND_ASSETS, count, money } from "../lib/ui";
import { getQuotes, useApp } from "./Provider";
import { Money } from "./Sheet";

const base = (type) => ({ asset_type: type, market: type === "cripto" ? "cripto" : ASSETS[type].market ? "us" : "", name: "", quantity: "", value: "", cost: "", unit: null, currency: null });
export const blank = (kind) => base(KIND_ASSETS[kind][0]);
const dirty = (d) => d.name || d.quantity || d.value || d.cost;
const key = (a) => a.asset_type + "|" + a.name.trim().toLowerCase();

// La moneda vacia significa la de la cuenta.
function parse(d, taken) {
  const t = ASSETS[d.asset_type];
  const name = t.code ? d.name.trim().toUpperCase() : d.name.trim();
  if (!name) return { error: t.code ? "Escribe la clave del activo." : "Escribe el nombre del activo." };
  if (t.qty === "si" && !(Number(d.quantity) > 0)) return { error: `Escribe cuánto tienes de ${name}.` };
  if (d.pending) return { error: `Estamos buscando el precio de ${name}. Intenta en un segundo.` };
  const value = d.unit ? d.unit * Number(d.quantity) : d.value;
  if (value === "" || !(Number(value) >= 0)) return { error: `Escribe cuánto vale hoy ${name}.` };
  if (taken.some((a) => key(a) === key({ ...d, name }))) return { error: `${name} ya está en esta cuenta. Si compraste más, registra el movimiento.` };
  return { asset: { asset_type: d.asset_type, market: d.market || null, currency: d.currency, name, quantity: t.qty && d.quantity !== "" ? Number(d.quantity) : null, value: Math.round(Number(value) * 1e4) / 1e4, cost: d.cost === "" ? null : Number(d.cost) } };
}

// Al guardar tambien toma lo que quedo escrito sin darle "Agregar y poner otro".
export function collect({ items, draft }, taken = []) {
  if (!dirty(draft)) return items.length ? { items } : { error: "Agrega al menos un activo." };
  const { asset, error } = parse(draft, [...taken, ...items]);
  return error ? { error } : { items: [...items, asset] };
}
export const draftValue = (d) => (d.unit ? d.unit * (Number(d.quantity) || 0) : Number(d.value) || 0);

export default function AssetEditor({ kind, currency, state, onChange, taken = [], onError }) {
  const { fx } = useApp();
  const { items, draft } = state;
  const t = ASSETS[draft.asset_type];
  const cur = draft.currency || currency;
  const [quote, setQuote] = useState(null);
  const patch = (x) => onChange((s) => ({ ...s, draft: { ...s.draft, ...x } }));
  const set = (k) => (e) => patch({ [k]: e.target.value });
  const symbol = draft.name.trim().toUpperCase();
  const auto = draft.market === "us" || draft.market === "cripto";

  // Busca el precio al terminar de escribir la clave.
  useEffect(() => {
    const search = auto && /^[A-Z0-9.\-]{1,15}$/.test(symbol);
    setQuote(null); patch({ unit: null, pending: search });
    if (!search) return;
    let stop = false;
    const id = setTimeout(async () => {
      const r = await getQuotes(new URLSearchParams({ [draft.market]: symbol, names: "1" }).toString());
      const q = r?.off ? null : r?.[draft.market]?.[symbol];
      if (stop) return;
      if (!q) return patch({ pending: false });
      const x = cur === "MXN" ? fx : 1;
      setQuote({ ...q, rate: x });
      patch({ pending: false, unit: q.price > 0 && x ? q.price * x : null });
    }, 500);
    return () => { stop = true; clearTimeout(id); };
  }, [symbol, draft.market, cur, fx]);

  const add = () => {
    const r = parse(draft, [...taken, ...items]);
    if (r.error) return onError(r.error);
    onError("");
    onChange({ items: [...items, r.asset], draft: { ...base(draft.asset_type), market: draft.market, currency: draft.currency } });
  };
  return (
    <>
      {items.length > 0 && <ul className="card rows">{items.map((a, i) => (
        <li key={key(a)} className="row"><span className="grow"><b>{a.name}</b><small>{a.quantity !== null ? count(a) : ASSETS[a.asset_type].one}</small></span>
          <span className="end"><b>{money(a.value, a.currency || currency)}</b></span><button type="button" className="link down" aria-label={`Quitar ${a.name}`} onClick={() => onChange({ items: items.filter((_, j) => j !== i), draft })}>Quitar</button></li>
      ))}<li className="row" style={{ minHeight: 50 }}><span className="grow">Suma</span><b>{money(items.reduce((s, a) => s + a.value * (rate(a.currency || currency, currency, fx) || 0), 0), currency)}</b></li></ul>}
      <fieldset className="card asset">
        <div className="two">
          <label>Tipo<select value={draft.asset_type} onChange={(e) => onChange({ items, draft: { ...base(e.target.value), currency: draft.currency } })}>{KIND_ASSETS[kind].map((k) => <option key={k} value={k}>{ASSETS[k].one}</option>)}</select></label>
          <label>{t.code ? "Clave" : "Nombre"}<input maxLength={80} placeholder={t.ph} autoCapitalize={t.code ? "characters" : "sentences"} autoCorrect="off" value={draft.name} onChange={set("name")} /></label>
        </div>
        {t.market && <div className="seg" role="radiogroup" aria-label="Mercado">{[["us", "Estados Unidos o SIC"], ["mx", "Empresa mexicana"]].map(([k, l]) => <label key={k}><input type="radio" name="market" checked={draft.market === k} onChange={() => patch({ market: k })} /><span>{l}</span></label>)}</div>}
        {quote && (quote.price > 0 ? <p className="note" role="status"><b>{quote.name || symbol}</b> vale {money(quote.price, "USD")}{cur === "MXN" && quote.rate ? `, unos ${money(quote.price * quote.rate)} pesos` : ""}.</p>
          : <p className="note bad" role="alert">No encontramos {symbol}. Revisa la clave, o escribe su valor abajo.</p>)}
        {draft.pending && <p className="hint" role="status">Buscando el precio de {symbol}…</p>}
        {t.qty && <label>{t.qty === "si" ? (draft.asset_type === "cripto" ? "¿Cuánto tienes?" : `¿Cuántas ${draft.asset_type === "accion" ? "acciones" : "unidades"} tienes?`) : "Títulos (opcional)"}<input type="number" inputMode="decimal" min="0" step="any" value={draft.quantity} onChange={set("quantity")} /></label>}
        {draft.unit ? <p className="row" style={{ minHeight: 0, padding: 0 }}><span className="grow">Vale hoy</span><b>{money(draftValue(draft), cur)}</b></p>
          : <Money label="¿Cuánto vale hoy?" currency={cur} value={draft.value} onChange={set("value")} hint={t.qty ? "El total, no el precio de una." : undefined} />}
        {kind !== "afore" && <fieldset style={{ gap: 8 }}><legend>¿En qué moneda lo compraste?</legend><div className="seg" role="radiogroup" aria-label="Moneda">{[["MXN", "Pesos"], ["USD", "Dólares"]].map(([k, l]) => <label key={k}><input type="radio" name="cur" checked={cur === k} onChange={() => patch({ currency: k })} /><span>{l}</span></label>)}</div></fieldset>}
        <Money label="¿Cuánto pusiste?" currency={cur} value={draft.cost} onChange={set("cost")} hint="Lo que te costó en total. Sin esto no podemos calcular tu ganancia." />
        <button type="button" className="btn small" onClick={add}>Agregar y poner otro</button>
      </fieldset>
    </>
  );
}
