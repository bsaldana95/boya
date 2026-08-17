"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Marca } from "@/components/Logo";
import { CATEGORIAS_OFERTA, CATEGORIAS_PEDIDO } from "@/lib/config";
import type { CategoriaPedido } from "@/lib/config";
import type { AlertaSMN, Oferta, Pedido } from "@/lib/types";

const MapaBarrio = dynamic(() => import("@/components/MapaBarrio"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-agua-claro">
      <p className="text-agua font-bold text-lg">Cargando el mapa del barrio…</p>
    </div>
  ),
});

type Flujo =
  | { tipo: "nada" }
  | { tipo: "panico_categoria" }
  | { tipo: "panico_ubicacion"; categoria: CategoriaPedido }
  | { tipo: "panico_confirmar"; categoria: CategoriaPedido; lat: number; lng: number }
  | { tipo: "panico_listo" }
  | { tipo: "ofrecer" }
  | { tipo: "ofrecer_ubicacion"; nombre: string; categorias: string[] }
  | { tipo: "ofrecer_listo" };

export default function Home() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [alerta, setAlerta] = useState<AlertaSMN | null>(null);
  const [flujo, setFlujo] = useState<Flujo>({ tipo: "nada" });
  const [detalle, setDetalle] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [miPedido, setMiPedido] = useState<{ id: number; token: string } | null>(null);
  const [voyIds, setVoyIds] = useState<number[]>([]);
  const [tengoPlan, setTengoPlan] = useState<string | null>(null);
  const [posElegida, setPosElegida] = useState<{ lat: number; lng: number } | null>(null);
  const [nombreOferta, setNombreOferta] = useState("");
  const [catsOferta, setCatsOferta] = useState<string[]>([]);

  const cargar = useCallback(async () => {
    try {
      const [rp, ro, ra] = await Promise.all([
        fetch("/api/pedidos").then((r) => r.json()),
        fetch("/api/ofertas").then((r) => r.json()),
        fetch("/api/alertas").then((r) => r.json()),
      ]);
      setPedidos(rp.pedidos ?? []);
      setOfertas(ro.ofertas ?? []);
      setAlerta(ra.alertas?.[0] ?? null);
    } catch {}
  }, []);

  useEffect(() => {
    cargar();
    const timer = setInterval(cargar, 30000);
    try {
      const guardado = localStorage.getItem("boya_mi_pedido");
      if (guardado) setMiPedido(JSON.parse(guardado));
      setVoyIds(JSON.parse(localStorage.getItem("boya_voy") ?? "[]"));
      setTengoPlan(localStorage.getItem("boya_plan_token"));
      if (new URLSearchParams(window.location.search).get("ofrecer") === "1") {
        setFlujo({ tipo: "ofrecer" });
      }
    } catch {}
    return () => clearInterval(timer);
  }, [cargar]);

  // ── Botón de pánico ──────────────────────────────────────────────────────

  function elegirCategoria(categoria: CategoriaPedido) {
    if (!navigator.geolocation) {
      setFlujo({ tipo: "panico_ubicacion", categoria });
      return;
    }
    setFlujo({ tipo: "panico_ubicacion", categoria });
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setFlujo({
          tipo: "panico_confirmar",
          categoria,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }),
      () => {}, // sin permiso: queda el modo "tocá el mapa"
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  async function confirmarPedido(categoria: CategoriaPedido, lat: number, lng: number) {
    setEnviando(true);
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoria, lat, lng, detalle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error();
      const mio = { id: data.id, token: data.token_edicion };
      setMiPedido(mio);
      localStorage.setItem("boya_mi_pedido", JSON.stringify(mio));
      setDetalle("");
      setPosElegida(null);
      setFlujo({ tipo: "panico_listo" });
      cargar();
    } catch {
      alert("No pudimos publicar tu pedido. Probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  async function marcarVoy(id: number) {
    setVoyIds((prev) => {
      const sig = [...prev, id];
      localStorage.setItem("boya_voy", JSON.stringify(sig));
      return sig;
    });
    await fetch(`/api/pedidos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: "voy" }),
    });
    cargar();
  }

  async function marcarResuelto() {
    if (!miPedido) return;
    await fetch(`/api/pedidos/${miPedido.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: "resuelto", token_edicion: miPedido.token }),
    });
    localStorage.removeItem("boya_mi_pedido");
    setMiPedido(null);
    cargar();
  }

  // ── Ofrecer ayuda ────────────────────────────────────────────────────────

  function continuarOferta() {
    if (!nombreOferta.trim() || catsOferta.length === 0) return;
    const datos = { nombre: nombreOferta.trim(), categorias: catsOferta };
    setFlujo({ tipo: "ofrecer_ubicacion", ...datos });
    navigator.geolocation?.getCurrentPosition(
      (pos) => enviarOferta(datos, pos.coords.latitude, pos.coords.longitude),
      () => {},
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  async function enviarOferta(
    datos: { nombre: string; categorias: string[] },
    lat: number,
    lng: number,
  ) {
    setEnviando(true);
    try {
      const res = await fetch("/api/ofertas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...datos, lat, lng }),
      });
      if (!res.ok) throw new Error();
      setPosElegida(null);
      setFlujo({ tipo: "ofrecer_listo" });
      cargar();
    } catch {
      alert("No pudimos sumarte. Probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  const eligiendoEnMapa =
    flujo.tipo === "panico_ubicacion" || flujo.tipo === "ofrecer_ubicacion";

  function onPickMapa(lat: number, lng: number) {
    setPosElegida({ lat, lng });
    if (flujo.tipo === "panico_ubicacion") {
      setFlujo({ tipo: "panico_confirmar", categoria: flujo.categoria, lat, lng });
    } else if (flujo.tipo === "ofrecer_ubicacion") {
      enviarOferta({ nombre: flujo.nombre, categorias: flujo.categorias }, lat, lng);
    }
  }

  return (
    <main className="fixed inset-0 flex flex-col">
      {/* Header flotante */}
      <header className="z-[1000] bg-white/95 backdrop-blur border-b border-agua-claro px-4 py-2.5 flex items-center justify-between">
        <Marca size={30} />
        <div className="flex items-center gap-2">
          <Link
            href="/comunidad"
            className="font-bold text-gris px-2 py-1.5 text-sm"
          >
            Comunidad
          </Link>
          {tengoPlan ? (
            <Link
              href={`/plan/${tengoPlan}`}
              className="rounded-xl bg-agua text-white font-extrabold px-3.5 py-2 text-sm"
            >
              Mi plan
            </Link>
          ) : (
            <Link
              href="/plan/nuevo"
              className="rounded-xl bg-naranja text-white font-extrabold px-3.5 py-2 text-sm"
            >
              Armá tu plan
            </Link>
          )}
        </div>
      </header>

      {/* Banner de alerta SMN */}
      {alerta && (
        <div className="z-[999] bg-profundo text-white px-4 py-2.5 flex items-center gap-3">
          <span className="text-naranja font-black text-lg" aria-hidden="true">⚠</span>
          <p className="text-sm leading-tight">
            <span className="font-black uppercase">{alerta.titulo}</span>
            {alerta.es_demo && <span className="text-agua-claro"> · demo con alerta real archivada</span>}
            <span className="text-agua-claro"> — Alerta del SMN para la zona.</span>{" "}
            {tengoPlan && (
              <Link href={`/plan/${tengoPlan}`} className="underline font-bold text-naranja">
                Ver qué hacer →
              </Link>
            )}
          </p>
        </div>
      )}

      {/* Mapa */}
      <div className="relative flex-1">
        <MapaBarrio
          pedidos={pedidos}
          ofertas={ofertas}
          miPedidoId={miPedido?.id ?? null}
          voyIds={voyIds}
          onVoy={marcarVoy}
          onResuelto={marcarResuelto}
          eligiendo={eligiendoEnMapa}
          posElegida={posElegida}
          onPick={onPickMapa}
        />
        {eligiendoEnMapa && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-profundo text-white font-bold rounded-2xl px-5 py-3 shadow-xl text-center">
            Tocá el mapa donde estás
            <span className="block text-agua-claro text-sm font-semibold">
              (o esperá que te ubiquemos con el GPS)
            </span>
          </div>
        )}
        {/* Leyenda */}
        <div className="absolute bottom-28 left-3 z-[1000] bg-white/95 rounded-xl px-3 py-2 text-xs font-bold text-gris shadow">
          <p><span className="inline-block h-2.5 w-2.5 rounded-full bg-rojo mr-1.5" />Piden ayuda</p>
          <p className="mt-1"><span className="inline-block h-2.5 w-2.5 rounded-full bg-verde mr-1.5" />Pueden ayudar</p>
        </div>
      </div>

      {/* Botonera inferior */}
      <div className="z-[1000] bg-white border-t border-agua-claro p-3 pb-4 flex gap-3">
        <button
          type="button"
          onClick={() => setFlujo({ tipo: "panico_categoria" })}
          className="btn-panico flex-[2] text-xl"
        >
          NECESITO AYUDA
        </button>
        <button
          type="button"
          onClick={() => setFlujo({ tipo: "ofrecer" })}
          className="btn flex-1 bg-verde text-white"
        >
          Puedo ayudar
        </button>
      </div>

      {/* ── Modales ── */}
      {flujo.tipo === "panico_categoria" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <h2 className="text-2xl font-black text-center">¿Qué está pasando?</h2>
          <div className="mt-4 grid grid-cols-1 gap-3">
            {CATEGORIAS_PEDIDO.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => elegirCategoria(c.id)}
                className="btn bg-rojo/10 text-rojo border-2 border-rojo/30 justify-start text-left"
              >
                <IconoCategoria tipo={c.icono} />
                {c.etiqueta}
              </button>
            ))}
          </div>
        </Modal>
      )}

      {flujo.tipo === "panico_confirmar" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <h2 className="text-2xl font-black text-center">Ya te ubicamos</h2>
          <p className="text-gris text-center mt-1 text-lg">
            Tu punto rojo va a aparecer en el mapa del barrio para que los
            vecinos sepan que necesitás ayuda.
          </p>
          <input
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            maxLength={280}
            placeholder="Algo más que haya que saber (opcional)"
            className="mt-4 w-full rounded-2xl border-2 border-agua-claro p-4 text-lg outline-none focus:border-agua"
          />
          <button
            type="button"
            disabled={enviando}
            onClick={() => confirmarPedido(flujo.categoria, flujo.lat, flujo.lng)}
            className="btn-panico w-full mt-4 text-xl disabled:opacity-60"
          >
            {enviando ? "Publicando…" : "PEDIR AYUDA AHORA"}
          </button>
        </Modal>
      )}

      {flujo.tipo === "panico_listo" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <div className="text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-verde flex items-center justify-center text-white text-3xl font-black">
              ✓
            </div>
            <h2 className="text-2xl font-black mt-3">El barrio ya puede verte</h2>
            <p className="text-gris text-lg mt-2">
              Tu punto rojo está en el mapa. Cuando un vecino toque «Voy a
              ayudar», lo vas a ver en tu punto. Cuando te ayuden, marcá «Ya me
              ayudaron» tocando tu punto.
            </p>
            <p className="mt-3 font-bold text-profundo">
              Si es una emergencia de vida, llamá al 911.
            </p>
            <button
              type="button"
              onClick={() => setFlujo({ tipo: "nada" })}
              className="btn-primario w-full mt-4"
            >
              Ver el mapa
            </button>
          </div>
        </Modal>
      )}

      {flujo.tipo === "ofrecer" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <h2 className="text-2xl font-black text-center">Sumate a la red del barrio</h2>
          <p className="text-gris text-center mt-1 text-lg">
            Tu punto verde le dice al barrio con qué podés dar una mano.
          </p>
          <input
            value={nombreOferta}
            onChange={(e) => setNombreOferta(e.target.value)}
            maxLength={40}
            placeholder="Tu nombre (solo el de pila)"
            className="mt-4 w-full rounded-2xl border-2 border-agua-claro p-4 text-lg outline-none focus:border-agua"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {CATEGORIAS_OFERTA.map((c) => {
              const activo = catsOferta.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setCatsOferta((prev) =>
                      activo ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                    )
                  }
                  className={`rounded-full px-4 py-2.5 font-bold border-2 ${
                    activo
                      ? "bg-verde text-white border-verde"
                      : "bg-white text-profundo border-agua-claro"
                  }`}
                >
                  {c.etiqueta}
                </button>
              );
            })}
          </div>
          <p className="text-gris text-sm mt-3">
            Tu ubicación se muestra aproximada (a una cuadra), nunca exacta.
          </p>
          <button
            type="button"
            disabled={!nombreOferta.trim() || catsOferta.length === 0 || enviando}
            onClick={continuarOferta}
            className="btn w-full mt-4 bg-verde text-white disabled:opacity-50"
          >
            Sumarme al mapa
          </button>
        </Modal>
      )}

      {flujo.tipo === "ofrecer_listo" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <div className="text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-verde flex items-center justify-center text-white text-3xl font-black">
              ✓
            </div>
            <h2 className="text-2xl font-black mt-3">¡Gracias por dar una mano!</h2>
            <p className="text-gris text-lg mt-2">
              Tu punto verde ya está en el mapa. Un barrio que se conoce antes
              de la tormenta sale más rápido del agua.
            </p>
            <button
              type="button"
              onClick={() => setFlujo({ tipo: "nada" })}
              className="btn-primario w-full mt-4"
            >
              Ver el mapa
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}

function Modal({
  children,
  onCerrar,
}: {
  children: React.ReactNode;
  onCerrar: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[2000] flex items-end sm:items-center justify-center">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-profundo/50"
      />
      <div className="relative w-full sm:max-w-md bg-crema rounded-t-3xl sm:rounded-3xl p-5 pb-8 shadow-2xl">
        <button
          type="button"
          onClick={onCerrar}
          className="absolute right-4 top-3 text-gris font-black text-xl px-2"
          aria-label="Cerrar"
        >
          ✕
        </button>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

function IconoCategoria({ tipo }: { tipo: string }) {
  const comun = {
    width: 28,
    height: 28,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (tipo) {
    case "agua":
      return (
        <svg {...comun}>
          <path d="M3 15c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 3 1.5 4.5 0M3 19c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 3 1.5 4.5 0" />
          <path d="M12 3l4 5a5 5 0 1 1-8 0l4-5z" />
        </svg>
      );
    case "salir":
      return (
        <svg {...comun}>
          <path d="M13 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M10 8l-4 4 4 4M6 12h10" />
        </svg>
      );
    case "persona":
      return (
        <svg {...comun}>
          <circle cx="12" cy="6" r="3" />
          <path d="M8 21v-4a4 4 0 0 1 8 0v4M12 12v2" />
        </svg>
      );
    default:
      return (
        <svg {...comun}>
          <path d="M12 3l10 18H2L12 3zM12 10v4M12 17.5v.5" />
        </svg>
      );
  }
}
