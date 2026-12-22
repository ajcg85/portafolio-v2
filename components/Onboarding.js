"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase, errorText } from "../lib/supabase";
import { RISK_QUESTIONS, riskProfile } from "../lib/calc";
import { Mark } from "./Auth";

export const CONSENTS = [
  { document: "aviso_privacidad", version: "beta-1", text: <>Leí el <Link href="/privacidad" target="_blank">aviso de privacidad</Link>.</> },
  { document: "terminos", version: "beta-1", text: <>Acepto los <Link href="/terminos" target="_blank">términos de uso</Link>.</> },
  { document: "datos_financieros", version: "beta-1", text: <>Doy mi consentimiento expreso para guardar los datos financieros y patrimoniales que yo registre.</> },
];

export default function Onboarding({ needConsent, profile, onDone }) {
  const [checks, setChecks] = useState({});
  const [name, setName] = useState(profile?.display_name || "");
  const [answers, setAnswers] = useState(profile?.questionnaire || {});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      if (needConsent) {
        const { error } = await supabase.from("consents").upsert(CONSENTS.map(({ document, version }) => ({ document, version })), { onConflict: "user_id,document,version", ignoreDuplicates: true });
        if (error) throw error;
      }
      if (!profile?.onboarded_at) {
        const { data } = await supabase.auth.getSession();
        const { error } = await supabase.from("profiles").upsert({ user_id: data.session.user.id, display_name: name.trim(), questionnaire: answers, risk_profile: riskProfile(answers), onboarded_at: new Date().toISOString() });
        if (error) throw error;
      }
      await onDone();
    } catch (err) { setError(errorText(err)); }
    setBusy(false);
  };

  return (
    <main className="narrow">
      <p className="brand"><Mark /> Portafolio</p>
      <form className="slab" onSubmit={save}>
        <h1>{profile?.onboarded_at ? "Actualizamos nuestros documentos" : "Antes de empezar"}</h1>
        {!profile?.onboarded_at && <>
          <label>¿Cómo te llamamos?<input required maxLength={80} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
          {RISK_QUESTIONS.map((q) => (
            <fieldset key={q.id}><legend>{q.text}</legend>
              {q.options.map((o, i) => <label key={o} className="choice"><input type="radio" name={q.id} required checked={answers[q.id] === i} onChange={() => setAnswers({ ...answers, [q.id]: i })} />{o}</label>)}
            </fieldset>
          ))}
          <p className="hint">Con esto calculamos un perfil orientativo. No es una recomendación de inversión.</p>
        </>}
        {needConsent && <fieldset><legend>Tu permiso</legend>
          {CONSENTS.map((c) => <label key={c.document} className="choice"><input type="checkbox" required checked={!!checks[c.document]} onChange={(e) => setChecks({ ...checks, [c.document]: e.target.checked })} /><span>{c.text}</span></label>)}
        </fieldset>}
        {error && <p className="note bad" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? "Guardando…" : "Continuar"}</button>
        <div className="links"><button type="button" onClick={() => supabase.auth.signOut()}>Salir</button></div>
      </form>
    </main>
  );
}
