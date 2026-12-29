"use client";
import { useState } from "react";
import PasswordField from "./PasswordField";
import Sheet from "./Sheet";
import { supabase, errorText } from "../lib/supabase";

export default function ChangePassword({ email, onClose, onDone }) {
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
