// Tipo de cambio USD/MXN, consultado una vez por hora para todos.
export async function GET() {
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 3600 }, signal: AbortSignal.timeout(6000) });
    const d = await r.json();
    if (!d?.rates?.MXN) throw new Error("respuesta sin MXN");
    return Response.json({ usdmxn: d.rates.MXN, updated: d.time_last_update_utc }, { headers: { "Cache-Control": "public, s-maxage=3600" } });
  } catch (e) {
    console.error("fx:", e.message);
    return Response.json({ error: "Tipo de cambio no disponible" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
