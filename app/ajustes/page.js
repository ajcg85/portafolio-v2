"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ChangePassword from "../../components/ChangePassword";
import Dock from "../../components/Dock";
import Feedback from "../../components/Feedback";
import { useApp } from "../../components/Provider";
import { supabase, errorText, fetchAll } from "../../lib/supabase";
import { leave } from "../../lib/leave";
import { today } from "../../lib/ui";

export default function Settings() {
  const { user, data, reload, setToast } = useApp();
  const router = useRouter();
  const [change, setChange] = useState(false);
  const [tell, setTell] = useState(false);
  const download = async () => {
    let feedback;
    try { feedback = await fetchAll("feedback", ["created_at", "id"]); } catch (e) { return setToast(errorText(e)); }
    const { institutions, uid, ...mine } = data;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...mine, feedback }, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `kordanza-${today()}.json` }).click();
    URL.revokeObjectURL(url);
  };
  const clear = async () => {
    const { error } = await supabase.from("accounts").delete().eq("user_id", user.id);
    if (error) return errorText(error);
    await reload(); setToast("Se borraron todas tus cuentas"); router.push("/");
  };
  const toggleStats = async (e) => {
    const { error } = await supabase.from("profiles").update({ stats_ok_at: e.target.checked ? new Date().toISOString() : null }).eq("user_id", user.id);
    if (error) return setToast(errorText(error));
    await reload();
  };
  const wipe = async () => {
    const { error } = await supabase.rpc("delete_my_account");
    if (error) return errorText(error);
    await leave();
  };

  return (
    <div className="shell"><h1 className="title narrow">Ajustes</h1>
      <main className="narrow duo"><div className="stack">
        <section className="card stack"><div><h3>{data.profile.display_name}</h3><p className="hint" style={{ overflowWrap: "anywhere" }}>{user.email}</p></div><button className="btn" onClick={() => setChange(true)}>Cambiar contraseña</button><button className="btn" onClick={() => leave()}>Salir</button><p className="fine">Si pasan 20 minutos sin actividad, tu sesión se cierra sola.</p></section>
        <section className="card stack"><div><h3>Ayúdanos a mejorar</h3><p className="hint">Cuéntanos si algo falló, se vio mal o no se entiende.</p></div><button className="btn" onClick={() => setTell(true)}>Enviar comentario</button></section>
        <section className="card stack"><div><h3>Tus datos</h3><p className="hint">Descarga todo lo que has registrado.</p></div><button className="btn" onClick={download}>Descargar mis datos</button><p className="fine"><Link href="/privacidad">Privacidad</Link> <Link href="/terminos">Términos</Link></p></section>
        <section className="card"><label className="choice"><input type="checkbox" checked={!!data.profile.stats_ok_at} onChange={toggleStats} /><span><b>Participar en estadísticas de grupo</b><small>Usamos tu institución y tipo de producto, nunca tus montos ni quién eres. Podemos vender esas estadísticas a instituciones financieras.</small></span></label></section></div><div className="stack">
        <Danger title="Empezar de cero" text="Se borran todas tus cuentas, activos y movimientos. Conservas tu usuario y tu perfil. No se puede deshacer." action="Borrar todas mis cuentas" run={clear} />
        <Danger title="Borrar mi usuario" text="Se borran tu usuario, tus cuentas y todo el historial. No se puede deshacer." action="Borrar mi usuario" run={wipe} /></div>
      </main><Dock />{tell && <Feedback onClose={() => setTell(false)} onDone={() => { setTell(false); setToast("Gracias, recibimos tu comentario"); }} />}{change && <ChangePassword email={user.email} onClose={() => setChange(false)} onDone={() => { setChange(false); setToast("Contraseña actualizada"); }} />}</div>
  );
}

function Danger({ title, text, action, run }) {
  const [word, setWord] = useState("");
  const [error, setError] = useState("");
  return <form className="card" onSubmit={async (e) => { e.preventDefault(); setError((await run()) || ""); }}><div><h3>{title}</h3><p className="hint">{text}</p></div>
    <label>Escribe BORRAR para confirmar<input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" /></label>
    {error && <p className="note bad" role="alert">{error}</p>}
    <button className="btn danger" disabled={word !== "BORRAR"}>{action}</button></form>;
}
