import { readFileSync } from "node:fs";
for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
}
const { query } = await import("./src/lib/db.ts");
const r = await query("DELETE FROM familias WHERE token = $1 RETURNING id, barrio", ["169b734cc6cd4ca6a285eca8d9b03766"]);
console.log("borradas:", r.length, r[0] ?? "");
