"use client";
import { useRef, useState } from "react";

// Anillo de distribucion. Con mouse: pasar muestra el monto y clic abre. Con el dedo: el primer toque
// muestra y el segundo abre. inner es un aro aparte que no cuenta en el total.
// La lista de abajo da el mismo acceso con teclado.
export default function Donut({ slices, label, value, sub, inner, onPick }) {
  const touch = useRef(false);
  const [sel, setSel] = useState(null);
  const sum = slices.reduce((s, x) => s + x.value, 0);
  const R = 100, r = 85, gap = slices.length > 1 ? 1.6 : 0;
  let at = -90;
  // Tramo minimo de 5 grados para poder tocarlo.
  const min = 5, small = slices.filter((x) => (x.value / sum) * 360 < min);
  const free = 360 - small.length * min, rest = sum - small.reduce((s, x) => s + x.value, 0);
  const pt = (rad, deg) => `${(100 + rad * Math.cos((deg * Math.PI) / 180)).toFixed(3)} ${(100 + rad * Math.sin((deg * Math.PI) / 180)).toFixed(3)}`;
  const arcs = slices.map((x) => {
    const deg = small.includes(x) ? min : (x.value / rest) * free;
    const a = at + gap / 2, b = at + Math.min(deg, 359.99) - gap / 2; at += deg;
    const big = b - a > 180 ? 1 : 0;
    return { ...x, d: `M${pt(R, a)}A${R} ${R} 0 ${big} 1 ${pt(R, b)}L${pt(r, b)}A${r} ${r} 0 ${big} 0 ${pt(r, a)}Z` };
  });
  const on = inner?.id === sel ? inner : slices.find((x) => x.id === sel);
  const hit = (x) => ({ onPointerEnter: (e) => { if (e.pointerType === "mouse") setSel(x.id); }, onPointerDown: (e) => { touch.current = e.pointerType !== "mouse"; }, onClick: () => { if (touch.current && sel !== x.id) setSel(x.id); else onPick(x); } });
  const text = on ? on.text : value;
  return (
    <div className={["donut", sel && "on", inner && "two-rings"].filter(Boolean).join(" ")} onPointerLeave={(e) => { if (e.pointerType === "mouse") setSel(null); }}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {!slices.length && <circle cx="100" cy="100" r="92.5" fill="none" stroke="var(--fill)" strokeWidth="15" />}
        {arcs.map((x) => <path key={x.id} d={x.d} fill={x.color} className={x.id === sel ? "sel" : ""} {...hit(x)} />)}
        {inner && <><circle cx="100" cy="100" r="78" fill="none" stroke={inner.color} strokeWidth="5" className={sel === inner.id ? "ring sel" : "ring"} />
          <circle cx="100" cy="100" r="76" fill="none" stroke="transparent" strokeWidth="15" className="ring sel" pointerEvents="stroke" data-ring="inner" {...hit(inner)} /></>}
      </svg>
      <div className="mid" style={{ "--n": text.length }}>
        <span>{on ? on.name : label}</span><strong>{text}</strong>{on ? <em>{on.note || `${((on.value / sum) * 100).toFixed(1)}%`}</em> : sub}
      </div>
    </div>
  );
}
