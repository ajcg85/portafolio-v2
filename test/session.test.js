import test from "node:test";
import assert from "node:assert/strict";
import { IDLE, strong, timeLeft } from "../lib/session.js";
test("contrasena: pide las cinco cosas", () => {
  assert.equal(strong("Segura-2026"), true);
  for (const p of ["Corta-1", "sin-mayuscula-1", "SIN-MINUSCULA-1", "Sin-numero-aqui", "SinEspecial2026", ""]) assert.equal(strong(p), false, p);
});
test("inactividad: cuenta desde lo mas reciente", () => {
  const now = Date.parse("2026-12-27T10:00:00Z"), ago = (m) => new Date(now - m * 60000);
  assert.equal(timeLeft(ago(5).getTime(), ago(90).toISOString(), now), IDLE - 5 * 60000);
  assert.ok(timeLeft(ago(21).getTime(), ago(90).toISOString(), now) < 0);
  assert.ok(timeLeft(ago(500).getTime(), ago(1).toISOString(), now) > 0); // entro de nuevo
  assert.ok(timeLeft(null, null, now) < 0);
});
