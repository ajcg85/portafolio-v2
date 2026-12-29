import Icon from "./Icon";
import { LEVELS, PROFILES, TILES } from "../lib/profile";

// Cada cima es un nivel de riesgo; la bandera marca el de la persona. No es un avance ni una calificacion.
const PEAKS = [["M-14 130L44 94L98 130Z", 44, 94], ["M52 130L114 74L176 130Z", 114, 74], ["M126 130L196 54L264 130Z", 196, 54], ["M208 130L276 34L344 130Z", 276, 34]];
export default function Mountain({ profile, onOpen }) {
  const p = PROFILES[profile], n = LEVELS.indexOf(profile);
  if (!p) return null;
  const [, x, y] = PEAKS[n], Tag = onOpen ? "button" : "section";
  return <Tag className="peak" onClick={onOpen}>
    <span className="say2"><small>Tu nivel de riesgo</small><strong>{p.name}</strong><span>{p.line}</span></span>
    <svg viewBox="0 0 320 130" aria-hidden="true">
      {PEAKS.map(([d], i) => i !== n && <path key={i} d={d} fill={i % 2 ? "#3A9FA5" : "#2F8B91"} />)}
      <path d={PEAKS[n][0]} fill="#FF8A4C" /><path d={`M${x} ${y}V${y - 26}`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /><path d={`M${x + 1} ${y - 27}l20 7-20 7z`} fill="#fff" />
    </svg>
    {onOpen && <span className="more">Ver qué significa<Icon n="next" /></span>}
  </Tag>;
}
export function Tiles({ answers }) {
  return <ul className="tiles">{TILES.map((t, i) => answers[t.id] !== undefined && <li key={t.id} className={`t${i + 1}`}><Icon n={t.icon} /><small>{t.label}</small><b>{t.short[answers[t.id]]}</b></li>)}</ul>;
}
export function Meaning({ profile }) {
  const p = PROFILES[profile];
  return <section className="card stack" style={{ gap: 12 }}><p>{p.text}</p><p className="note"><b>Cuida esto:</b> {p.watch}</p></section>;
}
