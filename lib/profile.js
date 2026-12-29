// Perfil de inversionista. Mide por separado cuanto riesgo PUEDE tomar la persona
// (capacidad) y cuanto QUIERE tomar (tolerancia). El perfil es el menor de los dos.
export const VERSION = 2;
const C = "capacidad", T = "tolerancia";
export const QUESTIONS = [
  { id: "objetivo", dim: T, text: "¿Qué quieres lograr con este dinero?", options: ["Cuidarlo, aunque crezca poco", "Que me dé ingresos cada cierto tiempo", "Que crezca de forma constante", "Que crezca lo más posible"] },
  { id: "plazo", dim: C, text: "¿Cuándo vas a usar la mayor parte?", options: ["En menos de 1 año", "En 1 a 3 años", "En 3 a 7 años", "En más de 7 años"] },
  { id: "liquidez", dim: C, text: "¿Qué tan probable es que necesites sacar una parte grande antes?", options: ["Muy probable", "Es posible", "Poco probable", "Casi imposible"] },
  { id: "reserva", dim: C, text: "Si dejaras de recibir ingresos, ¿cuánto aguantarías con tu fondo de emergencia?", options: ["No tengo fondo", "Menos de 3 meses", "De 3 a 6 meses", "Más de 6 meses"] },
  { id: "ingresos", dim: C, text: "¿Cómo son tus ingresos?", options: ["Hoy no tengo ingresos", "Cambian mucho cada mes", "Estables, con algo variable", "Estables y con más de una fuente"] },
  { id: "deudas", dim: C, text: "¿Cuánto de tu ingreso mensual se va en pagar deudas?", hint: "Tarjetas, auto, hipoteca o préstamos.", options: ["Más de 40%", "Entre 20% y 40%", "Menos de 20%", "No tengo deudas"] },
  { id: "proporcion", dim: C, text: "De todo lo que tienes ahorrado, ¿cuánto está en estas inversiones?", options: ["Casi todo", "Más de la mitad", "Menos de la mitad", "Una parte pequeña"] },
  { id: "experiencia", dim: T, text: "¿Qué has usado para invertir?", hint: "Elige lo más avanzado.", options: ["Nada, o solo cuentas de ahorro", "CETES o pagarés", "Fondos o ETF", "Acciones o cripto por mi cuenta"] },
  { id: "conocimiento", dim: T, text: "Si suben las tasas de interés, ¿qué suele pasar con el precio de un bono que ya tienes?", hint: "Si no sabes, está bien. Ayuda a no sobrestimar tu perfil.", options: ["No lo sé", "Sube", "Se queda igual", "Baja"], score: [0, 0, 1, 3] },
  { id: "caida", dim: T, text: "Tu inversión baja 20% en un mes. ¿Qué haces?", options: ["Saco todo", "Saco una parte", "Espero", "Aprovecho para poner más"] },
  { id: "rango", dim: T, text: "Pones $100,000 por un año. ¿Con cuál te quedas?", options: ["Terminar entre $103,000 y $107,000", "Terminar entre $94,000 y $115,000", "Terminar entre $82,000 y $130,000", "Terminar entre $65,000 y $150,000"] },
  { id: "moneda", dim: null, text: "¿En qué moneda vas a gastar este dinero?", options: ["Pesos", "Dólares", "Las dos"] },
];

// Lo que mas pesa en el perfil, en pocas palabras para las tarjetas.
export const TILES = [
  { id: "plazo", icon: "calendar", label: "Lo vas a usar", short: ["En menos de 1 año", "En 1 a 3 años", "En 3 a 7 años", "En más de 7 años"] },
  { id: "reserva", icon: "umbrella", label: "Fondo de emergencia", short: ["Sin fondo", "Menos de 3 meses", "De 3 a 6 meses", "Más de 6 meses"] },
  { id: "deudas", icon: "card", label: "Pago de deudas", short: ["Más de 40%", "Entre 20% y 40%", "Menos de 20%", "Sin deudas"] },
  { id: "caida", icon: "trend", label: "Si baja 20%", short: ["Sacas todo", "Sacas una parte", "Esperas", "Pones más"] },
];

export const LEVELS = ["conservador", "moderado", "crecimiento", "agresivo"];
export const PROFILES = {
  conservador: { name: "Conservador", line: "Prefieres dormir tranquilo.", text: "Para ti es más importante no perder que ganar mucho. Te sientes cómodo con instrumentos estables y con tener tu dinero a la mano.", watch: "Que la inflación no le gane a tu rendimiento." },
  moderado: { name: "Moderado", line: "Buscas equilibrio.", text: "Aceptas bajas pequeñas y temporales a cambio de crecer más que en una cuenta de ahorro. Combinas estabilidad con algo de crecimiento.", watch: "Que lo que necesitas pronto no esté en algo que pueda bajar." },
  crecimiento: { name: "Crecimiento", line: "Piensas a varios años.", text: "Toleras que tu dinero suba y baje en el camino porque tienes tiempo para esperar. El crecimiento pesa más que la estabilidad.", watch: "Que no dependas de una sola empresa o país." },
  agresivo: { name: "Agresivo", line: "Vas por el máximo crecimiento.", text: "Puedes ver caídas fuertes sin vender y no necesitas este dinero pronto. Buscas el mayor crecimiento, con sus riesgos.", watch: "Que una sola apuesta no decida tu resultado." },
};

const level = (p) => (p < 0.35 ? 0 : p < 0.6 ? 1 : p < 0.82 ? 2 : 3);
export function evaluate(answers) {
  if (QUESTIONS.some((q) => answers?.[q.id] === undefined)) return null;
  const ratio = (dim) => {
    const qs = QUESTIONS.filter((q) => q.dim === dim);
    return qs.reduce((s, q) => s + (q.score ? q.score[answers[q.id]] : answers[q.id]), 0) / (qs.length * 3);
  };
  const cap = ratio(C), tol = ratio(T);
  let n = Math.min(level(cap), level(tol));
  const why = [];
  if (level(tol) > level(cap)) why.push("Te animas a tomar más riesgo del que hoy te permite tu situación. Por eso tu perfil es más prudente.");
  if (level(cap) > level(tol)) why.push("Tu situación te permitiría tomar más riesgo, pero prefieres ir con calma. Eso también cuenta.");
  // Topes por seguridad
  if (answers.plazo === 0 && n > 0) { n = 0; why.push("Vas a usar el dinero en menos de un año, y no habría tiempo de recuperarse de una caída."); }
  if (answers.plazo === 1 && n > 1) { n = 1; why.push("Con un plazo de 1 a 3 años conviene limitar las caídas."); }
  if (answers.reserva === 0 && n > 1) { n = 1; why.push("Sin fondo de emergencia, un imprevisto podría obligarte a vender en mal momento."); }
  if (answers.caida === 0 && n > 0) { n = 0; why.push("Sacarías todo ante una caída, y eso convierte una baja temporal en pérdida."); }
  return { profile: LEVELS[n], capacity: cap, tolerance: tol, why };
}

export function reviewDate(profiledAt) {
  const d = new Date(profiledAt), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + 6);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
}
