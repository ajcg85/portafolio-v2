"use client";
import { useState } from "react";
import { breakdown, rate } from "../lib/calc";
import { supabase } from "../lib/supabase";
import { money, today } from "../lib/ui";
import AssetEditor, { blank, collect, draftValue, worthOf } from "./AssetEditor";
import { useApp } from "./Provider";
import Sheet from "./Sheet";
import useSave from "./useSave";

export default function AssetsSheet({ a, item, kind = a.kind, top, onBack, onClose }) {
  const { run, foot, setError } = useSave(onClose, `Guardado en ${a.name}`);
  const { fx } = useApp();
  const [state, setState] = useState({ items: [], draft: blank(kind) });
  const [inside, setInside] = useState(true);
  const { rest, assets: taken } = item;
  const has = rest.value > 0;
  const to = (cur) => rate(cur || a.currency, a.currency, fx);
  const sum = state.items.reduce((s, i) => s + worthOf(i) * (to(i.currency) || 0), 0) + draftValue(state.draft) * (to(state.draft.currency) || 0);
  const save = (e) => {
    e.preventDefault();
    const got = collect(state, taken);
    if (got.error) return setError(got.error);
    if (has && inside && got.items.some((i) => !to(i.currency))) return setError("No tenemos el tipo de cambio ahora. Intenta en unos minutos.");
    const b = has && inside ? breakdown(rest, got.items.map((i) => ({ value: worthOf(i) * to(i.currency), cost: i.cost === null ? null : i.cost * to(i.currency) }))) : {};
    run(supabase.rpc("add_assets", { p_account_id: a.id, p_assets: got.items, p_as_of: today(), p_remaining: b.remaining ?? null, p_transfer: b.transfer ?? null }));
  };
  return <Sheet title={`Agregar a ${a.name}`} onClose={onClose} onBack={onBack}>{top}<form onSubmit={save}>
    {has && <label className="choice card" style={{ padding: "10px 20px" }}><input type="checkbox" checked={inside} onChange={(e) => setInside(e.target.checked)} /><span>Son parte de los {money(rest.value, a.currency)} que ya registré</span></label>}
    <AssetEditor kind={kind} currency={a.currency} state={state} onChange={setState} taken={taken} onError={setError} />
    {has && inside && sum > 0 && <p className="note" role="status">{sum > rest.value + 0.005 ? `Suman ${money(sum - rest.value, a.currency)} más que el total que tenías. El total de la cuenta va a subir.` : sum > rest.value - 0.005 ? "Con esto la cuenta queda desglosada por completo." : `Faltarían ${money(rest.value - sum, a.currency)} por desglosar.`}</p>}
    {foot("Guardar activos")}
  </form></Sheet>;
}
