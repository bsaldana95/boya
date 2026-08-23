// Vuelve a generar el plan de una familia conservando su token, para no tener
// que actualizar los links cada vez que se toca el prompt.
//
//   node scripts/regenerar-plan.mjs <token> [url-base]
//
// Pasa por la API deployada (no por el módulo local): así mide la espera real
// que tiene un usuario y prueba el mismo camino que corre en producción.
// El plan nuevo se copia sobre la familia original y la de prueba se borra.

import { readFileSync } from "node:fs";

try {
  for (const linea of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = linea.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
} catch {}

const { query, asJson } = await import("../src/lib/db.ts");

const token = process.argv[2];
const BASE = process.argv[3] || "https://boya-campana.vercel.app";
if (!token) {
  console.error("Falta el token del plan.");
  process.exit(1);
}

const filas = await query("SELECT id, datos, barrio FROM familias WHERE token = $1", [token]);
if (filas.length === 0) {
  console.error("No existe ese plan.");
  process.exit(1);
}
const datos = asJson(filas[0].datos);

console.log(`Regenerando el plan de ${filas[0].barrio}…`);
const arranque = Date.now();
const r = await fetch(`${BASE}/api/plan`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    descripcion: datos.descripcion,
    barrio: datos.barrio,
    vivienda: datos.vivienda,
    vehiculo: datos.vehiculo,
    mascotas: datos.mascotas,
  }),
});
const segundos = ((Date.now() - arranque) / 1000).toFixed(1);
if (!r.ok) {
  console.error(`La API respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
  process.exit(1);
}
const { token: tokenNuevo } = await r.json();

// Traemos el plan recién generado, lo pasamos a la familia original y borramos
// la de prueba, para no ensuciar el censo.
const nuevas = await query("SELECT id, plan FROM familias WHERE token = $1", [tokenNuevo]);
const plan = asJson(nuevas[0].plan);
await query("UPDATE familias SET plan = $1::jsonb WHERE id = $2", [
  JSON.stringify(plan),
  filas[0].id,
]);
// Se verifica el borrado: si queda, ensucia el censo con una familia inventada.
const borradas = await query("DELETE FROM familias WHERE id = $1 RETURNING id", [nuevas[0].id]);
if (borradas.length !== 1) {
  console.error(`OJO: la familia de prueba ${nuevas[0].id} no se borró. Borrala a mano.`);
}

const items =
  Object.values(plan.fases).reduce((a, f) => a + f.length, 0) + plan.mochila.length;
console.log(`\nListo en ${segundos}s · ${items} ítems (antes rondaba 30)\n`);
console.log(`« ${plan.resumen} »`);
for (const [fase, lista] of Object.entries(plan.fases)) {
  console.log(`\n[${fase}]`);
  lista.forEach((i) => console.log(`  · ${i.texto}`));
}
console.log(`\n[mochila] ${plan.mochila.join(" · ")}`);
console.log(`[roles] ${plan.roles.map((x) => `${x.quien}: ${x.hace}`).join(" · ")}`);
process.exit(0);
