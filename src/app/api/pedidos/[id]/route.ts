import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { avisarEnCamino } from "@/lib/push";

// "Voy" (abierto a cualquiera) y "Ya me ayudaron" (solo quien creó el pedido)
export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const pedidoId = Number(id);
  if (!Number.isInteger(pedidoId)) {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  let body: { accion?: string; token_edicion?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  if (body.accion === "voy") {
    const filas = await query<{ en_camino: number; push_endpoint: string | null }>(
      `UPDATE pedidos SET en_camino = en_camino + 1
       WHERE id = $1 AND estado = 'activo' RETURNING en_camino, push_endpoint`,
      [pedidoId],
    );
    if (filas.length === 0) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }
    // Le avisamos al que apretó el botón que alguien va en camino
    try {
      await avisarEnCamino({
        id: pedidoId,
        en_camino: filas[0].en_camino,
        push_endpoint: filas[0].push_endpoint,
      });
    } catch (e) {
      console.error("Error avisando en camino:", e);
    }
    return NextResponse.json({ en_camino: filas[0].en_camino });
  }

  if (body.accion === "resuelto") {
    const filas = await query<{ id: number }>(
      `UPDATE pedidos SET estado = 'resuelto'
       WHERE id = $1 AND token_edicion = $2 RETURNING id`,
      [pedidoId, body.token_edicion ?? ""],
    );
    if (filas.length === 0) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
}
