"use client";
import { useEffect, useRef } from "react";

export default function Sheet({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} aria-label={title}>
      <header><h2>{title}</h2><button type="button" className="btn small" onClick={() => ref.current.close()}>Cerrar</button></header>
      {children}
    </dialog>
  );
}

export function Money({ label, hint, currency, ...p }) {
  return <label>{label}<span className="money"><span>$</span><input type="number" inputMode="decimal" min="0" step="any" {...p} /><span>{currency}</span></span>{hint && <small>{hint}</small>}</label>;
}
