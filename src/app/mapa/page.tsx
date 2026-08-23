"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { EstadoCielo } from "@/components/EstadoCielo";
import { Marca } from "@/components/Logo";
import { CATEGORIAS_OFERTA, CATEGORIAS_PEDIDO } from "@/lib/config";
import {
  activarAvisos,
  estadoAvisos,
  miEndpointPush,
  type EstadoAvisos,
} from "@/lib/push-cliente";
import { etiquetaOferta, etiquetaPedido, haceCuanto } from "@/lib/texto";
import type { CategoriaPedido } from "@/lib/config";
import type { AlertaSMN, Oferta, Pedido } from "@/lib/types";

const MapaBarrio = dynamic(() => import("@/components/MapaBarrio"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-agua-claro">
      <p className="text-agua font-bold text-lg">Cargando el mapa de la ciudad…</p>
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
  | { tipo: "ofrecer_ubicacion"; nombre: string; categorias: string[]; detalle: string }
  | { tipo: "ofrecer_listo" };

export default function Mapa() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [alerta, setAlerta] = useState<AlertaSMN | null>(null);
  const [chequeado, setChequeado] = useState<string | null>(null);
  const [flujo, setFlujo] = useState<Flujo>({ tipo: "nada" });
  const [detalle, setDetalle] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [miPedido, setMiPedido] = useState<{ id: number; token: string } | null>(null);
  const [voyIds, setVoyIds] = useState<number[]>([]);
  const [tengoPlan, setTengoPlan] = useState<string | null>(null);
  const [posElegida, setPosElegida] = useState<{ lat: number; lng: number } | null>(null);
  const [nombreOferta, setNombreOferta] = useState("");
  const [catsOferta, setCatsOferta] = useState<string[]>([]);
  const [detalleOferta, setDetalleOferta] = useState("");
  const [vista, setVista] = useState<"mapa" | "lista">("mapa");
  const [radar, setRadar] = useState(false);
  const [avisos, setAvisos] = useState<EstadoAvisos | null>(null);
  const [activando, setActivando] = useState(false);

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
      if (ra.chequeado) setChequeado(ra.chequeado);
    } catch {}
  }, []);

  useEffect(() => {
    cargar();
    const timer = setInterval(cargar, 30000);
    estadoAvisos().then(setAvisos).catch(() => {});
    try {
      const guardado = localStorage.getItem("boya_mi_pedido");
      if (guardado) setMiPedido(JSON.parse(guardado));
      setVoyIds(JSON.parse(localStorage.getItem("boya_voy") ?? "[]"));
      setTengoPlan(localStorage.getItem("boya_plan_token"));
      // El inicio linkea acá con la acción ya elegida
      const params = new URLSearchParams(window.location.search);
      if (params.get("ofrecer") === "1") setFlujo({ tipo: "ofrecer" });
      if (params.get("panico") === "1") setFlujo({ tipo: "panico_categoria" });
    } catch {}
    return () => clearInterval(timer);
  }, [cargar]);

  async function activar() {
    setActivando(true);
    try {
      setAvisos(await activarAvisos());
    } finally {
      setActivando(false);
    }
  }

  // ── Pedir ayuda para prepararse ──────────────────────────────────────────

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
        body: JSON.stringify({
          categoria,
          lat,
          lng,
          detalle,
          // Si este teléfono tiene avisos activados, le avisamos cuando alguien vaya
          push_endpoint: await miEndpointPush(),
        }),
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
    if (!nombreOferta.trim() || (catsOferta.length === 0 && !detalleOferta.trim())) return;
    const datos = {
      nombre: nombreOferta.trim(),
      categorias: catsOferta,
      detalle: detalleOferta.trim(),
    };
    setFlujo({ tipo: "ofrecer_ubicacion", ...datos });
    navigator.geolocation?.getCurrentPosition(
      (pos) => enviarOferta(datos, pos.coords.latitude, pos.coords.longitude),
      () => {},
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  async function enviarOferta(
    datos: { nombre: string; categorias: string[]; detalle: string },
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
      enviarOferta(
        { nombre: flujo.nombre, categorias: flujo.categorias, detalle: flujo.detalle },
        lat,
        lng,
      );
    }
  }

  return (
    <main className="fixed inset-0 flex flex-col">
      {/* Header flotante */}
      <header className="z-[1000] bg-white/95 backdrop-blur border-b border-agua-claro px-4 flex items-center justify-between h-14">
        <Link
          href="/"
          className="flex items-center gap-1.5 -ml-1 pl-1 pr-2 py-1.5 rounded-xl text-gris"
          aria-label="Volver al inicio"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <Marca size={30} />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/comunidad"
            className="flex items-center font-bold text-gris px-2 min-h-11 text-sm"
          >
            Comunidad
          </Link>
          {tengoPlan ? (
            <Link
              href={`/plan/${tengoPlan}`}
              className="flex items-center rounded-xl bg-agua text-white font-extrabold px-3.5 min-h-11 text-sm"
            >
              Mi plan
            </Link>
          ) : (
            <Link
              href="/plan/nuevo"
              className="flex items-center rounded-xl bg-naranja text-white font-extrabold px-3.5 min-h-11 text-sm"
            >
              Armá tu plan
            </Link>
          )}
        </div>
      </header>

      <div className="z-[999]">
        <EstadoCielo alerta={alerta} chequeado={chequeado} tengoPlan={tengoPlan} />
      </div>

      {/* Mapa o lista */}
      <div className="relative flex-1">
        {vista === "mapa" ? (
          <>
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
              radar={radar}
            />
            {eligiendoEnMapa && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-profundo text-white font-bold rounded-2xl px-5 py-3 shadow-xl text-center">
                Tocá el mapa donde estás
                <span className="block text-agua-claro text-sm font-semibold">
                  (o esperá que te ubiquemos con el GPS)
                </span>
              </div>
            )}
            {/* Leyenda: cuenta viva de lo que está pasando en el barrio */}
            <div className="absolute bottom-4 left-3 z-[1000] rounded-2xl bg-white/90 backdrop-blur px-3.5 py-2.5 shadow-[var(--sombra-media)] border border-profundo/5">
              <p className="flex items-center gap-2 text-[13px] font-bold text-profundo">
                <span className="h-2.5 w-2.5 rounded-full bg-rojo" />
                <span className="display text-[15px]">{pedidos.length}</span>
                {pedidos.length === 1 ? "pide ayuda" : "piden ayuda"}
              </p>
              <p className="flex items-center gap-2 text-[13px] font-bold text-profundo mt-1">
                <span className="h-2.5 w-2.5 rounded-full bg-verde" />
                <span className="display text-[15px]">{ofertas.length}</span>
                {ofertas.length === 1 ? "puede ayudar" : "pueden ayudar"}
              </p>
            </div>
          </>
        ) : (
          <ListaBarrio
            pedidos={pedidos}
            ofertas={ofertas}
            miPedidoId={miPedido?.id ?? null}
            voyIds={voyIds}
            onVoy={marcarVoy}
            onResuelto={marcarResuelto}
          />
        )}

        {/* Controles del mapa */}
        {!eligiendoEnMapa && (
          <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-2">
            <BotonMapa
              activo={vista === "lista"}
              etiqueta={vista === "lista" ? "Mapa" : "Lista"}
              onClick={() => setVista(vista === "lista" ? "mapa" : "lista")}
            >
              {vista === "lista" ? <IconoMapa /> : <IconoLista />}
            </BotonMapa>
            {vista === "mapa" && (
              <BotonMapa activo={radar} etiqueta="Radar" onClick={() => setRadar(!radar)}>
                <IconoRadar />
              </BotonMapa>
            )}
          </div>
        )}
      </div>

      {/* Botonera inferior */}
      <div className="barra-abajo z-[1000] bg-white/95 backdrop-blur border-t border-agua-claro p-3 flex gap-3">
        <button
          type="button"
          onClick={() => setFlujo({ tipo: "panico_categoria" })}
          className="btn-panico flex-[1.7] text-xl"
        >
          NECESITO AYUDA
        </button>
        <button
          type="button"
          onClick={() => setFlujo({ tipo: "ofrecer" })}
          className="btn flex-1 !px-3 text-[15px] whitespace-nowrap bg-verde text-white shadow-[0_6px_18px_rgb(30_142_90/0.32)]"
        >
          Puedo ayudar
        </button>
      </div>

      {/* ── Modales ── */}
      {flujo.tipo === "panico_categoria" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <h2 className="display text-[26px] text-center leading-tight">
            ¿Con qué necesitás una mano?
          </h2>
          <p className="text-gris text-center mt-1.5 leading-snug">
            Pedí ahora lo que necesitás para dejar tu casa preparada. Los vecinos
            tienen tiempo de organizarse antes de que llueva.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2.5">
            {CATEGORIAS_PEDIDO.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => elegirCategoria(c.id)}
                className="tarjeta tarjeta-tocable flex items-center gap-3 text-left !p-3.5"
              >
                <span className="rounded-xl bg-naranja/10 p-2.5 text-naranja shrink-0">
                  <IconoCategoria tipo={c.icono} />
                </span>
                <span>
                  <span className="block font-extrabold text-profundo leading-tight">
                    {c.etiqueta}
                  </span>
                  <span className="block text-gris text-[14px] leading-snug">{c.ayuda}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="text-center text-sm text-gris mt-4">
            Si es una emergencia ahora, llamá al{" "}
            <a href="tel:911" className="font-black text-profundo underline">
              911
            </a>
            .
          </p>
        </Modal>
      )}

      {flujo.tipo === "panico_confirmar" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <h2 className="display text-[26px] text-center leading-tight">Ya te ubicamos</h2>
          <p className="text-gris text-center mt-1.5 text-lg leading-snug">
            Tu punto va a aparecer en el mapa para que los vecinos de al lado
            sepan que necesitás una mano.
          </p>
          <textarea
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            maxLength={280}
            rows={2}
            placeholder="Contá con qué necesitás ayuda (opcional)"
            className="mt-4 w-full rounded-2xl border-2 border-agua-claro bg-white p-4 text-lg outline-none focus:border-agua"
          />
          <button
            type="button"
            disabled={enviando}
            onClick={() => confirmarPedido(flujo.categoria, flujo.lat, flujo.lng)}
            className="btn-panico w-full mt-4 text-xl disabled:opacity-60"
          >
            {enviando ? "Publicando…" : "PEDIR AYUDA"}
          </button>
        </Modal>
      )}

      {flujo.tipo === "panico_listo" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <div className="text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-verde flex items-center justify-center text-white text-3xl font-black">
              ✓
            </div>
            <h2 className="display text-[26px] mt-3 leading-tight">El barrio ya puede verte</h2>
            <p className="text-gris text-lg mt-2 leading-snug">
              Tu punto está en el mapa. Cuando un vecino toque «Voy a ayudar», lo
              vas a ver ahí. Cuando ya te hayan ayudado, tocá tu punto y marcá
              «Ya me ayudaron».
            </p>
            <p className="mt-3 text-gris">
              Queda publicado 3 días: hay tiempo para coordinar con calma.
            </p>
            {avisos === "disponible" && (
              <button
                type="button"
                onClick={activar}
                disabled={activando}
                className="btn w-full mt-4 bg-agua text-white disabled:opacity-60"
              >
                {activando ? "Activando…" : "Avisame cuando alguien venga"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setFlujo({ tipo: "nada" })}
              className="btn-primario w-full mt-3"
            >
              Ver el mapa
            </button>
          </div>
        </Modal>
      )}

      {flujo.tipo === "ofrecer" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <h2 className="display text-[26px] text-center leading-tight">Sumate a la red de vecinos</h2>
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
          <textarea
            value={detalleOferta}
            onChange={(e) => setDetalleOferta(e.target.value)}
            maxLength={280}
            rows={2}
            placeholder="¿Podés dar una mano con otra cosa? Contanos con qué"
            className="mt-3 w-full rounded-2xl border-2 border-agua-claro bg-white p-4 text-lg outline-none focus:border-agua"
          />
          <p className="text-gris text-sm mt-3">
            Tu ubicación se muestra aproximada (a una cuadra), nunca exacta.
          </p>
          <button
            type="button"
            disabled={
              !nombreOferta.trim() ||
              (catsOferta.length === 0 && !detalleOferta.trim()) ||
              enviando
            }
            onClick={continuarOferta}
            className="btn w-full mt-4 bg-verde text-white disabled:opacity-50"
          >
            {enviando ? "Sumándote…" : "Sumarme al mapa"}
          </button>
        </Modal>
      )}

      {flujo.tipo === "ofrecer_listo" && (
        <Modal onCerrar={() => setFlujo({ tipo: "nada" })}>
          <div className="text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-verde flex items-center justify-center text-white text-3xl font-black">
              ✓
            </div>
            <h2 className="display text-[26px] mt-3 leading-tight">¡Gracias por dar una mano!</h2>
            <p className="text-gris text-lg mt-2 leading-snug">
              Tu punto verde ya está en el mapa. Un barrio que se conoce de
              antes se organiza mucho más rápido.
            </p>
            {avisos === "disponible" && (
              <button
                type="button"
                onClick={activar}
                disabled={activando}
                className="btn w-full mt-4 bg-agua text-white disabled:opacity-60"
              >
                {activando ? "Activando…" : "Avisame si alguien cerca necesita ayuda"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setFlujo({ tipo: "nada" })}
              className="btn-primario w-full mt-3"
            >
              Ver el mapa
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}

// ── Vista de lista: lo mismo que el mapa, para quien lee mejor que ubica ──

function ListaBarrio({
  pedidos,
  ofertas,
  miPedidoId,
  voyIds,
  onVoy,
  onResuelto,
}: {
  pedidos: Pedido[];
  ofertas: Oferta[];
  miPedidoId: number | null;
  voyIds: number[];
  onVoy: (id: number) => void;
  onResuelto: () => void;
}) {
  return (
    <div className="h-full overflow-y-auto bg-crema px-4 pt-4 pb-8">
      <h2 className="display text-[19px] text-profundo">Necesitan una mano</h2>
      {pedidos.length === 0 ? (
        <div className="tarjeta mt-2 flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-verde shrink-0" aria-hidden="true" />
          <p className="text-gris font-semibold">
            Por ahora nadie pidió ayuda para prepararse.
          </p>
        </div>
      ) : (
        pedidos.map((p) => (
          <div key={p.id} className="tarjeta mt-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-black text-rojo">{etiquetaPedido(p.categoria)}</p>
              <p className="text-gris text-sm shrink-0">{haceCuanto(p.created_at)}</p>
            </div>
            {p.detalle && <p className="mt-1 text-profundo">{p.detalle}</p>}
            {p.en_camino > 0 && (
              <p className="mt-1 font-bold text-verde text-sm">
                {p.en_camino} {p.en_camino === 1 ? "vecino va" : "vecinos van"} en camino
              </p>
            )}
            {miPedidoId === p.id ? (
              <button
                type="button"
                onClick={onResuelto}
                className="mt-3 w-full rounded-xl bg-verde text-white font-extrabold py-2.5"
              >
                Ya me ayudaron ✓
              </button>
            ) : voyIds.includes(p.id) ? (
              <p className="mt-3 text-center font-extrabold text-verde">Avisamos que vas ✓</p>
            ) : (
              <button
                type="button"
                onClick={() => onVoy(p.id)}
                className="mt-3 w-full rounded-xl bg-naranja text-white font-extrabold py-2.5"
              >
                Voy a ayudar
              </button>
            )}
          </div>
        ))
      )}

      <h2 className="display text-[19px] text-profundo mt-6">Pueden ayudar</h2>
      {ofertas.length === 0 ? (
        <div className="tarjeta mt-2">
          <p className="text-gris font-semibold">
            Todavía no hay vecinos en la red. Sumate con «Puedo ayudar».
          </p>
        </div>
      ) : (
        ofertas.map((o) => (
          <div key={o.id} className="tarjeta mt-2">
            <p className="font-black text-verde">{o.nombre}</p>
            {o.categorias.length > 0 && (
              <p className="text-profundo mt-0.5">
                {o.categorias.map((c) => etiquetaOferta(c)).join(" · ")}
              </p>
            )}
            {o.detalle && <p className="text-gris mt-0.5 leading-snug">{o.detalle}</p>}
          </div>
        ))
      )}
    </div>
  );
}

function BotonMapa({
  activo,
  etiqueta,
  onClick,
  children,
}: {
  activo: boolean;
  etiqueta: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 rounded-2xl px-2.5 py-2.5 font-extrabold text-[11px] min-w-[54px] backdrop-blur border transition-transform active:scale-95 ${
        activo
          ? "bg-profundo text-white border-white/15 shadow-[var(--sombra-media)]"
          : "bg-white/90 text-profundo border-profundo/5 shadow-[var(--sombra-suave)]"
      }`}
    >
      {children}
      {etiqueta}
    </button>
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
      <div className="entra relative w-full sm:max-w-md bg-crema rounded-t-[28px] sm:rounded-[28px] p-5 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-[var(--sombra-alta)] max-h-[92dvh] overflow-y-auto">
        {/* Manija: le dice al pulgar que esto se cierra tirando para abajo */}
        <span
          aria-hidden="true"
          className="mx-auto mb-3 block h-1.5 w-11 rounded-full bg-profundo/15 sm:hidden"
        />
        <button
          type="button"
          onClick={onCerrar}
          className="absolute right-3.5 top-3.5 grid h-9 w-9 place-items-center rounded-full bg-profundo/5 text-gris font-black"
          aria-label="Cerrar"
        >
          ✕
        </button>
        <div className="mt-1">{children}</div>
      </div>
    </div>
  );
}

// ── Íconos ─────────────────────────────────────────────────────────────────

const trazoComun = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function IconoRadar() {
  return (
    <svg {...trazoComun} width={22} height={22} viewBox="0 0 24 24">
      <path d="M12 12v-2M12 12l5.5-5.5M12 12H2a10 10 0 1 1 3 7.1" />
      <circle cx="12" cy="12" r="5.5" opacity="0.5" />
    </svg>
  );
}

function IconoLista() {
  return (
    <svg {...trazoComun} width={22} height={22} viewBox="0 0 24 24">
      <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" strokeWidth={2.4} />
    </svg>
  );
}

function IconoMapa() {
  return (
    <svg {...trazoComun} width={22} height={22} viewBox="0 0 24 24">
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14" />
    </svg>
  );
}

function IconoCategoria({ tipo }: { tipo: string }) {
  const comun = { ...trazoComun, width: 26, height: 26, viewBox: "0 0 24 24" };
  switch (tipo) {
    case "levantar": // subir las cosas del piso
      return (
        <svg {...comun}>
          <path d="M12 3v10M8.5 6.5 12 3l3.5 3.5" />
          <path d="M4 16h16M4 16v4h16v-4" />
        </svg>
      );
    case "salir": // coordinar cómo salir a tiempo
      return (
        <svg {...comun}>
          <path d="M13 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M10 8l-4 4 4 4M6 12h10" />
        </svg>
      );
    case "persona": // persona mayor o enferma en la casa
      return (
        <svg {...comun}>
          <circle cx="12" cy="6" r="3" />
          <path d="M8 21v-4a4 4 0 0 1 8 0v4M12 12v2" />
        </svg>
      );
    case "herramientas": // materiales para preparar la casa
      return (
        <svg {...comun}>
          <path d="M14.5 4.5a4 4 0 0 0 5 5l-9.6 9.6a2.5 2.5 0 1 1-3.5-3.5l8.1-8.1Z" />
          <path d="M5 5l3 3M4.5 9.5 8 6" />
        </svg>
      );
    default: // otra cosa
      return (
        <svg {...comun}>
          <path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V12M10 12V5.5a1.5 1.5 0 0 1 3 0V12M13 12V6.5a1.5 1.5 0 0 1 3 0V13" />
          <path d="M16 9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.2-3l-2-3.5a1.5 1.5 0 0 1 2.5-1.6L7 14" />
        </svg>
      );
  }
}
