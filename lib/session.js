// Reglas de contrasena y de cierre por inactividad.
const SYMBOLS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~"; // los mismos que acepta Supabase
export const passwordRules = (p) => [
  ["10 caracteres o más", p.length >= 10],
  ["Una mayúscula", /[A-Z]/.test(p)],
  ["Una minúscula", /[a-z]/.test(p)],
  ["Un número", /[0-9]/.test(p)],
  ["Un carácter especial, como ! # $ %", [...p].some((c) => SYMBOLS.includes(c))],
];
export const strong = (p) => passwordRules(p).every(([, ok]) => ok);

export const IDLE = 20 * 60_000, WARN = 60_000; // cierra a los 20 minutos y avisa 1 antes
// Milisegundos que faltan para cerrar. Cuenta desde la ultima actividad o el ultimo inicio de sesion.
export const timeLeft = (active, signedInAt, now = Date.now()) => IDLE - (now - Math.max(Number(active) || 0, Date.parse(signedInAt) || 0));
