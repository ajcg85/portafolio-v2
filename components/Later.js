"use client";
import { useState } from "react";
import Link from "next/link";
import { KINDS, day, initials, money, signed } from "../lib/ui";
import Icon from "./Icon";

// Dinero con horizonte mayor a un ano: Afore, planes de retiro, seguros y lo que vence despues. No cuenta en el total de arriba.
export default function Later({ rows, total, all, fx }) {
  const [sel, setSel] = useState(null);
  const list = rows.map((l) => ({ ...l, account: l.item.account, color: l.item.color, name: l.asset ? l.asset.name : l.item.account.name }));
  const bars = list.filter((l) => l.mxn > 0), on = bars.find((l) => l.id === sel);
  const text = (l) => (l.asset ? `${l.account.name}, vence el ${day(l.asset.matures_on)}` : l.account.kind === "seguro" ? (l.value ? "Valor de rescate" : "Seguro") : l.item.assets.some((x) => x.asset_type === "vivienda" && x.value > 0) ? "Afore y vivienda" : KINDS[l.account.kind].label);
  return <section className="sec" id="largo"><h2>A largo plazo</h2><div className="card rows later">
    {total > 0 && <><p className="top"><small>{on ? on.name : "En total"}</small><strong>{money(on ? on.mxn : total, "MXN", 0)}</strong><small>{on ? `${((on.mxn / total) * 100).toFixed(1)}% de tu largo plazo` : fx > 0 && money(total / fx, "USD", 0)}</small></p>
      {bars.length > 1 && <div className={on ? "strip on" : "strip"} onPointerLeave={(e) => { if (e.pointerType === "mouse") setSel(null); }}>{bars.map((i) => <button key={i.id} className={i.id === sel ? "sel" : ""} style={{ "--k": i.color, flex: `${i.mxn / total} 1 0` }} aria-pressed={i.id === sel} aria-label={`${i.name}: ${money(i.mxn, "MXN", 0)}`}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") setSel(i.id); }} onClick={() => setSel(i.id)}><i /></button>)}</div>}</>}
    <ul>{list.map((i) => <li key={i.id} style={{ borderTop: total > 0 || i !== list[0] ? "1px solid var(--line)" : 0 }}><Link className="row" href={`/cuenta/${i.account.id}`}>
      <span className="ava" style={{ "--k": i.color }}>{initials(i.name.replace(/^(Afore|Seguros) /, ""))}</span>
      <span className="grow"><b>{i.name}</b><small>{text(i)}</small></span>
      <span className="end"><b>{i.account.kind === "seguro" && !i.value ? "Protección" : money(i.value, i.account.currency)}</b>{i.gain !== null && (i.asset || i.account.kind === "ppr") && <small className={i.gain < 0 ? "down" : "up"}>{signed(i.gain, i.account.currency)}</small>}</span><Icon n="next" className="chev" /></Link></li>)}</ul>
  </div>{total > 0 && <p className="fine">Es dinero que normalmente no usarías en menos de un año{all ? `, por eso no lo sumamos arriba. Todo junto son ${money(all, "MXN", 0)}` : ""}.</p>}</section>;
}
