export const money = (n, cur = "MXN", dec = 2) => {
  const s = new Intl.NumberFormat("es-MX", { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(Math.abs(n));
  return `${n < 0 ? "-" : ""}$${s}${cur === "MXN" ? "" : " " + cur}`;
};
export const qty = (n) => new Intl.NumberFormat("es-MX", { maximumFractionDigits: 8 }).format(n);
export const day = (d) => new Date(d + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
// Fecha local, no UTC: en Mexico despues de las 6 pm UTC ya es manana.
export const today = () => new Date().toLocaleDateString("sv-SE");

export const KINDS = {
  bolsa: { label: "Bolsa", text: "Acciones, ETF y FIBRAs", icon: "chart", cat: ["bolsa"] },
  fondo: { label: "Fondos", text: "Fondos de inversión", icon: "layers", cat: ["banco", "bolsa", "fintech"] },
  ahorro: { label: "Ahorro", text: "Cuentas, cajitas y CETES", icon: "wallet", cat: ["fintech", "banco"] },
  cripto: { label: "Cripto", text: "Bitcoin y otras", icon: "coin", cat: ["cripto"] },
  afore: { label: "Afore", text: "Retiro e Infonavit", icon: "sun", cat: ["afore"] },
  ppr: { label: "Plan de retiro", text: "PPR", icon: "leaf", cat: ["ppr"] },
  seguro: { label: "Seguros", text: "Vida, gastos médicos, auto", icon: "shield", cat: ["seguro"] },
  otro: { label: "Otro", text: "Lo que no esté aquí", icon: "dots", cat: [] },
};
// Orden fijo y validado para daltonismo. La octava cuenta en adelante va en gris.
export const color = (i) => (i >= 0 && i < 7 ? `var(--c${i + 1})` : "var(--c0)");
export const initials = (n) => { const w = n.replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || "?").slice(0, 2)).toUpperCase(); };
export const pct = (n) => `${n > 0 ? "+" : n < 0 ? "-" : ""}${Math.abs(n * 100).toFixed(1)}%`;
export const signed = (n, cur, dec) => (n > 0 ? "+" : "") + money(n, cur, dec);
export const POLICY = { vida: "Vida", gastos_medicos: "Gastos médicos", auto: "Auto", hogar: "Hogar", educativo: "Educativo", retiro: "Retiro", otro: "Otro" };
export const FREQ = { mensual: "al mes", trimestral: "al trimestre", semestral: "al semestre", anual: "al año", unica: "pago único" };
export const TX = { saldo_inicial: "Alta", compra: "Compra", venta: "Venta", deposito: "Depósito", retiro: "Retiro", dividendo: "Dividendo", interes: "Interés", comision: "Comisión", traspaso: "Aportación pasada a tus activos" };

// qty: "si" exige cantidad, "op" es opcional. code: clave en mayusculas. unit: como se cuenta.
export const ASSETS = {
  accion: { one: "Acción", qty: "si", code: true, ph: "AAPL", unit: ["acción", "acciones"], market: true },
  etf: { one: "ETF", qty: "si", code: true, ph: "VOO", unit: ["título", "títulos"], market: true },
  fibra: { one: "FIBRA", qty: "si", code: true, ph: "FUNO11", unit: ["certificado", "certificados"] },
  fondo: { one: "Fondo", qty: "op", ph: "Acti 500", unit: ["título", "títulos"] },
  deuda: { one: "CETES o bono", qty: "op", ph: "CETES 28 días", unit: ["título", "títulos"] },
  cripto: { one: "Cripto", qty: "si", code: true, ph: "BTC", unit: ["", ""] },
  efectivo: { one: "Efectivo", ph: "Efectivo disponible" },
  apartado: { one: "Apartado o cajita", ph: "Vacaciones" },
  plazo: { one: "Plazo fijo o pagaré", ph: "Plazo a 90 días" },
  siefore: { one: "Ahorro para el retiro", ph: "Retiro, cesantía y vejez" },
  voluntario: { one: "Ahorro voluntario", ph: "Aportaciones voluntarias" },
  vivienda: { one: "Vivienda", ph: "Infonavit" },
  otro: { one: "Otro", qty: "op", ph: "Nombre", unit: ["unidad", "unidades"] },
};
export const count = (x) => (x.asset_type === "cripto" ? `${qty(x.quantity)} ${x.name}` : `${qty(x.quantity)} ${ASSETS[x.asset_type].unit[x.quantity === 1 ? 0 : 1]}`);
export const TYPES = {
  accion: { label: "Acciones", c: 0 }, etf: { label: "ETF", c: 1 }, fondo: { label: "Fondos", c: 2 }, cripto: { label: "Cripto", c: 3 }, deuda: { label: "CETES y bonos", c: 4 },
  fibra: { label: "FIBRAs", c: -1 }, ahorro: { label: "Efectivo y ahorro", c: 5 }, retiro: { label: "Afore", c: 6 }, vivienda: { label: "Vivienda (Infonavit)", c: -1 }, seguro: { label: "Seguros (rescate)", c: -1 }, otro: { label: "Otros", c: -1 }, sin: { label: "Sin desglosar", c: -1 },
};
// Tipo de cuenta que mejor corresponde a unos activos
export const kindFor = (types) => (types.every((t) => t === "fondo") ? "fondo" : types.every((t) => t === "cripto") ? "cripto" : types.every((t) => ["efectivo", "apartado", "plazo"].includes(t)) ? "ahorro" : types.every((t) => ["siefore", "voluntario", "vivienda"].includes(t)) ? "afore" : "bolsa");
// Cuentas que se juntan: una sola por institucion, con todo lo que tenga dentro.
export const NOW_KINDS = ["bolsa", "fondo", "ahorro", "cripto"];
export const assetOptions = (kind) => (NOW_KINDS.includes(kind) ? [...new Set([...KIND_ASSETS[kind].filter((t) => t !== "otro"), ...NOW_KINDS.flatMap((k) => KIND_ASSETS[k]).filter((t) => t !== "otro"), "otro"])] : KIND_ASSETS[kind]);
export const sameAccount = (items, id) => (id ? items.find((i) => i.account.institution_id === id && NOW_KINDS.includes(i.account.kind)) : null);
// Cuentas repetidas de una institucion, agrupadas
export function repeated(items) {
  const m = new Map();
  for (const i of items) if (NOW_KINDS.includes(i.account.kind)) { const k = i.account.institution_id || "n:" + i.account.name.trim().toLowerCase(); m.set(k, [...(m.get(k) || []), i]); }
  return [...m.values()].filter((l) => l.length > 1);
}
const HOME = { accion: "Bolsa", etf: "Bolsa", fibra: "Bolsa", fondo: "Fondos", deuda: "Deuda", apartado: "Ahorro", plazo: "Ahorro", cripto: "Cripto" };
export const holds = (account, assets) => (NOW_KINDS.includes(account.kind) && [...new Set(assets.map((x) => HOME[x.asset_type]).filter(Boolean))].join(", ")) || KINDS[account.kind].label;
export const KIND_ASSETS = {
  bolsa: ["accion", "etf", "fibra", "fondo", "deuda", "efectivo", "otro"],
  fondo: ["fondo", "deuda", "efectivo", "otro"],
  ahorro: ["efectivo", "apartado", "plazo", "deuda", "otro"],
  cripto: ["cripto", "efectivo", "otro"],
  afore: ["siefore", "voluntario", "vivienda", "otro"],
  ppr: ["fondo", "etf", "accion", "deuda", "efectivo", "otro"],
  otro: ["otro", "accion", "etf", "fibra", "fondo", "deuda", "cripto", "efectivo", "plazo"],
};
