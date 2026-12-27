import test from "node:test";
import assert from "node:assert/strict";
import { assetOptions, holds, repeated, sameAccount } from "../lib/ui.js";
const it = (id, kind, institution_id, name = id) => ({ account: { id, kind, institution_id, name } });
test("una cuenta por institucion; retiro y seguros siguen aparte", () => {
  const l = [it("1", "bolsa", "gbm"), it("2", "fondo", "gbm"), it("3", "ppr", "ppr-gbm"), it("4", "ahorro", null, "Mi caja"), it("5", "ahorro", null, "mi caja "), it("6", "afore", "sura"), it("7", "afore", "sura")];
  assert.deepEqual(repeated(l).map((g) => g.map((i) => i.account.id)), [["1", "2"], ["4", "5"]]);
  assert.equal(sameAccount(l, "gbm").account.id, "1"); assert.equal(sameAccount(l, "ppr-gbm"), undefined); assert.equal(sameAccount(l, null), null);
  assert.equal(assetOptions("ahorro")[0], "efectivo"); assert.ok(assetOptions("fondo").includes("accion")); assert.equal(assetOptions("bolsa").at(-1), "otro"); assert.ok(!assetOptions("afore").includes("accion"));
  assert.equal(holds({ kind: "bolsa" }, [{ asset_type: "etf" }, { asset_type: "fondo" }, { asset_type: "accion" }]), "Bolsa, Fondos"); assert.equal(holds({ kind: "bolsa" }, []), "Bolsa");
});
