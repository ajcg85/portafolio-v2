"use client";
import { useEffect, useRef } from "react";
import Icon from "./Icon";

export default function Sheet({ title, onClose, onBack, children }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} aria-label={title}>
      <header>{onBack ? <button type="button" className="x" aria-label="Regresar" onClick={onBack}><Icon n="back" /></button> : <span />}<h2>{title}</h2><button type="button" className="x" aria-label="Cerrar" onClick={() => ref.current.close()}><Icon n="close" /></button></header>
      {children}
    </dialog>
  );
}

export function Money({ label, hint, currency, ...p }) {
  return <label>{label}<span className="money"><span>$</span><input type="number" inputMode="decimal" min="0" step="any" {...p} /><span>{currency}</span></span>{hint && <small>{hint}</small>}</label>;
}

export function Currency({ value, onChange, disabled, label = "¿En qué moneda?" }) {
  return <fieldset><legend>{label}</legend><div className="seg" role="radiogroup" aria-label={label}>{[["MXN", "Pesos"], ["USD", "Dólares"]].map(([k, l]) => <label key={k}><input type="radio" name="cur" disabled={disabled} checked={value === k} onChange={() => onChange(k)} /><span>{l}</span></label>)}</div></fieldset>;
}
