const P = {
  chart: "M4 19V11M10 19V5M16 19v-6M21 19H3", layers: "M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5", wallet: "M4 7h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2h11M16 13h.01",
  coin: "M12 21a9 9 0 100-18 9 9 0 000 18zM10 8v8M10 8h3a2 2 0 010 4h-3 3.5a2 2 0 010 4H10", sun: "M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  leaf: "M5 21c0-9 5-15 15-16 0 11-5 15-11 15-2 0-3-1-3-1M5 21c2-5 5-8 9-10", shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z", dots: "M5 12h.01M12 12h.01M19 12h.01",
  home: "M12 3a9 9 0 109 9h-9V3zM16 3.5A9 9 0 0120.5 8H16V3.5z", person: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-6 8-6s8 2 8 6", gear: "M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 100-4 2 2 0 000 4zM8 19a2 2 0 100-4 2 2 0 000 4z",
  calendar: "M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 10h16M8 3v4M16 3v4", umbrella: "M3 12a9 9 0 0118 0H3zM12 12v6a2 2 0 004 0", card: "M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zM3 10h18M7 14h3", trend: "M3 17l6-6 4 4 8-9M15 6h6v6",
  exit: "M14 4H6a2 2 0 00-2 2v12a2 2 0 002 2h8M10 12h10M16 8l4 4-4 4",
  plus: "M12 5v14M5 12h14", swap: "M7 4v16M7 4L3 8M7 4l4 4M17 20V4M17 20l4-4M17 20l-4-4", refresh: "M20 11a8 8 0 10-2 6M20 5v6h-6", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", close: "M6 6l12 12M18 6L6 18", check: "M5 13l4 4L19 7", edit: "M4 20l1-4L16 5l3 3L8 19l-4 1z",
};
export default function Icon({ n, className = "" }) { return <svg className={"i " + className} viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>; }
// Las tres piezas de la K. Las comparten el logo, el fondo de la entrada y los iconos de scripts/iconos.mjs.
export const Pieces = ({ a = "#fff", b = "#85CED1", c = "#FF8A4C", edge = "#fff" }) => <><rect x="19" y="14" width="20" height="72" rx="10" fill={a} /><rect x="-26" y="-10" width="52" height="20" rx="10" transform="translate(61 36) rotate(-45)" fill={b} fillOpacity=".86" stroke={edge} strokeOpacity=".7" /><rect x="-26" y="-10" width="52" height="20" rx="10" transform="translate(61 64) rotate(45)" fill={c} fillOpacity=".92" stroke={edge} strokeOpacity=".7" /></>;
export function Mark({ size = 42 }) { return <span className="mark" style={{ width: size, height: size }}><svg viewBox="9 9 82 82" aria-hidden="true"><Pieces /></svg></span>; }
export const Brand = () => <p className="brand"><Mark size={46} />kordanza</p>;
