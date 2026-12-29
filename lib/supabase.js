import { createClient } from "@supabase/supabase-js";

// La llave publicable puede ir en el navegador: el acceso lo limita RLS en la base.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost",
  process.env.NEXT_PUBLIC_SUPABASE_KEY || "falta-configurar",
);

const PAGE = 1000;
// La API entrega maximo 1000 filas: se piden todas para no calcular totales incompletos.
export async function fetchAll(table, order) {
  const rows = [];
  for (;;) {
    let q = supabase.from(table).select("*");
    for (const c of order) q = q.order(c);
    const { data, error } = await q.range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

const MESSAGES = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  email_not_confirmed: "Confirma tu correo con el enlace que te enviamos.",
  user_already_exists: "Ese correo ya tiene cuenta. Entra o recupera tu contraseña.",
  weak_password: "Usa 10 caracteres o más, con mayúscula, minúscula, número y carácter especial.",
  same_password: "Usa una contraseña distinta a la anterior.",
  over_email_send_rate_limit: "Se enviaron demasiados correos. Intenta en una hora.",
  over_request_rate_limit: "Demasiados intentos. Espera unos minutos.",
  email_address_not_authorized: "Este correo todavía no está en la beta.",
  P0020: "Ya enviaste 20 comentarios hoy. Intenta mañana.",
  signup_disabled: "El registro está cerrado por ahora.",
};
export function errorText(e) {
  if (e?.code && MESSAGES[e.code]) return MESSAGES[e.code];
  console.error(e);
  return "No se pudo completar. Revisa tu conexión e intenta de nuevo.";
}
