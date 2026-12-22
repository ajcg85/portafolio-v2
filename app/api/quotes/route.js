// Precios de mercado (Finnhub), una consulta por clave por minuto para todos.
// OJO: el plan gratuito es solo para uso personal. Quitar FINNHUB_KEY o contratar
// una licencia comercial antes de dar acceso a otras personas.
const KEY = process.env.FINNHUB_KEY;
const get = async (path, revalidate) => {
  try {
    const r = await fetch(`https://finnhub.io/api/v1${path}`, { headers: { "X-Finnhub-Token": KEY }, next: { revalidate }, signal: AbortSignal.timeout(6000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
};
const list = (v) => [...new Set((v || "").split(",").filter((s) => /^[A-Z0-9.\-]{1,15}$/.test(s)))].slice(0, 40);

async function signedIn(req) {
  const auth = req.headers.get("authorization");
  if (!auth) return false;
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_KEY, authorization: auth }, cache: "no-store" }).catch(() => null);
  return !!r?.ok;
}

export async function GET(req) {
  const headers = { "Cache-Control": "no-store" };
  if (!(await signedIn(req))) return Response.json({ error: "Sin sesión" }, { status: 401, headers });
  if (!KEY) return Response.json({ off: true, us: {}, cripto: {} }, { headers });
  const q = new URL(req.url).searchParams;
  const us = list(q.get("us")), cripto = list(q.get("cripto")), names = q.get("names") === "1";
  const read = async (symbol, code) => {
    const [d, p] = await Promise.all([get(`/quote?symbol=${encodeURIComponent(code)}`, 60), names && code === symbol ? get(`/stock/profile2?symbol=${symbol}`, 86400) : null]);
    return [symbol, d ? { price: d.c || 0, change: d.dp ?? null, name: p?.name || null } : null];
  };
  const [a, b] = await Promise.all([Promise.all(us.map((s) => read(s, s))), Promise.all(cripto.map((s) => read(s, `BINANCE:${s}USDT`)))]);
  return Response.json({ us: Object.fromEntries(a), cripto: Object.fromEntries(b) }, { headers });
}
