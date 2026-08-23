// Notificaciones push (Web Push + VAPID), sin proveedores externos.
// La clave privada VAPID vive solo en el servidor.

import webpush from "web-push";
import { query } from "./db";
import type { AlertaSMN, Pedido } from "./types";

export interface Suscripcion {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  lat: number | null;
  lng: number | null;
  avisar_alertas: boolean;
  avisar_red: boolean;
}

// Radio del "barrio" para avisos de la red: ~1,5 km alrededor del pedido
const RADIO_RED_KM = 1.5;

let configurado = false;

export function pushDisponible(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY,
  );
}

function configurar(): boolean {
  if (!pushDisponible()) return false;
  if (!configurado) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "https://boya-campana.vercel.app",
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string,
      process.env.VAPID_PRIVATE_KEY as string,
    );
    configurado = true;
  }
  return true;
}

interface Payload {
  titulo: string;
  cuerpo: string;
  url: string;
  tag?: string;
}

// Envía a una suscripción; si el navegador la dio de baja (404/410), la borra.
async function enviarA(sub: Suscripcion, payload: Payload): Promise<boolean> {
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 6 },
    );
    return true;
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) {
      await query("DELETE FROM suscripciones WHERE id = $1", [sub.id]);
    }
    return false;
  }
}

async function enviarATodos(subs: Suscripcion[], payload: Payload): Promise<number> {
  const resultados = await Promise.allSettled(subs.map((s) => enviarA(s, payload)));
  return resultados.filter((r) => r.status === "fulfilled" && r.value).length;
}

// ── Avisos ────────────────────────────────────────────────────────────────

// Alerta nueva del SMN → a todos los que activaron avisos de alertas
export async function avisarAlerta(alerta: AlertaSMN): Promise<number> {
  if (!configurar()) return 0;
  const subs = await query<Suscripcion>(
    "SELECT * FROM suscripciones WHERE avisar_alertas = true",
  );
  return enviarATodos(subs, {
    titulo: `Alerta del SMN: ${alerta.titulo}`,
    cuerpo: "Hay alerta para tu zona. Abrí Boya y mirá tu plan.",
    url: "/",
    tag: `alerta-${alerta.id_cap}`,
  });
}

// Alguien pidió una mano → a los vecinos cercanos que ofrecieron ayudar
export async function avisarPedidoCercano(pedido: {
  id: number;
  lat: number;
  lng: number;
  etiqueta: string;
  push_endpoint?: string | null;
}): Promise<number> {
  if (!configurar()) return 0;
  const subs = await query<Suscripcion>(
    "SELECT * FROM suscripciones WHERE avisar_red = true AND lat IS NOT NULL",
  );
  const cerca = subs.filter((s) => {
    if (s.endpoint === pedido.push_endpoint) return false; // no avisarse a uno mismo
    const dLat = ((s.lat as number) - pedido.lat) * 111;
    const dLng = ((s.lng as number) - pedido.lng) * 92; // ~cos(-34°) * 111
    return Math.sqrt(dLat * dLat + dLng * dLng) <= RADIO_RED_KM;
  });
  return enviarATodos(cerca, {
    titulo: "Un vecino cerca tuyo necesita una mano",
    cuerpo: `${pedido.etiqueta}. Abrí el mapa y avisá si podés ayudar.`,
    url: "/mapa",
    tag: `pedido-${pedido.id}`,
  });
}

// Un vecino tocó «Voy» → al que apretó el botón
export async function avisarEnCamino(pedido: Pick<Pedido, "id" | "en_camino"> & {
  push_endpoint: string | null;
}): Promise<number> {
  if (!configurar() || !pedido.push_endpoint) return 0;
  const subs = await query<Suscripcion>(
    "SELECT * FROM suscripciones WHERE endpoint = $1",
    [pedido.push_endpoint],
  );
  if (subs.length === 0) return 0;
  const cuantos = pedido.en_camino;
  return enviarATodos(subs, {
    titulo: cuantos === 1 ? "Un vecino te va a dar una mano" : `${cuantos} vecinos te van a dar una mano`,
    cuerpo: "Vieron tu pedido en el mapa y avisaron que van.",
    url: "/mapa",
    tag: `encamino-${pedido.id}`,
  });
}
