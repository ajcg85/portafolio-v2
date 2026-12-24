import test from "node:test";
import assert from "node:assert/strict";
import { breakdown, byType, holding, summarize, total, upcoming } from "../lib/calc.js";
import { evaluate, QUESTIONS, reviewDate } from "../lib/profile.js";
import { totalGain } from "../lib/calc.js";
import { merge, slot } from "../lib/quotes.js";

let n = 0;
const at = (d, h = 10) => `${d}T${h}:00:00.${String(++n).padStart(6, "0")}+00:00`;
const tx = (kind, amount, d, x = {}) => ({ kind, amount: amount === null ? null : String(amount), occurred_on: d, created_at: at(d), asset_id: null, ...x });
const snap = (value, d, x = {}) => ({ as_of: d, value: String(value), created_at: at(d, 12), asset_id: null, ...x });
const acc = (kind, currency = "MXN") => ({ kind, currency });
const A = { id: "A", name: "AAPL", asset_type: "accion" }, B = { id: "B", name: "VOO", asset_type: "etf" };
const a = { asset_id: "A" }, b = { asset_id: "B" };

test("costo promedio y venta parcial", () => {
  const h = holding([tx("saldo_inicial", 1000, "2026-01-01", { quantity: "10" }), tx("compra", 2000, "2026-02-01", { quantity: "10" }), tx("venta", 900, "2026-03-01", { quantity: "5" })]);
  assert.deepEqual(h, { tracked: true, quantity: 15, cost: 2250, short: false });
});
test("solo total: ultimo valor mas movimientos posteriores", () => {
  const r = summarize(acc("fondo"), [tx("saldo_inicial", 1000, "2026-01-01"), tx("deposito", 500, "2026-03-01"), tx("retiro", 200, "2026-03-02")], [snap(1100, "2026-02-01")]);
  assert.equal(r.value, 1400); assert.equal(r.gain, 100);
});
test("movimiento atrasado: suma, salvo que el valor escrito ya lo incluya", () => {
  const late = (x) => summarize(acc("fondo"), [tx("deposito", 500, "2026-01-15", { created_at: at("2026-05-01"), ...x })], [snap(1100, "2026-02-01")]).value;
  assert.equal(late(), 1600); assert.equal(late({ included: true }), 1100);
});
test("mismo dia: cuenta solo lo registrado despues", () => {
  assert.equal(summarize(acc("ahorro"), [tx("deposito", 10, "2026-02-01", { created_at: at("2026-02-01", 11) }), tx("deposito", 5, "2026-02-01", { created_at: at("2026-02-01", 13) })], [snap(100, "2026-02-01")]).value, 105);
});
test("la cuenta es la suma de sus activos", () => {
  const r = summarize(acc("bolsa"), [tx("saldo_inicial", 800, "2026-01-01", { ...a, quantity: "2" }), tx("saldo_inicial", 500, "2026-01-01", { ...b, quantity: "1" })], [snap(1000, "2026-01-01", a), snap(450, "2026-01-01", b)], null, [A, B]);
  assert.equal(r.value, 1450); assert.equal(r.gain, 150); assert.equal(r.assets[0].gain, 200); assert.equal(r.assets[1].gain, -50);
});
test("costo desconocido: no se inventa ganancia", () => {
  const r = summarize(acc("bolsa"), [tx("saldo_inicial", null, "2026-01-01", { ...a, quantity: "2" })], [snap(1000, "2026-01-01", a)], null, [A]);
  assert.equal(r.value, 1000); assert.equal(r.gain, null); assert.equal(r.assets[0].gain, null);
});
test("desglosar no cambia el total ni la ganancia", () => {
  const before = summarize(acc("bolsa"), [tx("saldo_inicial", 800, "2026-01-01")], [snap(1000, "2026-01-01")]);
  const parts = [{ value: 600, cost: 500 }];
  const x = breakdown(before.rest, parts); assert.deepEqual(x, { remaining: 400, transfer: 500 });
  const after = summarize(acc("bolsa"), [tx("saldo_inicial", 800, "2026-01-01"), tx("traspaso", 500, "2026-02-01"), tx("saldo_inicial", 500, "2026-02-01", { ...a, quantity: "1" })], [snap(1000, "2026-01-01"), snap(400, "2026-02-01"), snap(600, "2026-02-01", a)], null, [A]);
  assert.equal(after.value, before.value); assert.equal(after.gain, before.gain); assert.equal(after.invested, 800);
});
test("desglose completo sin costos conserva la aportacion de la cuenta", () => {
  const rest = { value: 1000, net: 800 };
  assert.deepEqual(breakdown(rest, [{ value: 1000, cost: null }]), { remaining: 0, transfer: null });
  const r = summarize(acc("bolsa"), [tx("saldo_inicial", 800, "2026-01-01"), tx("saldo_inicial", null, "2026-02-01", { ...a, quantity: "1" })], [snap(1000, "2026-01-01"), snap(0, "2026-02-01"), snap(1000, "2026-02-01", a)], null, [A]);
  assert.equal(r.value, 1000); assert.equal(r.gain, 200);
});
test("vender todo cierra el activo y conserva la ganancia", () => {
  const r = summarize(acc("bolsa"), [tx("saldo_inicial", 800, "2026-01-01", { ...a, quantity: "2" }), tx("venta", 900, "2026-02-01", { ...a, quantity: "2" })], [snap(1000, "2026-01-01", a)], null, [A]);
  assert.equal(r.value, 0); assert.equal(r.assets[0].closed, true); assert.equal(r.gain, 100);
});
test("dividendos suman a la ganancia, no al valor", () => {
  const r = summarize(acc("bolsa"), [tx("saldo_inicial", 1000, "2026-01-01", { ...a, quantity: "1" }), tx("dividendo", 30, "2026-03-01", a)], [snap(1000, "2026-02-01", a)], null, [A]);
  assert.equal(r.value, 1000); assert.equal(r.gain, 30);
});
test("seguro: solo cuenta el valor de rescate", () => {
  assert.equal(summarize(acc("seguro"), [], [], { insured_amount: "3000000", surrender_value: "45000" }).value, 45000);
  assert.equal(summarize(acc("seguro"), [], [], { insured_amount: "3000000" }).value, 0);
});
test("total en pesos, por tipo y aviso sin tipo de cambio", () => {
  const i = [{ account: acc("bolsa", "USD"), value: 100, assets: [{ asset_type: "accion", value: 70, worth: 70 }], rest: { value: 30 } }, { account: acc("ahorro"), value: 50, assets: [], rest: { value: 50 } }];
  assert.deepEqual(total(i, 17), { mxn: 1750, missing: 0 }); assert.deepEqual(total(i, null), { mxn: 50, missing: 1 });
  assert.deepEqual(byType(i, 17), { accion: 1190, sin: 510, ahorro: 50 });
});
test("precio de mercado manda sobre el valor escrito", () => {
  const r = summarize(acc("bolsa"), [tx("saldo_inicial", 800, "2026-01-01", { ...a, quantity: "4" }), tx("venta", 300, "2026-02-01", { ...a, quantity: "1" }), tx("dividendo", 20, "2026-02-02", a)], [snap(900, "2026-01-01", a)], null, [{ ...A, unit: 250 }]);
  const x = r.assets[0];
  assert.equal(x.value, 750); assert.equal(x.unit, 250); assert.equal(x.live, true);
  assert.equal(x.held, 150); // 750 - 3 x 200
  assert.equal(x.gain, 270); // 750 - (800 - 300) + 20
});
test("ganancia total convierte y avisa si falta costo", () => {
  const i = [{ account: acc("bolsa", "USD"), value: 10, gain: 5, invested: 5 }, { account: acc("ahorro"), value: 9, gain: null }, { account: acc("seguro"), value: 9, gain: null }];
  assert.deepEqual(totalGain(i, 20), { gain: 100, invested: 100, partial: 1 }); assert.equal(totalGain([i[1]], 20), null);
});
const all = (n, x = {}) => ({ ...Object.fromEntries(QUESTIONS.map((q) => [q.id, Math.min(n, q.options.length - 1)])), ...x });
test("perfil: extremos, topes y dimension que limita", () => {
  assert.equal(evaluate(all(0)).profile, "conservador"); assert.equal(evaluate(all(3)).profile, "agresivo");
  assert.equal(evaluate(all(1)).profile, "conservador"); assert.equal(evaluate(all(2)).profile, "crecimiento");
  assert.equal(evaluate(all(3, { plazo: 0 })).profile, "conservador"); assert.equal(evaluate(all(3, { reserva: 0 })).profile, "moderado");
  assert.equal(evaluate(all(3, { caida: 0 })).profile, "conservador");
  const low = evaluate(all(3, { liquidez: 0, ingresos: 0, deudas: 0, proporcion: 0 })); assert.equal(low.profile, "conservador"); assert.match(low.why[0], /más riesgo del que/);
  assert.equal(evaluate({ plazo: 1 }), null);
});
test("revision a seis meses, tambien en fin de mes", () => {
  const f = (d) => reviewDate(d).toLocaleDateString("sv-SE");
  assert.equal(f("2026-12-22T12:00:00"), "2027-06-22"); assert.equal(f("2026-08-31T12:00:00"), "2027-02-28");
});
test("vencimientos", () => {
  const u = upcoming([{ renews_on: "2027-01-10", matures_on: "2040-01-01" }, { renews_on: "2026-12-01" }], "2026-12-22");
  assert.deepEqual(u.map((x) => [x.date, x.overdue]), [["2026-12-01", true], ["2027-01-10", false]]);
});

test("activo en dolares dentro de cuenta en pesos", () => {
  const usd = { ...A, currency: "USD", unit: 250 };
  const t = [tx("saldo_inicial", 800, "2026-01-01", { ...a, quantity: "4" }), tx("saldo_inicial", 900, "2026-01-01")], s = [snap(800, "2026-01-01", a), snap(1000, "2026-01-01")];
  const r = summarize(acc("bolsa"), t, s, null, [usd], 20);
  assert.equal(r.assets[0].value, 1000); assert.equal(r.assets[0].worth, 20000); assert.equal(r.assets[0].gain, 200);
  assert.equal(r.value, 21000); assert.equal(r.invested, 16900); assert.equal(r.gain, 4100);
  const no = summarize(acc("bolsa"), t, s, null, [usd], null);
  assert.equal(no.value, 1000); assert.equal(no.missing, 1); assert.equal(no.gain, null); assert.equal(total([{ account: acc("bolsa"), ...no }], null).missing, 1);
});
test("activo en pesos dentro de cuenta en dolares", () => {
  assert.equal(summarize(acc("bolsa", "USD"), [], [snap(200, "2026-01-01", a)], null, [{ ...A, currency: "MXN" }], 20).value, 10);
});
test("precios: mismo periodo de 20 minutos y conserva el ultimo", () => {
  const t0 = 20 * 60000 * 1000; assert.equal(slot(t0), slot(t0 + 1199999)); assert.equal(slot(t0) + 1, slot(t0 + 1200000));
  assert.deepEqual(merge({ us: { A: { price: 1 } }, cripto: {}, at: 5 }, { us: { A: null, B: { price: 2 } }, cripto: {}, at: 9 }), { us: { A: { price: 1 }, B: { price: 2 } }, cripto: {}, at: 9 });
});

test("un activo sin precio no borra la ganancia de los demas", () => {
  const t = [tx("saldo_inicial", 800, "2026-01-01", { ...a, quantity: "4" }), tx("saldo_inicial", 500, "2026-01-01", { ...b, quantity: "1" })];
  const r = summarize(acc("bolsa"), t, [], null, [{ ...A, unit: 250 }, B]);
  assert.equal(r.value, 1500); assert.equal(r.gain, 200); assert.equal(r.estimated, true); assert.equal(r.assets[1].gain, null);
  assert.equal(summarize(acc("bolsa"), t, [], null, [A, B]).gain, null);
});
