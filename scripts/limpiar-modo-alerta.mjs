// Borra las instrucciones de alerta cacheadas de un plan para que se regeneren.
//
//   node scripts/limpiar-modo-alerta.mjs <token>   → un plan
//   node scripts/limpiar-modo-alerta.mjs --todos   → todos
//
// El plan guarda `plan.modo_alerta` con el id de la alerta que lo generó. Al
// borrar esa clave, la próxima visita al plan vuelve a pedirle las
// instrucciones a Claude (útil después de tocar el prompt).

import { readFileSync } from "node:fs";

try {
  for (const linea of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = linea.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
} catch {}

const { query, asJson } = await import("../src/lib/db.ts");

const token = process.argv[2];
if (!token) {
  console.error("Falta el token del plan (o --todos).");
  process.exit(1);
}

// Lo hacemos en JS y no en SQL porque el plan puede estar guardado como objeto
// o como string JSON según qué driver lo escribió: `asJson` resuelve las dos.
const filas =
  token === "--todos"
    ? await query(`SELECT id, plan FROM familias`)
    : await query(`SELECT id, plan FROM familias WHERE token = $1`, [token]);

let limpiados = 0;
for (const fila of filas) {
  const plan = asJson(fila.plan);
  if (!plan?.modo_alerta) continue;
  delete plan.modo_alerta;
  await query("UPDATE familias SET plan = $1::jsonb WHERE id = $2", [
    JSON.stringify(plan),
    fila.id,
  ]);
  limpiados++;
}

console.log(`Limpiados: ${limpiados} de ${filas.length} plan(es).`);
process.exit(0);
