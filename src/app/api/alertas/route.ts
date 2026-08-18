import { NextResponse } from "next/server";
import { alertasVigentes } from "@/lib/cap";

export const maxDuration = 30;

export async function GET() {
  const alertas = await alertasVigentes();
  // `chequeado` alimenta el estado "sin alertas · HH:mm" de la home
  return NextResponse.json({ alertas, chequeado: new Date().toISOString() });
}
