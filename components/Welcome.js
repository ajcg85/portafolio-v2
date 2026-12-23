"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase, errorText } from "../lib/supabase";
import { Mark } from "./Icon";

export const CONSENTS = [
  { document: "aviso_privacidad", version: "beta-2", text: <>Leí el <Link href="/privacidad" target="_blank">aviso de privacidad</Link>.</> },
  { document: "terminos", version: "beta-1", text: <>Acepto los <Link href="/terminos" target="_blank">términos de uso</Link>.</> },
  { document: "datos_financieros", version: "beta-1", text: <>Doy mi consentimiento expreso para guardar los datos financieros y patrimoniales que yo registre.</> },
];

export default function Welcome({ userId, profile, onDone }) {
  const [checks, setChecks] = useState({});
  const [stats, setStats] = useState(!!profile?.stats_ok_at);
  const [name, setName] = useState(profile?.display_name || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const a = await supabase.from("consents").upsert(CONSENTS.map(({ document, version }) => ({ document, version })), { onConflict: "user_id,document,version", ignoreDuplicates: true });
      if (a.error) throw a.error;
      const b = await supabase.from("profiles").upsert({ user_id: userId, display_name: name.trim(), stats_ok_at: stats ? profile?.stats_ok_at || new Date().toISOString() : null });
      if (b.error) throw b.error;
      await onDone();
    } catch (err) { setError(errorText(err)); setBusy(false); }
  };
  return (
    <main className="quiz" style={{ gridTemplateRows: "auto auto" }}>
      <p className="brand"><Mark /> Portafolio</p>
      <form onSubmit={save}>
        <div><h1>{profile ? "Actualizamos nuestros documentos" : "Vamos a conocerte"}</h1>{!profile && <p className="hint" style={{ marginTop: 10 }}>Primero lo básico. Después son 12 preguntas para armar tu perfil de inversionista, unos 2 minutos.</p>}</div>
        <label>¿Cómo te llamamos?<input required maxLength={80} pattern=".*\S.*" autoComplete="given-name" style={{ background: "var(--card)" }} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <fieldset className="card">{CONSENTS.map((c) => <label key={c.document} className="choice"><input type="checkbox" required checked={!!checks[c.document]} onChange={(e) => setChecks({ ...checks, [c.document]: e.target.checked })} /><span>{c.text}</span></label>)}</fieldset>
        <div className="card"><label className="choice"><input type="checkbox" name="stats" checked={stats} onChange={(e) => setStats(e.target.checked)} /><span>Opcional: usen mi institución y tipo de producto, sin identificarme, para estadísticas de grupo.</span></label></div>
        {error && <p className="note bad" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? "Guardando…" : "Continuar"}</button>
        <button type="button" className="link" onClick={() => supabase.auth.signOut({ scope: "local" })}>Salir</button>
      </form>
    </main>
  );
}
