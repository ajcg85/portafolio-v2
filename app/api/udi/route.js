import { readUdi } from "../../../lib/udi";

// Valor de la UDI de hoy, consultado una vez por hora para todos.
export async function GET() {
  try {
    const r = await fetch("https://www.banxico.org.mx/rsscb/rss?BMXC_canal=udis&BMXC_idioma=es", { next: { revalidate: 3600 }, signal: AbortSignal.timeout(6000) });
    const xml = await r.text();
    const udi = readUdi(xml, new Date().toLocaleDateString("sv-SE", { timeZone: "America/Mexico_City" }));
    if (!udi) throw new Error(`sin valor reconocible, estado ${r.status}: ${xml.slice(0, 2500)}`);
    return Response.json({ udi: udi.value, date: udi.date }, { headers: { "Cache-Control": "public, s-maxage=3600" } });
  } catch (e) {
    console.error("udi:", e.message);
    return Response.json({ error: "Valor de la UDI no disponible" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
