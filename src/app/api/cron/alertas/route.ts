import { NextResponse } from "next/server";
import { alertasVigentes } from "@/lib/cap";
import { query } from "@/lib/db";
import { avisarAlerta } from "@/lib/push";

export const maxDuration = 60;

// Lo llama un workflow de GitHub Actions cada ~10 min: lee el feed CAP del SMN
// y manda push a los vecinos suscriptos cuando aparece una alerta nueva.
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const alertas = await alertasVigentes({ fresco: true });
  let enviados = 0;
  const nuevas: string[] = [];

  for (const alerta of alertas) {
    const ya = await query(
      "SELECT 1 FROM alertas_avisadas WHERE id_cap = $1",
      [alerta.id_cap],
    );
    if (ya.length > 0) continue;
    enviados += await avisarAlerta(alerta);
    await query(
      "INSERT INTO alertas_avisadas (id_cap) VALUES ($1) ON CONFLICT (id_cap) DO NOTHING",
      [alerta.id_cap],
    );
    nuevas.push(alerta.id_cap);
  }

  return NextResponse.json({ alertas: alertas.length, nuevas, enviados });
}
