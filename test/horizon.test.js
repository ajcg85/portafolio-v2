import test from "node:test";
import assert from "node:assert/strict";
import { dueDate, horizon, isFar } from "../lib/horizon.js";
import { summarize, total } from "../lib/calc.js";
const T = "2026-12-23";
test("plazo: mas de un ano es largo plazo, un ano o menos no", () => {
  assert.equal(dueDate("d28", T), "2027-01-20"); assert.equal(dueDate("y5", T), "2031-12-23"); assert.equal(dueDate("y3", "2028-02-29"), "2031-02-28"); assert.equal(dueDate("n", T), null);
  assert.equal(isFar(dueDate("d364", T), T), false); assert.equal(isFar("2027-12-23", T), false); assert.equal(isFar("2027-12-24", T), true); assert.equal(isFar(null, T), false);
  assert.equal(isFar("2027-12-24", "2026-12-24"), false); // al dia siguiente ya regresa
});
test("separa un bono largo dentro de una cuenta sin perder dinero ni ganancia", () => {
  const at = "2026-12-01T10:00:00Z", asset = (id, m) => ({ id, name: id, asset_type: "deuda", currency: "MXN", matures_on: m });
  const tx = (id, amount) => ({ asset_id: id, kind: "saldo_inicial", amount, occurred_on: "2026-12-01", created_at: at }), sn = (id, value) => ({ asset_id: id, value, as_of: "2026-12-20", created_at: at });
  const make = (list) => ({ account: { id: "c", kind: "bolsa", currency: "MXN", name: "GBM" }, ...summarize({ kind: "bolsa", currency: "MXN" }, list.map((x) => tx(x[0], x[2])), list.map((x) => sn(x[0], x[3])), null, list.map((x) => asset(x[0], x[1])), 20) });
  const i = make([["CETES", "2027-01-20", 10000, 10100], ["BONO", "2036-01-01", 50000, 52000]]);
  const { now, later } = horizon([i], T);
  assert.equal(now[0].value, 10100); assert.equal(now[0].gain, 100); assert.equal(now[0].invested, 10000);
  assert.equal(later[0].value, 52000); assert.equal(later[0].gain, 2000);
  assert.equal(total(now, 20).mxn + later[0].value, i.value);
  assert.deepEqual(horizon([make([["BONO", "2036-01-01", 1, 2]])], T).now, []);
});
