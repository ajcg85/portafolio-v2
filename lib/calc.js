// Reglas de calculo. Cada activo vale lo ultimo que la persona registro,
// mas lo que haya entrado o salido despues. Una cuenta vale la suma de sus
// activos mas lo que aun no se desglosa.
const IN = ["saldo_inicial", "compra", "deposito"];
const OUT = ["venta", "retiro"];
const INCOME = ["dividendo", "interes"];
const FEE = ["comision"];
const num = (v) => Number(v) || 0;
const sum = (rows, kinds) => rows.reduce((s, t) => s + (kinds.includes(t.kind) ? num(t.amount) : 0), 0);
const EPS = 1e-9;

const inOrder = (txs) => [...txs].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on) || a.created_at.localeCompare(b.created_at));
// Tipos donde lo que entra se queda dentro: su valor siempre se conoce.
const CASH = ["efectivo", "apartado", "plazo"];

// Cantidad y costo promedio de un activo. short: se vendio mas de lo que habia.
export function holding(txs) {
  let quantity = 0, cost = 0, tracked = false, short = false;
  for (const t of inOrder(txs)) {
    const q = num(t.quantity);
    if (q > 0) tracked = true;
    if (IN.includes(t.kind)) { quantity += q; cost += num(t.amount); }
    else if (t.kind === "venta") {
      if (q > quantity + EPS) short = true;
      const sold = Math.min(q, quantity);
      if (quantity > EPS) cost -= (cost / quantity) * sold;
      quantity -= sold;
    }
    if (tracked && quantity < EPS) { quantity = 0; cost = 0; }
  }
  return { tracked, quantity, cost, short };
}
// Cuantas unidades habia en una fecha
export const quantityAt = (txs, d) => holding(txs.filter((t) => t.kind === "saldo_inicial" || t.occurred_on <= d)).quantity;

// Resumen de un activo, o de la parte sin desglosar de una cuenta
// unit: precio de mercado de uno, en la moneda del activo. inner: movimientos entre activos de la misma cuenta.
export function part(txs, snaps, unit, { cash = false, inner = new Set() } = {}) {
  const h = holding(txs);
  const invested = sum(txs, IN) - sum(txs, ["traspaso"]);
  const net = invested - sum(txs, OUT);
  const interest = h.tracked ? 0 : sum(txs, ["interes"]);
  // Lo cobrado que no se queda dentro del activo
  const paid = sum(txs, INCOME) - interest - (h.tracked ? sum(txs, FEE) : 0);
  const known = (invested > EPS || cash) && !txs.some((t) => t.kind === "saldo_inicial" && t.amount === null);
  const last = snaps.reduce((a, s) => (!a || s.as_of > a.as_of ? s : a), null);
  const closed = h.tracked && h.quantity === 0;
  // Un movimiento cambia el valor escrito si es posterior o si se registro despues,
  // salvo que la persona haya dicho que ese valor ya lo incluia.
  const later = (t) => t.kind !== "saldo_inicial" && !t.included && (t.occurred_on > last.as_of || t.created_at > last.created_at);
  let value, short = h.short;
  if (h.tracked) {
    value = h.cost;
    if (last) {
      // En el orden en que se registraron: cada uno actua sobre el valor que habia en ese momento.
      const after = txs.filter(later).sort((a, b) => a.created_at.localeCompare(b.created_at));
      let q = h.quantity - after.reduce((n, t) => n + num(t.quantity) * (IN.includes(t.kind) ? 1 : t.kind === "venta" ? -1 : 0), 0);
      if (q < -EPS) short = true;
      value = num(last.value);
      for (const t of after) {
        const n = num(t.quantity);
        if (IN.includes(t.kind)) { value += num(t.amount); q += n; }
        else if (t.kind === "venta" && n > q + EPS) { short = true; value = 0; q = 0; }
        else if (t.kind === "venta" && q > EPS) { const k = Math.min(n, q); value -= value * (k / q); q -= k; }
      }
    }
  } else {
    const rows = last ? txs.filter(later) : txs;
    value = (last ? num(last.value) : -sum(txs, ["traspaso"])) + sum(rows, IN) + sum(rows, ["interes"]) - sum(rows, OUT) - sum(rows, FEE);
    if (value < -0.005) short = true;
  }
  const live = unit > 0 && h.quantity > 0;
  value = closed ? 0 : live ? h.quantity * unit : Math.max(0, value);
  const estimated = !last && !closed && !live && !cash && !(interest > 0);
  const gain = known && !estimated ? value - net + paid : null;
  return {
    value, closed, estimated, known, net, invested, paid, short, income: sum(txs, INCOME), asOf: last?.as_of || null,
    own: invested - txs.reduce((s, t) => s + (IN.includes(t.kind) && inner.has(t.id) ? num(t.amount) : 0), 0),
    quantity: h.tracked ? h.quantity : null, average: known && h.quantity > 0 ? h.cost / h.quantity : null,
    unit: h.quantity > 0 ? (live ? unit : value / h.quantity) : null, live,
    // gain: todo lo ganado, con ventas y dividendos. held: solo lo que aun se tiene.
    gain, held: gain === null || closed ? null : h.tracked ? value - h.cost : value - net, cost: h.tracked ? h.cost : invested,
  };
}

// Factor para pasar de una moneda a otra; null si no hay tipo de cambio.
export const rate = (from, to, usdmxn) => (from === to ? 1 : !usdmxn ? null : from === "USD" ? usdmxn : 1 / usdmxn);

export function summarize(account, txs, snaps, policy, assets = [], usdmxn = null) {
  if (account.kind === "seguro") {
    return { value: num(policy?.surrender_value), gain: null, asOf: null, estimated: false, missing: 0, assets: [], rest: null };
  }
  const of = (rows, id) => rows.filter((r) => (r.asset_id || null) === id);
  // Dinero que solo cambio de lugar dentro de la cuenta: no es aportacion nueva.
  const ids = new Set(txs.map((t) => t.id)), inner = new Set();
  for (const t of txs) if (t.linked_id && ids.has(t.linked_id)) inner.add(t.id).add(t.linked_id);
  // worth: valor del activo en la moneda de la cuenta
  const list = assets.map((a) => {
    const p = part(of(txs, a.id), of(snaps, a.id), a.unit, { cash: CASH.includes(a.asset_type), inner });
    const r = rate(a.currency || account.currency, account.currency, usdmxn);
    return { ...a, currency: a.currency || account.currency, ...p, rate: r || 0, worth: p.value * (r || 0) };
  });
  const rest = { ...part(of(txs, null), of(snaps, null)), rate: 1 };
  const missing = list.filter((p) => !p.rate && p.value > 0).length;
  const parts = [...list, rest];
  const live = parts.filter((p) => p.value > 0);
  const add = (k) => parts.reduce((s, p) => s + p[k] * p.rate, 0);
  // Si falta el costo de algo no hay ganancia total, salvo que la aportacion
  // se haya registrado para la cuenta completa.
  const covered = rest.net > EPS || live.every((p) => p.known);
  const invested = add("own");
  const estimated = live.some((p) => p.estimated);
  const value = add("value");
  const dates = live.filter((p) => !p.live).map((p) => p.asOf).filter(Boolean).sort();
  return {
    value, estimated, missing, asOf: dates[0] || null, invested, rest,
    // Lo que aun no tiene precio cuenta a su costo: ni gana ni pierde.
    gain: !missing && covered && invested > EPS && !(live.length && live.every((p) => p.estimated)) ? value - add("net") + add("paid") : null,
    assets: list.sort((a, b) => b.worth - a.worth),
  };
}

// Al borrar movimientos: nombre de lo que quedaria en negativo, o null si se puede.
export function wouldBreak({ account, txs, snaps, assets }, ids, usdmxn) {
  const run = (t, s) => { const r = summarize(account, t, s, null, assets, usdmxn); return [...r.assets, { ...r.rest, id: null, name: account.name }]; };
  const before = new Map(run(txs, snaps).map((p) => [p.id, p.short]));
  const bad = run(txs.filter((t) => !ids.includes(t.id)), snaps.filter((x) => !ids.includes(x.id))).find((p) => p.short && !before.get(p.id));
  return bad ? bad.name : null;
}

// En que esta invertido el dinero, por tipo de activo
const WHOLE = { seguro: "seguro", afore: "retiro", ahorro: "ahorro" };
const GROUP = { efectivo: "ahorro", apartado: "ahorro", plazo: "ahorro", siefore: "retiro", voluntario: "retiro" };
export function byType(items, usdmxn) {
  const out = {};
  const put = (type, value, cur) => {
    const v = cur === "MXN" ? value : usdmxn ? value * usdmxn : 0;
    if (v > 0) out[type] = (out[type] || 0) + v;
  };
  for (const { account, assets, rest, value } of items) {
    for (const a of assets) put(GROUP[a.asset_type] || a.asset_type, a.worth, account.currency);
    put(WHOLE[account.kind] || "sin", rest ? rest.value : value, account.currency);
  }
  return out;
}

// Al desglosar un total ya registrado: cuanto queda y que aportacion se traspasa
export function breakdown(rest, items) {
  const add = (k) => items.reduce((s, i) => s + num(i[k]), 0);
  const remaining = Math.max(0, Math.round((rest.value - add("value")) * 1e4) / 1e4);
  const allCosts = items.every((i) => i.cost !== null);
  const net = Math.max(0, rest.net);
  const transfer = remaining === 0 && allCosts ? net : Math.min(net, add("cost"));
  return { remaining, transfer: transfer || null };
}

// Suma en pesos. Si falta el tipo de cambio, avisa en vez de inventarlo.
export function total(items, usdmxn) {
  let mxn = 0, missing = 0;
  for (const { account, value, missing: m = 0 } of items) {
    missing += m;
    if (account.currency === "MXN") mxn += value;
    else if (usdmxn) mxn += value * usdmxn;
    else if (value > 0) missing++;
  }
  return { mxn, missing };
}

export function upcoming(policies, today, days = 60) {
  const limit = new Date(Date.parse(today) + days * 864e5).toISOString().slice(0, 10);
  return policies.flatMap((p) => [["renews_on", "Renovación"], ["matures_on", "Vencimiento"]]
    .filter(([k]) => p[k] && p[k] <= limit)
    .map(([k, label]) => ({ policy: p, date: p[k], label, overdue: p[k] < today })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Ganancia total en pesos. partial: cuentas con valor pero sin costo registrado.
export function totalGain(items, usdmxn) {
  let gain = 0, invested = 0, partial = 0, any = false;
  for (const i of items) {
    if (i.account.kind === "seguro") continue;
    const rate = i.account.currency === "MXN" ? 1 : usdmxn;
    if (i.gain === null || !rate) { if (i.value > 0 && i.account.kind !== "afore") partial++; continue; }
    any = true; gain += i.gain * rate; invested += i.invested * rate;
  }
  return any ? { gain, invested, partial } : null;
}
