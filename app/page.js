"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "../components/Provider";
import AddAccount from "../components/AddAccount";
import Later from "../components/Later";
import Dock from "../components/Dock";
import Donut from "../components/Donut";
import Icon from "../components/Icon";
import ProfileCard from "../components/ProfileCard";
import { byType, total, totalGain, upcoming } from "../lib/calc";
import { horizon } from "../lib/horizon";
import { leave } from "../lib/leave";
import { reviewDate } from "../lib/profile";
import { KINDS, TYPES, color, day, initials, money, pct, signed, today } from "../lib/ui";

const RISKY = ["accion", "etf", "fibra", "cripto"];

export default function Home() {
  const { data, items, fx, udi, error, pricesAt } = useApp();
  const router = useRouter();
  const [view, setView] = useState("place");
  const [adding, setAdding] = useState(false);
  // Lo que normalmente no se usa en menos de un ano va aparte y no cuenta en el total.
  const { now, later } = horizon(items, today());
  const inMxn = (v, cur) => (cur === "MXN" ? v : fx ? v * fx : 0);
  const far = later.map((l) => ({ ...l, mxn: inMxn(l.value, l.item.account.currency) })).sort((a, b) => b.mxn - a.mxn);
  const { mxn, missing } = total(now, fx), saved = far.reduce((s, l) => s + l.mxn, 0);
  const g = totalGain(now, fx);
  const toMxn = (i) => inMxn(i.value, i.account.currency);
  const sorted = [...now].sort((a, b) => toMxn(b) - toMxn(a));
  const types = byType(now, fx);
  const typed = Object.entries(types).map(([k, value]) => ({ id: k, name: TYPES[k].label, value, color: color(TYPES[k].c), text: money(value, "MXN", 0) })).sort((a, b) => b.value - a.value);
  const slices = view === "place" ? sorted.filter((i) => toMxn(i) > 0).map((i) => ({ id: i.account.id, name: i.account.name, value: toMxn(i), color: i.color, text: money(toMxn(i), "MXN", 0) })) : typed;
  const alone = now.length === 0; // solo tiene dinero a largo plazo
  const alerts = upcoming(data.policies, today());
  const risky = mxn > 0 ? RISKY.reduce((s, k) => s + (types[k] || 0), 0) / mxn : 0;
  const review = reviewDate(data.profile.profiled_at), due = review <= new Date();

  return (
    <div className="shell">
      <header className="hello"><h1>Hola, {data.profile.display_name}</h1><button className="btn small" onClick={() => leave()}><Icon n="exit" />Salir</button></header>
      {fx > 0 && <dl className="rates"><div><dt>Dólar</dt><dd>{money(fx)}</dd></div>{udi && <div><dt>UDI</dt><dd>{money(udi, "MXN", 4)}</dd></div>}</dl>}
      {error && <p className="note bad" role="alert">{error}</p>}
      {items.length === 0 ? <main className="narrow stack">
        <section className="card stack"><h2>Agrega tu primera cuenta</h2><p className="hint">Elige dónde inviertes y dinos qué tienes dentro. Con una basta para empezar.</p><button className="btn primary" onClick={() => setAdding(true)}>Agregar cuenta</button></section>
        {Profile()}
      </main> : <main className={alone ? "narrow stack" : "home"}>
        {!alone && <section className="hero stick">
          <Donut slices={slices} label={later.length ? "Patrimonio disponible" : "Tu patrimonio"} value={money(mxn, "MXN", 0)} onPick={(x) => view === "place" && router.push(`/cuenta/${x.id}`)}
            sub={<>{fx > 0 && <span className="usd">{money(mxn / fx, "USD", 0)}</span>}{g && <em className={g.gain < 0 ? "down" : "up"}>{signed(g.gain, "MXN", 0)}{g.invested > 0 && ` (${pct(g.gain / g.invested)})`}</em>}</>} />
          <div className="seg" role="radiogroup" aria-label="Cómo dividir tu patrimonio">
            <label><input type="radio" name="view" checked={view === "place"} onChange={() => setView("place")} /><span>Dónde está</span></label>
            <label><input type="radio" name="view" checked={view === "type"} onChange={() => setView("type")} /><span>En qué está</span></label>
          </div>
          {saved > 0 && <button className="jump" onClick={() => document.getElementById("largo").scrollIntoView({ behavior: "smooth", block: "center" })}>A largo plazo <b>{money(saved, "MXN", 0)}</b><Icon n="next" /></button>}
          {missing > 0 && <p className="note bad" role="alert">No tenemos el tipo de cambio ahora. El total no incluye tus inversiones en dólares.</p>}
          {g?.partial > 0 && <p className="fine">Tu ganancia no incluye {g.partial === 1 ? "una cuenta" : `${g.partial} cuentas`} sin costo registrado.</p>}
        </section>}
        <div className="stack" style={{ gap: 28 }}>
          {!alone && <section className="sec"><h2>{view === "place" ? "Tus plataformas" : "Tus activos"}</h2>
            {view === "place" ? <ul className="card rows">{sorted.map((i) => { const live = i.assets.filter((x) => !x.closed && x.value > 0); return (
              <li key={i.account.id}><Link className="row" href={`/cuenta/${i.account.id}`}>
                <span className="ava" style={{ "--k": i.color }}>{initials(i.account.name.replace(/^(Afore|Seguros) /, ""))}</span>
                <span className="grow"><b>{i.account.name}</b><small>{live.length ? live.slice(0, 2).map((x) => x.name).join(", ") + (live.length > 2 ? ` y ${live.length - 2} más` : "") : KINDS[i.account.kind].label}</small></span>
                <span className="end"><b>{i.account.kind === "seguro" && !i.value ? "Protección" : money(i.value, i.account.currency)}</b>
                  {i.gain !== null ? <small className={i.gain < 0 ? "down" : "up"}>{signed(i.gain, i.account.currency)}</small> : mxn > 0 && i.value > 0 && <small>{((toMxn(i) / mxn) * 100).toFixed(1)}% del total</small>}</span>
                <Icon n="next" className="chev" /></Link></li>); })}</ul>
            : <ul className="card rows">{typed.map((t) => <li key={t.id} className="row" style={{ minHeight: 54 }}><i className="dot" style={{ "--k": t.color }} /><span className="grow">{t.name}</span><span className="end"><b>{t.text}</b><small>{((t.value / mxn) * 100).toFixed(1)}%</small></span></li>)}</ul>}
            {pricesAt && items.some((i) => i.assets.some((a) => a.live)) && <p className="fine">Precios de las {new Date(pricesAt).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}, se actualizan cada 20 minutos.</p>}
          </section>}
          {later.length > 0 && <Later rows={far} total={saved} all={alone ? null : saved + mxn} fx={fx} />}
          {alerts.length > 0 && <section className="sec"><h2>Fechas de tus seguros</h2><ul className="card rows">{alerts.map((a) => <li key={a.policy.id + a.label}><Link className="row" href={`/cuenta/${a.policy.account_id}`}><span className="grow"><b>{items.find((i) => i.account.id === a.policy.account_id)?.account.name}</b><small className={a.overdue ? "down" : ""}>{a.label} {a.overdue ? "pasó el" : "el"} {day(a.date)}</small></span><Icon n="next" className="chev" /></Link></li>)}</ul></section>}
          {Profile()}
        </div>
      </main>}
      {fx > 0 && <p className="fine source"><span>El dólar se actualiza una vez al día.</span><a href="https://www.exchangerate-api.com" rel="noreferrer" target="_blank">Rates By Exchange Rate API</a>{udi && <span>UDI: Banco de México.</span>}</p>}
      <Dock />
      {adding && <AddAccount onClose={() => setAdding(false)} />}
    </div>
  );

  function Profile() {
    return <div className="sec"><h2>Tu perfil</h2><ProfileCard profile={data.profile.risk_profile}>
      {risky > 0 && <p>Hoy tienes {Math.round(risky * 100)}% de tu dinero en acciones, ETF, FIBRAs y cripto{later.length > 0 ? ", sin contar lo de largo plazo" : ""}.</p>}
      {due ? <Link className="btn primary" href="/perfil?nuevo=1">Actualizar mi perfil</Link> : <Link className="link" href="/perfil">Ver mi perfil</Link>}
      <small>{due ? "Ya pasaron 6 meses. Revisa si algo cambió." : `Te recomendamos revisarlo en ${review.toLocaleDateString("es-MX", { month: "long", year: "numeric" })}.`}</small>
    </ProfileCard></div>;
  }
}
