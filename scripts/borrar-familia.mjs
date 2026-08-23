// Borra una familia de prueba por su token, para que no quede contada en el censo.
//
//   node scripts/borrar-familia.mjs <token>

import { readFileSync } from "node:fs";

for (const linea of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = linea.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
}

const { query } = await import("../src/lib/db.ts");

const token = process.argv[2];
if (!token) {
  console.error("Falta el token.");
  process.exit(1);
}

const borradas = await query("DELETE FROM familias WHERE token = $1 RETURNING id, barrio", [token]);
console.log(borradas.length ? `Borrada la familia ${borradas[0].id} (${borradas[0].barrio}).` : "No existía esa familia.");

// La conexión a Postgres queda abierta y el proceso no termina solo
process.exit(0);
