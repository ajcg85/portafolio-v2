// Reglas de calculo. Cada activo vale lo ultimo que la persona registro,
// mas lo que haya entrado o salido despues. Una cuenta vale la suma de sus
// activos mas lo que aun no se desglosa.
const IN = ["saldo_inicial", "compra", "deposito"];
const OUT = ["venta", "retiro"];
const INCOME = ["dividendo", "interes"];
const num = (v) => Number(v) || 0;
const sum = (rows, kinds) => rows.reduce((s, t) => s + (kinds.includes(t.kind) ? num(t.amount) : 0), 0);
const EPS = 1e-9;

// Cantidad y costo promedio de un activo
export function holding(txs) {
  let quantity = 0, cost = 0, tracked = false;
  const sorted = [...txs].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on) || a.created_at.localeCompare(b.created_at));
  for (const t of sorted) {
    const q = num(t.quantity);
    if (q > 0) tracked = true;
    if (IN.includes(t.kind)) { quantity += q; cost += num(t.amount); }
    else if (t.kind === "venta" && quantity > EPS) {
      const sold = Math.min(q, quantity);
      cost -= (cost / quantity) * sold;
      quantity -= sold;
    }
    if (tracked && quantity < EPS) { quantity = 0; cost = 0; }
  }
  return { tracked, quantity, cost };
}

// Resumen de un activo, o de la parte sin desglosar de una cuenta
export function part(txs, snaps) {
  const h = holding(txs);
  const invested = sum(txs, IN) - sum(txs, ["traspaso"]);
  const net = invested - sum(txs, OUT);
  const known = invested > EPS && !txs.some((t) => t.kind === "saldo_inicial" && t.amount === null);
  const last = snaps.reduce((a, s) => (!a || s.as_of > a.as_of ? s : a), null);
  const closed = h.tracked && h.quantity === 0;
  let value = h.tracked ? h.cost : net;
  if (last) {
    const later = txs.filter((t) => t.occurred_on > last.as_of || (t.occurred_on === last.as_of && t.created_at > last.created_at));
    value = num(last.value) + sum(later, IN) - sum(later, OUT);
  }
  value = closed ? 0 : Math.max(0, value);
  const estimated = !last && !closed;
  return {
    value, closed, estimated, known, net, invested, income: sum(txs, INCOME), asOf: last?.as_of || null,
    quantity: h.tracked ? h.quantity : null, average: known && h.quantity > 0 ? h.cost / h.quantity : null,
    gain: known && !estimated ? value - net + sum(txs, INCOME) : null,
  };
}

export function summarize(account, txs, snaps, policy, assets = []) {
  if (account.kind === "seguro") {
    return { value: num(policy?.surrender_value), gain: null, asOf: null, estimated: false, assets: [], rest: null };
  }
  const of = (rows, id) => rows.filter((r) => (r.asset_id || null) === id);
  const list = assets.map((a) => ({ ...a, ...part(of(txs, a.id), of(snaps, a.id)) }));
  const rest = part(of(txs, null), of(snaps, null));
  const parts = [...list, rest];
  const live = parts.filter((p) => p.value > 0);
  const add = (k) => parts.reduce((s, p) => s + p[k], 0);
  // Si falta el costo de algo no hay ganancia total, salvo que la aportacion
  // se haya registrado para la cuenta completa.
  const covered = rest.net > EPS || live.every((p) => p.known);
  const invested = add("invested");
  const estimated = live.some((p) => p.estimated);
  const value = add("value");
  const dates = live.map((p) => p.asOf).filter(Boolean).sort();
  return {
    value, estimated, asOf: dates[0] || null, invested, rest,
    gain: covered && invested > EPS && !estimated ? value - add("net") + add("income") : null,
    assets: list.sort((a, b) => b.value - a.value),
  };
}

// En que esta invertido el dinero, por tipo de activo
const WHOLE = { seguro: "seguro", afore: "siefore", ahorro: "efectivo" };
export function byType(items, usdmxn) {
  const out = {};
  const put = (type, value, cur) => {
    const v = cur === "MXN" ? value : usdmxn ? value * usdmxn : 0;
    if (v > 0) out[type] = (out[type] || 0) + v;
  };
  for (const { account, assets, rest, value } of items) {
    for (const a of assets) put(a.asset_type, a.value, account.currency);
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
  for (const { account, value } of items) {
    if (account.currency === "MXN") mxn += value;
    else if (usdmxn) mxn += value * usdmxn;
    else if (value > 0) missing++;
  }
  return { mxn, missing };
}

export const RISK_QUESTIONS = [
  { id: "plazo", text: "¿Cuándo planeas usar la mayor parte de este dinero?", options: ["En menos de 2 años", "Entre 2 y 7 años", "En más de 7 años"] },
  { id: "caida", text: "Si tu inversión bajara 20% en un mes, ¿qué harías?", options: ["La retiraría", "Esperaría sin mover nada", "Invertiría más"] },
  { id: "experiencia", text: "¿Qué has usado para invertir?", options: ["Solo cuentas de ahorro o CETES", "Fondos o ETF", "Acciones o cripto"] },
  { id: "reserva", text: "¿Cuántos meses de gastos tienes guardados para emergencias?", options: ["Menos de 3", "De 3 a 6", "Más de 6"] },
];
export function riskProfile(answers) {
  const v = RISK_QUESTIONS.map((q) => answers[q.id]);
  if (v.some((x) => x === undefined)) return null;
  // Plazo corto o vender ante una caida pesan mas que el resto.
  if (v[0] === 0 || v[1] === 0) return "conservador";
  return v.reduce((s, x) => s + x, 0) >= 6 ? "agresivo" : "moderado";
}

export function upcoming(policies, today, days = 60) {
  const limit = new Date(Date.parse(today) + days * 864e5).toISOString().slice(0, 10);
  return policies.flatMap((p) => [["renews_on", "Renovación"], ["matures_on", "Vencimiento"]]
    .filter(([k]) => p[k] && p[k] <= limit)
    .map(([k, label]) => ({ policy: p, date: p[k], label, overdue: p[k] < today })))
    .sort((a, b) => a.date.localeCompare(b.date));
}
