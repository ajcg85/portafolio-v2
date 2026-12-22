import { LEVELS, PROFILES } from "../lib/profile";
export function Meter({ profile }) {
  const n = LEVELS.indexOf(profile);
  return <div className="meter" role="img" aria-label={`Nivel de riesgo ${n + 1} de 4`}>{LEVELS.map((l, i) => <i key={l} className={i <= n ? "on" : ""} />)}</div>;
}
export default function ProfileCard({ profile, children }) {
  const p = PROFILES[profile];
  if (!p) return null;
  return <section className="card profile"><div className="head"><h2>{p.name}</h2><small>{p.line}</small></div><Meter profile={profile} /><p>{p.text}</p>{children}</section>;
}
