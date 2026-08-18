// Helpers de push del lado del navegador. Solo importar desde componentes cliente.

export type EstadoAvisos =
  | "activados" // ya suscripto
  | "disponible" // puede activarlos con un toque
  | "denegado" // bloqueó las notificaciones en el navegador
  | "instalar_iphone" // iPhone: primero hay que agregar Boya a la pantalla de inicio
  | "no_soporta"; // navegador sin push

function esIos(): boolean {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function esAppInstalada(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function soportaPush(): boolean {
  return (
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
  );
}

export async function registrarSW(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register("/sw.js");
  } catch {
    return null;
  }
}

export async function estadoAvisos(): Promise<EstadoAvisos> {
  if (!soportaPush()) {
    return esIos() && !esAppInstalada() ? "instalar_iphone" : "no_soporta";
  }
  if (Notification.permission === "denied") return "denegado";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "activados" : "disponible";
}

// La clave pública VAPID viene en base64url; el navegador la quiere como bytes
function claveABytes(base64url: string): Uint8Array {
  const relleno = "=".repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + relleno).replace(/-/g, "+").replace(/_/g, "/");
  const crudo = atob(base64);
  return Uint8Array.from(crudo, (c) => c.charCodeAt(0));
}

function posicionActual(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolver) => {
    if (!navigator.geolocation) return resolver(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolver({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolver(null),
      { timeout: 5000 },
    );
  });
}

// Pide permiso, se suscribe y registra la suscripción en el servidor.
// Devuelve el estado resultante.
export async function activarAvisos(): Promise<EstadoAvisos> {
  if (!soportaPush()) {
    return esIos() && !esAppInstalada() ? "instalar_iphone" : "no_soporta";
  }
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") return permiso === "denied" ? "denegado" : "disponible";

  const clave = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!clave) return "no_soporta";

  try {
    const reg = (await navigator.serviceWorker.getRegistration()) ?? (await registrarSW());
    if (!reg) return "no_soporta";
    await navigator.serviceWorker.ready;

    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: claveABytes(clave) as BufferSource,
      }));

    // La ubicación (aproximada, opcional) permite avisar "hay un pedido cerca tuyo"
    const pos = await posicionActual();
    const res = await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: sub.toJSON(), ...pos }),
    });
    return res.ok ? "activados" : "disponible";
  } catch {
    // Algunos navegadores aceptan el permiso pero no tienen servicio de push
    return "no_soporta";
  }
}

// Endpoint de la suscripción actual (para vincular un pedido con este teléfono)
export async function miEndpointPush(): Promise<string | null> {
  if (!soportaPush()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    return sub?.endpoint ?? null;
  } catch {
    return null;
  }
}
