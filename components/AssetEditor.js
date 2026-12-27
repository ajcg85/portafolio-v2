"use client";
import { useEffect, useState } from "react";
import { rate } from "../lib/calc";
import { ASSETS, KIND_ASSETS, assetOptions, count, day, money, pct, signed, today } from "../lib/ui";
import { suggest } from "../lib/tickers";
import { TERM, TERMS, dueDate, isFar } from "../lib/horizon";
import { getQuotes, useApp } from "./Provider";
import { Currency, Money } from "./Sheet";

const base = (type) => ({ asset_type: type, market: type === "cripto" ? "cripto" : ASSETS[type].market ? "us" : "", name: "", quantity: "", price: "", value: "", cost: "", term: "", due: "", unit: null, currency: null });
const dueOf = (d) => (d.term === "x" ? d.due || null : d.term ? dueDate(d.term, today()) : null);
export const blank = (kind) => base(KIND_ASSETS[kind][0]);
const dirty = (d) => d.name || d.quantity || d.price || d.value || d.cost;
const key = (a) => a.asset_type + "|" + a.name.trim().toLowerCase();
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const filled = (v) => v !== "" && Number(v) >= 0;
// Tres formas de capturar: por unidades (clave, cuantas y precio), un solo monto, o puesto y valor.
const modeOf = (type) => (ASSETS[type].qty === "si" ? "units" : ["efectivo", "apartado", "plazo"].includes(type) ? "single" : "pair");
export const worthOf = (i) => i.value ?? i.cost ?? 0;

// La moneda vacia significa la de la cuenta. Sin valor de hoy, vale lo que costo.
function parse(d, taken) {
  const t = ASSETS[d.asset_type], mode = modeOf(d.asset_type);
  const name = t.code ? d.name.trim().toUpperCase() : d.name.trim();
  if (!name) return { error: t.code ? "Escribe la clave." : "Escribe el nombre." };
  if (taken.some((a) => key(a) === key({ ...d, name }))) return { error: `${name} ya está en esta cuenta. Si compraste más, registra el movimiento.` };
  const out = { asset_type: d.asset_type, market: d.market || null, currency: d.currency, name, quantity: null, matures_on: null };
  if (TERM.includes(d.asset_type)) {
    if (!d.term) return { error: `Dinos cuánto falta para que venza ${name}.` };
    if (d.term === "x" && !d.due) return { error: `Escribe la fecha en que vence ${name}.` };
    out.matures_on = dueOf(d);
  }
  if (mode === "units") {
    const q = Number(d.quantity);
    if (!(q > 0)) return { error: `Escribe cuánto tienes de ${name}.` };
    if (!filled(d.price)) return { error: `Escribe a qué precio compraste ${name}.` };
    if (d.pending) return { error: `Estamos buscando ${name}. Intenta en un segundo.` };
    const hint = d.missing && !d.sure && suggest(name, d.market);
    if (hint) return { error: `No encontramos ${name}. ¿Quisiste decir ${hint.code}, de ${hint.name}? Elige una opción junto a la clave.` };
    return { asset: { ...out, market: d.missing && t.market ? "mx" : out.market, quantity: q, cost: r4(q * Number(d.price)), value: d.unit ? r4(q * d.unit) : null } };
  }
  if (mode === "single") return filled(d.value) ? { asset: { ...out, value: Number(d.value), cost: Number(d.value) } } : { error: `Escribe cuánto tienes en ${name}.` };
  if (!filled(d.value) && !filled(d.cost)) return { error: `Escribe cuánto pusiste en ${name}.` };
  return { asset: { ...out, value: filled(d.value) ? Number(d.value) : null, cost: filled(d.cost) ? Number(d.cost) : null } };
}

// Al guardar tambien toma lo que quedo escrito sin darle "Agregar otro".
export function collect({ items, draft }, taken = []) {
  if (!dirty(draft)) return items.length ? { items } : { error: "Agrega al menos un activo." };
  const { asset, error } = parse(draft, [...taken, ...items]);
  return error ? { error } : { items: [...items, asset] };
}
export const draftValue = (d) => (modeOf(d.asset_type) === "units" ? (Number(d.quantity) || 0) * (d.unit || Number(d.price) || 0) : Number(d.value || d.cost) || 0);

export default function AssetEditor({ kind, currency, state, onChange, taken = [], onError }) {
  const { fx } = useApp();
  const { items, draft } = state;
  const t = ASSETS[draft.asset_type], mode = modeOf(draft.asset_type);
  const cur = draft.currency || currency;
  const [quote, setQuote] = useState(null);
  const patch = (x) => onChange((s) => ({ ...s, draft: { ...s.draft, ...x } }));
  const set = (k) => (e) => patch({ [k]: e.target.value });
  const symbol = draft.name.trim().toUpperCase();
  const auto = draft.market === "us" || draft.market === "cripto";

  // Busca el precio de hoy al terminar de escribir la clave.
  useEffect(() => {
    const search = auto && /^[A-Z0-9.\-]{1,15}$/.test(symbol);
    setQuote(null); patch({ unit: null, pending: search, missing: false, sure: false });
    if (!search) return;
    let stop = false;
    const id = setTimeout(async () => {
      const r = await getQuotes(new URLSearchParams({ [draft.market]: symbol, names: "1" }).toString());
      const q = r?.off ? null : r?.[draft.market]?.[symbol];
      if (stop) return;
      if (!q) return patch({ pending: false });
      const x = cur === "MXN" ? fx : 1;
      setQuote(q);
      patch({ pending: false, missing: !(q.price > 0), unit: q.price > 0 && x ? q.price * x : null });
    }, 500);
    return () => { stop = true; clearTimeout(id); };
  }, [symbol, draft.market, cur, fx]);

  const add = () => {
    const r = parse(draft, [...taken, ...items]);
    if (r.error) return onError(r.error);
    onError("");
    onChange({ items: [...items, r.asset], draft: { ...base(draft.asset_type), currency: draft.currency } });
  };
  const q = Number(draft.quantity) || 0, paid = q * (Number(draft.price) || 0), now = draft.unit ? q * draft.unit : null;
  const word = t.unit?.[1];
  const hint = quote && !(quote.price > 0) && !draft.sure ? suggest(symbol, draft.market) : null;
  return (
    <>
      {items.length > 0 && <ul className="card rows">{items.map((a, i) => (
        <li key={key(a)} className="row"><span className="grow"><b>{a.name}</b><small>{a.quantity !== null ? count(a) : ASSETS[a.asset_type].one}</small></span>
          <span className="end"><b>{money(worthOf(a), a.currency || currency)}</b></span><button type="button" className="link down" aria-label={`Quitar ${a.name}`} onClick={() => onChange({ items: items.filter((_, j) => j !== i), draft })}>Quitar</button></li>
      ))}<li className="row" style={{ minHeight: 50 }}><span className="grow">Suma</span><b>{money(items.reduce((s, a) => s + worthOf(a) * (rate(a.currency || currency, currency, fx) || 0), 0), currency)}</b></li></ul>}
      <fieldset className="card asset">
        <label>¿Qué es?<select value={draft.asset_type} onChange={(e) => onChange({ items, draft: { ...base(e.target.value), currency: t.market && ASSETS[e.target.value].market ? draft.currency : null } })}>{assetOptions(kind).map((k) => <option key={k} value={k}>{ASSETS[k].one}</option>)}</select></label>
        <label>{t.code ? "Clave" : "Nombre"}<input name="name" maxLength={80} placeholder={t.ph} autoCapitalize={t.code ? "characters" : "sentences"} autoCorrect="off" autoComplete="off" value={draft.name} onChange={set("name")} />
          {draft.pending ? <small role="status">Buscando {symbol}…</small>
            : quote?.price > 0 ? <small role="status">{quote.name || symbol}, hoy a {money(quote.price, "USD")}. {t.market && <button type="button" className="inline" onClick={() => patch({ market: "mx" })}>Es una empresa mexicana</button>}</small>
            : hint ? <small role="status">No encontramos {symbol}. ¿Quisiste decir {hint.code}, de {hint.name}? <button type="button" className="inline" onClick={() => { onError(""); patch({ name: hint.code }); }}>Sí, usar {hint.code}</button> <button type="button" className="inline" style={{ marginLeft: 16 }} onClick={() => { onError(""); patch({ sure: true }); }}>No, dejar {symbol}</button></small>
            : quote ? <small className="down" role="status">No encontramos {symbol}. Revisa la clave. Si es correcta, usaremos tu precio de compra hasta que lo actualices.</small>
            : draft.market === "mx" ? <small>Empresa mexicana: el precio de hoy lo actualizas tú. <button type="button" className="inline" onClick={() => patch({ market: "us" })}>Buscar en Estados Unidos</button></small> : null}</label>
        {mode === "units" && <label>{draft.asset_type === "cripto" ? "¿Cuánto compraste?" : `¿Cuánt${word === "acciones" ? "as" : "os"} ${word} compraste?`}<input name="quantity" type="number" inputMode="decimal" min="0" step="any" value={draft.quantity} onChange={set("quantity")} /></label>}
        {kind !== "afore" && <Currency value={cur} onChange={(currency) => patch({ currency })} />}
        {mode === "units" && <Money name="price" label={draft.asset_type === "cripto" ? "Precio de 1 al comprar" : "Precio de compra de cada una"} currency={cur} value={draft.price} onChange={set("price")} hint={draft.quantity ? "Si compraste a varios precios, pon el promedio." : undefined} />}
        {mode === "single" && <Money name="value" label="¿Cuánto tienes?" currency={cur} value={draft.value} onChange={set("value")} />}
        {mode === "pair" && <><Money name="cost" label="¿Cuánto pusiste?" currency={cur} value={draft.cost} onChange={set("cost")} />
          <Money name="value" label="¿Cuánto vale hoy?" currency={cur} value={draft.value} onChange={set("value")} hint="Si no lo sabes, déjalo vacío." /></>}
        {TERM.includes(draft.asset_type) && <label>¿Cuánto falta para que venza?<select name="term" value={draft.term} onChange={set("term")}><option value="">Elige</option>{TERMS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          {draft.term === "x" && <input name="due" type="date" aria-label="Fecha en que vence" min={today()} value={draft.due} onChange={set("due")} />}
          {dueOf(draft) ? <small role="status">Vence {draft.term === "x" ? "el" : "cerca del"} {day(dueOf(draft))}. {isFar(dueOf(draft), today()) ? "Va en “A largo plazo” y pasará solo a tu patrimonio disponible cuando falte un año." : "Se suma a tu patrimonio disponible."}</small> : draft.term === "n" && <small>Se suma a tu patrimonio disponible.</small>}</label>}
        {mode === "units" && paid > 0 && <dl className="calc"><div><dt>Pusiste</dt><dd>{money(paid, cur)}</dd></div>
          {now !== null && <><div><dt>Hoy vale</dt><dd>{money(now, cur)}</dd></div><div><dt>{now < paid ? "Pierdes" : "Ganas"}</dt><dd className={now < paid ? "down" : "up"}>{signed(now - paid, cur)} ({pct((now - paid) / paid)})</dd></div></>}</dl>}
        <button type="button" className="btn small" onClick={add}>Agregar otro</button>
      </fieldset>
    </>
  );
}
