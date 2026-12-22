"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, errorText } from "../../lib/supabase";

export default function NewPassword() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const save = async (e) => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setError(errorText(error));
    router.replace("/");
  };
  return <main className="shell narrow"><form className="card" onSubmit={save}><h1>Elige tu nueva contraseña</h1>
    <label>Contraseña nueva<input type="password" required minLength={10} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /><small>Mínimo 10 caracteres.</small></label>
    {error && <p className="note bad" role="alert">{error}</p>}<button className="btn primary">Guardar contraseña</button></form></main>;
}
