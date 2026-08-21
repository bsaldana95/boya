// Capa de datos única: Postgres real en producción (DATABASE_URL / POSTGRES_URL,
// p. ej. Neon vía Vercel) y PGlite (Postgres embebido, archivo local) en desarrollo.
// Misma sintaxis SQL en ambos.

import type { PGlite } from "@electric-sql/pglite";
import type { Sql } from "postgres";

type Rows = Record<string, unknown>[];

interface Driver {
  query(text: string, params?: unknown[]): Promise<Rows>;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS familias (
  id SERIAL PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  datos JSONB NOT NULL,
  plan JSONB NOT NULL,
  barrio TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pedidos (
  id SERIAL PRIMARY KEY,
  token_edicion TEXT NOT NULL,
  categoria TEXT NOT NULL,
  detalle TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  estado TEXT NOT NULL DEFAULT 'activo',
  en_camino INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ofertas (
  id SERIAL PRIMARY KEY,
  token_edicion TEXT NOT NULL,
  nombre TEXT NOT NULL,
  categorias JSONB NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS alertas_cache (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS suscripciones (
  id SERIAL PRIMARY KEY,
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  avisar_alertas BOOLEAN NOT NULL DEFAULT true,
  avisar_red BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS alertas_avisadas (
  id_cap TEXT PRIMARY KEY,
  avisada_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS push_endpoint TEXT;
ALTER TABLE ofertas ADD COLUMN IF NOT EXISTS detalle TEXT;
`;

// Singleton que sobrevive el hot-reload de next dev
const g = globalThis as unknown as {
  __boyaDriver?: Promise<Driver>;
};

async function crearDriver(): Promise<Driver> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  let driver: Driver;

  if (url) {
    const { default: postgres } = await import("postgres");
    const sql: Sql = postgres(url, { max: 1, ssl: "require" });
    driver = {
      async query(text, params = []) {
        return (await sql.unsafe(text, params as never[])) as unknown as Rows;
      },
    };
  } else {
    // Desarrollo local sin credenciales: Postgres embebido en .pglite/
    const { PGlite: PG } = await import("@electric-sql/pglite");
    const pg: PGlite = new PG(".pglite");
    driver = {
      async query(text, params = []) {
        const res = await pg.query(text, params as unknown[]);
        return res.rows as Rows;
      },
    };
  }

  for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) {
    await driver.query(stmt);
  }
  return driver;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
): Promise<T[]> {
  if (!g.__boyaDriver) g.__boyaDriver = crearDriver();
  let driver: Driver;
  try {
    driver = await g.__boyaDriver;
  } catch (e) {
    // Si la conexión falló al arrancar (Neon frío, red), no dejamos el singleton
    // envenenado: se descarta para que el próximo pedido vuelva a intentar.
    g.__boyaDriver = undefined;
    throw e;
  }
  return (await driver.query(text, params)) as T[];
}

export function nuevoToken(): string {
  return crypto.randomUUID().replaceAll("-", "");
}

// Los drivers difieren en cómo devuelven JSONB (PGlite: objeto; postgres.js puede
// devolver string si el valor quedó doble-encodeado). Esto normaliza cualquier caso.
export function asJson<T>(valor: unknown): T {
  if (typeof valor === "string") return JSON.parse(valor) as T;
  return valor as T;
}
