"use client";
import { useState } from "react";
import { supabase, errorText } from "../lib/supabase";
import { PROFILES, QUESTIONS, VERSION, evaluate } from "../lib/profile";
import ProfileCard from "./ProfileCard";
import Icon from "./Icon";

export default function Quiz({ userId, onDone, onCancel }) {
  const [n, setN] = useState(0);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const q = QUESTIONS[n];
  const result = n === QUESTIONS.length ? evaluate(answers) : null;
  const back = () => (n ? setN(n - 1) : onCancel?.());

  const save = async () => {
    setBusy(true); setError("");
    const now = new Date().toISOString();
    const { error } = await supabase.from("profiles").update({ questionnaire: { v: VERSION, answers }, risk_profile: result.profile, profiled_at: now, onboarded_at: now }).eq("user_id", userId);
    if (error) { setError(errorText(error)); setBusy(false); return; }
    await onDone();
  };

  return (
    <main className="quiz">
      <div className="prog">{(n > 0 || onCancel) && <button className="x" aria-label="Regresar" onClick={back}><Icon n="back" /></button>}
        <div role="progressbar" aria-label="Avance" aria-valuemin={0} aria-valuemax={QUESTIONS.length} aria-valuenow={n}><i style={{ width: `${(n / QUESTIONS.length) * 100}%` }} /></div><small>{Math.min(n + 1, QUESTIONS.length)} de {QUESTIONS.length}</small></div>
      {result ? (
        <div className="stack">
          <h1>Este es tu perfil</h1>
          <ProfileCard profile={result.profile}><p><b>Cuida esto:</b> {PROFILES[result.profile].watch}</p></ProfileCard>
          <Dims result={result} />
          {error && <p className="note bad" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar mi perfil"}</button>
          <p className="fine">Es una guía para conocerte, no una recomendación de inversión.</p>
        </div>
      ) : (
        <div className="stack" key={q.id}>
          <div><h1 id="q">{q.text}</h1>{q.hint && <p className="hint" style={{ marginTop: 10 }}>{q.hint}</p>}</div>
          <div className="opts" role="radiogroup" aria-labelledby="q">{q.options.map((o, i) => (
            <button key={o} className="opt" role="radio" aria-checked={answers[q.id] === i} onClick={() => { setAnswers({ ...answers, [q.id]: i }); setN(n + 1); window.scrollTo(0, 0); }}>{o}{answers[q.id] === i && <Icon n="check" />}</button>
          ))}</div>
        </div>
      )}
    </main>
  );
}
export function Dims({ result }) {
  return <section className="card dims">
    {[["Cuánto riesgo puedes tomar", "Por tu plazo, ingresos, deudas y ahorro", result.capacity], ["Cuánto riesgo quieres tomar", "Por tus metas, experiencia y reacción", result.tolerance]].map(([a, b, v]) => (
      <div key={a}><p><b>{a}</b><span>{Math.round(v * 100)} de 100</span></p><small>{b}</small><div className="t"><i style={{ width: `${Math.max(3, v * 100)}%` }} /></div></div>))}
    {result.why.map((w) => <small key={w}>{w}</small>)}
  </section>;
}
