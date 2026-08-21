// Carga pedidos y ofertas de ejemplo para mostrar la app funcionando.
//
//   node scripts/sembrar-ejemplos.mjs             → siembra (borra los ejemplos previos)
//   node scripts/sembrar-ejemplos.mjs --limpiar   → solo borra los ejemplos
//
// Los ejemplos se marcan con token_edicion que empieza en "ejemplo-", así se
// borran sin tocar nada real. Los pedidos vencen a las 12 h: re-correr antes
// de grabar. Con DATABASE_URL apunta a producción; sin ella, a PGlite local.

import { readFileSync } from "node:fs";

// Cargamos .env.local a mano (este script corre fuera de Next)
try {
  for (const linea of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = linea.match(/^([A-Z_]+)=(.*)$/);
    // Los valores pueden venir entrecomillados (así los escribe `vercel env pull`)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
} catch {}

const { query } = await import("../src/lib/db.ts");

const limpiar = process.argv.includes("--limpiar");

// Puntos repartidos por los barrios con riesgo hídrico de Campana
const PEDIDOS = [
  {
    categoria: "persona_mayor",
    detalle: "Mi mamá tiene 82 años y no puede subir sola la escalera.",
    lat: -34.1712,
    lng: -58.9668,
    hace_min: 24,
    en_camino: 2,
  },
  {
    categoria: "agua_en_casa",
    detalle: "Entró agua a la cocina, estamos levantando lo que podemos.",
    lat: -34.1668,
    lng: -58.9741,
    hace_min: 51,
    en_camino: 1,
  },
  {
    categoria: "necesito_salir",
    detalle: "La calle está cortada y tengo que sacar a los chicos.",
    lat: -34.1583,
    lng: -58.9494,
    hace_min: 96,
    en_camino: 0,
  },
  {
    categoria: "agua_en_casa",
    detalle: null,
    lat: -34.1749,
    lng: -58.9602,
    hace_min: 143,
    en_camino: 3,
  },
  {
    categoria: "otro",
    detalle: "Se cortó la luz en toda la cuadra y hay un cable en el agua.",
    lat: -34.1621,
    lng: -58.9553,
    hace_min: 187,
    en_camino: 1,
  },
];

// Familias con plan: alimentan el censo (los planes son privados, con token).
// El texto es de muestra, no generado por IA: solo sostiene la vista agregada.
const FAMILIAS = [
  { barrio: "San Cayetano", n: 4 },
  { barrio: "Canal Irigoyen / zona ribereña", n: 3 },
  { barrio: "San Luciano", n: 2 },
  { barrio: "Los Pioneros", n: 2 },
  { barrio: "Centro", n: 1 },
];

const OFERTAS = [
  { nombre: "Raúl", categorias: ["planta_alta", "manos"], lat: -34.17, lng: -58.965 },
  { nombre: "Vanesa", categorias: ["vehiculo", "lugar"], lat: -34.166, lng: -58.972 },
  { nombre: "Doña Coca", categorias: ["planta_alta", "lugar"], lat: -34.173, lng: -58.961 },
  { nombre: "El Negro", categorias: ["vehiculo", "herramientas", "manos"], lat: -34.16, lng: -58.951 },
  { nombre: "Marisa", categorias: ["herramientas"], lat: -34.169, lng: -58.958 },
  { nombre: "Club San Cayetano", categorias: ["lugar", "manos"], lat: -34.1721, lng: -58.9695 },
  { nombre: "Julián", categorias: ["manos"], lat: -34.1594, lng: -58.9532 },
  { nombre: "Ferretería Don Pepe", categorias: ["herramientas"], lat: -34.1645, lng: -58.9578 },
];

const PLAN_MUESTRA = {
  titulo: "Plan familiar",
  resumen: "Plan armado por la familia en Boya.",
  integrantes: [],
  fases: { hoy: [], alerta: [], durante: [], despues: [] },
  mochila: [],
  roles: [],
  punto_encuentro: "",
};

async function borrarEjemplos() {
  const p = await query("DELETE FROM pedidos WHERE token_edicion LIKE 'ejemplo-%' RETURNING id");
  const o = await query("DELETE FROM ofertas WHERE token_edicion LIKE 'ejemplo-%' RETURNING id");
  const f = await query("DELETE FROM familias WHERE token LIKE 'ejemplo-%' RETURNING id");
  console.log(
    `Borrados: ${p.length} pedidos, ${o.length} ofertas y ${f.length} familias de ejemplo.`,
  );
}

await borrarEjemplos();

if (!limpiar) {
  let nf = 0;
  for (const f of FAMILIAS) {
    for (let i = 0; i < f.n; i++) {
      await query(
        `INSERT INTO familias (token, datos, plan, barrio, created_at)
         VALUES ($1, $2::jsonb, $3::jsonb, $4, now() - ($5 || ' days')::interval)`,
        [
          `ejemplo-f${nf}`,
          JSON.stringify({ descripcion: "", barrio: f.barrio, vivienda: "planta_baja", vehiculo: false, mascotas: false }),
          JSON.stringify(PLAN_MUESTRA),
          f.barrio,
          String((nf % 9) + 1),
        ],
      );
      nf++;
    }
  }
  console.log(`Sembradas: ${nf} familias con plan.`);

  for (const [i, p] of PEDIDOS.entries()) {
    await query(
      `INSERT INTO pedidos (token_edicion, categoria, detalle, lat, lng, en_camino, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, now() - ($7 || ' minutes')::interval)`,
      [`ejemplo-p${i}`, p.categoria, p.detalle, p.lat, p.lng, p.en_camino, String(p.hace_min)],
    );
  }
  for (const [i, o] of OFERTAS.entries()) {
    await query(
      `INSERT INTO ofertas (token_edicion, nombre, categorias, lat, lng)
       VALUES ($1, $2, $3::jsonb, $4, $5)`,
      [`ejemplo-o${i}`, o.nombre, JSON.stringify(o.categorias), o.lat, o.lng],
    );
  }
  console.log(`Sembrados: ${PEDIDOS.length} pedidos y ${OFERTAS.length} ofertas de ejemplo.`);
  console.log(`Destino: ${process.env.DATABASE_URL ? "Postgres (producción)" : "PGlite local"}`);
}

process.exit(0);
