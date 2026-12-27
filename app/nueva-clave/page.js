"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "../../components/PasswordField";
import { supabase, errorText } from "../../lib/supabase";

export default function NewPassword() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const save = async (e) => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setError(errorText(error));
    await supabase.auth.signOut({ scope: "others" });
    router.replace("/");
  };
  return <main className="shell narrow"><form className="card" onSubmit={save}><h1>Elige tu nueva contraseña</h1>
    <PasswordField label="Contraseña nueva" value={password} onChange={setPassword} />
    {error && <p className="note bad" role="alert">{error}</p>}<button className="btn primary">Guardar contraseña</button></form></main>;
}
