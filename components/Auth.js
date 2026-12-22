"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase, errorText } from "../lib/supabase";

const TEXT = {
  entrar: { title: "Entra a tu portafolio", button: "Entrar" },
  crear: { title: "Crea tu cuenta", button: "Crear cuenta" },
  recuperar: { title: "Recupera tu contraseña", button: "Enviar enlace" },
};

export default function Auth() {
  const [mode, setMode] = useState("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const go = (m) => { setMode(m); setMsg(null); setPassword(""); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const home = window.location.origin;
      const res = mode === "entrar" ? await supabase.auth.signInWithPassword({ email, password })
        : mode === "crear" ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: home } })
        : await supabase.auth.resetPasswordForEmail(email, { redirectTo: home + "/nueva-clave" });
      if (res.error) setMsg({ bad: true, text: errorText(res.error) });
      else if (mode === "crear" && !res.data.session) setMsg({ text: "Te enviamos un enlace. Ábrelo para activar tu cuenta. Si ya tenías una, entra con tu contraseña." });
      else if (mode === "recuperar") setMsg({ text: "Si ese correo tiene cuenta, recibirás un enlace para cambiar la contraseña." });
    } catch (err) { setMsg({ bad: true, text: errorText(err) }); }
    setBusy(false);
  };

  return (
    <main className="auth">
      <div className="auth-say">
        <p className="brand"><Mark /> Portafolio</p>
        <h1>Tu dinero está en muchos lugares. Míralo en uno.</h1>
        <p>Bolsa, fondos, ahorro, cripto, Afore, plan de retiro y seguros. Tú registras los datos; nunca te pediremos la contraseña de tu banco.</p>
        <div className="groove demo" aria-hidden="true">
          {["#1746B0", "#3E7BFA", "#38A3C7", "#0F8F83", "#5DB08A", "#C2763A"].map((c, i) => <i key={c} style={{ background: c, flexGrow: [34, 22, 14, 16, 9, 5][i] }} />)}
        </div>
      </div>
      <form className="slab" onSubmit={submit}>
        <h2>{TEXT[mode].title}</h2>
        <label>Correo<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode !== "recuperar" && (
          <label>Contraseña
            <input type="password" required minLength={mode === "crear" ? 10 : undefined} autoComplete={mode === "crear" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode === "crear" && <small>Mínimo 10 caracteres.</small>}
          </label>
        )}
        {msg && <p className={msg.bad ? "note bad" : "note"} role={msg.bad ? "alert" : "status"}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>{busy ? "Un momento…" : TEXT[mode].button}</button>
        <div className="links">
          {mode !== "entrar" && <button type="button" onClick={() => go("entrar")}>Ya tengo cuenta</button>}
          {mode !== "crear" && <button type="button" onClick={() => go("crear")}>Crear cuenta</button>}
          {mode === "entrar" && <button type="button" onClick={() => go("recuperar")}>Olvidé mi contraseña</button>}
        </div>
        <p className="fine"><Link href="/privacidad">Privacidad</Link> <Link href="/terminos">Términos</Link></p>
      </form>
    </main>
  );
}

export function Mark() {
  return <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="1" y="3" width="24" height="5" rx="2.5" fill="#1746B0" /><rect x="1" y="10.5" width="17" height="5" rx="2.5" fill="#3E7BFA" /><rect x="1" y="18" width="10" height="5" rx="2.5" fill="#38A3C7" /></svg>;
}
