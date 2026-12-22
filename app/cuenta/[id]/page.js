"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "../../../components/Provider";
import Sheet, { Money } from "../../../components/Sheet";
import PolicyFields, { cleanPolicy, emptyPolicy } from "../../../components/PolicyFields";
import { isMarket, positions } from "../../../lib/calc";
import { supabase, errorText } from "../../../lib/supabase";
import { FREQ, KINDS, POLICY, TX, day, money, qty, today } from "../../../lib/ui";

export default function Account() {
  const { id } = useParams();
  const router = useRouter();
  const { items, reload } = useApp();
  const [sheet, setSheet] = useState(null);
  const [error, setError] = useState("");
  const item = items.find((i) => i.account.id === id);
  if (!item) return <div className="center"><p>Esta cuenta no existe o la borraste.</p><Link className="btn" href="/">Ver mis cuentas</Link></div>;
  const { account: a, policy, txs, snaps } = item;
  const market = isMarket(a.kind);
  const pos = market ? positions(txs) : [];
  const history = [...txs.map((t) => ({ ...t, date: t.occurred_on, table: "transactions" })), ...snaps.map((s) => ({ ...s, date: s.as_of, table: "balance_snapshots" }))]
    .sort((x, y) => y.date.localeCompare(x.date) || y.created_at.localeCompare(x.created_at));

  const remove = async (table, rowId, question) => {
    if (!window.confirm(question)) return;
    setError("");
    const { error } = await supabase.from(table).delete().eq("id", rowId);
    if (error) return setError(errorText(error));
    if (table === "accounts") router.push("/");
    await reload();
  };

  return (
    <div className="shell">
      <header className="top"><Link className="btn small" href="/">Mis cuentas</Link></header>
      <main className="detail">
        <section>
          <h1>{a.name}</h1>
          <p className="sub"><i style={{ background: KINDS[a.kind].color }} />{KINDS[a.kind].label}{item.institution && item.institution !== a.name ? ` en ${item.institution}` : ""}</p>
          {a.kind === "seguro" ? <Policy p={policy} cur={a.currency} /> : <>
            <p className="big">{money(item.value, a.currency)}</p>
            <p className="hint">{item.estimated ? "Es lo que has aportado. Registra cuánto vale hoy para ver tu ganancia." : `Valor registrado el ${day(item.asOf)}, más lo que moviste después.`}</p>
            {item.gain !== null && <p className={item.gain < 0 ? "gain down" : "gain up"}>{item.gain < 0 ? "Pierdes" : "Ganas"} {money(Math.abs(item.gain), a.currency)} <span>({((item.gain / item.gainBase) * 100).toFixed(1)}% de lo aportado)</span></p>}
          </>}
          <div className="actions">
            {a.kind === "seguro" ? <button className="btn primary" onClick={() => setSheet("policy")}>Editar seguro</button> : <>
              <button className="btn primary" onClick={() => setSheet("value")}>Actualizar valor</button>
              <button className="btn" onClick={() => setSheet("tx")}>Registrar movimiento</button></>}
          </div>
          {error && <p className="note bad" role="alert">{error}</p>}
        </section>
        <section>
          {pos.length > 0 && <><h2>Lo que tienes, a precio de compra</h2><ul className="slab rows">{pos.map((p) => <li key={p.symbol} className="row"><span><b>{p.symbol}</b><small>{qty(p.quantity)} {p.quantity === 1 ? "título" : "títulos"}</small></span><span className="right"><b>{money(p.cost, a.currency)}</b><small>Costo promedio {money(p.cost / p.quantity, a.currency)}</small></span></li>)}</ul></>}
          {history.length > 0 && <><h2>Historial</h2><ul className="slab rows">{history.map((h) => {
            const snap = h.table === "balance_snapshots";
            return <li key={h.id} className="row"><span><b>{snap ? "Valor actualizado" : TX[h.kind]}{h.symbol ? ` de ${h.symbol}` : ""}</b><small>{day(h.date)}{h.quantity ? `, ${qty(Number(h.quantity))} títulos` : ""}</small>{h.note && <small>{h.note}</small>}</span>
              <span className="right"><b>{money(Number(snap ? h.value : h.amount), a.currency)}</b><button className="text" onClick={() => remove(h.table, h.id, "¿Borrar este registro? No se puede deshacer.")}>Borrar</button></span></li>;
          })}</ul></>}
          <button className="text danger" onClick={() => remove("accounts", a.id, `¿Borrar ${a.name} y todo su historial? No se puede deshacer.`)}>Borrar esta cuenta</button>
        </section>
      </main>
      {sheet === "value" && <ValueSheet a={a} value={item.value} onClose={() => setSheet(null)} />}
      {sheet === "tx" && <TxSheet a={a} market={market} pos={pos} onClose={() => setSheet(null)} />}
      {sheet === "policy" && <PolicySheet a={a} policy={policy} onClose={() => setSheet(null)} />}
    </div>
  );
}

function Policy({ p, cur }) {
  if (!p) return <p className="hint">Faltan los datos de este seguro.</p>;
  const rows = [["Tipo", POLICY[p.policy_type]], ["Suma asegurada", p.insured_amount && money(Number(p.insured_amount), cur)], ["Valor de rescate", p.surrender_value && money(Number(p.surrender_value), cur)],
    ["Costo", p.premium && `${money(Number(p.premium), cur)} ${FREQ[p.premium_frequency] || ""}`], ["Se renueva", p.renews_on && day(p.renews_on)], ["Termina", p.matures_on && day(p.matures_on)]].filter((r) => r[1]);
  return <><dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p className="hint">Solo el valor de rescate se suma a tu patrimonio.</p></>;
}

// Envuelve guardar, recargar y mostrar errores
function useSave(onClose) {
  const { reload } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (query) => {
    setBusy(true); setError("");
    try { const { error } = await query; if (error) throw error; await reload(); onClose(); }
    catch (e) { setError(errorText(e)); setBusy(false); }
  };
  const foot = (label) => <>{error && <p className="note bad" role="alert">{error}</p>}<button className="btn primary" disabled={busy}>{busy ? "Guardando…" : label}</button></>;
  return { run, foot, setError };
}

function ValueSheet({ a, value, onClose }) {
  const { run, foot } = useSave(onClose);
  const [v, setV] = useState(String(Math.round(value * 100) / 100));
  const [d, setD] = useState(today());
  return <Sheet title="Actualizar valor" onClose={onClose}><form onSubmit={(e) => { e.preventDefault(); run(supabase.from("balance_snapshots").upsert({ account_id: a.id, as_of: d, value: Number(v) }, { onConflict: "account_id,as_of" })); }}>
    <Money label="¿Cuánto vale?" currency={a.currency} required value={v} onChange={(e) => setV(e.target.value)} hint="Copia el saldo que ves en la app o en tu estado de cuenta." />
    <label>Fecha<input type="date" required max={today()} value={d} onChange={(e) => setD(e.target.value)} /></label>
    {foot("Guardar valor")}
  </form></Sheet>;
}

function TxSheet({ a, market, pos, onClose }) {
  const { run, foot, setError } = useSave(onClose);
  const kinds = market ? ["compra", "venta", "dividendo"] : ["deposito", "retiro"];
  const [f, setF] = useState({ kind: kinds[0], symbol: "", quantity: "", amount: "", date: today(), note: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const trade = f.kind === "compra" || f.kind === "venta";
  const save = (e) => {
    e.preventDefault();
    const symbol = f.symbol.trim().toUpperCase();
    if (f.kind === "venta") {
      const have = pos.find((p) => p.symbol === symbol)?.quantity || 0;
      if (Number(f.quantity) > have + 1e-9) return setError(have ? `Solo tienes ${qty(have)} de ${symbol}.` : `No tienes ${symbol} en esta cuenta.`);
    }
    run(supabase.from("transactions").insert({ account_id: a.id, kind: f.kind, symbol: market && symbol ? symbol : null, quantity: trade ? Number(f.quantity) : null,
      unit_price: trade ? Number(f.amount) / Number(f.quantity) : null, amount: Number(f.amount), occurred_on: f.date, note: f.note.trim() || null }));
  };
  return <Sheet title="Registrar movimiento" onClose={onClose}><form onSubmit={save}>
    <div className="seg" role="radiogroup" aria-label="Tipo de movimiento">{kinds.map((k) => <label key={k}><input type="radio" name="kind" checked={f.kind === k} onChange={() => setF({ ...f, kind: k })} /><span>{TX[k]}</span></label>)}</div>
    {market && <div className="two"><label>{a.kind === "cripto" ? "Moneda" : "Clave"}<input required={trade} maxLength={30} autoCapitalize="characters" placeholder={a.kind === "cripto" ? "BTC" : "AAPL"} value={f.symbol} onChange={set("symbol")} /></label>
      {trade && <label>Cantidad<input type="number" inputMode="decimal" min="0.0000000001" step="any" required value={f.quantity} onChange={set("quantity")} /></label>}</div>}
    <Money label={f.kind === "compra" ? "Total que pagaste" : f.kind === "venta" ? "Total que recibiste" : "Monto"} currency={a.currency} required min="0.01" value={f.amount} onChange={set("amount")} hint={trade ? "Con comisiones incluidas." : undefined} />
    <label>Fecha<input type="date" required max={today()} value={f.date} onChange={set("date")} /></label>
    <label>Nota<input maxLength={500} value={f.note} onChange={set("note")} /></label>
    {foot("Registrar")}
  </form></Sheet>;
}

function PolicySheet({ a, policy, onClose }) {
  const { run, foot } = useSave(onClose);
  const [p, setP] = useState(policy || emptyPolicy);
  const save = (e) => { e.preventDefault(); const t = supabase.from("insurance_policies"); run(policy ? t.update(cleanPolicy(p)).eq("id", policy.id) : t.insert({ account_id: a.id, currency: a.currency, ...cleanPolicy(p) })); };
  return <Sheet title="Editar seguro" onClose={onClose}><form onSubmit={save}><PolicyFields value={p} onChange={setP} currency={a.currency} />{foot("Guardar cambios")}</form></Sheet>;
}
