"use client";
import { useState } from "react";
import Link from "next/link";
import { useApp } from "../components/Provider";
import AddAccount from "../components/AddAccount";
import { Mark } from "../components/Auth";
import { total, upcoming } from "../lib/calc";
import { KINDS, day, money, today } from "../lib/ui";

export default function Home() {
  const { data, items, fx, error } = useApp();
  const [adding, setAdding] = useState(false);
  const { mxn, missing } = total(items, fx);
  const groups = Object.entries(KINDS).map(([kind, k]) => {
    const rows = items.filter((i) => i.account.kind === kind);
    return { kind, ...k, rows, mxn: total(rows, fx).mxn };
  }).filter((g) => g.rows.length);
  const alerts = upcoming(data.policies, today());
  const nameOf = (id) => items.find((i) => i.account.id === id)?.account.name;
  const inMxn = (i) => (i.account.currency === "MXN" ? i.value : fx ? i.value * fx : null);

  return (
    <div className="shell">
      <header className="top"><span className="brand"><Mark /> Portafolio</span><Link className="btn small" href="/ajustes">Ajustes</Link></header>
      {error && <p className="note bad" role="alert">{error}</p>}
      <main className="home">
        <section className="worth">
          <h1>Hola, {data.profile.display_name}. Tienes</h1>
          <p className="big">{money(mxn, "MXN", 0)}</p>
          {missing > 0 && <p className="note bad" role="alert">No tenemos el tipo de cambio en este momento. El total no incluye {missing === 1 ? "una cuenta" : `${missing} cuentas`} en dólares.</p>}
          {mxn > 0 && <>
            <div className="groove" role="img" aria-label={groups.filter((g) => g.mxn > 0).map((g) => `${g.label} ${Math.round((g.mxn / mxn) * 100)}%`).join(", ")}>
              {groups.filter((g) => g.mxn > 0).map((g) => <i key={g.kind} style={{ background: g.color, flexGrow: g.mxn }} />)}
            </div>
            <ul className="legend">{groups.filter((g) => g.mxn > 0).map((g) => <li key={g.kind}><i style={{ background: g.color }} />{g.label}<b>{((g.mxn / mxn) * 100).toFixed(1)}%</b></li>)}</ul>
          </>}
          {fx && items.some((i) => i.account.currency === "USD") && <p className="fine">Dólar a {money(fx)}. <a href="https://www.exchangerate-api.com" rel="noreferrer" target="_blank">Rates By Exchange Rate API</a></p>}
          {alerts.length > 0 && <div className="alerts"><h2>Fechas de tus seguros</h2><ul>{alerts.map((a) => (
            <li key={a.policy.id + a.label}><Link href={`/cuenta/${a.policy.account_id}`}>{nameOf(a.policy.account_id)}</Link><span className={a.overdue ? "down" : ""}>{a.label} {a.overdue ? "pasó el" : "el"} {day(a.date)}</span></li>
          ))}</ul></div>}
        </section>
        <section className="list">
          {groups.length === 0 && <div className="slab empty"><h2>Agrega tu primera cuenta</h2><p>Empieza por la que más usas. Solo necesitas saber cuánto vale hoy.</p><button className="btn primary" onClick={() => setAdding(true)}>Agregar cuenta</button></div>}
          {groups.map((g) => (
            <div key={g.kind} className="group">
              <h2><i style={{ background: g.color }} />{g.label}<span>{money(g.mxn, "MXN", 0)}</span></h2>
              <ul className="slab rows">{g.rows.map((i) => (
                <li key={i.account.id}><Link href={`/cuenta/${i.account.id}`}>
                  <span><b>{i.account.name}</b>{i.institution && i.institution !== i.account.name && <small>{i.institution}</small>}{i.estimated && i.value > 0 && <small>Según lo aportado</small>}</span>
                  <span className="right"><b>{i.account.kind === "seguro" && !i.value ? "Protección" : money(i.value, i.account.currency)}</b>
                    {i.account.currency !== "MXN" && inMxn(i) !== null && <small>{money(inMxn(i), "MXN", 0)} MXN</small>}
                    {i.gain !== null && <small className={i.gain < 0 ? "down" : "up"}>{i.gain < 0 ? "Pierdes" : "Ganas"} {money(Math.abs(i.gain), i.account.currency)}</small>}</span>
                </Link></li>
              ))}</ul>
            </div>
          ))}
        </section>
      </main>
      {groups.length > 0 && <button className="fab" aria-label="Agregar cuenta" onClick={() => setAdding(true)}>+</button>}
      {adding && <AddAccount onClose={() => setAdding(false)} />}
    </div>
  );
}
