import { NextResponse } from "next/server";
import { alertasVigentes } from "@/lib/cap";
import { instruccionesAlerta } from "@/lib/claude";
import { asJson, query } from "@/lib/db";
import type { DatosFamilia, PlanGenerado } from "@/lib/types";

export const maxDuration = 60;

interface PlanConAlerta extends PlanGenerado {
  modo_alerta?: { id_cap: string; instrucciones: string[] };
}

interface FilaFamilia {
  id: number;
  datos: DatosFamilia;
  plan: PlanConAlerta;
  barrio: string;
  created_at: string;
}

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ token: string }> },
) {
  const { token } = await ctx.params;
  const filas = await query<FilaFamilia>(
    "SELECT id, datos, plan, barrio, created_at FROM familias WHERE token = $1",
    [token],
  );
  if (filas.length === 0) {
    return NextResponse.json({ error: "Plan no encontrado" }, { status: 404 });
  }

  const familia = filas[0];
  familia.datos = asJson<DatosFamilia>(familia.datos);
  familia.plan = asJson<PlanConAlerta>(familia.plan);
  const alertas = await alertasVigentes();
  const alerta = alertas[0] ?? null;

  // Modo alerta: instrucciones personalizadas, generadas una vez por alerta y cacheadas en el plan
  if (alerta && familia.plan.modo_alerta?.id_cap !== alerta.id_cap) {
    try {
      const instrucciones = await instruccionesAlerta(
        familia.datos,
        familia.plan,
        alerta,
      );
      familia.plan.modo_alerta = { id_cap: alerta.id_cap, instrucciones };
      await query("UPDATE familias SET plan = $1::jsonb WHERE id = $2", [
        JSON.stringify(familia.plan),
        familia.id,
      ]);
    } catch (e) {
      console.error("Error en modo alerta:", e);
    }
  }

  return NextResponse.json({
    plan: familia.plan,
    barrio: familia.barrio,
    creado: familia.created_at,
    alerta,
  });
}
