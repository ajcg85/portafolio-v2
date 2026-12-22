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
export const TX = { saldo_inicial: "Aportado al registrar", compra: "Compra", venta: "Venta", deposito: "Depósito", retiro: "Retiro", dividendo: "Dividendo", interes: "Interés", comision: "Comisión" };
