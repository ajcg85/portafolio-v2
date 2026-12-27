"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "../../components/Provider";
import Dock from "../../components/Dock";
import ProfileCard from "../../components/ProfileCard";
import Quiz, { Dims } from "../../components/Quiz";
import { PROFILES, QUESTIONS, evaluate, reviewDate } from "../../lib/profile";
import PasswordField from "../../components/PasswordField";
import Sheet from "../../components/Sheet";
import { leave as signOut } from "../../lib/leave";
import { supabase, errorText } from "../../lib/supabase";
import { day } from "../../lib/ui";

export default function Page() { return <Suspense><Profile /></Suspense>; }

function Profile() {
  const { user, data, reload, setToast } = useApp();
  const [change, setChange] = useState(false);
  const router = useRouter();
  const [quiz, setQuiz] = useState(useSearchParams().get("nuevo") === "1");
  const p = data.profile, answers = p.questionnaire?.answers || {}, result = evaluate(answers);
  const review = reviewDate(p.profiled_at), due = review <= new Date();
  const leave = () => { setQuiz(false); router.replace("/perfil"); };
  if (quiz) return <Quiz userId={user.id} onCancel={leave} onDone={async () => { await reload(); leave(); }} />;
  const iso = (d) => new Date(d).toLocaleDateString("sv-SE");
  return (
    <div className="shell"><h1 className="title narrow">Tu perfil</h1>
      <main className="narrow stack">
        <ProfileCard profile={p.risk_profile}><p><b>Cuida esto:</b> {PROFILES[p.risk_profile].watch}</p></ProfileCard>
        {result && <Dims result={result} />}
        <section className="card stack"><div><h3>{due ? "Es momento de revisarlo" : "Próxima revisión"}</h3><p className="hint">Lo hiciste el {day(iso(p.profiled_at))}. {due ? "Ya pasaron 6 meses." : `Te toca revisarlo el ${day(iso(review))}. Si antes cambia tu trabajo, tus deudas o tus planes, hazlo de una vez.`}</p></div>
          <button className={due ? "btn primary" : "btn"} onClick={() => setQuiz(true)}>Volver a contestar</button></section>
        <details><summary>Tus respuestas</summary><dl className="card facts">{QUESTIONS.map((q) => <div key={q.id} style={{ display: "grid", gap: 2 }}><dt>{q.text}</dt><dd style={{ textAlign: "left" }}>{q.options[answers[q.id]] ?? "Sin respuesta"}</dd></div>)}</dl></details>
        <section className="card stack"><div><h3>Tu cuenta</h3><p className="hint">Te registraste con</p><p style={{ overflowWrap: "anywhere" }}>{user.email}</p></div>
          <button className="btn" onClick={() => setChange(true)}>Cambiar contraseña</button>
          <button className="btn" onClick={() => signOut()}>Salir</button>
          <p className="fine">Si pasan 20 minutos sin actividad, tu sesión se cierra sola.</p></section>
        <p className="fine">Es una guía para conocerte, no una recomendación de inversión.</p>
      </main><Dock />{change && <Change email={user.email} onClose={() => setChange(false)} onDone={() => { setChange(false); setToast("Contraseña actualizada"); }} />}</div>
  );
}

function Change({ email, onClose, onDone }) {
  const [old, setOld] = useState(""), [password, setPassword] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setError(""); setBusy(true);
    // Pide la actual para que nadie la cambie si encuentra la sesion abierta.
    const check = await supabase.auth.signInWithPassword({ email, password: old });
    const { error } = check.error ? check : await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(check.error?.code === "invalid_credentials" ? "Tu contraseña actual no es correcta." : errorText(error));
    await supabase.auth.signOut({ scope: "others" });
    onDone();
  };
  return <Sheet title="Cambiar contraseña" onClose={onClose}><form onSubmit={save}><div className="card stack">
    <label>Contraseña actual<input name="actual" type="password" required autoComplete="current-password" value={old} onChange={(e) => setOld(e.target.value)} /></label>
    <PasswordField label="Contraseña nueva" value={password} onChange={setPassword} />
    <p className="fine">Se cerrará tu sesión en otros dispositivos.</p></div>
    {error && <p className="note bad" role="alert">{error}</p>}
    <button className="btn primary" disabled={busy}>{busy ? "Un momento…" : "Guardar contraseña"}</button></form></Sheet>;
}
