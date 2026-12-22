"use client";
import { useState } from "react";

// Anillo de distribucion. Cada tramo se puede tocar; la lista de abajo da el mismo acceso con teclado.
export default function Donut({ slices, label, value, sub, onPick }) {
  const [sel, setSel] = useState(null);
  const sum = slices.reduce((s, x) => s + x.value, 0);
  const R = 100, r = 74, gap = slices.length > 1 ? 1.6 : 0;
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
  const on = slices.find((x) => x.id === sel);
  const text = on ? on.text : value;
  return (
    <div className={sel ? "donut on" : "donut"} onMouseLeave={() => setSel(null)}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {!slices.length && <circle cx="100" cy="100" r="87" fill="none" stroke="var(--fill)" strokeWidth="26" />}
        {arcs.map((x) => <path key={x.id} d={x.d} fill={x.color} className={x.id === sel ? "sel" : ""} onMouseEnter={() => setSel(x.id)} onClick={() => onPick(x)} />)}
      </svg>
      <div className="mid" style={{ "--fs": text.length > 13 ? "22px" : text.length > 10 ? "27px" : "33px" }}>
        <span>{on ? on.name : label}</span><strong>{text}</strong>{on ? <em>{((on.value / sum) * 100).toFixed(1)}%</em> : sub}
      </div>
    </div>
  );
}
