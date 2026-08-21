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
const { BARRIOS } = await import("../src/lib/config.ts");

const limpiar = process.argv.includes("--limpiar");

// Dispersa los puntos alrededor del centro del barrio (~350-850 m) para que se
// distingan al zoom de ciudad y no queden pines apilados. Determinístico:
// mismo índice, mismo lugar. `giro` separa las ofertas de los pedidos.
function puntoEn(nombreBarrio, i, giro = 0) {
  const b = BARRIOS.find((x) => x.nombre === nombreBarrio);
  if (!b) throw new Error(`Barrio desconocido en el seed: ${nombreBarrio}`);
  const angulo = (i * 2.399963 + giro) % (Math.PI * 2); // ángulo áureo: reparte parejo
  const radio = 0.0032 + (i % 5) * 0.0011;
  return {
    lat: +(b.lat + Math.sin(angulo) * radio).toFixed(5),
    lng: +(b.lng + Math.cos(angulo) * radio * 1.2).toFixed(5),
  };
}

// Todos los pedidos son de PREPARACIÓN: cosas que se resuelven antes de que
// llueva. Se ubican en barrios reales de Campana (coordenadas de config.ts).
const PEDIDOS = [
  {
    barrio: "San Cayetano",
    categoria: "persona_mayor",
    detalle: "Mi mamá tiene 82 años y usa andador. Quiero dejar listo cómo sale si hay que evacuar.",
    hace_min: 90,
    en_camino: 2,
  },
  {
    barrio: "Villa Nueva",
    categoria: "levantar_cosas",
    detalle: "Necesito una mano para subir la heladera y el lavarropas arriba de tarimas.",
    hace_min: 260,
    en_camino: 1,
  },
  {
    barrio: "Santa Lucía",
    categoria: "sin_transporte",
    detalle: "No tengo auto y somos cuatro. Busco coordinar con alguien del barrio por las dudas.",
    hace_min: 700,
    en_camino: 0,
  },
  {
    barrio: "Las Acacias",
    categoria: "materiales",
    detalle: "Me faltan tarimas o ladrillos para levantar los muebles del piso.",
    hace_min: 1180,
    en_camino: 3,
  },
  {
    barrio: "Lubo",
    categoria: "levantar_cosas",
    detalle: null,
    hace_min: 1900,
    en_camino: 1,
  },
  {
    barrio: "Barrio Dálmine",
    categoria: "otro",
    detalle: "Quiero limpiar el desagüe de la vereda y solo no puedo. Busco a alguien que me dé una mano.",
    hace_min: 2600,
    en_camino: 0,
  },
];

// Familias con plan: alimentan el censo (los planes son privados, con token).
// El texto es de muestra, no generado por IA: solo sostiene la vista agregada.
const FAMILIAS = [
  { barrio: "San Cayetano", n: 4 },
  { barrio: "Villa Nueva", n: 3 },
  { barrio: "Santa Lucía", n: 2 },
  { barrio: "Las Acacias", n: 2 },
  { barrio: "Barrio Dálmine", n: 2 },
  { barrio: "Lubo", n: 1 },
];

const OFERTAS = [
  { barrio: "San Cayetano", nombre: "Raúl", categorias: ["planta_alta", "manos"], detalle: null },
  { barrio: "San Cayetano", nombre: "Patricia", categorias: ["lugar", "manos"], detalle: "Tengo lugar para dos familias y un termo siempre listo." },
  { barrio: "Santa Lucía", nombre: "Vanesa", categorias: ["vehiculo", "lugar"], detalle: null },
  { barrio: "Villa Nueva", nombre: "Claudia", categorias: ["planta_alta", "lugar"], detalle: null },
  { barrio: "Villa Nueva", nombre: "Marisa", categorias: ["herramientas"], detalle: "Tengo una bomba sumergible y mangueras para prestar." },
  { barrio: "Lubo", nombre: "Sergio", categorias: ["vehiculo", "herramientas", "manos"], detalle: null },
  { barrio: "Las Acacias", nombre: "Julián", categorias: ["manos"], detalle: "Puedo ayudar a levantar cosas los fines de semana." },
  { barrio: "Barrio Dálmine", nombre: "Gustavo", categorias: ["herramientas"], detalle: null },
  { barrio: "Centro", nombre: "Noelia", categorias: [], detalle: "Soy enfermera. Puedo ayudar a armar el botiquín y ordenar los remedios." },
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
    const { lat, lng } = puntoEn(p.barrio, i);
    await query(
      `INSERT INTO pedidos (token_edicion, categoria, detalle, lat, lng, en_camino, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, now() - ($7 || ' minutes')::interval)`,
      [`ejemplo-p${i}`, p.categoria, p.detalle, lat, lng, p.en_camino, String(p.hace_min)],
    );
  }
  for (const [i, o] of OFERTAS.entries()) {
    // Medio giro de desfase para que las ofertas no caigan sobre los pedidos
    const { lat, lng } = puntoEn(o.barrio, i + 2, Math.PI);
    await query(
      `INSERT INTO ofertas (token_edicion, nombre, categorias, detalle, lat, lng)
       VALUES ($1, $2, $3::jsonb, $4, $5, $6)`,
      [`ejemplo-o${i}`, o.nombre, JSON.stringify(o.categorias), o.detalle, lat, lng],
    );
  }
  console.log(`Sembrados: ${PEDIDOS.length} pedidos y ${OFERTAS.length} ofertas de ejemplo.`);
  console.log(`Destino: ${process.env.DATABASE_URL ? "Postgres (producción)" : "PGlite local"}`);
}

process.exit(0);
