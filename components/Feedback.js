"use client";
import { useState } from "react";
import Sheet from "./Sheet";
import { supabase, errorText } from "../lib/supabase";

const PLACES = ["Resumen", "Una cuenta", "Agregar o editar", "Subir un documento", "Perfil", "Ajustes", "Entrar o registrarme", "Toda la app"];

export default function Feedback({ onClose, onDone }) {
  const [place, setPlace] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    const { error: err } = await supabase.from("feedback").insert({ message: message.trim(), place, screen: `${window.innerWidth}x${window.innerHeight}` });
    if (err) { setError(errorText(err)); return setBusy(false); }
    onDone();
  };
  return <Sheet title="Enviar comentario" onClose={onClose}><form className="stack" onSubmit={send}>
    <label>¿Dónde lo viste?<select required value={place} onChange={(e) => setPlace(e.target.value)}><option value="" disabled>Elige</option>{PLACES.map((p) => <option key={p}>{p}</option>)}</select></label>
    <label>¿Qué pasó o qué mejorarías?<textarea required rows={5} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
    <p className="fine">Lo leeremos junto con tu usuario y el tamaño de tu pantalla. No escribas contraseñas ni números de cuenta.</p>
    {error && <p className="note bad" role="alert">{error}</p>}
    <button className="btn primary" disabled={busy || !message.trim()}>{busy ? "Enviando…" : "Enviar"}</button>
  </form></Sheet>;
}
