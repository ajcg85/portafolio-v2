"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "../../../components/Provider";
import Icon from "../../../components/Icon";
import Sheet, { Currency, Money } from "../../../components/Sheet";
import AssetEditor, { blank, collect, draftValue, worthOf } from "../../../components/AssetEditor";
import DocFlow, { useDocs } from "../../../components/DocFlow";
import { RETIREMENT } from "../../../lib/documents";
import PolicyFields, { cleanPolicy, emptyPolicy } from "../../../components/PolicyFields";
import { breakdown, quantityAt, rate, summarize, wouldBreak } from "../../../lib/calc";
import { LONG, TERM, isFar } from "../../../lib/horizon";
import { suggest } from "../../../lib/tickers";
import { supabase, errorText } from "../../../lib/supabase";
import { ASSETS, FREQ, KINDS, KIND_ASSETS, POLICY, TX, count, day, initials, kindFor, money, pct, qty, signed, today } from "../../../lib/ui";

const REST = "rest";
const round = (n) => String(Math.round(n * 100) / 100);

export default function Account() {
  const { id } = useParams();
  const router = useRouter();
  const { items, reload, pricesAt, fx } = useApp();
  const [sheet, setSheet] = useState(null);
  const [picked, setPicked] = useState(null); // null: sin seleccionar
  const docs = useDocs();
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

  // Pide confirmacion dentro de la app: iOS puede bloquear la del navegador.
  const ask = (title, text, jobs, after) => setSheet({ is: "confirm", title, text, jobs, after });
  const remove = (table, rowId, title, text) => ask(title, text, () => [supabase.from(table).delete().eq("id", rowId)], () => { if (table === "accounts") router.push("/"); });
  // Un movimiento y su efecto en el efectivo se borran juntos.
  const mates = (h) => txs.filter((t) => t.id === h.id || t.linked_id === h.id || (h.linked_id && t.id === h.linked_id)).map((t) => t.id);
  const removeRow = (h) => {
    const snap = h.table === "balance_snapshots", ids = snap ? [h.id] : mates(h), bad = wouldBreak({ ...item, assets }, ids, fx);
    if (bad) return setSheet({ is: "stop", title: "No se puede borrar todavía", text: `Después ya vendiste o usaste ese dinero en ${bad}. Borra primero ese movimiento.` });
    ask("¿Borrar este registro?", ids.length > 1 ? "También se deshace su efecto en tu efectivo. Los totales se vuelven a calcular." : "Los totales se vuelven a calcular.", () => [supabase.from(h.table).delete().in("id", ids)]);
  };
  const curOf = (assetId) => assets.find((x) => x.id === assetId)?.currency || a.currency;
  const keys = [...live.map((x) => x.id), ...(loose ? [REST] : [])];
  const toggle = (k) => setPicked(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);
  const removePicked = () => {
    const ids = picked.filter((k) => k !== REST), names = picked.map((k) => (k === REST ? "lo que está sin desglosar" : nameOf(k))).join(", ");
    ask(picked.length === 1 ? `¿Borrar ${names}?` : `¿Borrar ${picked.length} activos?`, `Se borra ${names} de ${a.name}, con su historial.`, () => [
      ...(ids.length ? [supabase.from("assets").delete().in("id", ids)] : []),
      ...(picked.includes(REST) ? ["transactions", "balance_snapshots"].map((t) => supabase.from(t).delete().eq("account_id", a.id).is("asset_id", null)) : []),
    ], () => setPicked(null));
  };
  const from = (h) => { const t = txs.find((x) => x.id === h.linked_id); return t ? `Por ${{ compra: "la compra", venta: "la venta", dividendo: "el dividendo" }[t.kind]} de ${nameOf(t.asset_id)}` : ""; };
  const open = assets.find((x) => x.id === sheet?.asset);
  const c = a.currency;
  const auto = live.some((x) => x.live);
  // Claves sin precio que parecen un error de dedo
  const typos = pricesAt ? live.filter((x) => !x.live).map((x) => ({ x, hint: suggest(x.name, x.market) })).filter((t) => t.hint) : [];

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
              {item.value > 0 && <small>{item.estimated ? "Falta el precio de hoy de algunos activos. Mientras, contamos lo que pusiste." : item.asOf ? `${auto ? "Precios de mercado y valores" : "Valores"} del ${day(item.asOf)}` : "Con precios de mercado"}</small>}</>}
            {!LONG.includes(a.kind) && live.some((x) => isFar(x.matures_on, today())) && <small>Incluye {money(live.filter((x) => isFar(x.matures_on, today())).reduce((s, x) => s + x.worth, 0), c)} a largo plazo</small>}
            {live.some((x) => x.asset_type === "vivienda" && x.value > 0) && <small>Incluye {money(live.filter((x) => x.asset_type === "vivienda").reduce((s, x) => s + x.worth, 0), c)} de vivienda</small>}
          </div>
          {seguro ? <div className="stack" style={{ marginTop: 20 }}><Policy p={policy} cur={c} /><button className="btn primary" onClick={() => setSheet({ is: "policy" })}>Editar seguro</button>{docs && <button className="btn" onClick={() => setSheet({ is: "doc" })}>Subir póliza nueva</button>}</div>
            : <div className="acts">{[["assets", "plus", "Agregar activos"], ["tx", "swap", "Registrar movimiento"], ["values", "refresh", "Actualizar valores"], ...(docs && a.kind !== "otro" ? [["doc", "layers", "Subir estado"]] : [])].map(([is, icon, text], i) => <button key={is} className={i ? "" : "main"} onClick={() => setSheet({ is })}><span><Icon n={icon} /></span><span>{text}</span></button>)}</div>}
        </section>
        <div className="stack" style={{ gap: 28 }}>
          {!seguro && live.length === 0 && loose && <div className="note"><b>Solo tenemos el total de esta cuenta.</b> Agrega tus activos para ver en qué se divide. Se descuentan del total, no se suman dos veces.</div>}
          {(live.length > 0 || loose) && <section className="sec"><div className="head2"><h2>Lo que tienes</h2><button className="link" onClick={() => setPicked(picked ? null : [])}>{picked ? "Listo" : "Seleccionar"}</button></div>
            {picked && <div className="tools"><button className="btn small" onClick={() => setPicked(picked.length === keys.length ? [] : keys)}>{picked.length === keys.length ? "Quitar selección" : "Todo"}</button>
              <button className="btn small" disabled={!picked.some((k) => k !== REST)} onClick={() => setSheet({ is: "move", ids: picked.filter((k) => k !== REST) })}>Mover</button>
              <button className="btn small danger" disabled={!picked.length} onClick={removePicked}>Borrar{picked.length ? ` (${picked.length})` : ""}</button></div>}
            {typos.map(({ x, hint }) => <div key={x.id} className="note"><b>No encontramos {x.name}.</b> ¿Quisiste decir {hint.code}, de {hint.name}? <button className="inline" onClick={() => setSheet({ is: "fix", asset: x.id, name: hint.code })}>Cambiar a {hint.code}</button></div>)}
            <ul className="card rows">
            {live.map((x) => <li key={x.id}><button className="holding" {...(picked ? { role: "checkbox", "aria-checked": picked.includes(x.id), "aria-label": x.name } : {})} onClick={() => (picked ? toggle(x.id) : setSheet({ is: "asset", asset: x.id }))}>
              <span className="line">{picked ? <Tick on={picked.includes(x.id)} /> : <span className="ava sm" style={{ "--k": item.color }}>{initials(x.name)}</span>}
                <span className="grow"><b>{x.name}</b>{(x.quantity !== null || ASSETS[x.asset_type].one !== x.name) && <small>{x.quantity !== null ? count(x) : ASSETS[x.asset_type].one}</small>}</span>
                <span className="end"><b>{money(x.value, x.currency)}</b>{x.currency !== c && x.rate > 0 && <small>{money(x.worth, c)}{c === "MXN" ? " en pesos" : ""}</small>}<small>{item.value > 0 ? ((x.worth / item.value) * 100).toFixed(1) : 0}% de la cuenta</small></span></span>
              {!picked && !(RETIREMENT.includes(x.asset_type) && !x.known) && <Trio x={x} />}
            </button></li>)}
            {loose && <li>{picked ? <button className="row" role="checkbox" aria-checked={picked.includes(REST)} onClick={() => toggle(REST)}><Tick on={picked.includes(REST)} /><span className="grow"><b>Sin desglosar</b></span><b>{money(rest.value, c)}</b></button>
              : <div className="row"><span className="ava sm"><Icon n="dots" /></span><span className="grow"><b>Sin desglosar</b><small>Falta decir en qué está</small></span><span className="end"><b>{money(rest.value, c)}</b></span></div>}</li>}
          </ul></section>}
          {history.length > 0 && <details><summary>Historial<Icon n="next" /></summary><ul className="card rows">{history.map((h) => {
            const snap = h.table === "balance_snapshots", amount = snap ? h.value : h.amount;
            return <li key={h.id} className="row"><span className="grow"><b>{snap ? "Valor" : TX[h.kind]}{h.asset_id ? `: ${nameOf(h.asset_id)}` : ""}</b><small>{day(h.date)}{h.quantity ? `, ${qty(Number(h.quantity))}` : ""}</small>{h.linked_id && <small>{from(h)}</small>}{h.note && <small>{h.note}</small>}</span>
              <span className="end"><b>{amount === null ? "Sin costo" : money(Number(amount), curOf(h.asset_id))}</b>{h.kind === "saldo_inicial" && h.asset_id ? <button className="link" style={{ fontSize: 15 }} onClick={() => setSheet({ is: "fix", asset: h.asset_id })}>Corregir</button>
                : snap && !(h.asset_id ? assets.find((x) => x.id === h.asset_id) : rest)?.known && snaps.filter((x) => (x.asset_id || null) === (h.asset_id || null)).length === 1 ? <button className="link" style={{ fontSize: 15 }} onClick={() => setSheet({ is: "values" })}>Cambiar</button>
                : <button className="link down" style={{ fontSize: 15 }} onClick={() => removeRow(h)}>Borrar</button>}</span></li>;
          })}</ul></details>}
          <div className="links" style={{ padding: "0 4px" }}><button className="link" onClick={() => setSheet({ is: "name" })}>Cambiar nombre</button><button className="link down" onClick={() => remove("accounts", a.id, `¿Borrar ${a.name}?`, "Se borran todos sus activos y su historial.")}>Borrar toda la cuenta</button></div>
        </div>
      </main>
      {sheet?.is === "assets" && <AssetsSheet a={a} rest={rest} taken={assets} onClose={close} />}
      {sheet?.is === "values" && <ValuesSheet a={a} txs={txs} live={live} rest={rest} onClose={close} />}
      {sheet?.is === "tx" && <TxSheet key={sheet.asset + sheet.kind} a={a} item={item} live={live} rest={rest} loose={loose} start={sheet} onClose={close} onNew={() => setSheet({ is: "assets" })} />}
      {sheet?.is === "doc" && <DocFlow kind={a.kind} item={item} onClose={close} />}
      {sheet?.is === "confirm" && <ConfirmSheet {...sheet} onClose={close} />}
      {sheet?.is === "stop" && <Sheet title={sheet.title} onClose={close}><div className="stack"><p style={{ textAlign: "center" }}>{sheet.text}</p><button className="btn primary" onClick={close}>Entendido</button></div></Sheet>}
      {sheet?.is === "move" && <MoveSheet a={a} assets={assets.filter((x) => sheet.ids.includes(x.id))} onClose={close} />}
      {sheet?.is === "policy" && <PolicySheet a={a} policy={policy} onClose={close} />}
      {sheet?.is === "name" && <NameSheet row={a} onClose={close} />}
      {sheet?.is === "fix" && open && <FixSheet x={open} a={a} name={sheet.name} moved={txs.some((t) => t.asset_id === open.id && t.kind !== "saldo_inicial")} first={txs.find((t) => t.asset_id === open.id && t.kind === "saldo_inicial")} onClose={close} />}
      {sheet?.is === "asset" && open && <Sheet title={open.name} onClose={() => setSheet((s) => (s?.is === "asset" ? null : s))}><div className="stack">
        <div className="top3"><p className="big" style={{ marginTop: 0 }}>{money(open.value, open.currency)}</p><small>{open.quantity !== null ? count(open) : ASSETS[open.asset_type].one}</small></div>
        {!(RETIREMENT.includes(open.asset_type) && !open.known) && <div className="card"><Trio x={open} /></div>}
        <dl className="card facts" style={{ padding: "4px 20px" }}>{[["Has puesto", open.known && money(open.invested, open.currency)], ["Costo promedio", open.average && money(open.average, open.currency)], ["Dividendos e intereses", open.income > 0 && money(open.income, open.currency)], ["Vence", open.matures_on && day(open.matures_on)], [open.quantity !== null ? "Precio" : "Último valor", open.live ? "Automático" : open.asOf && `Lo escribiste el ${day(open.asOf)}`]].filter((r) => r[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {!open.known && !RETIREMENT.includes(open.asset_type) && <p className="note">Dinos cuánto pusiste para calcular tu ganancia.</p>}
        <div className="two" style={{ gridTemplateColumns: `repeat(${movesFor(open).length},1fr)`, gap: 10 }}>{movesFor(open).map((k) => <button key={k} className="btn small" style={{ padding: "0 8px" }} onClick={() => setSheet({ is: "tx", asset: open.id, kind: k })}>{TX[k]}</button>)}</div>
        <div className="links"><button className="link" onClick={() => setSheet({ is: "fix", asset: open.id })}>Corregir datos, moneda o costo</button><button className="link" onClick={() => setSheet({ is: "move", ids: [open.id] })}>Mover a otra plataforma</button><button className="link down" onClick={() => remove("assets", open.id, `¿Borrar ${open.name}?`, "Se borra con su historial y se resta de tu total. Si lo vendiste, mejor registra la venta para conservar tu ganancia.")}>Borrar activo</button></div>
      </div></Sheet>}
    </div>
  );
}

// Tres datos por activo: precio de uno, lo que ganas hoy y todo lo ganado.
function Trio({ x }) {
  const tone = (n) => (n === null ? "" : n < 0 ? "down" : "up");
  const dec = (n) => (Math.abs(n) >= 1000 ? 0 : 2);
  const dash = <small>{x.known ? "Falta el precio de hoy" : "Falta el costo"}</small>;
  const one = x.asset_type === "cripto" ? `1 ${x.name}` : ASSETS[x.asset_type].unit && `1 ${ASSETS[x.asset_type].unit[0]}`;
  return <span className="trio">
    {x.unit !== null ? <span><small>{x.estimated ? "Pagaste por cada una" : `${one} vale`}</small><b>{money(x.unit, x.currency)}</b>{x.live && x.change != null && <em className={tone(x.change)}>{pct(x.change / 100)} hoy</em>}</span> : <span><small>Has puesto</small>{x.known ? <b>{money(x.invested, "MXN", dec(x.invested))}</b> : dash}</span>}
    <span><small>Ganancia</small>{x.held === null ? dash : <b className={tone(x.held)}>{signed(x.held, "MXN", dec(x.held))}</b>}{x.held !== null && x.cost > 0 && <em className={tone(x.held)}>{pct(x.held / x.cost)}</em>}</span>
    <span><small>Total ganado</small>{x.gain === null ? dash : <b className={tone(x.gain)}>{signed(x.gain, "MXN", dec(x.gain))}</b>}{x.gain !== null && <em>{x.gain - (x.held || 0) !== 0 && Math.abs(x.gain - (x.held || 0)) > 0.005 ? `${x.invested > 0 ? `${pct(x.gain / x.invested)} ` : ""}con ventas y dividendos` : x.invested > 0 ? pct(x.gain / x.invested) : ""}</em>}</span>
  </span>;
}

const Tick = ({ on }) => <span className={on ? "tick on" : "tick"}>{on && <Icon n="check" />}</span>;
const movesFor = (x) => (x?.quantity != null ? ["compra", "venta", "dividendo"] : ["deposito", "retiro", "interes"]);

function Policy({ p, cur }) {
  if (!p) return <p className="hint">Faltan los datos de este seguro.</p>;
  const rows = [["Tipo", POLICY[p.policy_type]], ["Suma asegurada", p.insured_amount && money(Number(p.insured_amount), cur)], ["Valor de rescate", p.surrender_value && money(Number(p.surrender_value), cur)],
    ["Costo", p.premium && `${money(Number(p.premium), cur)} ${FREQ[p.premium_frequency] || ""}`], ["Se renueva", p.renews_on && day(p.renews_on)], ["Termina", p.matures_on && day(p.matures_on)]].filter((r) => r[1]);
  return <><dl className="card facts" style={{ padding: "4px 20px" }}>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p className="hint">Solo el valor de rescate se suma a tu patrimonio.</p></>;
}

// Guarda, recarga y regresa al inicio con un aviso de donde quedo.
function useSave(onClose, done) {
  const { reload, setToast } = useApp();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (query, message = done) => {
    setBusy(true); setError("");
    try {
      const { error } = await query;
      if (error?.code === "23505") throw Object.assign(new Error(), { text: "Ya hay un activo con ese nombre en esa cuenta." });
      if (error) throw error;
      await reload(); onClose(); setToast(message); router.push("/");
    } catch (e) { setError(e.text || errorText(e)); setBusy(false); }
  };
  const foot = (label) => <>{error && <p className="note bad" role="alert">{error}</p>}<button className="btn primary" disabled={busy}>{busy ? "Guardando…" : label}</button></>;
  return { run, foot, setError, error, busy };
}

function AssetsSheet({ a, rest, taken, onClose }) {
  const { run, foot, setError } = useSave(onClose, `Guardado en ${a.name}`);
  const { fx } = useApp();
  const [state, setState] = useState({ items: [], draft: blank(a.kind) });
  const [inside, setInside] = useState(true);
  const has = rest.value > 0;
  const to = (cur) => rate(cur || a.currency, a.currency, fx);
  const sum = state.items.reduce((s, i) => s + worthOf(i) * (to(i.currency) || 0), 0) + draftValue(state.draft) * (to(state.draft.currency) || 0);
  const save = (e) => {
    e.preventDefault();
    const got = collect(state, taken);
    if (got.error) return setError(got.error);
    if (has && inside && got.items.some((i) => !to(i.currency))) return setError("No tenemos el tipo de cambio ahora. Intenta en unos minutos.");
    const b = has && inside ? breakdown(rest, got.items.map((i) => ({ value: worthOf(i) * to(i.currency), cost: i.cost === null ? null : i.cost * to(i.currency) }))) : {};
    run(supabase.rpc("add_assets", { p_account_id: a.id, p_assets: got.items, p_as_of: today(), p_remaining: b.remaining ?? null, p_transfer: b.transfer ?? null }));
  };
  return <Sheet title={`Agregar a ${a.name}`} onClose={onClose}><form onSubmit={save}>
    {has && <label className="choice card" style={{ padding: "10px 20px" }}><input type="checkbox" checked={inside} onChange={(e) => setInside(e.target.checked)} /><span>Son parte de los {money(rest.value, a.currency)} que ya registré</span></label>}
    <AssetEditor kind={a.kind} currency={a.currency} state={state} onChange={setState} taken={taken} onError={setError} />
    {has && inside && sum > 0 && <p className="note" role="status">{sum > rest.value + 0.005 ? `Suman ${money(sum - rest.value, a.currency)} más que el total que tenías. El total de la cuenta va a subir.` : sum > rest.value - 0.005 ? "Con esto la cuenta queda desglosada por completo." : `Faltarían ${money(rest.value - sum, a.currency)} por desglosar.`}</p>}
    {foot("Guardar activos")}
  </form></Sheet>;
}

function ValuesSheet({ a, txs, live, rest, onClose }) {
  const { run, foot } = useSave(onClose, `Valores actualizados en ${a.name}`);
  const rows = [...live.filter((x) => !x.live).map((x) => ({ id: x.id, name: x.name, value: x.quantity ? x.unit : x.value, units: !!x.quantity, cur: x.currency })), ...(rest.value > 0 || !live.length ? [{ id: REST, name: live.length ? "Sin desglosar" : "¿Cuánto vale la cuenta?", value: rest.value }] : [])];
  const [v, setV] = useState(Object.fromEntries(rows.map((r) => [r.id, r.units ? String(Math.round(r.value * 1e6) / 1e6) : round(r.value)])));
  const [d, setD] = useState(today());
  const save = (e) => {
    e.preventDefault();
    // Unidades que habia en esa fecha: lo comprado o vendido despues se suma aparte.
    const at = (r) => (r.units ? quantityAt(txs.filter((t) => t.asset_id === r.id), d) : 1);
    run(supabase.from("balance_snapshots").upsert(rows.filter((r) => at(r) > 0).map((r) => ({ account_id: a.id, asset_id: r.id === REST ? null : r.id, as_of: d, value: Math.round(Number(v[r.id]) * at(r) * 1e4) / 1e4 })), { onConflict: "account_id,asset_id,as_of" }));
  };
  return <Sheet title="Actualizar valores" onClose={onClose}><form onSubmit={save}>
    <p className="hint">{rows.length ? "Cópialo de tu app o de tu estado de cuenta." : "Todo en esta cuenta se actualiza solo con precios de mercado."}{rows.length > 0 && live.some((x) => x.live) && " Los que tienen precio automático no aparecen aquí."}</p>
    {rows.length > 0 && <div className="card stack">{rows.map((r) => <Money key={r.id} label={r.units ? `${r.name}: precio de una hoy` : r.name} currency={r.cur || a.currency} required value={v[r.id]} onChange={(e) => setV({ ...v, [r.id]: e.target.value })} />)}
    <label>Fecha<input type="date" required max={today()} value={d} onChange={(e) => setD(e.target.value)} /></label></div>}
    {rows.length > 0 && foot("Guardar valores")}
  </form></Sheet>;
}

function TxSheet({ a, item, live, rest, loose, start, onClose, onNew }) {
  const { run, foot, setError } = useSave(onClose, `Movimiento guardado en ${a.name}`);
  const { fx } = useApp();
  const whole = loose || !live.length;
  const [target, setTarget] = useState(start.asset || live[0]?.id || REST);
  const asset = live.find((x) => x.id === target);
  const kinds = movesFor(asset);
  const [f, setF] = useState({ kind: start.kind || kinds[0], quantity: "", amount: "", date: today(), note: "", cur: null, cash: "", included: false, rate: fx ? String(Math.round(fx * 100) / 100) : "" });
  const own = asset?.currency || a.currency, cur = f.cur || own, other = cur !== own;
  const kind = kinds.includes(f.kind) ? f.kind : kinds[0];
  const trade = kind === "compra" || kind === "venta";
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const q = trade ? Number(f.quantity) || 0 : 0, typed = Math.round((Number(f.amount) || 0) * (trade ? q : 1) * 1e4) / 1e4, k = other ? rate(cur, own, Number(f.rate)) : 1, amount = Math.round(typed * (k || 0) * 1e4) / 1e4;
  // A donde va lo que se cobra, o de donde sale lo que se compra
  const purse = live.find((x) => x.asset_type === "efectivo" && x.currency === cur && x.value > 0), sells = kind === "venta" || kind === "dividendo", buys = kind === "compra" && !!purse;
  const cash = sells ? f.cash || "si" : buys ? f.cash : "no";
  const part = asset || rest, old = part.asOf && !part.live && kind !== "dividendo" && f.date < part.asOf;
  // Asi quedaria: mismo calculo que usa toda la app
  const preview = (() => {
    if (!(amount > 0) || (buys && !cash)) return null;
    const now = new Date().toISOString(), base = { occurred_on: f.date, created_at: now, included: old && f.included };
    const rows = [{ ...base, id: "p", asset_id: asset?.id || null, kind, quantity: trade ? q : null, amount }];
    let assets = item.assets;
    if (cash === "si") {
      let to = assets.find((x) => x.asset_type === "efectivo" && x.currency === cur);
      if (!to) { to = { id: "e", name: "Efectivo", asset_type: "efectivo", currency: cur }; assets = [...assets, to]; }
      if (buys) to = purse;
      rows.push({ ...base, included: false, id: "p2", linked_id: "p", asset_id: to.id, kind: sells ? "deposito" : "retiro", amount: typed });
    }
    return summarize(a, [...item.txs, ...rows], item.snaps, null, assets.map((x) => (x.live ? x : { ...x, unit: undefined })), fx);
  })();
  const save = (e) => {
    e.preventDefault();
    const note = [f.note.trim(), other && `${money(typed, cur)} con el dólar a ${money(Number(f.rate))}`].filter(Boolean).join(". ");
    if (kind === "venta" && q > asset.quantity + 1e-9) return setError(`Solo tienes ${qty(asset.quantity)} de ${asset.name}.`);
    if (kind === "venta" && preview?.assets.find((x) => x.id === asset.id)?.short) return setError(`El ${day(f.date)} todavía no tenías ${qty(q)} de ${asset.name}. Revisa la fecha.`);
    if (kind === "retiro" && amount > part.value + 0.005) return setError(`Solo hay ${money(part.value, own)}. Si el valor cambió, actualízalo primero.`);
    if (buys && !cash) return setError("Dinos de dónde salió el dinero de esta compra.");
    if (buys && cash === "si" && typed > purse.value + 0.005) return setError(`Solo tienes ${money(purse.value, cur)} en ${purse.name}. Elige “Dinero nuevo” o agrega un depósito primero.`);
    run(supabase.rpc("add_movement", { p_account_id: a.id, p_asset_id: asset?.id || null, p_kind: kind, p_amount: amount, p_on: f.date, p_quantity: trade ? q : null, p_note: note || null, p_included: !!(old && f.included),
      p_cash_amount: cash === "si" ? typed : null, p_cash_currency: cash === "si" ? cur : null, p_cash_id: cash === "si" ? (buys ? purse : item.assets.find((x) => x.asset_type === "efectivo" && x.currency === cur))?.id || null : null }));
  };
  return <Sheet title={`Movimiento en ${a.name}`} onClose={onClose}><form onSubmit={save}><div className="card stack">
    {live.length > 0 && <label>¿De qué activo?<select value={target} onChange={(e) => (e.target.value === "new" ? onNew() : setTarget(e.target.value))}>
      {live.map((x) => <option key={x.id} value={x.id}>{x.name} ({ASSETS[x.asset_type].one})</option>)}{whole && <option value={REST}>Sin desglosar</option>}<option value="new">Uno que no está en la lista…</option></select></label>}
    <div className="seg" role="radiogroup" aria-label="Tipo de movimiento">{kinds.map((k) => <label key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => setF({ ...f, kind: k })} /><span>{TX[k]}</span></label>)}</div>
    {trade && <label>¿Cuántos?<input type="number" inputMode="decimal" min="0.0000000001" step="any" required value={f.quantity} onChange={set("quantity")} />{kind === "venta" && <small>Tienes {qty(asset.quantity)}.</small>}</label>}
    <Currency value={cur} onChange={(cur) => setF({ ...f, cur })} />
    {other && <Money label="¿A cuánto estaba el dólar?" currency="MXN" required min="0.01" value={f.rate} onChange={set("rate")} hint={`${asset?.name || "Esta cuenta"} se lleva en ${own === "USD" ? "dólares" : "pesos"}. Con esto lo convertimos.`} />}
    <Money label={kind === "compra" ? "Precio de compra de cada una" : kind === "venta" ? "Precio de venta de cada una" : "Monto"} currency={cur} required min="0.01" value={f.amount} onChange={set("amount")}
      hint={trade ? (f.quantity && f.amount ? `Total: ${money(Number(f.quantity) * Number(f.amount), cur)}` : undefined) : kind === "interes" ? "Se suma al saldo y a tu ganancia." : undefined} />
    <label>Fecha<input type="date" required max={today()} value={f.date} onChange={set("date")} /></label>
    {old && <label className="choice"><input type="checkbox" checked={f.included} onChange={(e) => setF({ ...f, included: e.target.checked })} /><span>El valor que escribí el {day(part.asOf)} ya incluye este movimiento</span></label>}
    {(sells || buys) && <div className="stack" style={{ gap: 8 }}><b id="cash">{sells ? "¿Qué pasó con el dinero?" : "¿De dónde salió el dinero?"}</b><div className="seg" role="radiogroup" aria-labelledby="cash">{(sells ? [["si", `Sigue en ${a.name}`], ["no", "Lo saqué"]] : [["no", "Dinero nuevo"], ["si", "De mi efectivo"]]).map(([v, l]) => <label key={v}><input type="radio" name="cash" checked={cash === v} onChange={() => setF({ ...f, cash: v })} /><span>{l}</span></label>)}</div>
      <small>{sells ? (cash === "si" ? "Lo sumamos a tu efectivo en esta cuenta." : "Se resta de tu total.") : `Tienes ${money(purse.value, cur)} en ${purse.name}.`}</small></div>}
    <label>Nota<input maxLength={400} value={f.note} onChange={set("note")} /></label></div>
    {preview && <dl className="card facts" style={{ padding: "4px 20px" }} role="status">{[[asset ? asset.name : "Sin desglosar", part.value, (asset ? preview.assets.find((x) => x.id === asset.id) : preview.rest).value, own], ...(live.length + (rest.value > 0 ? 1 : 0) > 1 || cash === "si" ? [[`Total de ${a.name}`, item.value, preview.value, a.currency]] : [])].map(([l, x, y, m]) => <div key={l}><dt>{l}</dt><dd>{Math.abs(x - y) < 0.005 ? `${money(y, m)}, sin cambio` : `${money(x, m)} → ${money(y, m)}`}</dd></div>)}</dl>}
    {foot("Registrar")}
  </form></Sheet>;
}

function NameSheet({ row, onClose }) {
  const { run, foot } = useSave(onClose, "Nombre actualizado");
  const [name, setName] = useState(row.name);
  return <Sheet title="Cambiar nombre" onClose={onClose}><form onSubmit={(e) => { e.preventDefault(); run(supabase.from("accounts").update({ name: name.trim() }).eq("id", row.id)); }}>
    <div className="card"><label>Nombre<input required maxLength={80} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} /></label></div>{foot("Guardar")}
  </form></Sheet>;
}

function FixSheet({ x, a, name, moved, first, onClose }) {
  const { run, foot, setError } = useSave(onClose, `${x.name} corregido`);
  const { fx } = useApp();
  const [f, setF] = useState({ name: name || x.name, asset_type: x.asset_type, market: x.market || "", currency: x.currency, due: x.matures_on || "", quantity: first?.quantity ? String(Number(first.quantity)) : "", cost: first?.amount != null ? String(Math.round((Number(first.amount) / (Number(first.quantity) || 1)) * 1e6) / 1e6) : "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const t = ASSETS[f.asset_type];
  const options = [...new Set([x.asset_type, ...KIND_ASSETS[a.kind]])].filter((k) => (x.quantity !== null ? ASSETS[k].qty : ASSETS[k].qty !== "si"));
  const term = TERM.includes(f.asset_type);
  const save = (e) => {
    e.preventDefault();
    const market = f.asset_type === "cripto" ? "cripto" : t.market ? f.market || "us" : null;
    const k = rate(x.currency, f.currency, fx);
    if (!k) return setError("No tenemos el tipo de cambio ahora. Intenta en unos minutos.");
    const fix = async () => {
      const due = (term && f.due) || null;
      if (due !== (x.matures_on || null)) { const r = await supabase.from("assets").update({ matures_on: due }).eq("id", x.id); if (r.error) return r; }
      return supabase.rpc("fix_asset", { p_id: x.id, p_name: t.code ? f.name.trim().toUpperCase() : f.name.trim(), p_asset_type: f.asset_type, p_market: market, p_currency: f.currency, p_rate: k,
      p_first_id: first?.id || null, p_quantity: first?.quantity ? Number(f.quantity) : null, p_cost: f.cost === "" ? null : Math.round(Number(f.cost) * (first?.quantity ? Number(f.quantity) : 1) * 1e4) / 1e4 });
    };
    run(fix());
  };
  return <Sheet title="Corregir datos" onClose={onClose}><form onSubmit={save}><div className="card stack">
    <label>{t.code ? "Clave" : "Nombre"}<input required maxLength={80} pattern=".*\S.*" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, market: t.market ? "us" : f.market })} /></label>
    <label>Tipo<select value={f.asset_type} onChange={set("asset_type")}>{options.map((k) => <option key={k} value={k}>{ASSETS[k].one}</option>)}</select></label>
    {t.market && <label>Precio de hoy<select value={f.market || "us"} onChange={set("market")}><option value="us">Automático (Estados Unidos)</option><option value="mx">Lo actualizo yo</option></select></label>}
    {term && <label>¿Cuándo vence?<input type="date" value={f.due} onChange={set("due")} /><small>Si falta más de un año va a largo plazo. Si no lo sabes, déjala vacía.</small></label>}
    {first?.quantity && <label>¿Cuántas compraste?<input type="number" inputMode="decimal" min="0.0000000001" step="any" required value={f.quantity} onChange={set("quantity")} /></label>}
    <div className="stack" style={{ gap: 8 }}><Currency value={f.currency} disabled={moved} onChange={(currency) => setF({ ...f, currency })} />
      {moved ? <small>Ya tiene movimientos, así que no se puede cambiar. Bórralo y agrégalo de nuevo.</small> : f.currency !== x.currency && <small>El costo no se convierte: escribe abajo lo que pusiste en {f.currency === "USD" ? "dólares" : "pesos"}.</small>}</div>
    {first && <Money label={first.quantity ? "Precio de compra de cada una" : "¿Cuánto pusiste al inicio?"} currency={f.currency} value={f.cost} onChange={set("cost")} hint="Sin contar las compras que registraste después." />}
  </div>{foot("Guardar")}</form></Sheet>;
}

function ConfirmSheet({ title, text, jobs, after, onClose }) {
  const { reload, setToast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true); setError("");
    try {
      const bad = (await Promise.all(jobs())).find((x) => x.error);
      if (bad) throw bad.error;
      after?.(); await reload(); onClose(); setToast("Borrado");
    } catch (e) { setError(errorText(e)); setBusy(false); }
  };
  return <Sheet title={title} onClose={onClose}><div className="stack">
    <p style={{ textAlign: "center" }}>{text} No se puede deshacer.</p>
    {error && <p className="note bad" role="alert">{error}</p>}
    <button className="btn solid-danger" disabled={busy} onClick={go}>{busy ? "Borrando…" : "Borrar"}</button>
    <button className="btn" disabled={busy} onClick={onClose}>Cancelar</button>
  </div></Sheet>;
}

function MoveSheet({ a, assets, onClose }) {
  const { data, items } = useApp();
  const [fresh, setFresh] = useState(false);
  const [find, setFind] = useState("");
  const { run, error, busy } = useSave(onClose);
  const ids = assets.map((x) => x.id), names = assets.map((x) => x.name).join(", ");
  const others = items.filter((i) => i.account.id !== a.id && i.account.kind !== "seguro");
  const send = (name, args) => run(supabase.rpc("move_assets", { p_ids: ids, ...args }), `Movido a ${name}`);
  const plain = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const list = data.institutions.filter((i) => i.category !== "seguro" && plain(i.name).includes(plain(find.trim())));
  const create = (i) => { const kind = { afore: "afore", ppr: "ppr" }[i.category] || kindFor(assets.map((x) => x.asset_type)); send(i.name, { p_institution_id: i.id, p_name: i.name, p_kind: kind, p_currency: i.country === "US" ? "USD" : "MXN" }); };
  return <Sheet title={fresh ? "Otra plataforma" : "¿A dónde lo movemos?"} onClose={onClose} onBack={fresh ? () => setFresh(false) : undefined}><div className="stack">
    <p className="hint">Se mueve {names} con todo su historial.</p>
    {error && <p className="note bad" role="alert">{error}</p>}
    {fresh && <input aria-label="Buscar institución" placeholder="Buscar" value={find} onChange={(e) => setFind(e.target.value)} style={{ background: "var(--card)" }} />}
    <ul className="card picks">{fresh ? list.map((i) => <li key={i.id}><button className="row pick" disabled={busy} onClick={() => create(i)}><span className="ava sm">{initials(i.name)}</span><span className="grow">{i.name}</span><Icon n="next" className="chev" /></button></li>)
      : <>{others.map((i) => <li key={i.account.id}><button className="row pick" disabled={busy} onClick={() => send(i.account.name, { p_account_id: i.account.id })}><span className="ava sm" style={{ "--k": i.color }}>{initials(i.account.name)}</span><span className="grow"><b>{i.account.name}</b><small>{KINDS[i.account.kind].label}</small></span><Icon n="next" className="chev" /></button></li>)}
        <li><button className="row pick" onClick={() => setFresh(true)}><span className="ava sm"><Icon n="plus" /></span><span className="grow">Una que todavía no agrego</span><Icon n="next" className="chev" /></button></li></>}
      {fresh && !list.length && <li className="row">No encontramos esa institución.</li>}</ul>
  </div></Sheet>;
}

function PolicySheet({ a, policy, onClose }) {
  const { run, foot } = useSave(onClose, `Guardado en ${a.name}`);
  const [p, setP] = useState(policy || emptyPolicy);
  const save = (e) => { e.preventDefault(); const t = supabase.from("insurance_policies"); run(policy ? t.update(cleanPolicy(p)).eq("id", policy.id) : t.insert({ account_id: a.id, currency: a.currency, ...cleanPolicy(p) })); };
  return <Sheet title="Editar seguro" onClose={onClose}><form onSubmit={save}><div className="card stack"><PolicyFields value={p} onChange={setP} currency={a.currency} /></div>{foot("Guardar cambios")}</form></Sheet>;
}
