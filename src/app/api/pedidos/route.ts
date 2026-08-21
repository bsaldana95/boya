import { NextResponse } from "next/server";
import { moderarTexto } from "@/lib/claude";
import { CATEGORIAS_PEDIDO, HORAS_EXPIRACION_PEDIDO } from "@/lib/config";
import { nuevoToken, query } from "@/lib/db";
import { avisarPedidoCercano } from "@/lib/push";
import type { Pedido } from "@/lib/types";

export const maxDuration = 30;

// Puntos rojos activos (los expirados quedan fuera solos)
export async function GET() {
  const pedidos = await query<Pedido>(
    `SELECT id, categoria, detalle, lat, lng, estado, en_camino, created_at
     FROM pedidos
     WHERE estado = 'activo'
       AND created_at > now() - interval '${HORAS_EXPIRACION_PEDIDO} hours'
     ORDER BY created_at DESC`,
  );
  return NextResponse.json({ pedidos });
}

// Pedir ayuda para prepararse: un toque → punto en el mapa del barrio
export async function POST(request: Request) {
  let body: {
    categoria?: string;
    detalle?: string;
    lat?: number;
    lng?: number;
    push_endpoint?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const categoriaValida = CATEGORIAS_PEDIDO.some((c) => c.id === body.categoria);
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!categoriaValida || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  }

  // El detalle es opcional; si la moderación no lo aprueba, el pedido sale igual pero sin texto
  let detalle: string | null = null;
  if (body.detalle?.trim()) {
    const texto = body.detalle.trim().slice(0, 280);
    detalle = (await moderarTexto(texto)) ? texto : null;
  }

  // Si el dispositivo tiene push activado, guardamos su endpoint para poder
  // avisarle cuando un vecino toque «Voy»
  const pushEndpoint = typeof body.push_endpoint === "string" ? body.push_endpoint : null;

  const tokenEdicion = nuevoToken();
  const filas = await query<{ id: number }>(
    `INSERT INTO pedidos (token_edicion, categoria, detalle, lat, lng, push_endpoint)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [tokenEdicion, body.categoria, detalle, lat, lng, pushEndpoint],
  );

  // Avisamos a los vecinos cercanos que ofrecieron ayuda (sin bloquear la respuesta si falla)
  const etiqueta =
    CATEGORIAS_PEDIDO.find((c) => c.id === body.categoria)?.etiqueta ?? "Necesita ayuda";
  try {
    await avisarPedidoCercano({
      id: filas[0].id,
      lat,
      lng,
      etiqueta,
      push_endpoint: pushEndpoint,
    });
  } catch (e) {
    console.error("Error avisando a la red:", e);
  }

  return NextResponse.json({ id: filas[0].id, token_edicion: tokenEdicion });
}
