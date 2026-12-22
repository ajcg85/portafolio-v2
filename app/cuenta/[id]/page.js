"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "../../../components/Provider";
import Icon from "../../../components/Icon";
import Sheet, { Money } from "../../../components/Sheet";
import AssetEditor, { blank, collect, draftValue } from "../../../components/AssetEditor";
import PolicyFields, { cleanPolicy, emptyPolicy } from "../../../components/PolicyFields";
import { breakdown } from "../../../lib/calc";
import { supabase, errorText } from "../../../lib/supabase";
import { ASSETS, FREQ, KINDS, KIND_ASSETS, POLICY, TX, count, day, initials, money, pct, qty, signed, today } from "../../../lib/ui";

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
  const open = assets.find((x) => x.id === sheet?.asset);
  const c = a.currency;
  const auto = live.some((x) => x.live);

  return (
    <div className="shell">
      <div className="bar"><Link className="link" href="/"><Icon n="back" />Resumen</Link></div>
      <main className="detail">
        <section className="stick">
          <div className="top3">
            <span className="ava lg" style={{ "--k": item.color }}>{initials(a.name.replace(/^(Afore|Seguros) /, ""))}</span>
            <h2 style={{ marginTop: 6 }}>{a.name}</h2><small>{KINDS[a.kind].label}{item.institution && item.institution !== a.name ? ` en ${item.institution}` : ""}</small>
            {!seguro && <><p className="big">{money(item.value, c)}</p>
              {item.gain !== null && <p className={item.gain < 0 ? "pill down" : "pill up"}>{signed(item.gain, c)} ({pct(item.gain / item.invested)})</p>}
              {item.value > 0 && <small>{item.estimated ? "Parte es lo que has aportado. Actualiza los valores para ver tu ganancia." : item.asOf ? `${auto ? "Precios de mercado y valores" : "Valores"} del ${day(item.asOf)}` : "Con precios de mercado"}</small>}</>}
          </div>
          {seguro ? <div className="stack" style={{ marginTop: 20 }}><Policy p={policy} cur={c} /><button className="btn primary" onClick={() => setSheet({ is: "policy" })}>Editar seguro</button></div>
            : <div className="acts">{[["assets", "plus", "Agregar activos"], ["tx", "swap", "Registrar movimiento"], ["values", "refresh", "Actualizar valores"]].map(([is, icon, text], i) => <button key={is} className={i ? "" : "main"} onClick={() => setSheet({ is })}><span><Icon n={icon} /></span><span>{text}</span></button>)}</div>}
          {error && <p className="note bad" role="alert">{error}</p>}
        </section>
        <div className="stack" style={{ gap: 28 }}>
          {!seguro && live.length === 0 && loose && <div className="note"><b>Solo tenemos el total de esta cuenta.</b> Agrega tus activos para ver en qué se divide. Se descuentan del total, no se suman dos veces.</div>}
          {(live.length > 0 || loose) && <section className="sec"><h2>Lo que tienes</h2><ul className="card rows">
            {live.map((x) => <li key={x.id}><button className="holding" onClick={() => setSheet({ is: "asset", asset: x.id })}>
              <span className="line"><span className="ava sm" style={{ "--k": item.color }}>{initials(x.name)}</span>
                <span className="grow"><b>{x.name}</b><small>{x.quantity !== null ? count(x) : ASSETS[x.asset_type].one}</small></span>
                <span className="end"><b>{money(x.value, c)}</b><small>{item.value > 0 ? ((x.value / item.value) * 100).toFixed(1) : 0}% de la cuenta</small></span></span>
              <Trio x={x} c={c} />
            </button></li>)}
            {loose && <li className="row"><span className="ava sm"><Icon n="dots" /></span><span className="grow"><b>Sin desglosar</b><small>Falta decir en qué está</small></span><span className="end"><b>{money(rest.value, c)}</b></span></li>}
          </ul></section>}
          {history.length > 0 && <details><summary>Historial<Icon n="next" /></summary><ul className="card rows">{history.map((h) => {
            const snap = h.table === "balance_snapshots", amount = snap ? h.value : h.amount;
            return <li key={h.id} className="row"><span className="grow"><b>{snap ? "Valor" : TX[h.kind]}{h.asset_id ? `: ${nameOf(h.asset_id)}` : ""}</b><small>{day(h.date)}{h.quantity ? `, ${qty(Number(h.quantity))}` : ""}</small>{h.note && <small>{h.note}</small>}</span>
              <span className="end"><b>{amount === null ? "Sin costo" : money(Number(amount), c)}</b><button className="link down" style={{ fontSize: 15 }} onClick={() => remove(h.table, h.id, "¿Borrar este registro? Los totales se vuelven a calcular. No se puede deshacer.")}>Borrar</button></span></li>;
          })}</ul></details>}
          <div className="links" style={{ padding: "0 4px" }}><button className="link" onClick={() => setSheet({ is: "name" })}>Cambiar nombre</button><button className="link down" onClick={() => remove("accounts", a.id, `¿Borrar ${a.name} y todo su historial? No se puede deshacer.`)}>Borrar esta cuenta</button></div>
        </div>
      </main>
      {sheet?.is === "assets" && <AssetsSheet a={a} rest={rest} taken={assets} onClose={close} />}
      {sheet?.is === "values" && <ValuesSheet a={a} live={live} rest={rest} onClose={close} />}
      {sheet?.is === "tx" && <TxSheet key={sheet.asset + sheet.kind} a={a} live={live} rest={rest} loose={loose} start={sheet} onClose={close} onNew={() => setSheet({ is: "assets" })} />}
      {sheet?.is === "policy" && <PolicySheet a={a} policy={policy} onClose={close} />}
      {sheet?.is === "name" && <NameSheet row={a} onClose={close} />}
      {sheet?.is === "fix" && open && <FixSheet x={open} kind={a.kind} c={c} first={txs.find((t) => t.asset_id === open.id && t.kind === "saldo_inicial")} onClose={close} />}
      {sheet?.is === "asset" && open && <Sheet title={open.name} onClose={() => setSheet((s) => (s?.is === "asset" ? null : s))}><div className="stack">
        <div className="top3"><p className="big" style={{ marginTop: 0 }}>{money(open.value, c)}</p><small>{open.quantity !== null ? count(open) : ASSETS[open.asset_type].one}</small></div>
        <div className="card"><Trio x={open} c={c} /></div>
        <dl className="card facts" style={{ padding: "4px 20px" }}>{[["Has puesto", open.known && money(open.invested, c)], ["Costo promedio", open.average && money(open.average, c)], ["Dividendos e intereses", open.income > 0 && money(open.income, c)], ["Precio", open.live ? "Automático" : open.asOf && `Lo escribiste el ${day(open.asOf)}`]].filter((r) => r[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {!open.known && <p className="note">Dinos cuánto pusiste para calcular tu ganancia.</p>}
        <div className="two" style={{ gridTemplateColumns: `repeat(${movesFor(open).length},1fr)`, gap: 10 }}>{movesFor(open).map((k) => <button key={k} className="btn small" style={{ padding: "0 8px" }} onClick={() => setSheet({ is: "tx", asset: open.id, kind: k })}>{TX[k]}</button>)}</div>
        <div className="links"><button className="link" onClick={() => setSheet({ is: "fix", asset: open.id })}>Corregir datos o costo</button><button className="link down" onClick={() => remove("assets", open.id, `¿Borrar ${open.name} y su historial? Úsalo si lo capturaste mal; si lo vendiste, registra la venta. No se puede deshacer.`)}>Borrar activo</button></div>
      </div></Sheet>}
    </div>
  );
}

// Tres datos por activo: precio de uno, lo que ganas hoy y todo lo ganado.
function Trio({ x, c }) {
  const tone = (n) => (n === null ? "" : n < 0 ? "down" : "up");
  const dec = (n) => (Math.abs(n) >= 1000 ? 0 : 2);
  const dash = <small>Falta el costo</small>;
  const one = x.asset_type === "cripto" ? `1 ${x.name}` : ASSETS[x.asset_type].unit && `1 ${ASSETS[x.asset_type].unit[0]}`;
  return <span className="trio">
    {x.unit !== null ? <span><small>{one} vale</small><b>{money(x.unit, c)}</b>{x.live && x.change != null && <em className={tone(x.change)}>{pct(x.change / 100)} hoy</em>}</span> : <span><small>Has puesto</small>{x.known ? <b>{money(x.invested, c, dec(x.invested))}</b> : dash}</span>}
    <span><small>Ganancia</small>{x.held === null ? dash : <b className={tone(x.held)}>{signed(x.held, c, dec(x.held))}</b>}{x.held !== null && x.cost > 0 && <em className={tone(x.held)}>{pct(x.held / x.cost)}</em>}</span>
    <span><small>Total ganado</small>{x.gain === null ? dash : <b className={tone(x.gain)}>{signed(x.gain, c, dec(x.gain))}</b>}{x.gain !== null && <em>{x.gain - (x.held || 0) !== 0 && Math.abs(x.gain - (x.held || 0)) > 0.005 ? "con ventas y dividendos" : ""}</em>}</span>
  </span>;
}

const movesFor = (x) => (x?.quantity != null ? ["compra", "venta", "dividendo"] : ["deposito", "retiro", "interes"]);

function Policy({ p, cur }) {
  if (!p) return <p className="hint">Faltan los datos de este seguro.</p>;
  const rows = [["Tipo", POLICY[p.policy_type]], ["Suma asegurada", p.insured_amount && money(Number(p.insured_amount), cur)], ["Valor de rescate", p.surrender_value && money(Number(p.surrender_value), cur)],
    ["Costo", p.premium && `${money(Number(p.premium), cur)} ${FREQ[p.premium_frequency] || ""}`], ["Se renueva", p.renews_on && day(p.renews_on)], ["Termina", p.matures_on && day(p.matures_on)]].filter((r) => r[1]);
  return <><dl className="card facts" style={{ padding: "4px 20px" }}>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p className="hint">Solo el valor de rescate se suma a tu patrimonio.</p></>;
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
  const sum = state.items.reduce((s, i) => s + i.value, 0) + draftValue(state.draft);
  const save = (e) => {
    e.preventDefault();
    const got = collect(state, taken);
    if (got.error) return setError(got.error);
    const b = has && inside ? breakdown(rest, got.items) : {};
    run(supabase.rpc("add_assets", { p_account_id: a.id, p_assets: got.items, p_as_of: today(), p_remaining: b.remaining ?? null, p_transfer: b.transfer ?? null }));
  };
  return <Sheet title="Agregar activos" onClose={onClose}><form onSubmit={save}>
    {has && <label className="choice card" style={{ padding: "10px 20px" }}><input type="checkbox" checked={inside} onChange={(e) => setInside(e.target.checked)} /><span>Son parte de los {money(rest.value, a.currency)} que ya registré</span></label>}
    <AssetEditor kind={a.kind} currency={a.currency} state={state} onChange={setState} taken={taken} onError={setError} />
    {has && inside && sum > 0 && <p className="note" role="status">{sum > rest.value + 0.005 ? `Suman ${money(sum - rest.value, a.currency)} más que el total que tenías. El total de la cuenta va a subir.` : sum > rest.value - 0.005 ? "Con esto la cuenta queda desglosada por completo." : `Faltarían ${money(rest.value - sum, a.currency)} por desglosar.`}</p>}
    {foot("Guardar activos")}
  </form></Sheet>;
}

function ValuesSheet({ a, live, rest, onClose }) {
  const { run, foot } = useSave(onClose);
  const rows = [...live.filter((x) => !x.live).map((x) => ({ id: x.id, name: x.name, value: x.value })), ...(rest.value > 0 || !live.length ? [{ id: REST, name: live.length ? "Sin desglosar" : "¿Cuánto vale la cuenta?", value: rest.value }] : [])];
  const [v, setV] = useState(Object.fromEntries(rows.map((r) => [r.id, round(r.value)])));
  const [d, setD] = useState(today());
  const save = (e) => {
    e.preventDefault();
    run(supabase.from("balance_snapshots").upsert(rows.map((r) => ({ account_id: a.id, asset_id: r.id === REST ? null : r.id, as_of: d, value: Number(v[r.id]) })), { onConflict: "account_id,asset_id,as_of" }));
  };
  return <Sheet title="Actualizar valores" onClose={onClose}><form onSubmit={save}>
    <p className="hint">{rows.length ? "Copia el valor total de cada uno, como aparece en tu app o estado de cuenta." : "Todo en esta cuenta se actualiza solo con precios de mercado."}{rows.length > 0 && live.some((x) => x.live) && " Los que tienen precio automático no aparecen aquí."}</p>
    {rows.length > 0 && <div className="card stack">{rows.map((r) => <Money key={r.id} label={r.name} currency={a.currency} required value={v[r.id]} onChange={(e) => setV({ ...v, [r.id]: e.target.value })} />)}
    <label>Fecha<input type="date" required max={today()} value={d} onChange={(e) => setD(e.target.value)} /></label></div>}
    {rows.length > 0 && foot("Guardar valores")}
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
  return <Sheet title="Registrar movimiento" onClose={onClose}><form onSubmit={save}><div className="card stack">
    {live.length > 0 && <label>¿De qué activo?<select value={target} onChange={(e) => (e.target.value === "new" ? onNew() : setTarget(e.target.value))}>
      {live.map((x) => <option key={x.id} value={x.id}>{x.name} ({ASSETS[x.asset_type].one})</option>)}{whole && <option value={REST}>Sin desglosar</option>}<option value="new">Uno que no está en la lista…</option></select></label>}
    <div className="seg" role="radiogroup" aria-label="Tipo de movimiento">{kinds.map((k) => <label key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => setF({ ...f, kind: k })} /><span>{TX[k]}</span></label>)}</div>
    {trade && <label>¿Cuántos?<input type="number" inputMode="decimal" min="0.0000000001" step="any" required value={f.quantity} onChange={set("quantity")} />{kind === "venta" && <small>Tienes {qty(asset.quantity)}.</small>}</label>}
    <Money label={kind === "compra" ? "Total que pagaste" : kind === "venta" ? "Total que recibiste" : "Monto"} currency={a.currency} required min="0.01" value={f.amount} onChange={set("amount")}
      hint={trade ? "Con comisiones incluidas." : kind === "dividendo" || kind === "interes" ? "Suma a tu ganancia. Si se quedó en la cuenta, actualiza también el valor." : undefined} />
    <label>Fecha<input type="date" required max={today()} value={f.date} onChange={set("date")} /></label>
    <label>Nota<input maxLength={500} value={f.note} onChange={set("note")} /></label></div>
    {foot("Registrar")}
  </form></Sheet>;
}

function NameSheet({ row, onClose }) {
  const { run, foot } = useSave(onClose);
  const [name, setName] = useState(row.name);
  return <Sheet title="Cambiar nombre" onClose={onClose}><form onSubmit={(e) => { e.preventDefault(); run(supabase.from("accounts").update({ name: name.trim() }).eq("id", row.id)); }}>
    <div className="card"><label>Nombre<input required maxLength={80} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} /></label></div>{foot("Guardar")}
  </form></Sheet>;
}

function FixSheet({ x, kind, c, first, onClose }) {
  const { run, foot } = useSave(onClose);
  const [f, setF] = useState({ name: x.name, asset_type: x.asset_type, market: x.market || "", quantity: first?.quantity ? String(Number(first.quantity)) : "", cost: first?.amount != null ? String(Number(first.amount)) : "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const t = ASSETS[f.asset_type];
  const options = [...new Set([x.asset_type, ...KIND_ASSETS[kind]])].filter((k) => (x.quantity !== null ? ASSETS[k].qty : ASSETS[k].qty !== "si"));
  const save = (e) => {
    e.preventDefault();
    const market = f.asset_type === "cripto" ? "cripto" : t.market ? f.market || "us" : null;
    run((async () => {
      const r = await supabase.from("assets").update({ name: t.code ? f.name.trim().toUpperCase() : f.name.trim(), asset_type: f.asset_type, market }).eq("id", x.id);
      if (r.error || !first) return r;
      return supabase.from("transactions").update({ amount: f.cost === "" ? null : Number(f.cost), ...(first.quantity ? { quantity: Number(f.quantity) } : {}) }).eq("id", first.id);
    })());
  };
  return <Sheet title="Corregir datos" onClose={onClose}><form onSubmit={save}><div className="card stack">
    <label>{t.code ? "Clave" : "Nombre"}<input required maxLength={80} pattern=".*\S.*" value={f.name} onChange={set("name")} /></label>
    <label>Tipo<select value={f.asset_type} onChange={set("asset_type")}>{options.map((k) => <option key={k} value={k}>{ASSETS[k].one}</option>)}</select></label>
    {t.market && <label>Mercado<select value={f.market || "us"} onChange={set("market")}><option value="us">Estados Unidos o SIC</option><option value="mx">Empresa mexicana</option></select></label>}
    {first?.quantity && <label>Cantidad al registrarlo<input type="number" inputMode="decimal" min="0.0000000001" step="any" required value={f.quantity} onChange={set("quantity")} /></label>}
    {first && <Money label="¿Cuánto pusiste al inicio?" currency={c} value={f.cost} onChange={set("cost")} hint="Sin contar las compras que registraste después." />}
  </div>{foot("Guardar")}</form></Sheet>;
}

function PolicySheet({ a, policy, onClose }) {
  const { run, foot } = useSave(onClose);
  const [p, setP] = useState(policy || emptyPolicy);
  const save = (e) => { e.preventDefault(); const t = supabase.from("insurance_policies"); run(policy ? t.update(cleanPolicy(p)).eq("id", policy.id) : t.insert({ account_id: a.id, currency: a.currency, ...cleanPolicy(p) })); };
  return <Sheet title="Editar seguro" onClose={onClose}><form onSubmit={save}><div className="card stack"><PolicyFields value={p} onChange={setP} currency={a.currency} /></div>{foot("Guardar cambios")}</form></Sheet>;
}
