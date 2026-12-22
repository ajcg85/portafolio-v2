"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "../../components/Provider";
import Dock from "../../components/Dock";
import ProfileCard from "../../components/ProfileCard";
import Quiz, { Dims } from "../../components/Quiz";
import { PROFILES, QUESTIONS, evaluate, reviewDate } from "../../lib/profile";
import { day } from "../../lib/ui";

export default function Page() { return <Suspense><Profile /></Suspense>; }

function Profile() {
  const { user, data, reload } = useApp();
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
        <p className="fine">Es una guía para conocerte, no una recomendación de inversión.</p>
      </main><Dock /></div>
  );
}
