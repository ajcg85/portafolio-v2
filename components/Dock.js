"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AddAccount from "./AddAccount";
import Icon from "./Icon";

export default function Dock() {
  const path = usePathname();
  const [adding, setAdding] = useState(false);
  const [away, setAway] = useState(false);
  // Se quita al bajar para no tapar nada; vuelve al subir, al llegar al final o al abrir o girar el telefono.
  useEffect(() => {
    let last = window.scrollY;
    const show = () => { last = window.scrollY; setAway(false); };
    const move = () => {
      const y = Math.max(0, window.scrollY), end = y + window.innerHeight >= document.documentElement.scrollHeight - 40;
      if (end || y < 40) { last = y; return setAway(false); }
      if (Math.abs(y - last) < 8) return;
      setAway(y > last); last = y;
    };
    window.addEventListener("scroll", move, { passive: true });
    window.addEventListener("resize", show);
    return () => { window.removeEventListener("scroll", move); window.removeEventListener("resize", show); };
  }, []);
  return <>
    <div className={away ? "dock away" : "dock"}>
      <nav className="tabs" aria-label="Secciones">{[["/", "home", "Resumen"], ["/perfil", "person", "Perfil"], ["/ajustes", "gear", "Ajustes"]].map(([href, icon, text]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}><Icon n={icon} />{text}</Link>))}</nav>
      <button className="plus" aria-label="Agregar cuenta" onClick={() => setAdding(true)}><Icon n="plus" /></button>
    </div>
    {adding && <AddAccount onClose={() => setAdding(false)} />}
  </>;
}
