import test from "node:test";
import assert from "node:assert/strict";
import { clean, matchInstitution, plan, schemaFor, text } from "../lib/documents.js";
import { docsAllowed } from "../lib/plan.js";
const T = "2026-12-22", H = { legible: true, correcto: true, institucion: "AFORE SURA, S.A. DE C.V." };

test("afore: tres apartados y suma correcta", () => {
  const d = clean("afore", { ...H, fecha_corte: "2026-08-31", retiro: 200000.5, voluntario: 10000, vivienda: 90000, vivienda_fondo: "infonavit", total: 300000.5 }, T);
  assert.deepEqual(d.items.map((i) => [i.asset_type, i.name, i.value]), [["siefore", "Ahorro para el retiro", 200000.5], ["voluntario", "Ahorro voluntario", 10000], ["vivienda", "Infonavit", 90000]]);
  assert.equal(d.mismatch, false); assert.equal(d.as_of, "2026-08-31"); assert.deepEqual(d.warnings, []);
});
test("avisa si no cuadra con el total o falta la fecha", () => {
  const d = clean("afore", { ...H, fecha_corte: "2027-05-01", retiro: 100, voluntario: null, vivienda: null, vivienda_fondo: "ninguno", total: 500 }, T);
  assert.equal(d.mismatch, true); assert.equal(d.warnings.length, 2); assert.equal(d.as_of, T); assert.equal(d.items.length, 1);
});
test("bolsa: calcula costo, limpia clave y descarta basura", () => {
  const a = (x) => ({ tipo: "accion", nombre: "AAPL *", en_eeuu: true, cantidad: 2, costo_promedio: 100, costo_total: null, valor: 300, ...x });
  const d = clean("bolsa", { ...H, fecha_corte: "2026-11-30", moneda: "MXN", total: 300, activos: [a(), a({ cantidad: null }), a({ nombre: "", valor: 5 }), a({ nombre: "X", cantidad: 1, valor: -5, costo_promedio: null })] }, T);
  assert.equal(d.items.length, 1); assert.deepEqual(d.items[0], { asset_type: "accion", name: "AAPL", market: "us", quantity: 2, cost: 200, value: 300, matures_on: null });
});
test("vencimiento: solo en CETES, bonos y plazos, y con fecha valida", () => {
  const a = (tipo, vencimiento) => ({ tipo, nombre: "X", en_eeuu: false, cantidad: 1, costo_promedio: 1, costo_total: null, valor: 1, vencimiento });
  const d = clean("bolsa", { ...H, moneda: "MXN", total: null, activos: [a("deuda", "2031-05-01"), a("deuda", "pronto"), a("accion", "2031-05-01")] }, T);
  assert.deepEqual(d.items.map((i) => i.matures_on), ["2031-05-01", null, null]);
});
test("no deja pasar CURP, RFC ni numeros de cuenta", () => {
  assert.equal(text("Plan GOMC850101HDFRRL09 RFC GOMC850101AB1 cta 1234567890123"), "Plan RFC cta"); assert.equal(text("CETES 28 dias 2026"), "CETES 28 dias 2026");
});
test("ilegible, equivocado o respuesta rara", () => {
  assert.equal(clean("afore", { ...H, legible: false }, T).error, "unreadable"); assert.equal(clean("afore", { ...H, correcto: false }, T).error, "wrong");
  assert.equal(clean("bolsa", { ...H, activos: [] }, T).error, "unreadable"); assert.equal(clean("bolsa", null, T).error, "unreadable");
});
test("seguro: estado de cuenta con inversion, UDIS y plan de retiro", () => {
  const s = (x) => clean("seguro", { ...H, producto: "seguro", moneda: "MXN", tipo: "vida", suma_asegurada: null, valor_rescate: null, saldo_invertido: null, prima: null, frecuencia: "no_dice", renovacion: null, vencimiento: null, ...x }, T);
  assert.equal(s({ valor_rescate: 45000 }).policy.surrender_value, 45000); // antes se rechazaba
  const i = s({ producto: "seguro_con_inversion", saldo_invertido: 80000 }); assert.equal(i.policy.surrender_value, null); assert.match(i.warnings[0], /80,000/);
  const u = s({ moneda: "UDI", suma_asegurada: 100000, valor_rescate: 5000 }); assert.equal(u.policy.surrender_value, null); assert.equal(u.policy.insured_amount, null); assert.match(u.warnings[0], /UDIS/);
  assert.match(s({ producto: "plan_de_retiro", prima: 100 }).warnings[0], /Plan de retiro/); assert.equal(s({}).error, "unreadable");
});
test("seguro: rescate vacio no se inventa", () => {
  const p = clean("seguro", { ...H, moneda: "MXN", tipo: "Vida", suma_asegurada: 2e6, valor_rescate: null, prima: 1500, frecuencia: "no_dice", renovacion: "2027-02-30", vencimiento: "2050-01-01" }, T).policy;
  assert.deepEqual(p, { policy_type: "vida", insured_amount: 2e6, surrender_value: null, premium: 1500, premium_frequency: null, renews_on: null, matures_on: "2050-01-01" });
});
test("reconoce la institucion", () => {
  const l = ["Afore SURA", "Afore XXI Banorte", "Afore Banamex", "GBM", "Actinver", "Seguros Monterrey New York Life"].map((name) => ({ name }));
  const m = (n) => matchInstitution(n, l)?.name || null;
  assert.equal(m("AFORE SURA, S.A. DE C.V."), "Afore SURA"); assert.equal(m("XXI Banorte"), "Afore XXI Banorte"); assert.equal(m("GBM Grupo Bursátil Mexicano, S.A. de C.V., Casa de Bolsa"), "GBM"); assert.equal(m("Desconocida"), null); assert.equal(m(null), null);
});
test("segundo documento actualiza y avisa si cambia la cantidad", () => {
  const r = plan([{ asset_type: "vivienda", name: "Infonavit", quantity: null }, { asset_type: "accion", name: "AAPL", quantity: 12 }, { asset_type: "etf", name: "VOO", quantity: 1 }], [{ id: "1", asset_type: "vivienda", name: "Mi casa", quantity: null }, { id: "2", asset_type: "accion", name: "AAPL", quantity: 10 }]);
  assert.deepEqual(r.map((x) => [x.old, x.differs]), [["1", false], ["2", true], [null, false]]);
});
test("limites: en beta solo aplica el tope diario", () => {
  assert.equal(docsAllowed({ day: 10, month: 100, beta: true }), null); assert.match(docsAllowed({ day: 41, month: 41, beta: true }), /hoy/);
  assert.equal(docsAllowed({ day: 1, month: 3, beta: false }), null); assert.match(docsAllowed({ day: 1, month: 4, beta: false }), /3 documentos/); assert.equal(docsAllowed({ day: 1, month: 20, paid: true, beta: false }), null);
});
test("esquemas dentro del limite de campos opcionales", () => {
  for (const k of ["afore", "ppr", "seguro", "bolsa", "fondo", "ahorro", "cripto"]) assert.ok((JSON.stringify(schemaFor(k)).match(/"null"/g) || []).length <= 16, k);
});
