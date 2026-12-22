"use client";
import { POLICY } from "../lib/ui";
import { Money } from "./Sheet";

export const emptyPolicy = { policy_type: "vida", insured_amount: "", surrender_value: "", premium: "", premium_frequency: "anual", renews_on: "", matures_on: "" };
export const cleanPolicy = (p) => Object.fromEntries(Object.keys(emptyPolicy).map((k) => [k, p[k] === "" || p[k] == null ? null : p[k]]));

export default function PolicyFields({ value, onChange, currency }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  const f = (k) => ({ value: value[k] ?? "", onChange: set(k) });
  return <>
    <label>Tipo de seguro<select {...f("policy_type")}>{Object.entries(POLICY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <Money label="Suma asegurada" currency={currency} hint="Es lo que pagaría el seguro. No se suma a tu patrimonio." {...f("insured_amount")} />
    <Money label="Valor de rescate" currency={currency} hint="Lo que recibirías si lo cancelas hoy. Déjalo vacío si no aplica." {...f("surrender_value")} />
    <div className="two">
      <Money label="Costo" currency={currency} {...f("premium")} />
      <label>Cada cuánto pagas<select {...f("premium_frequency")}><option value="mensual">Mensual</option><option value="trimestral">Trimestral</option><option value="semestral">Semestral</option><option value="anual">Anual</option><option value="unica">Pago único</option></select></label>
      <label>Se renueva el<input type="date" {...f("renews_on")} /></label>
      <label>Termina el<input type="date" {...f("matures_on")} /></label>
    </div>
  </>;
}
