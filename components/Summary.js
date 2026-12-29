"use client";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "./Provider";
import Donut from "./Donut";
import Icon from "./Icon";
import { byType, total, totalGain } from "../lib/calc";
import { horizon } from "../lib/horizon";
import { KINDS, TYPES, color, initials, money, pct, signed, today } from "../lib/ui";

const WIDE = "(min-width:860px)";
// Pantalla con lugar para dos columnas: iPhone Duo abierto, iPad o computadora.
export const useWide = () => useSyncExternalStore((f) => { const m = matchMedia(WIDE); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => matchMedia(WIDE).matches, () => false);

export function useSummary() {
  const { items, fx } = useApp();
  const [view, setView] = useState("place");
  // Lo que normalmente no se usa en menos de un ano va aparte y no cuenta en el total.
  const { now, later } = horizon(items, today());
  const inMxn = (v, cur) => (cur === "MXN" ? v : fx ? v * fx : 0);
  const far = later.map((l) => ({ ...l, mxn: inMxn(l.value, l.item.account.currency) })).sort((a, b) => b.mxn - a.mxn);
  const { mxn, missing } = total(now, fx);
  const toMxn = (i) => inMxn(i.value, i.account.currency);
  const types = byType(now, fx);
  return { view, setView, fx, now, far, mxn, missing, toMxn, types, saved: far.reduce((s, l) => s + l.mxn, 0), gain: totalGain(now, fx),
    sorted: [...now].sort((a, b) => toMxn(b) - toMxn(a)),
    typed: Object.entries(types).map(([k, value]) => ({ id: k, name: TYPES[k].label, value, color: color(TYPES[k].c), text: money(value, "MXN", 0) })).sort((a, b) => b.value - a.value) };
}

export function Hero({ s }) {
  const router = useRouter();
  const { view, setView, fx, far, mxn, missing, toMxn, saved, gain: g, sorted, typed } = s;
  const slices = view === "place" ? sorted.filter((i) => toMxn(i) > 0).map((i) => ({ id: i.account.id, name: i.account.name, value: toMxn(i), color: i.color, text: money(toMxn(i), "MXN", 0) })) : typed;
  return <section className="hero stick">
    <Donut slices={slices} label={far.length ? "Patrimonio disponible" : "Tu patrimonio"} value={money(mxn, "MXN", 0)} onPick={(x) => view === "place" && router.push(`/cuenta/${x.id}`)}
      sub={<>{fx > 0 && <span className="usd">{money(mxn / fx, "USD", 0)}</span>}{g && <em className={g.gain < 0 ? "down" : "up"}>{signed(g.gain, "MXN", 0)}{g.invested > 0 && ` (${pct(g.gain / g.invested)})`}</em>}</>} />
    <div className="seg" role="radiogroup" aria-label="Cómo dividir tu patrimonio">
      <label><input type="radio" name="view" checked={view === "place"} onChange={() => setView("place")} /><span>Dónde está</span></label>
      <label><input type="radio" name="view" checked={view === "type"} onChange={() => setView("type")} /><span>En qué está</span></label>
    </div>
    {saved > 0 && <Link className="jump" href="/#largo">A largo plazo <b>{money(saved, "MXN", 0)}</b><Icon n="next" /></Link>}
    {missing > 0 && <p className="note bad" role="alert">No tenemos el tipo de cambio ahora. El total no incluye tus inversiones en dólares.</p>}
    {g?.partial > 0 && <p className="fine">Tu ganancia no incluye {g.partial === 1 ? "una cuenta" : `${g.partial} cuentas`} sin costo registrado.</p>}
  </section>;
}

// Cuanto pesa cada una en el total.
const Weight = ({ part, color }) => <div className="weight" aria-hidden="true"><i style={{ width: `${Math.max(1.5, part * 100)}%`, background: color }} /></div>;

export function Places({ s, current }) {
  const { items, pricesAt } = useApp();
  const { view, mxn, toMxn, sorted, typed } = s;
  return <section className="sec"><h2>{view === "place" ? "Tus plataformas" : "Tus activos"}</h2>
    {view === "place" ? <ul className="card rows">{sorted.map((i) => { const live = i.assets.filter((x) => !x.closed && x.value > 0); return (
      <li key={i.account.id}><Link className="row" href={`/cuenta/${i.account.id}`} aria-current={i.account.id === current ? "page" : undefined}>
        <span className="ava" style={{ "--k": i.color }}>{initials(i.account.name.replace(/^(Afore|Seguros) /, ""))}</span>
        <span className="grow"><b>{i.account.name}</b><small>{live.length ? live.slice(0, 2).map((x) => x.name).join(", ") + (live.length > 2 ? ` y ${live.length - 2} más` : "") : KINDS[i.account.kind].label}</small></span>
        <span className="end"><b>{i.account.kind === "seguro" && !i.value ? "Protección" : money(i.value, i.account.currency)}</b>
          {i.gain !== null ? <small className={i.gain < 0 ? "down" : "up"}>{signed(i.gain, i.account.currency)}</small> : mxn > 0 && i.value > 0 && <small>{((toMxn(i) / mxn) * 100).toFixed(1)}% del total</small>}</span>
        <Icon n="next" className="chev" /></Link>{mxn > 0 && toMxn(i) > 0 && <Weight part={toMxn(i) / mxn} color={i.color} />}</li>); })}</ul>
    : <ul className="card rows">{typed.map((t) => <li key={t.id}><div className="row" style={{ minHeight: 54 }}><i className="dot" style={{ "--k": t.color }} /><span className="grow">{t.name}</span><span className="end"><b>{t.text}</b><small>{((t.value / mxn) * 100).toFixed(1)}%</small></span></div><Weight part={t.value / mxn} color={t.color} /></li>)}</ul>}
    {pricesAt && items.some((i) => i.assets.some((a) => a.live)) && <p className="fine">Precios de las {new Date(pricesAt).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}, se actualizan cada 20 minutos.</p>}
  </section>;
}

// Columna izquierda al abrir una cuenta en pantalla ancha.
export function Side({ current }) {
  const s = useSummary();
  return s.now.length > 0 && <aside className="side" aria-label="Resumen"><Hero s={s} /><Places s={s} current={current} /></aside>;
}
