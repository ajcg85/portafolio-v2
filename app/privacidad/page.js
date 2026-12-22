import Link from "next/link";
export default function Privacy() {
  return <main className="narrow prose"><p className="note">Borrador para la beta cerrada. Falta la identidad y domicilio del responsable, y la revisión de un abogado.</p>
    <h1>Aviso de privacidad</h1>
    <h2>Qué guardamos</h2><p>Tu correo, el nombre que elijas, tus respuestas del cuestionario y las cuentas, movimientos, valores y seguros que tú registres.</p>
    <h2>Para qué</h2><p>Para mostrarte tus inversiones reunidas y avisarte dentro de la app de las fechas de tus seguros. No vendemos tus datos.</p>
    <h2>Qué no pedimos</h2><p>Contraseñas de tu banco, números completos de cuenta o tarjeta, ni información de tu salud. No los escribas en las notas.</p>
    <h2>Dónde están</h2><p>En Supabase y Vercel, proveedores de alojamiento con servidores en Estados Unidos.</p>
    <h2>Tus derechos</h2><p>En Ajustes puedes descargar tus datos o borrar tu usuario con todo su contenido en cualquier momento.</p>
    <p><Link href="/">Volver</Link></p></main>;
}
