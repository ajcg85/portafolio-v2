export const PERIOD = 20 * 60 * 1000;
export const slot = (t = Date.now()) => Math.floor(t / PERIOD);
// Conserva el ultimo precio conocido si una consulta falla.
export function merge(old, q) {
  const join = (m) => ({ ...old[m], ...Object.fromEntries(Object.entries(q[m] || {}).filter(([, v]) => v)) });
  return { us: join("us"), cripto: join("cripto"), at: q.at || old.at || null };
}
