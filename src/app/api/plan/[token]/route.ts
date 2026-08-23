import { NextResponse } from "next/server";
import { alertasVigentes } from "@/lib/cap";
import { asJson, query } from "@/lib/db";
import type { DatosFamilia, PlanGenerado } from "@/lib/types";

interface FilaFamilia {
  id: number;
  datos: DatosFamilia;
  plan: PlanGenerado;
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
  familia.plan = asJson<PlanGenerado>(familia.plan);
  const alertas = await alertasVigentes();

  return NextResponse.json({
    plan: familia.plan,
    barrio: familia.barrio,
    creado: familia.created_at,
    alerta: alertas[0] ?? null,
  });
}
