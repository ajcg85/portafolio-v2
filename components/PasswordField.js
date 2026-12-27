"use client";
import { useState } from "react";
import { passwordRules, strong } from "../lib/session";
import Icon from "./Icon";

// Contrasena nueva con sus requisitos a la vista.
export default function PasswordField({ label = "Contraseña", value, onChange }) {
  const [show, setShow] = useState(false);
  return <div className="stack" style={{ gap: 8 }}>
    <label>{label}<input name="nueva" type={show ? "text" : "password"} required autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={value} aria-describedby="reglas"
      onChange={(e) => { e.target.setCustomValidity(strong(e.target.value) ? "" : "Revisa los requisitos de la contraseña."); onChange(e.target.value); }} /></label>
    <button type="button" className="link" style={{ justifySelf: "start" }} onClick={() => setShow(!show)}>{show ? "Ocultar contraseña" : "Ver contraseña"}</button>
    <ul id="reglas" className="rules">{passwordRules(value).map(([t, ok]) => <li key={t} className={ok ? "ok" : ""}><span aria-hidden="true">{ok ? <Icon n="check" /> : "•"}</span>{t}<span className="sr">{ok ? ", listo" : ", falta"}</span></li>)}</ul>
  </div>;
}
