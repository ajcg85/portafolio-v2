// Plan: gratis 3 meses, despues $99 en un solo pago. En beta no hay restricciones.
export const BETA = process.env.NEXT_PUBLIC_BETA !== "0";
export const PLAN = { price: 99, trialMonths: 3, docsFree: 3, docsPaid: 20 };
// Un documento al mes por producto (tipo de cuenta + institucion), con hasta 3 intentos si no se puede leer.
export const DOC_TRIES = 3;
export const nextMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth() + 1, 1).toLocaleDateString("es-MX", { day: "numeric", month: "long" });
export const blockedText = (why, when = nextMonth()) => (why === "tries" ? `Ya intentaste ${DOC_TRIES} veces este mes con este producto.` : "Ya subiste el documento de este mes para este producto.") + ` Podrás subir otro el ${when}. Mientras, puedes actualizarlo a mano.`;
// Tope diario de seguridad: protege el gasto aun en beta.
export const DAILY_CAP = 40;
export function docsAllowed({ day, month, paid = false, beta = BETA }) {
  if (day > DAILY_CAP) return "Llegaste al máximo de documentos por hoy. Intenta mañana.";
  if (!beta && month > (paid ? PLAN.docsPaid : PLAN.docsFree)) return `Tu plan incluye ${paid ? PLAN.docsPaid : PLAN.docsFree} documentos al mes y ya los usaste.`;
  return null;
}
