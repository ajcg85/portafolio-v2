export const money = (n, cur = "MXN", dec = 2) => {
  const s = new Intl.NumberFormat("es-MX", { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(Math.abs(n));
  return `${n < 0 ? "-" : ""}$${s}${cur === "MXN" ? "" : " " + cur}`;
};
export const qty = (n) => new Intl.NumberFormat("es-MX", { maximumFractionDigits: 8 }).format(n);
export const day = (d) => new Date(d + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
// Fecha local, no UTC: en Mexico despues de las 6 pm UTC ya es manana.
export const today = () => new Date().toLocaleDateString("sv-SE");

export const KINDS = {
  bolsa: { label: "Bolsa", color: "#1746B0", cat: ["bolsa"] },
  fondo: { label: "Fondos", color: "#3E7BFA", cat: ["banco", "bolsa", "fintech"] },
  ahorro: { label: "Ahorro", color: "#38A3C7", cat: ["fintech", "banco"] },
  cripto: { label: "Cripto", color: "#7A5CE0", cat: ["cripto"] },
  afore: { label: "Afore", color: "#0F8F83", cat: ["afore"] },
  ppr: { label: "Plan de retiro (PPR)", color: "#5DB08A", cat: ["ppr"] },
  seguro: { label: "Seguros", color: "#C2763A", cat: ["seguro"] },
  otro: { label: "Otro", color: "#75849E", cat: [] },
};
export const POLICY = { vida: "Vida", gastos_medicos: "Gastos médicos", auto: "Auto", hogar: "Hogar", educativo: "Educativo", retiro: "Retiro", otro: "Otro" };
export const FREQ = { mensual: "al mes", trimestral: "al trimestre", semestral: "al semestre", anual: "al año", unica: "pago único" };
export const TX = { saldo_inicial: "Alta", compra: "Compra", venta: "Venta", deposito: "Depósito", retiro: "Retiro", dividendo: "Dividendo", interes: "Interés", comision: "Comisión", traspaso: "Aportación pasada a tus activos" };

// qty: "si" exige cantidad, "op" es opcional. code: se escribe en mayusculas.
export const ASSETS = {
  accion: { label: "Acciones", one: "Acción", color: "#1746B0", qty: "si", code: true, ph: "AAPL" },
  etf: { label: "ETF", one: "ETF", color: "#3E7BFA", qty: "si", code: true, ph: "VOO" },
  fibra: { label: "FIBRAs", one: "FIBRA", color: "#8C4FA8", qty: "si", code: true, ph: "FUNO11" },
  fondo: { label: "Fondos", one: "Fondo", color: "#2C9AA8", qty: "op", ph: "Acti 500" },
  deuda: { label: "CETES y bonos", one: "CETES o bono", color: "#B98A1E", qty: "op", ph: "CETES 28 días" },
  cripto: { label: "Cripto", one: "Cripto", color: "#7A5CE0", qty: "si", code: true, ph: "BTC" },
  efectivo: { label: "Efectivo y ahorro", one: "Efectivo", color: "#6BA8DE", ph: "Efectivo disponible" },
  apartado: { label: "Apartados", one: "Apartado o cajita", color: "#38A3C7", ph: "Vacaciones" },
  plazo: { label: "Plazo fijo", one: "Plazo fijo", color: "#C2763A", ph: "Plazo a 90 días" },
  siefore: { label: "Afore", one: "Ahorro para el retiro", color: "#0F8F83", ph: "Retiro, cesantía y vejez" },
  voluntario: { label: "Ahorro voluntario", one: "Ahorro voluntario", color: "#5DB08A", ph: "Aportaciones voluntarias" },
  otro: { label: "Otros", one: "Otro", color: "#75849E", qty: "op", ph: "Nombre" },
  seguro: { label: "Seguros (rescate)", color: "#A8643C" },
  sin: { label: "Sin desglosar", color: "#9AA9C1" },
};
export const KIND_ASSETS = {
  bolsa: ["accion", "etf", "fibra", "fondo", "deuda", "efectivo", "otro"],
  fondo: ["fondo", "deuda", "efectivo", "otro"],
  ahorro: ["efectivo", "apartado", "plazo", "otro"],
  cripto: ["cripto", "efectivo", "otro"],
  afore: ["siefore", "voluntario", "otro"],
  ppr: ["fondo", "etf", "accion", "deuda", "efectivo", "otro"],
  otro: ["otro", "accion", "etf", "fibra", "fondo", "deuda", "cripto", "efectivo", "plazo"],
};
