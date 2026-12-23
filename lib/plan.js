// Plan: gratis 3 meses, despues $99 en un solo pago. En beta no hay restricciones.
export const BETA = true;
export const PLAN = { price: 99, trialMonths: 3, docsFree: 3, docsPaid: 20 };
// Tope diario de seguridad: protege el gasto aun en beta.
export const DAILY_CAP = 40;
export function docsAllowed({ day, month, paid = false, beta = BETA }) {
  if (day > DAILY_CAP) return "Llegaste al máximo de documentos por hoy. Intenta mañana.";
  if (!beta && month > (paid ? PLAN.docsPaid : PLAN.docsFree)) return `Tu plan incluye ${paid ? PLAN.docsPaid : PLAN.docsFree} documentos al mes y ya los usaste.`;
  return null;
}
