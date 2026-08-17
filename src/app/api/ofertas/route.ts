import { NextResponse } from "next/server";
import { CATEGORIAS_OFERTA } from "@/lib/config";
import { asJson, nuevoToken, query } from "@/lib/db";
import type { CategoriaOferta } from "@/lib/config";
import type { Oferta } from "@/lib/types";

// Puntos verdes: vecinos que pueden dar una mano
export async function GET() {
  const ofertas = await query<Oferta>(
    `SELECT id, nombre, categorias, lat, lng, created_at
     FROM ofertas WHERE activo = true ORDER BY created_at DESC`,
  );
  for (const o of ofertas) o.categorias = asJson<CategoriaOferta[]>(o.categorias);
  return NextResponse.json({ ofertas });
}

export async function POST(request: Request) {
  let body: {
    nombre?: string;
    categorias?: string[];
    lat?: number;
    lng?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const nombre = (body.nombre ?? "").trim().slice(0, 40);
  const categorias = (body.categorias ?? []).filter((c) =>
    CATEGORIAS_OFERTA.some((v) => v.id === c),
  );
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!nombre || categorias.length === 0 || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  }

  // Privacidad: la oferta se publica con ubicación redondeada a ~1 cuadra
  const latAprox = Math.round(lat * 1000) / 1000;
  const lngAprox = Math.round(lng * 1000) / 1000;

  const filas = await query<{ id: number }>(
    `INSERT INTO ofertas (token_edicion, nombre, categorias, lat, lng)
     VALUES ($1, $2, $3::jsonb, $4, $5) RETURNING id`,
    [nuevoToken(), nombre, JSON.stringify(categorias), latAprox, lngAprox],
  );
  return NextResponse.json({ id: filas[0].id });
}
