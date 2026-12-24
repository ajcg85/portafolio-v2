import test from "node:test";
import assert from "node:assert/strict";
import { suggest } from "../lib/tickers.js";
test("sugiere la clave correcta y no molesta con las buenas", () => {
  for (const [a, b] of [["APPL", "AAPL"], ["appl ", "AAPL"], ["APPLE", "AAPL"], ["NVDIA", "NVDA"], ["NVIDIA", "NVDA"], ["TLSA", "TSLA"], ["MSTF", "MSFT"], ["AMZM", "AMZN"], ["GOOGLE", "GOOGL"], ["AAPL", null], ["F", null], ["XYZQW", null]])
    assert.equal(suggest(a, "us")?.code ?? null, b, a);
  assert.equal(suggest("BITCOIN", "cripto").code, "BTC");
  assert.equal(suggest("APPL", "mx"), null);
});
