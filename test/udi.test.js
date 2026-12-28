import test from "node:test";
import assert from "node:assert/strict";
import { readUdi } from "../lib/udi.js";
const item = (v, d) => `<item rdf:about="x"><title>MX: ${v} MXN = 1 UDI ${d} BM</title><cb:value frequency="daily" decimals="6">${v}</cb:value><dc:date>${d}T00:00:00-06:00</dc:date></item>`;
test("UDI: toma la de hoy y no la publicada por adelantado", () => {
  const xml = `<rdf>${item("8.994510", "2026-12-26")}${item("9.000216", "2026-12-27")}${item("9.005926", "2026-12-28")}</rdf>`;
  assert.deepEqual(readUdi(xml, "2026-12-27"), { value: 9.000216, date: "2026-12-27" });
});
test("UDI: nada si es vieja, rara o el canal cambia", () => {
  assert.equal(readUdi(item("9.000216", "2026-12-01"), "2026-12-27"), null);
  assert.equal(readUdi(item("900.0216", "2026-12-27"), "2026-12-27"), null);
  assert.equal(readUdi("<html>Mantenimiento</html>", "2026-12-27"), null);
});
