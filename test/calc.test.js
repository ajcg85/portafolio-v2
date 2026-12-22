import test from "node:test";
import assert from "node:assert/strict";
import { positions, riskProfile, summarize, total, upcoming } from "../lib/calc.js";

let n = 0;
const at = (d, h = 10) => `${d}T${h}:00:00.${String(++n).padStart(6, "0")}+00:00`;
const tx = (kind, amount, d, x = {}) => ({ kind, amount: String(amount), occurred_on: d, created_at: at(d), ...x });
const acc = (kind, currency = "MXN") => ({ kind, currency });

test("costo promedio y venta parcial", () => {
  const p = positions([tx("compra", 1000, "2026-01-01", { symbol: "A", quantity: "10" }), tx("compra", 2000, "2026-02-01", { symbol: "A", quantity: "10" }), tx("venta", 900, "2026-03-01", { symbol: "A", quantity: "5" })]);
  assert.deepEqual(p, [{ symbol: "A", quantity: 15, cost: 2250 }]);
});
test("vender todo elimina la posicion", () => {
  assert.equal(positions([tx("compra", 100, "2026-01-01", { symbol: "A", quantity: "0.3" }), tx("venta", 120, "2026-01-02", { symbol: "A", quantity: "0.3" })]).length, 0);
});
test("valor: ultimo registro mas movimientos posteriores", () => {
  const s = [{ as_of: "2026-02-01", value: "1100", created_at: at("2026-02-01", 12) }];
  const r = summarize(acc("fondo"), [tx("saldo_inicial", 1000, "2026-01-01"), tx("deposito", 500, "2026-03-01"), tx("retiro", 200, "2026-03-02")], s);
  assert.equal(r.value, 1400); assert.equal(r.gain, 100);
});
test("movimiento atrasado no cambia el valor ya registrado", () => {
  const s = [{ as_of: "2026-02-01", value: "1100", created_at: at("2026-02-01", 12) }];
  assert.equal(summarize(acc("fondo"), [tx("deposito", 500, "2026-01-15", { created_at: at("2026-05-01") })], s).value, 1100);
});
test("mismo dia: cuenta solo lo registrado despues", () => {
  const s = [{ as_of: "2026-02-01", value: "100", created_at: at("2026-02-01", 12) }];
  assert.equal(summarize(acc("ahorro"), [tx("deposito", 10, "2026-02-01", { created_at: at("2026-02-01", 11) }), tx("deposito", 5, "2026-02-01", { created_at: at("2026-02-01", 13) })], s).value, 105);
});
test("bolsa sin valor usa costo y no inventa ganancia", () => {
  const r = summarize(acc("bolsa"), [tx("compra", 1000, "2026-01-01", { symbol: "A", quantity: "10" }), tx("venta", 5000, "2026-01-02", { symbol: "A", quantity: "5" })], []);
  assert.equal(r.value, 500); assert.equal(r.gain, null); assert.equal(r.estimated, true);
});
test("dividendos suman a la ganancia, no al valor", () => {
  const s = [{ as_of: "2026-02-01", value: "1000", created_at: at("2026-02-01", 12) }];
  const r = summarize(acc("bolsa"), [tx("compra", 1000, "2026-01-01", { symbol: "A", quantity: "1" }), tx("dividendo", 30, "2026-03-01")], s);
  assert.equal(r.value, 1000); assert.equal(r.gain, 30);
});
test("seguro: solo cuenta el valor de rescate", () => {
  assert.equal(summarize(acc("seguro"), [], [], { insured_amount: "3000000", surrender_value: "45000" }).value, 45000);
  assert.equal(summarize(acc("seguro"), [], [], { insured_amount: "3000000" }).value, 0);
});
test("total en pesos y aviso sin tipo de cambio", () => {
  const i = [{ account: acc("bolsa", "USD"), value: 100 }, { account: acc("ahorro"), value: 50 }];
  assert.deepEqual(total(i, 17), { mxn: 1750, missing: 0 }); assert.deepEqual(total(i, null), { mxn: 50, missing: 1 });
});
test("perfil y vencimientos", () => {
  assert.equal(riskProfile({ plazo: 0, caida: 2, experiencia: 2, reserva: 2 }), "conservador");
  assert.equal(riskProfile({ plazo: 2, caida: 2, experiencia: 2, reserva: 1 }), "agresivo");
  assert.equal(riskProfile({ plazo: 1 }), null);
  const u = upcoming([{ renews_on: "2027-01-10", matures_on: "2040-01-01" }, { renews_on: "2026-12-01" }], "2026-12-22");
  assert.deepEqual(u.map((x) => [x.date, x.overdue]), [["2026-12-01", true], ["2027-01-10", false]]);
});
