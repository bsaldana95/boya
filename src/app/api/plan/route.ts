import { NextResponse } from "next/server";
import { generarPlan } from "@/lib/claude";
import { nuevoToken, query } from "@/lib/db";
import type { DatosFamilia } from "@/lib/types";

export const maxDuration = 120; // la generación del plan puede tardar

export async function POST(request: Request) {
  let body: DatosFamilia;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  if (!body.descripcion?.trim() || body.descripcion.length > 3000) {
    return NextResponse.json(
      { error: "Contanos un poco de tu familia para armar el plan" },
      { status: 400 },
    );
  }

  const datos: DatosFamilia = {
    descripcion: body.descripcion.trim(),
    barrio: body.barrio || "Campana",
    vivienda: body.vivienda || "planta_baja",
    vehiculo: Boolean(body.vehiculo),
    mascotas: Boolean(body.mascotas),
  };

  try {
    const plan = await generarPlan(datos);
    const token = nuevoToken();
    await query(
      `INSERT INTO familias (token, datos, plan, barrio) VALUES ($1, $2::jsonb, $3::jsonb, $4)`,
      [token, JSON.stringify(datos), JSON.stringify(plan), datos.barrio],
    );
    return NextResponse.json({ token });
  } catch (e) {
    console.error("Error generando plan:", e);
    return NextResponse.json(
      { error: "No pudimos armar el plan. Probá de nuevo en un ratito." },
      { status: 500 },
    );
  }
}
