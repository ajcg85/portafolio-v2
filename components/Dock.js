"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AddAccount from "./AddAccount";
import Icon from "./Icon";

export default function Dock() {
  const path = usePathname();
  const [adding, setAdding] = useState(false);
  return <>
    <div className="dock">
      <nav className="tabs" aria-label="Secciones">{[["/", "home", "Resumen"], ["/perfil", "person", "Perfil"], ["/ajustes", "gear", "Ajustes"]].map(([href, icon, text]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}><Icon n={icon} />{text}</Link>))}</nav>
      <button className="plus" aria-label="Agregar cuenta" onClick={() => setAdding(true)}><Icon n="plus" /></button>
    </div>
    {adding && <AddAccount onClose={() => setAdding(false)} />}
  </>;
}
