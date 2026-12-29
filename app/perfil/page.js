"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "../../components/Provider";
import Dock from "../../components/Dock";
import Icon from "../../components/Icon";
import Mountain, { Meaning, Tiles } from "../../components/Mountain";
import Quiz, { Dims } from "../../components/Quiz";
import Sheet from "../../components/Sheet";
import { useSummary } from "../../components/Summary";
import { QUESTIONS, evaluate, reviewDate } from "../../lib/profile";
import { day } from "../../lib/ui";

const RISKY = ["accion", "etf", "fibra", "cripto"];

export default function Page() { return <Suspense><Profile /></Suspense>; }

function Profile() {
  const { user, data, reload } = useApp();
  const { mxn, types, far } = useSummary();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [quiz, setQuiz] = useState(useSearchParams().get("nuevo") === "1");
  const p = data.profile, answers = p.questionnaire?.answers || {}, result = evaluate(answers);
  const review = reviewDate(p.profiled_at), due = review <= new Date();
  const leave = () => { setQuiz(false); router.replace("/perfil"); };
  if (quiz) return <Quiz userId={user.id} onCancel={leave} onDone={async () => { await reload(); leave(); }} />;
  const iso = (d) => new Date(d).toLocaleDateString("sv-SE");
  const risky = mxn > 0 ? Math.round((RISKY.reduce((s, k) => s + (types[k] || 0), 0) / mxn) * 100) : null;
  return (
    <div className="shell"><h1 className="title narrow">Tu perfil</h1>
      <main className="narrow duo">
        <div className="stack"><Mountain profile={p.risk_profile} onOpen={() => setOpen(true)} />
        <Tiles answers={answers} /></div><div className="stack">
        {risky !== null && <section className="card share"><p><b>Tu dinero hoy</b>{far.length > 0 && <small>Sin contar lo de largo plazo</small>}</p>
          <div className="two-bar" aria-hidden="true"><i style={{ flexGrow: risky }} /><i style={{ flexGrow: 100 - risky }} /></div>
          <ul><li><i /><span>Acciones, ETF, FIBRAs y cripto</span><b>{risky}%</b></li><li><i /><span>Todo lo demás</span><b>{100 - risky}%</b></li></ul></section>}
        <section className="card next"><Icon n="calendar" /><p><small>{due ? "Ya pasaron 6 meses" : "Próxima revisión"}</small><b>{due ? "Es momento de revisarlo" : day(iso(review))}</b></p>
          <button className={due ? "btn small primary" : "btn small"} onClick={() => setQuiz(true)}>Volver a contestar</button></section>
        <details><summary>Tus respuestas<Icon n="next" /></summary><dl className="card facts">{QUESTIONS.map((q) => <div key={q.id} style={{ display: "grid", gap: 2 }}><dt>{q.text}</dt><dd style={{ textAlign: "left" }}>{q.options[answers[q.id]] ?? "Sin respuesta"}</dd></div>)}</dl></details>
        <p className="fine">Es una guía para conocerte, no una recomendación de inversión.</p></div>
      </main><Dock />
      {open && <Sheet title="Tu nivel de riesgo" onClose={() => setOpen(false)}><div className="stack"><Mountain profile={p.risk_profile} /><Meaning profile={p.risk_profile} />{result && <Dims result={result} />}<p className="fine">Lo contestaste el {day(iso(p.profiled_at))}. Si cambia tu trabajo, tus deudas o tus planes, vuelve a contestarlo.</p></div></Sheet>}
    </div>
  );
}
