// Reglas de calculo. Una cuenta vale lo ultimo que la persona registro,
// mas lo que haya entrado o salido despues.
const IN = ["saldo_inicial", "compra", "deposito"];
const OUT = ["venta", "retiro"];
const INCOME = ["dividendo", "interes"];
export const isMarket = (kind) => kind === "bolsa" || kind === "cripto";
const num = (v) => Number(v) || 0;
const sum = (rows, kinds) => rows.reduce((s, t) => s + (kinds.includes(t.kind) ? num(t.amount) : 0), 0);

// Posiciones con costo promedio
export function positions(txs) {
  const map = new Map();
  const sorted = [...txs].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on) || a.created_at.localeCompare(b.created_at));
  for (const t of sorted) {
    if (t.kind !== "compra" && t.kind !== "venta") continue;
    const p = map.get(t.symbol) || { symbol: t.symbol, quantity: 0, cost: 0 };
    const q = num(t.quantity);
    if (t.kind === "compra") { p.quantity += q; p.cost += num(t.amount); }
    else if (p.quantity > 0) {
      const sold = Math.min(q, p.quantity);
      p.cost -= (p.cost / p.quantity) * sold;
      p.quantity -= sold;
    }
    if (p.quantity < 1e-9) { p.quantity = 0; p.cost = 0; }
    map.set(t.symbol, p);
  }
  return [...map.values()].filter((p) => p.quantity > 0).sort((a, b) => b.cost - a.cost);
}

export function summarize(account, txs, snaps, policy) {
  if (account.kind === "seguro") {
    return { value: num(policy?.surrender_value), contributed: null, gain: null, asOf: null, estimated: false };
  }
  const contributed = sum(txs, IN) - sum(txs, OUT);
  const last = snaps.reduce((a, s) => (!a || s.as_of > a.as_of ? s : a), null);
  if (!last) {
    // Sin valor registrado se usa lo aportado (o el costo de lo que aun se tiene).
    const value = isMarket(account.kind)
      ? sum(txs, ["saldo_inicial"]) + positions(txs).reduce((s, p) => s + p.cost, 0)
      : contributed;
    return { value: Math.max(0, value), contributed, gain: null, asOf: null, estimated: true };
  }
  const later = txs.filter((t) => t.occurred_on > last.as_of || (t.occurred_on === last.as_of && t.created_at > last.created_at));
  const value = Math.max(0, num(last.value) + sum(later, IN) - sum(later, OUT));
  const hasBasis = sum(txs, IN) > 0;
  return { value, contributed, gain: hasBasis ? value - contributed + sum(txs, INCOME) : null, gainBase: sum(txs, IN), asOf: last.as_of, estimated: false };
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
