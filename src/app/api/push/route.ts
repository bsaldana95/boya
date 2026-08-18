import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { pushDisponible } from "@/lib/push";

// Alta (o actualización) de una suscripción push del navegador
export async function POST(request: Request) {
  if (!pushDisponible()) {
    return NextResponse.json({ error: "Push no configurado" }, { status: 503 });
  }
  let body: {
    subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    lat?: number;
    lng?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const endpoint = body.subscription?.endpoint;
  const p256dh = body.subscription?.keys?.p256dh;
  const auth = body.subscription?.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  }

  // Privacidad: la ubicación se guarda redondeada a ~1 cuadra, y es opcional
  const lat = Number.isFinite(Number(body.lat)) ? Math.round(Number(body.lat) * 1000) / 1000 : null;
  const lng = Number.isFinite(Number(body.lng)) ? Math.round(Number(body.lng) * 1000) / 1000 : null;

  await query(
    `INSERT INTO suscripciones (endpoint, p256dh, auth, lat, lng)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (endpoint) DO UPDATE SET
       p256dh = $2, auth = $3,
       lat = COALESCE($4, suscripciones.lat),
       lng = COALESCE($5, suscripciones.lng)`,
    [endpoint, p256dh, auth, lat, lng],
  );
  return NextResponse.json({ ok: true });
}

// Baja de una suscripción
export async function DELETE(request: Request) {
  let body: { endpoint?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }
  if (!body.endpoint) {
    return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  }
  await query("DELETE FROM suscripciones WHERE endpoint = $1", [body.endpoint]);
  return NextResponse.json({ ok: true });
}
