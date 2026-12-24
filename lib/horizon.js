// Separa lo que se puede usar en un ano de lo que va a largo plazo.
export const LONG = ["afore", "ppr", "seguro"]; // cuentas que siempre van a largo plazo
export const TERM = ["deuda", "plazo"]; // activos que pueden tener vencimiento

// Opciones de plazo. d: dias, y: anos, x: escribir la fecha, n: no se sabe.
export const TERMS = [["d28", "28 días"], ["d91", "3 meses"], ["d182", "6 meses"], ["d364", "1 año"], ["y2", "2 años"], ["y3", "3 años"], ["y5", "5 años"], ["y10", "10 años"], ["y20", "20 años"], ["y30", "30 años"], ["x", "Escribir la fecha"], ["n", "No tiene o no lo sé"]];
export function dueDate(term, today) {
  const n = Number(term.slice(1));
  if (term[0] === "d") return new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
  if (term[0] === "y") return `${Number(today.slice(0, 4)) + n}${today.slice(4).replace("02-29", "02-28")}`;
  return null;
}
// Largo plazo: vence despues de un ano contado desde hoy. Al acercarse la fecha regresa solo.
export const isFar = (maturesOn, today) => !!maturesOn && maturesOn > `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;

// now: cuentas sin lo de largo plazo. later: renglones de largo plazo, uno por cuenta o por activo.
export function horizon(items, today) {
  const now = [], later = [];
  for (const i of items) {
    if (LONG.includes(i.account.kind)) { later.push({ id: i.account.id, item: i, asset: null, value: i.value, gain: i.gain }); continue; }
    const far = i.assets.filter((a) => a.value > 0 && isFar(a.matures_on, today));
    if (!far.length) { now.push(i); continue; }
    for (const a of far) later.push({ id: a.id, item: i, asset: a, value: a.worth, gain: a.gain === null ? null : a.gain * a.rate });
    const assets = i.assets.filter((a) => !far.includes(a)), add = (f) => far.reduce((s, a) => s + f(a) * a.rate, 0);
    if (!assets.some((a) => a.value > 0) && !(i.rest?.value > 0)) continue; // todo es a largo plazo
    const invested = i.invested - add((a) => a.invested);
    now.push({ ...i, assets, value: Math.max(0, i.value - add((a) => a.value)), invested, gain: i.gain === null || invested <= 0 ? null : i.gain - add((a) => a.value - a.net + a.income) });
  }
  return { now, later };
}
