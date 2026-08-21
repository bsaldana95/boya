// Service worker de Boya: notificaciones push + tu plan disponible sin señal.
const CACHE = "boya-v2";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const claves = await caches.keys();
      await Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

// ── Offline ────────────────────────────────────────────────────────────────
// Durante una tormenta la señal se cae: el plan y la app tienen que abrir igual.
// Estrategia: red primero y cache de respaldo para páginas y datos del plan;
// cache primero para assets estáticos con hash.

const CACHEABLE = [
  /^\/$/,
  /^\/mapa$/,
  /^\/plan\//,
  /^\/comunidad$/,
  /^\/telefonos$/,
  /^\/api\/plan\//,
  /^\/api\/alertas$/,
  /^\/api\/pedidos$/,
  /^\/api\/ofertas$/,
  /^\/api\/comunidad$/,
];

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // tiles de OSM y demás: no tocamos

  // Assets estáticos con hash: cache primero (no cambian nunca)
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/iconos/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copia = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copia));
            return res;
          }),
      ),
    );
    return;
  }

  // Páginas y datos del plan: red primero, respaldo en cache si no hay señal
  if (CACHEABLE.some((re) => re.test(url.pathname))) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copia = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copia));
          }
          return res;
        })
        .catch(async () => {
          const hit = await caches.match(req);
          if (hit) return hit;
          return new Response(
            JSON.stringify({ error: "Sin conexión" }),
            { status: 503, headers: { "Content-Type": "application/json" } },
          );
        }),
    );
  }
});

// ── Push ───────────────────────────────────────────────────────────────────

self.addEventListener("push", (event) => {
  let datos = { titulo: "Boya", cuerpo: "Hay novedades en tu barrio.", url: "/", tag: undefined };
  try {
    datos = { ...datos, ...event.data.json() };
  } catch {}
  event.waitUntil(
    self.registration.showNotification(datos.titulo, {
      body: datos.cuerpo,
      icon: "/iconos/icono-192.png",
      badge: "/iconos/insignia-96.png",
      tag: datos.tag,
      vibrate: [300, 100, 300, 100, 300],
      data: { url: datos.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = event.notification.data?.url || "/";
  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const v of ventanas) {
        if ("focus" in v) {
          await v.focus();
          if ("navigate" in v && new URL(v.url).pathname !== destino) v.navigate(destino);
          return;
        }
      }
      await self.clients.openWindow(destino);
    })(),
  );
});
