"use client";
import { useState } from "react";
import Link from "next/link";
import { useApp } from "../components/Provider";
import AddAccount from "../components/AddAccount";
import Later from "../components/Later";
import Dock from "../components/Dock";
import Icon, { Mark } from "../components/Icon";
import { Hero, Places, useSummary } from "../components/Summary";
import { upcoming } from "../lib/calc";
import { leave } from "../lib/leave";
import { reviewDate } from "../lib/profile";
import { day, money, today } from "../lib/ui";

export default function Home() {
  const { data, items, fx, udi, error } = useApp();
  const [adding, setAdding] = useState(false);
  const s = useSummary();
  const { far, mxn, saved } = s;
  const alone = s.now.length === 0; // solo tiene dinero a largo plazo
  const alerts = upcoming(data.policies, today());
  const due = reviewDate(data.profile.profiled_at) <= new Date();

  return (
    <div className="shell">
      <header className="hello"><Mark /><h1>Hola, {data.profile.display_name}</h1><button className="btn small" onClick={() => leave()}><Icon n="exit" />Salir</button></header>
      {fx > 0 && <dl className="rates"><div><dt>Dólar</dt><dd>{money(fx)}</dd></div>{udi && <div><dt>UDI</dt><dd>{money(udi, "MXN", 4)}</dd></div>}</dl>}
      {error && <p className="note bad" role="alert">{error}</p>}
      {due && <Link className="card remind" href="/perfil?nuevo=1"><Icon n="calendar" /><span><b>Revisa tu perfil</b><small>Ya pasaron 6 meses. Son 12 preguntas.</small></span><Icon n="next" className="chev" /></Link>}
      {items.length === 0 ? <main className="narrow stack">
        <section className="card stack"><h2>Agrega tu primera cuenta</h2><p className="hint">Elige dónde inviertes y dinos qué tienes dentro. Con una basta para empezar.</p><button className="btn primary" onClick={() => setAdding(true)}>Agregar cuenta</button></section>
      </main> : <main className={alone ? "narrow stack" : "home"}>
        {!alone && <Hero s={s} />}
        <div className="stack" style={{ gap: 28 }}>
          {!alone && <Places s={s} />}
          {far.length > 0 && <Later rows={far} total={saved} all={alone ? null : saved + mxn} fx={fx} />}
          {alerts.length > 0 && <section className="sec"><h2>Fechas de tus seguros</h2><ul className="card rows">{alerts.map((a) => <li key={a.policy.id + a.label}><Link className="row" href={`/cuenta/${a.policy.account_id}`}><span className="grow"><b>{items.find((i) => i.account.id === a.policy.account_id)?.account.name}</b><small className={a.overdue ? "down" : ""}>{a.label} {a.overdue ? "pasó el" : "el"} {day(a.date)}</small></span><Icon n="next" className="chev" /></Link></li>)}</ul></section>}
        </div>
      </main>}
      {fx > 0 && <p className="fine source"><span>El dólar se actualiza una vez al día.</span><a href="https://www.exchangerate-api.com" rel="noreferrer" target="_blank">Rates By Exchange Rate API</a>{udi && <span>UDI: Banco de México.</span>}</p>}
      <Dock />
      {adding && <AddAccount onClose={() => setAdding(false)} />}
    </div>
  );
}
