import Link from "next/link";
export default function Terms() {
  return <main className="narrow prose"><p className="note">Borrador para la beta cerrada. Falta la revisión de un abogado.</p>
    <h1>Términos de uso</h1>
    <h2>Qué es Portafolio</h2><p>Una herramienta para organizar información que tú registras. No somos banco, casa de bolsa ni aseguradora, y no movemos tu dinero.</p>
    <h2>No es asesoría</h2><p>Los cálculos y el perfil de inversionista son orientativos. No son recomendaciones para comprar o vender.</p>
    <h2>Exactitud</h2><p>Los totales dependen de lo que registres. Tu estado de cuenta oficial siempre es la referencia.</p>
    <h2>Instituciones</h2><p>Los nombres del catálogo pertenecen a sus dueños. Aparecer en él no significa que exista una relación con nosotros.</p>
    <p><Link href="/">Volver</Link></p></main>;
}
