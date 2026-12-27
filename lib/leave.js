import { supabase } from "./supabase";

const KEY = "portafolio-activo";
export const lastActive = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const markActive = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch {} };

// Cierra la sesion en este dispositivo, tambien sin internet.
export async function leave(idle) {
  try { localStorage.removeItem(KEY); if (idle) sessionStorage.setItem("portafolio-cerrada", "1"); } catch {}
  const { error } = await supabase.auth.signOut({ scope: "local" }).catch((error) => ({ error }));
  if (!error) return;
  try { Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)); } catch {}
  window.location.reload();
}
