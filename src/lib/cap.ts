// Alertas del SMN vía su feed CAP oficial (Common Alerting Protocol, estándar WMO).
// Feed: https://ssl.smn.gob.ar/CAP/AR.php → links a XMLs por alerta, con áreas afectadas.

import { MUNICIPIO } from "./config";
import { asJson, query } from "./db";
import type { AlertaSMN } from "./types";

const FEED_URL = "https://ssl.smn.gob.ar/CAP/AR.php";
const CACHE_MINUTOS = 15;
const MAX_XMLS = 25;
const UA = { "User-Agent": "Mozilla/5.0 (compatible; Boya/1.0)" };

// Alerta real del SMN (17-ago-2026) para demos cuando no hay alerta vigente en la zona
const ALERTA_DEMO: AlertaSMN = {
  id_cap: "demo-tormentas",
  titulo: "Tormentas fuertes con lluvias intensas",
  severidad: "Severe",
  urgencia: "Expected",
  descripcion:
    "El área será afectada por lluvias y tormentas intermitentes de variada intensidad, algunas fuertes, con abundantes precipitaciones en cortos períodos, ráfagas intensas, granizo localizado y actividad eléctrica frecuente.",
  instruccion:
    "Evitá actividades al aire libre. No saques la basura. Alejate de zonas costeras y anegadas.",
  zonas: ["Campana", "Zárate", "Escobar"],
  vigencia_hasta: null,
  es_demo: true,
};

function textoDe(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : "";
}

async function leerFeed(): Promise<AlertaSMN[]> {
  const res = await fetch(FEED_URL, { headers: UA, cache: "no-store" });
  if (!res.ok) throw new Error(`Feed CAP: HTTP ${res.status}`);
  const html = await res.text();

  const links = [...html.matchAll(/href="(https:\/\/ssl\.smn\.gob\.ar\/feeds\/CAP\/[^"]+\.xml)"/g)]
    .map((m) => m[1])
    .slice(0, MAX_XMLS);

  const alertas: AlertaSMN[] = [];
  const resultados = await Promise.allSettled(
    links.map(async (url) => {
      const r = await fetch(url, { headers: UA, cache: "no-store" });
      if (!r.ok) return null;
      return { url, xml: await r.text() };
    }),
  );

  for (const resultado of resultados) {
    if (resultado.status !== "fulfilled" || !resultado.value) continue;
    const { url, xml } = resultado.value;

    // Un CAP puede tener varios <info>; nos alcanza el primero en español
    const areas = [...xml.matchAll(/<areaDesc>([\s\S]*?)<\/areaDesc>/g)].map((m) =>
      m[1].trim(),
    );
    const zonasTexto = areas.join(" | ");
    const afectaZona = MUNICIPIO.zonasAlertaSMN.some((z) =>
      zonasTexto.toLowerCase().includes(z.toLowerCase()),
    );
    if (!afectaZona) continue;

    alertas.push({
      id_cap: textoDe(xml, "identifier") || url,
      titulo: textoDe(xml, "event") || textoDe(xml, "headline") || "Alerta meteorológica",
      severidad: textoDe(xml, "severity"),
      urgencia: textoDe(xml, "urgency"),
      descripcion: textoDe(xml, "description"),
      instruccion: textoDe(xml, "instruction"),
      zonas: areas,
      vigencia_hasta: textoDe(xml, "expires") || null,
    });
  }

  // Dedup por identifier (una alerta puede aparecer en varios XML de zona)
  const vistos = new Set<string>();
  return alertas.filter((a) => {
    if (vistos.has(a.id_cap)) return false;
    vistos.add(a.id_cap);
    return true;
  });
}

// `fresco: true` (lo usa el cron de avisos) saltea el cache y lee el feed sí o sí
export async function alertasVigentes(opts?: { fresco?: boolean }): Promise<AlertaSMN[]> {
  if (process.env.BOYA_DEMO_ALERTA === "1") return [ALERTA_DEMO];

  // Cache en DB para no pegarle al SMN en cada request
  const cache = await query<{ payload: AlertaSMN[]; fetched_at: string }>(
    "SELECT payload, fetched_at FROM alertas_cache WHERE id = 1",
  );
  if (cache.length > 0) {
    cache[0].payload = asJson<AlertaSMN[]>(cache[0].payload);
    const edadMin = (Date.now() - new Date(cache[0].fetched_at).getTime()) / 60000;
    if (!opts?.fresco && edadMin < CACHE_MINUTOS) return cache[0].payload;
  }

  try {
    const alertas = await leerFeed();
    await query(
      `INSERT INTO alertas_cache (id, payload, fetched_at) VALUES (1, $1::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET payload = $1::jsonb, fetched_at = now()`,
      [JSON.stringify(alertas)],
    );
    return alertas;
  } catch {
    // Si el SMN no responde, servimos el último cache aunque esté viejo
    return cache.length > 0 ? cache[0].payload : [];
  }
}
