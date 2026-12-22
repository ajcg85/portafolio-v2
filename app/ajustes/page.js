"use client";
import { useState } from "react";
import Link from "next/link";
import Dock from "../../components/Dock";
import { useApp } from "../../components/Provider";
import { supabase, errorText } from "../../lib/supabase";
import { today } from "../../lib/ui";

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
    <div className="shell"><h1 className="title narrow">Ajustes</h1>
      <main className="narrow stack">
        <section className="card stack"><div><h3>{data.profile.display_name}</h3><p className="hint">{user.email}</p></div><button className="btn" onClick={() => supabase.auth.signOut({ scope: "local" })}>Salir</button></section>
        <section className="card stack"><div><h3>Tus datos</h3><p className="hint">Descarga todo lo que has registrado.</p></div><button className="btn" onClick={download}>Descargar mis datos</button><p className="fine"><Link href="/privacidad">Privacidad</Link> <Link href="/terminos">Términos</Link></p></section>
        <form className="card" onSubmit={wipe}><div><h3>Borrar mi usuario</h3><p className="hint">Se borran tu usuario, tus cuentas y todo el historial. No se puede deshacer.</p></div>
          <label>Escribe BORRAR para confirmar<input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" /></label>
          {error && <p className="note bad" role="alert">{error}</p>}
          <button className="btn danger" disabled={word !== "BORRAR"}>Borrar mi usuario</button></form>
      </main><Dock /></div>
  );
}
