"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, errorText } from "../lib/supabase";
import { BETA } from "../lib/plan";
import { markActive } from "../lib/leave";
import { Brand, Pieces } from "./Icon";
import PasswordField from "./PasswordField";

const TEXT = {
  entrar: { title: "Entra a tu cuenta", button: "Entrar" },
  crear: { title: "Crea tu cuenta", button: "Crear cuenta" },
  recuperar: { title: "Recupera tu contraseña", button: "Enviar enlace" },
};

export default function Auth() {
  const [mode, setMode] = useState("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { try { if (sessionStorage.getItem("portafolio-cerrada")) { sessionStorage.removeItem("portafolio-cerrada"); setMsg({ text: "Cerramos tu sesión porque pasaron 20 minutos sin actividad." }); } } catch {} }, []);
  const go = (m) => { setMode(m); setMsg(null); setPassword(""); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      markActive();
      const home = window.location.origin;
      const res = mode === "entrar" ? await supabase.auth.signInWithPassword({ email, password })
        : mode === "crear" ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: home } })
        : await supabase.auth.resetPasswordForEmail(email, { redirectTo: home + "/nueva-clave" });
      if (res.error) setMsg({ bad: true, text: mode === "crear" && BETA && res.error.status === 500 ? "No pudimos crear tu cuenta. Por ahora solo entra quien tiene invitación: usa el mismo correo con el que te invitamos." : errorText(res.error) });
      else if (mode === "crear" && !res.data.session) setMsg({ text: "Te enviamos un enlace. Ábrelo para activar tu cuenta. Si ya tenías una, entra con tu contraseña." });
      else if (mode === "recuperar") setMsg({ text: "Si ese correo tiene cuenta, recibirás un enlace para cambiar la contraseña." });
    } catch (err) { setMsg({ bad: true, text: errorText(err) }); }
    setBusy(false);
  };

  return (
    <main className="auth">
      <svg className="big-k" viewBox="9 9 82 82" aria-hidden="true"><Pieces a="#2B2D34" b="#3F7377" c="#9A5230" edge="none" /></svg>
      <div className="say">
        <Brand />
        <h1>Todo tu dinero, en orden.</h1>
        <p>Bolsa, fondos, ahorro, cripto, Afore y seguros. Tú registras los datos y nunca te pediremos la contraseña de tu banco.</p>
      </div>
      <form className="card" onSubmit={submit}>
        <h2>{TEXT[mode].title}</h2>
        {mode === "crear" && BETA && <p className="hint">Estamos en beta cerrada. Usa el correo con el que te invitamos.</p>}
        <label>Correo<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode === "crear" && <PasswordField value={password} onChange={setPassword} />}
        {mode === "entrar" && <label>Contraseña<input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
        {msg && <p className={msg.bad ? "note bad" : "note"} role={msg.bad ? "alert" : "status"}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>{busy ? "Un momento…" : TEXT[mode].button}</button>
        <div className="links">
          {mode !== "entrar" && <button type="button" className="link" onClick={() => go("entrar")}>Ya tengo cuenta</button>}
          {mode !== "crear" && <button type="button" className="link" onClick={() => go("crear")}>Crear cuenta</button>}
          {mode === "entrar" && <button type="button" className="link" onClick={() => go("recuperar")}>Olvidé mi contraseña</button>}
        </div>
        <p className="fine"><Link href="/privacidad">Privacidad</Link> <Link href="/terminos">Términos</Link></p>
      </form>
    </main>
  );
}
