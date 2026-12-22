"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "../../../components/Provider";
import Sheet, { Money } from "../../../components/Sheet";
import AssetEditor, { blank, collect } from "../../../components/AssetEditor";
import PolicyFields, { cleanPolicy, emptyPolicy } from "../../../components/PolicyFields";
import { breakdown } from "../../../lib/calc";
import { supabase, errorText } from "../../../lib/supabase";
import { ASSETS, FREQ, KINDS, KIND_ASSETS, POLICY, TX, day, money, qty, today } from "../../../lib/ui";

const REST = "rest";
const round = (n) => String(Math.round(n * 100) / 100);

export default function Account() {
  const { id } = useParams();
  const router = useRouter();
  const { items, reload } = useApp();
  const [sheet, setSheet] = useState(null);
  const [error, setError] = useState("");
  const item = items.find((i) => i.account.id === id);
  if (!item) return <div className="center"><p>Esta cuenta no existe o la borraste.</p><Link className="btn" href="/">Ver mis cuentas</Link></div>;
  const { account: a, policy, txs, snaps, assets, rest } = item;
  const seguro = a.kind === "seguro";
  const live = assets.filter((x) => !x.closed);
  const loose = !seguro && rest.value > 0;
  const nameOf = (assetId) => assets.find((x) => x.id === assetId)?.name;
  const history = [...txs.map((t) => ({ ...t, date: t.occurred_on, table: "transactions" })), ...snaps.map((s) => ({ ...s, date: s.as_of, table: "balance_snapshots" }))]
    .sort((x, y) => y.date.localeCompare(x.date) || y.created_at.localeCompare(x.created_at));
  const close = () => setSheet(null);

  const remove = async (table, rowId, question) => {
    if (!window.confirm(question)) return;
    setError("");
    const { error } = await supabase.from(table).delete().eq("id", rowId);
    if (error) return setError(errorText(error));
    close();
    if (table === "accounts") router.push("/");
    await reload();
  };
  const slices = [...live.filter((x) => x.value > 0).map((x) => ({ id: x.id, name: x.name, value: x.value, color: ASSETS[x.asset_type].color })), ...(loose ? [{ id: REST, name: "Sin desglosar", value: rest.value, color: ASSETS.sin.color }] : [])];
  const open = assets.find((x) => x.id === sheet?.asset);

  return (
    <div className="shell">
      <header className="top"><Link className="btn small" href="/">Mis cuentas</Link></header>
      <main className="detail">
        <section>
          <h1>{a.name}</h1>
          <p className="sub"><i style={{ background: KINDS[a.kind].color }} />{KINDS[a.kind].label}{item.institution && item.institution !== a.name ? ` en ${item.institution}` : ""}</p>
          {seguro ? <Policy p={policy} cur={a.currency} /> : <>
            <p className="big">{money(item.value, a.currency)}</p>
            {item.value > 0 && <p className="hint">{item.estimated ? "Parte de este valor es lo que has aportado. Actualiza los valores para ver tu ganancia." : `Con valores del ${day(item.asOf)}, más lo que moviste después.`}</p>}
            {item.gain !== null && <p className={item.gain < 0 ? "gain down" : "gain up"}>{item.gain < 0 ? "Pierdes" : "Ganas"} {money(Math.abs(item.gain), a.currency)} <span>({((item.gain / item.invested) * 100).toFixed(1)}% de lo aportado)</span></p>}
            {slices.length > 1 && <div className="groove" role="img" aria-label={slices.map((x) => `${x.name} ${Math.round((x.value / item.value) * 100)}%`).join(", ")}>{slices.map((x) => <i key={x.id} style={{ background: x.color, flexGrow: x.value }} />)}</div>}
          </>}
          <div className="actions">
            {seguro ? <button className="btn primary" onClick={() => setSheet({ is: "policy" })}>Editar seguro</button> : <>
              <button className="btn primary" onClick={() => setSheet({ is: "assets" })}>Agregar activos</button>
              <button className="btn" onClick={() => setSheet({ is: "values" })}>Actualizar valores</button>
              <button className="btn" onClick={() => setSheet({ is: "tx" })}>Registrar movimiento</button></>}
          </div>
          {error && <p className="note bad" role="alert">{error}</p>}
        </section>
        <section>
          {!seguro && live.length === 0 && loose && <div className="note"><b>Solo tenemos el total de esta cuenta.</b> Agrega tus activos para ver en qué se divide. Lo que agregues se descuenta del total, no se suma dos veces.</div>}
          {(live.length > 0 || loose) && <><h2>Lo que tienes dentro</h2><ul className="slab rows">
            {live.map((x) => <li key={x.id}><button className="rowbtn" onClick={() => setSheet({ is: "asset", asset: x.id })}>
              <span><b>{x.name}</b><small>{ASSETS[x.asset_type].one}{x.quantity !== null ? `, ${qty(x.quantity)}` : ""}</small></span>
              <span className="right"><b>{money(x.value, a.currency)}</b>
                {item.value > 0 && <small>{((x.value / item.value) * 100).toFixed(1)}% de la cuenta</small>}
                {x.gain !== null && <small className={x.gain < 0 ? "down" : "up"}>{x.gain < 0 ? "Pierdes" : "Ganas"} {money(Math.abs(x.gain), a.currency)}</small>}</span>
            </button></li>)}
            {loose && <li className="row"><span><b>Sin desglosar</b><small>Falta decir en qué está</small></span><span className="right"><b>{money(rest.value, a.currency)}</b><small>{((rest.value / item.value) * 100).toFixed(1)}% de la cuenta</small></span></li>}
          </ul></>}
          {history.length > 0 && <details><summary>Historial ({history.length})</summary><ul className="slab rows">{history.map((h) => {
            const snap = h.table === "balance_snapshots", amount = snap ? h.value : h.amount;
            return <li key={h.id} className="row"><span><b>{snap ? "Valor" : TX[h.kind]}{h.asset_id ? `: ${nameOf(h.asset_id)}` : ""}</b><small>{day(h.date)}{h.quantity ? `, ${qty(Number(h.quantity))} títulos` : ""}</small>{h.note && <small>{h.note}</small>}</span>
              <span className="right"><b>{amount === null ? "Costo sin registrar" : money(Number(amount), a.currency)}</b><button className="text" onClick={() => remove(h.table, h.id, "¿Borrar este registro? Los totales se vuelven a calcular. No se puede deshacer.")}>Borrar</button></span></li>;
          })}</ul></details>}
          <div className="links"><button onClick={() => setSheet({ is: "name" })}>Cambiar nombre</button><button className="down" onClick={() => remove("accounts", a.id, `¿Borrar ${a.name} y todo su historial? No se puede deshacer.`)}>Borrar esta cuenta</button></div>
        </section>
      </main>
      {sheet?.is === "assets" && <AssetsSheet a={a} rest={rest} taken={assets} onClose={close} />}
      {sheet?.is === "values" && <ValuesSheet a={a} live={live} rest={rest} onClose={close} />}
      {sheet?.is === "tx" && <TxSheet key={sheet.asset + sheet.kind} a={a} live={live} rest={rest} loose={loose} start={sheet} onClose={close} onNew={() => setSheet({ is: "assets" })} />}
      {sheet?.is === "policy" && <PolicySheet a={a} policy={policy} onClose={close} />}
      {sheet?.is === "name" && <NameSheet table="accounts" row={a} title="Cambiar nombre" onClose={close} />}
      {sheet?.is === "rename" && open && <NameSheet table="assets" row={open} types={KIND_ASSETS[a.kind]} title="Corregir activo" onClose={close} />}
      {sheet?.is === "asset" && open && <Sheet title={open.name} onClose={() => setSheet((s) => (s?.is === "asset" ? null : s))}>
        <dl className="facts">{[["Tipo", ASSETS[open.asset_type].one], ["Vale", money(open.value, a.currency)], ["Tienes", open.quantity !== null && qty(open.quantity)], ["Costo promedio", open.average && money(open.average, a.currency)],
          ["Has puesto", open.known && money(open.invested, a.currency)], ["Dividendos e intereses", open.income > 0 && money(open.income, a.currency)], [open.gain < 0 ? "Pierdes" : "Ganas", open.gain !== null && `${money(Math.abs(open.gain), a.currency)} (${((open.gain / open.invested) * 100).toFixed(1)}%)`],
          ["Valor del", open.asOf && day(open.asOf)]].filter((r) => r[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="actions">{movesFor(open).map((k) => <button key={k} className="btn" onClick={() => setSheet({ is: "tx", asset: open.id, kind: k })}>{TX[k]}</button>)}</div>
        <div className="links"><button onClick={() => setSheet({ is: "rename", asset: open.id })}>Corregir nombre o tipo</button><button className="down" onClick={() => remove("assets", open.id, `¿Borrar ${open.name} y su historial? Úsalo si lo capturaste mal; si lo vendiste, registra la venta. No se puede deshacer.`)}>Borrar activo</button></div>
      </Sheet>}
    </div>
  );
}

const movesFor = (x) => (x?.quantity != null ? ["compra", "venta", "dividendo"] : ["deposito", "retiro", "interes"]);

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
    try {
      const { error } = await query;
      if (error?.code === "23505") throw Object.assign(new Error(), { text: "Ya hay un activo con ese nombre en la cuenta." });
      if (error) throw error;
      await reload(); onClose();
    } catch (e) { setError(e.text || errorText(e)); setBusy(false); }
  };
  const foot = (label) => <>{error && <p className="note bad" role="alert">{error}</p>}<button className="btn primary" disabled={busy}>{busy ? "Guardando…" : label}</button></>;
  return { run, foot, setError };
}

function AssetsSheet({ a, rest, taken, onClose }) {
  const { run, foot, setError } = useSave(onClose);
  const [state, setState] = useState({ items: [], draft: blank(a.kind) });
  const [inside, setInside] = useState(true);
  const has = rest.value > 0;
  const sum = state.items.reduce((s, i) => s + i.value, 0) + (Number(state.draft.value) || 0);
  const save = (e) => {
    e.preventDefault();
    const got = collect(state, taken);
    if (got.error) return setError(got.error);
    const b = has && inside ? breakdown(rest, got.items) : {};
    run(supabase.rpc("add_assets", { p_account_id: a.id, p_assets: got.items, p_as_of: today(), p_remaining: b.remaining ?? null, p_transfer: b.transfer ?? null }));
  };
  return <Sheet title="Agregar activos" onClose={onClose}><form onSubmit={save}>
    {has && <label className="choice"><input type="checkbox" checked={inside} onChange={(e) => setInside(e.target.checked)} /><span>Son parte de los {money(rest.value, a.currency)} que ya registré</span></label>}
    <AssetEditor kind={a.kind} currency={a.currency} state={state} onChange={setState} taken={taken} onError={setError} />
    {has && inside && sum > 0 && <p className="note" role="status">{sum > rest.value + 0.005 ? `Suman ${money(sum - rest.value, a.currency)} más que el total que tenías. El total de la cuenta va a subir.` : sum > rest.value - 0.005 ? "Con esto la cuenta queda desglosada por completo." : `Faltarían ${money(rest.value - sum, a.currency)} por desglosar.`}</p>}
    {foot("Guardar activos")}
  </form></Sheet>;
}

function ValuesSheet({ a, live, rest, onClose }) {
  const { run, foot } = useSave(onClose);
  const rows = [...live.map((x) => ({ id: x.id, name: x.name, value: x.value })), ...(rest.value > 0 || !live.length ? [{ id: REST, name: live.length ? "Sin desglosar" : "¿Cuánto vale la cuenta?", value: rest.value }] : [])];
  const [v, setV] = useState(Object.fromEntries(rows.map((r) => [r.id, round(r.value)])));
  const [d, setD] = useState(today());
  const save = (e) => {
    e.preventDefault();
    run(supabase.from("balance_snapshots").upsert(rows.map((r) => ({ account_id: a.id, asset_id: r.id === REST ? null : r.id, as_of: d, value: Number(v[r.id]) })), { onConflict: "account_id,asset_id,as_of" }));
  };
  return <Sheet title="Actualizar valores" onClose={onClose}><form onSubmit={save}>
    <p className="hint">Copia el valor total de cada uno, como aparece en tu app o estado de cuenta.</p>
    {rows.map((r) => <Money key={r.id} label={r.name} currency={a.currency} required value={v[r.id]} onChange={(e) => setV({ ...v, [r.id]: e.target.value })} />)}
    <label>Fecha<input type="date" required max={today()} value={d} onChange={(e) => setD(e.target.value)} /></label>
    {foot("Guardar valores")}
  </form></Sheet>;
}

function TxSheet({ a, live, rest, loose, start, onClose, onNew }) {
  const { run, foot, setError } = useSave(onClose);
  const whole = loose || !live.length;
  const [target, setTarget] = useState(start.asset || live[0]?.id || REST);
  const asset = live.find((x) => x.id === target);
  const kinds = movesFor(asset);
  const [f, setF] = useState({ kind: start.kind || kinds[0], quantity: "", amount: "", date: today(), note: "" });
  const kind = kinds.includes(f.kind) ? f.kind : kinds[0];
  const trade = kind === "compra" || kind === "venta";
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = (e) => {
    e.preventDefault();
    const q = Number(f.quantity), amount = Number(f.amount);
    if (kind === "venta" && q > asset.quantity + 1e-9) return setError(`Solo tienes ${qty(asset.quantity)} de ${asset.name}.`);
    if (kind === "retiro" && amount > (asset || rest).value + 0.005) return setError(`Solo hay ${money((asset || rest).value, a.currency)}. Si el valor cambió, actualízalo primero.`);
    run(supabase.from("transactions").insert({ account_id: a.id, asset_id: asset?.id || null, kind, quantity: trade ? q : null, unit_price: trade ? amount / q : null, amount, occurred_on: f.date, note: f.note.trim() || null }));
  };
  return <Sheet title="Registrar movimiento" onClose={onClose}><form onSubmit={save}>
    {live.length > 0 && <label>¿De qué activo?<select value={target} onChange={(e) => (e.target.value === "new" ? onNew() : setTarget(e.target.value))}>
      {live.map((x) => <option key={x.id} value={x.id}>{x.name} ({ASSETS[x.asset_type].one})</option>)}{whole && <option value={REST}>Sin desglosar</option>}<option value="new">Uno que no está en la lista…</option></select></label>}
    <div className="seg" role="radiogroup" aria-label="Tipo de movimiento">{kinds.map((k) => <label key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => setF({ ...f, kind: k })} /><span>{TX[k]}</span></label>)}</div>
    {trade && <label>¿Cuántos?<input type="number" inputMode="decimal" min="0.0000000001" step="any" required value={f.quantity} onChange={set("quantity")} />{kind === "venta" && <small>Tienes {qty(asset.quantity)}.</small>}</label>}
    <Money label={kind === "compra" ? "Total que pagaste" : kind === "venta" ? "Total que recibiste" : "Monto"} currency={a.currency} required min="0.01" value={f.amount} onChange={set("amount")}
      hint={trade ? "Con comisiones incluidas." : kind === "dividendo" || kind === "interes" ? "Suma a tu ganancia. Si se quedó en la cuenta, actualiza también el valor." : undefined} />
    <label>Fecha<input type="date" required max={today()} value={f.date} onChange={set("date")} /></label>
    <label>Nota<input maxLength={500} value={f.note} onChange={set("note")} /></label>
    {foot("Registrar")}
  </form></Sheet>;
}

function NameSheet({ table, row, types, title, onClose }) {
  const { run, foot } = useSave(onClose);
  const [name, setName] = useState(row.name);
  const [type, setType] = useState(row.asset_type);
  const options = types && [...new Set([row.asset_type, ...types])].filter((t) => (row.quantity !== null ? ASSETS[t].qty : ASSETS[t].qty !== "si"));
  const save = (e) => { e.preventDefault(); const clean = ASSETS[type]?.code ? name.trim().toUpperCase() : name.trim(); run(supabase.from(table).update(types ? { name: clean, asset_type: type } : { name: clean }).eq("id", row.id)); };
  return <Sheet title={title} onClose={onClose}><form onSubmit={save}>
    <label>Nombre<input required maxLength={80} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} /></label>
    {options && <label>Tipo<select value={type} onChange={(e) => setType(e.target.value)}>{options.map((t) => <option key={t} value={t}>{ASSETS[t].one}</option>)}</select></label>}
    {foot("Guardar")}
  </form></Sheet>;
}

function PolicySheet({ a, policy, onClose }) {
  const { run, foot } = useSave(onClose);
  const [p, setP] = useState(policy || emptyPolicy);
  const save = (e) => { e.preventDefault(); const t = supabase.from("insurance_policies"); run(policy ? t.update(cleanPolicy(p)).eq("id", policy.id) : t.insert({ account_id: a.id, currency: a.currency, ...cleanPolicy(p) })); };
  return <Sheet title="Editar seguro" onClose={onClose}><form onSubmit={save}><PolicyFields value={p} onChange={setP} currency={a.currency} />{foot("Guardar cambios")}</form></Sheet>;
}
