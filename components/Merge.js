"use client";
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { repeated } from "../lib/ui";
import { useApp } from "./Provider";
import Sheet from "./Sheet";
import useSave from "./useSave";

// Ofrece juntar las cuentas repetidas de una institucion.
export default function Merge() {
  const { items } = useApp();
  const group = repeated(items)[0];
  const [open, setOpen] = useState(false);
  const { run, foot } = useSave(() => setOpen(false));
  if (!group) return null;
  const [to, ...from] = [...group].sort((a, b) => b.assets.length - a.assets.length || a.account.created_at.localeCompare(b.account.created_at));
  const name = to.account.name;
  const save = (e) => {
    e.preventDefault();
    run(supabase.rpc("merge_accounts", { p_from: from.map((i) => i.account.id), p_to: to.account.id }).then((r) => {
      const asset = r.error?.message?.match(/^moneda:(.*)/)?.[1];
      return asset ? { error: { text: `Tienes ${asset} en pesos en una cuenta y en dólares en la otra. Deja las dos en la misma moneda en “Corregir datos” y vuelve a intentar.` } } : r;
    }), `Juntamos tus cuentas de ${name}`);
  };
  return <><div className="note">Tienes {group.length} cuentas de {name}. <button className="inline" onClick={() => setOpen(true)}>Juntarlas en una</button></div>
    {open && <Sheet title={`Juntar ${name}`} onClose={() => setOpen(false)}><form onSubmit={save}><div className="card stack"><p>Todo quedará en una sola cuenta, con su historial. Tu patrimonio no cambia.</p>
      <ul className="tips">{group.map((i) => <li key={i.account.id}>{i.assets.filter((x) => !x.closed).map((x) => x.name).join(", ") || "Sin desglosar"}</li>)}</ul></div>{foot("Juntar cuentas")}</form></Sheet>}</>;
}
