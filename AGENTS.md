<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Boya — guía para agentes

Boya es una red vecinal de prevención de inundaciones (piloto: Campana, PBA, ante El Niño 2026).
Tres piezas: **plan familiar de emergencia generado por IA**, **botón de pánico → punto rojo en el
mapa del barrio** y **alertas reales del SMN** traducidas a instrucciones personalizadas.

## Arquitectura

- **Next.js (App Router) + TypeScript + Tailwind v4**, mobile-first. Mapa: Leaflet + OpenStreetMap.
- **Datos**: Postgres. En desarrollo local, sin `DATABASE_URL`, se usa PGlite (Postgres embebido,
  carpeta `.pglite/`). Mismo SQL en ambos. Capa única en `src/lib/db.ts` (el schema se crea solo).
- **IA**: Claude API (`@anthropic-ai/sdk`), SOLO server-side, en `src/lib/claude.ts`. Usa
  structured outputs (`messages.parse` + Zod) — nunca parsear JSON a mano.
- **Alertas**: feed CAP oficial del SMN (`ssl.smn.gob.ar/CAP/AR.php`) parseado en `src/lib/cap.ts`,
  cacheado 15 min en DB, filtrado por partidos de la zona (`MUNICIPIO.zonasAlertaSMN`).
- **Config del piloto** (barrios, teléfonos, categorías, centro del mapa): `src/lib/config.ts` —
  para llevar Boya a otra ciudad se edita solo ese archivo.
- **PWA + push**: `public/sw.js` (offline del plan + notificaciones), `src/app/manifest.ts`,
  íconos en `public/iconos/` (se regeneran con `node scripts/generar-iconos.mjs`). Push server-side
  en `src/lib/push.ts` (web-push + VAPID); cliente en `src/lib/push-cliente.ts`. Tres avisos:
  alerta SMN nueva (cron `/api/cron/alertas`, disparado por GitHub Actions cada 10 min con
  `CRON_SECRET` — el cron de Vercel Hobby es solo diario), pedido de pánico cerca (~1,5 km) a
  quienes ofrecen ayuda, y «vecino en camino» al que pidió.
- **Radar de lluvia**: capa RainViewer (gratis, agrega radares del SINARAME) en `MapaBarrio`,
  toggle en la home. Resolución nativa zoom 7: se ve la mancha, no la cuadra — es esperado.

## Reglas del proyecto

1. **Copy en rioplatense con voseo** ("armá", "contanos"). Ojo con las tildes: voseo + clítico va
   sin tilde ("armalo", "contalo"); imperativo solo, con tilde ("armá", "contá").
2. **UX para barrios vulnerables**: botones grandes, frases cortas, cero jerga, cero registro.
   Cada pantalla se entiende sin explicación.
3. **Privacidad**: los datos sensibles del plan viven solo tras el token privado. Las ofertas se
   publican con ubicación redondeada a ~1 cuadra (3 decimales). Los pedidos de pánico usan
   ubicación exacta por diseño (quien aprieta el botón quiere ser encontrado).
4. **La API key de Anthropic jamás llega al cliente.** Env vars: ver `.env.example`.
5. **Sin marca de agencia ni "tells" de IA** (emojis decorativos, etc.): el producto compite en
   evaluación a ciegas.
6. `BOYA_DEMO_ALERTA=1` fuerza una alerta real archivada (rotulada como demo) para grabar video
   cuando no hay alerta vigente en la zona.

## Verificación

- `npm run build` tiene que pasar sin errores.
- Smoke test: `npm run start` + probar `/api/alertas`, POST `/api/plan`, el circuito
  pedido → voy → resuelto y `/api/comunidad?csv=1`.
- QA visual con Playwright (mobile 390×844): 0 errores de consola es obligatorio.
