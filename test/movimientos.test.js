import test from "node:test";
import assert from "node:assert/strict";
import { summarize, wouldBreak } from "../lib/calc.js";

// 20 usuarios al azar. Cada movimiento debe mover el total y la ganancia justo lo que toca, y al borrarlo todo regresa.
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.02, `${m}: ${a} en vez de ${b}`);
const TYPES = { bolsa: ["accion", "fibra", "fondo", "efectivo"], fondo: ["fondo", "deuda"], ahorro: ["efectivo", "apartado", "plazo", "deuda"], cripto: ["cripto", "efectivo"], afore: ["siefore", "voluntario"], ppr: ["etf", "fondo"], otro: ["otro", "accion"] };
const UNITS = ["accion", "etf", "fibra", "cripto"];

test("20 usuarios, 200 movimientos cada uno", () => {
  let checks = 0, skipped = 0;
  for (let user = 1; user <= 20; user++) {
    let seed = user * 7919, clock = 0, id = 0;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)], cash = (n) => Math.round((rnd() * n + 1) * 100) / 100;
    const kind = Object.keys(TYPES)[user % 7], fx = 20, account = { kind, currency: user % 3 ? "MXN" : "USD" };
    const now = () => `2026-12-01T00:00:00.${String(++clock).padStart(6, "0")}Z`, date = () => `2026-${pick(["10", "11", "12"])}-${String(1 + Math.floor(rnd() * 28)).padStart(2, "0")}`;
    let txs = [], snaps = [];
    const assets = TYPES[kind].map((asset_type, i) => ({ id: `a${i}`, name: `A${i}`, asset_type, currency: rnd() < 0.3 ? "USD" : "MXN" }));
    for (const a of assets) {
      const q = UNITS.includes(a.asset_type) ? cash(20) : null, amount = cash(10000), at = now();
      txs.push({ id: `t${++id}`, asset_id: a.id, kind: "saldo_inicial", quantity: q, amount, occurred_on: "2026-11-15", created_at: at });
      snaps.push({ id: `s${id}`, asset_id: a.id, value: ["efectivo", "apartado", "plazo"].includes(a.asset_type) ? amount : cash(12000), as_of: "2026-11-15", created_at: at });
      if (q && rnd() < 0.4) a.unit = cash(500); // precio automatico
    }
    const see = (t = txs, s = snaps) => summarize(account, t, s, null, assets, fx);
    for (let n = 0; n < 200; n++) {
      const before = see(), x = pick(before.assets), asset = assets.find((a) => a.id === x.id), rate = x.rate, unit = x.quantity !== null;
      const purse = assets.find((a) => a.asset_type === "efectivo" && a.currency === x.currency && a.id !== x.id), room = purse && before.assets.find((a) => a.id === purse.id).value;
      const k = pick(unit ? ["compra", "venta", "dividendo"] : ["deposito", "retiro", "interes"]);
      let amount = cash(2000), q = null, stays = !!purse && rnd() < 0.5, dv, dg;
      if (k === "compra") { q = cash(5); if (stays && room < amount) stays = false; }
      if (k === "venta") { if (!(x.quantity > 0)) continue; q = rnd() < 0.15 ? x.quantity : x.quantity * rnd() * 0.9; if (!(q > 0)) continue; }
      if (k === "retiro") { if (x.value < 1) continue; amount = Math.min(amount, Math.floor(x.value * 100) / 100); }
      const t = { id: `t${++id}`, asset_id: x.id, kind: k, quantity: q, amount, occurred_on: date(), created_at: now() }, add = [t];
      if (stays && unit) add.push({ id: `t${++id}`, asset_id: purse.id, kind: k === "compra" ? "retiro" : "deposito", amount, occurred_on: t.occurred_on, created_at: t.created_at, linked_id: t.id });
      const after = see([...txs, ...add]), y = after.assets.find((a) => a.id === x.id), moved = stays && unit ? amount : 0;
      if (k === "venta" && y.short) { skipped++; continue; } // la app no deja vender antes de haber comprado
      const what = `usuario ${user}, paso ${n}, ${k} en ${asset.asset_type}${asset.unit ? " con precio" : ""}${moved ? " con efectivo" : ""}`;
      if (!unit) { dv = { deposito: amount, retiro: -amount, interes: amount }[k]; dg = k === "interes" ? amount : 0; }
      else if (k === "dividendo") { dv = moved; dg = amount; assert.equal(y.value, x.value); }
      else if (k === "venta") { const out = x.value * (q / x.quantity); dv = moved - out; dg = amount - out; near(y.value, x.value - out, what + " queda"); }
      else { const got = asset.unit ? q * asset.unit : amount; dv = got - moved; dg = got - amount; }
      near(after.value - before.value, dv * rate, what + ": total"); near(after.gain - before.gain, dg * rate, what + ": ganancia");
      near(after.value, after.assets.reduce((s, a) => s + a.worth, 0), what + ": suma de activos");
      const fresh = k === "deposito" || (k === "compra" && !moved) ? amount : 0; near(after.invested - before.invested, fresh * rate, what + ": aportado");
      for (const a of after.assets) assert.ok(Number.isFinite(a.value) && a.value >= 0 && !a.short, what);
      checks += 4;
      txs = [...txs, ...add];
      if (rnd() < 0.3) { // borra uno al azar; si no rompe nada, y se vuelve a poner, todo queda igual
        const gone = pick(txs.filter((z) => z.kind !== "saldo_inicial")), ids = txs.filter((z) => z.id === gone.id || z.linked_id === gone.id || z.id === gone.linked_id).map((z) => z.id);
        if (wouldBreak({ account, txs, snaps, assets }, ids, fx) === null) { const less = see(txs.filter((z) => !ids.includes(z.id))); assert.ok(less.assets.every((a) => !a.short && a.value >= 0), what + ": borrar"); txs = txs.filter((z) => !ids.includes(z.id)); }
      }
      if (rnd() < 0.1) { // escribe un valor nuevo hoy
        const s = pick(see().assets.filter((a) => !a.closed)); if (s) { const value = cash(9000); snaps = [...snaps.filter((z) => z.asset_id !== s.id || z.as_of !== "2026-12-28"), { id: `s${++id}`, asset_id: s.id, value, as_of: "2026-12-28", created_at: now() }]; const z = see().assets.find((a) => a.id === s.id); if (!z.live) near(z.value, value, what + ": valor escrito"); }
      }
    }
  }
  assert.ok(checks > 10000, `${checks} comprobaciones`);
});
test("interes en una cajita: sube saldo, ganancia y porcentaje, sin contarse doble", () => {
  const A = { id: "A", name: "Aguinaldo", asset_type: "apartado" }, at = (n) => `2026-12-23T10:00:0${n}Z`;
  const t = [{ id: "1", asset_id: "A", kind: "saldo_inicial", amount: 30000, occurred_on: "2026-12-23", created_at: at(1) }, { id: "2", asset_id: "A", kind: "interes", amount: 428.7, occurred_on: "2026-12-23", created_at: at(3) }];
  const s = [{ asset_id: "A", value: 30000, as_of: "2026-12-23", created_at: at(2) }], run = (sn) => summarize({ kind: "ahorro", currency: "MXN" }, t, sn, null, [A]);
  const x = run(s); assert.equal(x.value, 30428.7); near(x.gain, 428.7, "g"); near(x.assets[0].held / x.assets[0].cost, 0.01429, "pct");
  near(run([...s, { asset_id: "A", value: 30428.7, as_of: "2026-12-24", created_at: at(4) }]).gain, 428.7, "actualizar el valor no duplica");
});
