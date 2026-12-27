"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorText } from "../lib/supabase";
import { useApp } from "./Provider";

export default function useSave(onClose, done) {
  const { reload, setToast } = useApp();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (query, message = done) => {
    setBusy(true); setError("");
    try {
      const { error } = await query;
      if (error?.code === "23505") throw Object.assign(new Error(), { text: "Ya hay un activo con ese nombre en esa cuenta." });
      if (error) throw error;
      await reload(); onClose(); setToast(message); router.push("/");
    } catch (e) { setError(e.text || errorText(e)); setBusy(false); }
  };
  const foot = (label) => <>{error && <p className="note bad" role="alert">{error}</p>}<button className="btn primary" disabled={busy}>{busy ? "Guardando…" : label}</button></>;
  return { run, foot, setError, error, busy };
}
