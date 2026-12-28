// Valor de la UDI para un dia, leido del canal RSS del Banco de Mexico. Null si no se reconoce:
// es mejor no mostrarla que mostrar un numero dudoso.
export function readUdi(xml, today) {
  const found = [];
  for (const block of String(xml).split(/<item[\s>]/i).slice(1)) {
    const value = Number(block.match(/<cb:value[^>]*>\s*([\d.]+)\s*</i)?.[1] ?? block.match(/\b(\d{1,2}\.\d{4,6})\b/)?.[1]);
    const iso = block.match(/\b(20\d\d-\d\d-\d\d)/)?.[1], mx = block.match(/\b(\d\d)\/(\d\d)\/(20\d\d)\b/);
    const date = iso || (mx && `${mx[3]}-${mx[2]}-${mx[1]}`);
    if (value > 5 && value < 50 && date) found.push({ value, date });
  }
  // Se publica por adelantado: vale la de hoy o, si falta, la ultima ya vigente de los 7 dias previos.
  const from = new Date(Date.parse(today) - 7 * 864e5).toISOString().slice(0, 10);
  return found.filter((x) => x.date <= today && x.date >= from).sort((a, b) => b.date.localeCompare(a.date))[0] || null;
}
