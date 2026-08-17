# Boya

**El barrio preparado para El Niño.** Red vecinal de prevención de inundaciones — piloto en
Campana, provincia de Buenos Aires.

Tres cosas, bien simples:

1. **Tu plan** — contás cómo es tu familia (escribiendo o hablando) y la IA arma su plan de
   emergencia personalizado en menos de un minuto: qué preparar hoy, qué hacer cuando hay alerta,
   durante y después. Imprimible y compartible.
2. **El botón** — si necesitás ayuda, un toque pone tu punto rojo en el mapa del barrio. Los
   vecinos lo ven, tocan «Voy» y vos sabés que alguien está en camino. Sin registro, sin datos.
3. **Las alertas** — Boya lee las alertas oficiales del Servicio Meteorológico Nacional en vivo y
   las convierte en instrucciones concretas para TU familia.

## Correr en local

```bash
npm install
cp .env.example .env.local   # completar ANTHROPIC_API_KEY
npm run dev
```

Sin `DATABASE_URL` usa PGlite (Postgres embebido) — no hace falta instalar nada. En producción,
apuntar `DATABASE_URL` a un Postgres (Neon/Vercel) y listo: el schema se crea solo.

## Variables de entorno

| Variable | Qué es |
|---|---|
| `ANTHROPIC_API_KEY` | Key de la API de Claude (solo server) |
| `DATABASE_URL` | Postgres de producción (opcional en dev) |
| `BOYA_MODEL` | Modelo para los planes (default `claude-opus-5`) |
| `BOYA_MODEL_MODERACION` | Modelo para moderar textos (default: el mismo) |
| `BOYA_DEMO_ALERTA` | `1` = usar alerta real archivada (rotulada) para demos |

## Stack

Next.js + TypeScript + Tailwind · Leaflet + OpenStreetMap · Postgres (PGlite en dev) ·
Claude API con structured outputs · feed CAP del SMN.
