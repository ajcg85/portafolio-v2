# Portafolio v2

App multiusuario para reunir inversiones, Afore, PPR y seguros. Next.js + Supabase.

- Seguridad: cada tabla tiene RLS por usuario. Tras cambiar la base, correr `supabase/tests/aislamiento.sql`.
- Reglas de cálculo y sus pruebas: `lib/calc.js`, `npm test`.
- Cambios de base: agregar un archivo en `supabase/migrations`, nunca editar los anteriores.
- Variables: ver `.env.example`. La llave es la *publicable*; la `service_role` no se usa ni debe subirse.

## Antes de abrir al público
Aviso de privacidad y términos revisados, correo propio (SMTP), licencia de precios de mercado y Vercel Pro.

## Usuarios de prueba
`test/e2e` recorre la app con cinco personas ficticias (`people.cjs`) contra un Postgres local y un simulador de Supabase (`api.cjs`). Nunca usa la base real.
