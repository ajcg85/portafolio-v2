"use client";
import { useState } from "react";
import Link from "next/link";
import { useApp } from "../../components/Provider";
import { supabase, errorText } from "../../lib/supabase";
import { today } from "../../lib/ui";

const PROFILE = { conservador: "Conservador: prefieres proteger tu dinero.", moderado: "Moderado: aceptas algunas bajas a cambio de crecer.", agresivo: "Agresivo: toleras bajas fuertes a cambio de más crecimiento." };

export default function Settings() {
  const { user, data } = useApp();
  const [word, setWord] = useState("");
  const [error, setError] = useState("");

  const download = () => {
    const { institutions, uid, ...mine } = data;
    const url = URL.createObjectURL(new Blob([JSON.stringify(mine, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `portafolio-${today()}.json` }).click();
    URL.revokeObjectURL(url);
  };
  const wipe = async (e) => {
    e.preventDefault();
    const { error } = await supabase.rpc("delete_my_account");
    if (error) return setError(errorText(error));
    await supabase.auth.signOut({ scope: "local" });
  };

  return (
    <div className="shell">
      <header className="top"><Link className="btn small" href="/">Mis cuentas</Link></header>
      <main className="narrow">
        <h1>Ajustes</h1>
        <section className="slab"><h2>{data.profile.display_name}</h2><p>{user.email}</p><p>{PROFILE[data.profile.risk_profile]}</p><p className="hint">Perfil orientativo según tus respuestas. No es una recomendación de inversión.</p>
          <button className="btn" onClick={() => supabase.auth.signOut({ scope: "local" })}>Salir</button></section>
        <section className="slab"><h2>Tus datos</h2><p>Descarga todo lo que has registrado.</p><button className="btn" onClick={download}>Descargar mis datos</button>
          <p className="fine"><Link href="/privacidad">Privacidad</Link> <Link href="/terminos">Términos</Link></p></section>
        <form className="slab" onSubmit={wipe}><h2>Borrar mi usuario</h2><p>Se borran tu usuario, tus cuentas y todo el historial. No se puede deshacer.</p>
          <label>Escribe BORRAR para confirmar<input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" /></label>
          {error && <p className="note bad" role="alert">{error}</p>}
          <button className="btn danger" disabled={word !== "BORRAR"}>Borrar mi usuario</button></form>
      </main>
    </div>
  );
}
