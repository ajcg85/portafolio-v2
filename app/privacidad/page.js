import Link from "next/link";
export default function Privacy() {
  return <main className="narrow prose"><p className="note">Borrador para la beta cerrada. Falta la identidad y domicilio del responsable, y la revisión de un abogado.</p>
    <h1>Aviso de privacidad</h1>
    <h2>Qué guardamos</h2><p>Tu correo, el nombre que elijas, tus respuestas del cuestionario y lo que tú confirmes de tus cuentas: institución, tipo de producto, montos, movimientos y seguros. Si nos envías un comentario, también guardamos lo que escribas y el tamaño de tu pantalla.</p>
    <h2>Para qué</h2><p>Los montos sirven solo para mostrártelos a ti. No los consultamos, salvo que nos pidas ayuda o la ley nos obligue. No vendemos ni compartimos con fines comerciales tus datos personales ni tus montos.</p>
    <h2>Tus documentos</h2><p>Si subes un estado de cuenta o una póliza, una inteligencia artificial lo lee para llenar tus datos. <b>No guardamos el archivo</b>, ni tu CURP, RFC, NSS, domicilio o números de cuenta y póliza. Solo guardamos los datos que ves y confirmas, y cuántos documentos has subido y de qué institución.</p>
    <p>La lectura la hace Anthropic, un proveedor en Estados Unidos, que recibe el documento para procesarlo. Según sus reglas, no lo usa para entrenar sus modelos sin permiso y puede conservar temporalmente contenido marcado por posible uso indebido. Puedes tapar tus datos personales antes de subirlo.</p>
    <h2>Seguros y salud</h2><p>No pedimos ni queremos información de tu salud. En pólizas de gastos médicos sube solo la carátula.</p>
    <h2>Estadísticas de grupo</h2><p>Solo si lo permites, usamos la institución y el tipo de producto que registras para crear estadísticas de grupo. Sirven para mejorar la app y podemos venderlas a instituciones financieras. Nunca incluyen tu nombre, correo o montos, ni grupos tan pequeños que permitan identificarte. Puedes decir que no y usar la app igual, o cambiarlo en Ajustes.</p>
    <h2>Dónde están tus datos</h2><p>En Supabase y Vercel, proveedores de alojamiento con servidores en Estados Unidos.</p>
    <h2>Tus derechos</h2><p>En Ajustes puedes descargar tus datos, borrar tus cuentas o borrar tu usuario con todo su contenido en cualquier momento.</p>
    <p><Link href="/">Volver</Link></p></main>;
}
