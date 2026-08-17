import { NextResponse } from "next/server";
import { alertasVigentes } from "@/lib/cap";

export const maxDuration = 30;

export async function GET() {
  const alertas = await alertasVigentes();
  return NextResponse.json({ alertas });
}
