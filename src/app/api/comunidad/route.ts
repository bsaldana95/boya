import { NextResponse } from "next/server";
import { HORAS_EXPIRACION_PEDIDO, PESO_CATEGORIA } from "@/lib/config";
import { query } from "@/lib/db";
import type { CategoriaPedido } from "@/lib/config";

// El censo de la app: cuántas familias tienen plan, cuántos vecinos ofrecen
// ayuda, y los pedidos activos priorizados por vulnerabilidad (+ export CSV).
export async function GET(request: Request) {
  const url = new URL(request.url);

  const [familias, pedidosActivos, pedidosResueltos, ofertas] = await Promise.all([
    query<{ n: number; barrio: string }>(
      "SELECT COUNT(*)::int AS n, barrio FROM familias GROUP BY barrio ORDER BY n DESC",
    ),
    query<{
      id: number;
      categoria: CategoriaPedido;
      detalle: string | null;
      lat: number;
      lng: number;
      en_camino: number;
      created_at: string;
    }>(
      `SELECT id, categoria, detalle, lat, lng, en_camino, created_at FROM pedidos
       WHERE estado = 'activo' AND created_at > now() - interval '${HORAS_EXPIRACION_PEDIDO} hours'`,
    ),
    query<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM pedidos WHERE estado = 'resuelto'",
    ),
    query<{ n: number }>("SELECT COUNT(*)::int AS n FROM ofertas WHERE activo = true"),
  ]);

  // Prioridad: vulnerabilidad de la categoría primero, antigüedad después
  const priorizados = pedidosActivos
    .map((p) => ({
      ...p,
      prioridad:
        (PESO_CATEGORIA[p.categoria] ?? 1) * 1000 -
        (Date.now() - new Date(p.created_at).getTime()) / 3600000,
    }))
    .sort((a, b) => b.prioridad - a.prioridad);

  if (url.searchParams.get("csv") === "1") {
    const filas = [
      "id,categoria,detalle,lat,lng,vecinos_en_camino,creado",
      ...priorizados.map((p) =>
        [
          p.id,
          p.categoria,
          JSON.stringify(p.detalle ?? ""),
          p.lat,
          p.lng,
          p.en_camino,
          p.created_at,
        ].join(","),
      ),
    ].join("\n");
    return new NextResponse(filas, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=boya-pedidos-activos.csv",
      },
    });
  }

  return NextResponse.json({
    familias_con_plan: familias.reduce((acc, f) => acc + f.n, 0),
    familias_por_barrio: familias,
    pedidos_activos: priorizados,
    pedidos_resueltos: pedidosResueltos[0]?.n ?? 0,
    vecinos_que_ayudan: ofertas[0]?.n ?? 0,
  });
}
