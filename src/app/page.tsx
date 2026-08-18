"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Logo, Marca } from "@/components/Logo";
import { CATEGORIAS_OFERTA, CATEGORIAS_PEDIDO, MUNICIPIO } from "@/lib/config";
import {
  activarAvisos,
  estadoAvisos,
  miEndpointPush,
  type EstadoAvisos,
} from "@/lib/push-cliente";
import { etiquetaOferta, etiquetaPedido, haceCuanto, horaCorta, nivelAlerta } from "@/lib/texto";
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
  const [vista, setVista] = useState<"mapa" | "lista">("mapa");
  const [radar, setRadar] = useState(false);
  const [avisos, setAvisos] = useState<EstadoAvisos | null>(null);
  const [avisosOculto, setAvisosOculto] = useState(true);
  const [activando, setActivando] = useState(false);
  const [bienvenida, setBienvenida] = useState(false);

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
      setAvisosOculto(localStorage.getItem("boya_avisos_ocultos") === "1");
      if (!localStorage.getItem("boya_bienvenida")) setBienvenida(true);
      if (new URLSearchParams(window.location.search).get("ofrecer") === "1") {
        setFlujo({ tipo: "ofrecer" });
      }
    } catch {}
    return () => clearInterval(timer);
  }, [cargar]);

  function cerrarBienvenida() {
    setBienvenida(false);
    try {
      localStorage.setItem("boya_bienvenida", "1");
    } catch {}
  }

  function ocultarAvisos() {
    setAvisosOculto(true);
    try {
      localStorage.setItem("boya_avisos_ocultos", "1");
    } catch {}
  }

  async function activar() {
    setActivando(true);
    try {
      const estado = await activarAvisos();
      setAvisos(estado);
      if (estado === "activados") ocultarAvisos();
    } finally {
      setActivando(false);
    }
  }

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

  const nivel = alerta ? nivelAlerta(alerta.severidad) : null;
  const puedeActivarAvisos = avisos === "disponible" || avisos === "instalar_iphone";

  return (
    <main className="fixed inset-0 flex flex-col">
      {/* Header flotante */}
      <header className="z-[1000] bg-white/95 backdrop-blur border-b border-agua-claro px-4 py-2.5 flex items-center justify-between">
        <Marca size={30} />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBienvenida(true)}
            aria-label="Qué es Boya"
            className="h-8 w-8 rounded-full border-2 border-agua-claro text-gris font-black text-sm"
          >
            ?
          </button>
          <Link href="/comunidad" className="font-bold text-gris px-1.5 py-1.5 text-sm">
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

      {/* Estado del cielo: la calma también es información */}
      {alerta && nivel ? (
        <div className="z-[999] bg-profundo text-white px-4 py-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span
                className="absolute inline-flex h-full w-full rounded-full opacity-70 animate-ping"
                style={{ background: nivel.color }}
              />
              <span
                className="relative inline-flex h-2.5 w-2.5 rounded-full"
                style={{ background: nivel.color }}
              />
            </span>
            <span
              className="text-[11px] font-black tracking-wider px-2 py-0.5 rounded-md text-white"
              style={{ background: nivel.color }}
            >
              {nivel.texto}
            </span>
            {alerta.es_demo && (
              <span className="text-[11px] font-bold text-agua-claro border border-agua-claro/40 rounded-md px-1.5 py-0.5">
                DEMO · alerta real archivada
              </span>
            )}
            {chequeado && (
              <span className="ml-auto text-[11px] text-agua-claro font-semibold">
                Actualizado {horaCorta(chequeado)}
              </span>
            )}
          </div>
          <p className="mt-1.5 font-black text-base leading-tight">{alerta.titulo}</p>
          <p className="text-sm text-agua-claro leading-snug">
            Alerta del SMN para {MUNICIPIO.nombre} y la zona.{" "}
            {tengoPlan ? (
              <Link href={`/plan/${tengoPlan}`} className="underline font-bold text-naranja">
                {"Ver qué hacer en mi plan →"}
              </Link>
            ) : (
              <Link href="/plan/nuevo" className="underline font-bold text-naranja">
                {"Armá tu plan →"}
              </Link>
            )}
          </p>
        </div>
      ) : (
        <div className="z-[999] bg-white/95 border-b border-agua-claro px-4 py-2 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-verde shrink-0" aria-hidden="true" />
          <p className="text-sm font-bold text-profundo">Sin alertas del SMN en tu zona</p>
          {chequeado && (
            <p className="ml-auto text-xs text-gris font-semibold">
              Chequeado {horaCorta(chequeado)}
            </p>
          )}
        </div>
      )}

      {/* Invitación a activar avisos */}
      {!avisosOculto && puedeActivarAvisos && (
        <div className="z-[998] bg-agua text-white px-4 py-2.5 flex items-center gap-3">
          <IconoCampana />
          {avisos === "disponible" ? (
            <>
              <p className="text-sm font-bold flex-1 leading-tight">
                Recibí las alertas del SMN y los pedidos de ayuda cerca tuyo
              </p>
              <button
                type="button"
                onClick={activar}
                disabled={activando}
                className="rounded-xl bg-white text-agua font-extrabold px-3.5 py-2 text-sm shrink-0 disabled:opacity-60"
              >
                {activando ? "Activando…" : "Activar avisos"}
              </button>
            </>
          ) : (
            <p className="text-sm font-bold flex-1 leading-tight">
              Para recibir avisos en iPhone: tocá Compartir y después «Agregar a inicio»
            </p>
          )}
          <button
            type="button"
            onClick={ocultarAvisos}
            aria-label="Cerrar"
            className="text-white/70 font-black px-1"
          >
            ✕
          </button>
        </div>
      )}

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
            {/* Leyenda */}
            <div className="absolute bottom-28 left-3 z-[1000] bg-white/95 rounded-xl px-3 py-2 text-xs font-bold text-gris shadow">
              <p>
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-rojo mr-1.5" />
                Piden ayuda
              </p>
              <p className="mt-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-verde mr-1.5" />
                Pueden ayudar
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
      {bienvenida && (
        <Modal onCerrar={cerrarBienvenida}>
          <div className="text-center">
            <Logo size={56} />
          </div>
          <h2 className="text-2xl font-black text-center mt-2">¿Qué es Boya?</h2>
          <p className="text-gris text-center mt-1">
            El barrio preparado antes de que llegue el agua.
          </p>
          <div className="mt-4 space-y-3.5">
            <FilaBienvenida titulo="Tu plan de emergencia">
              Contás cómo vive tu familia y la inteligencia artificial arma un plan contra
              inundaciones hecho a medida. Queda guardado en tu teléfono, hasta sin señal.
            </FilaBienvenida>
            <FilaBienvenida titulo="El mapa del barrio">
              ¿Necesitás ayuda? Un botón te pone en el mapa. Los puntos verdes son vecinos
              que pueden dar una mano.
            </FilaBienvenida>
            <FilaBienvenida titulo="Alertas del SMN">
              Cuando hay alerta para {MUNICIPIO.nombre}, te avisamos y tu plan te dice qué
              hacer, paso a paso.
            </FilaBienvenida>
          </div>
          <p className="text-gris text-sm text-center mt-4">
            Gratis y sin registro. Tus datos quedan solo en tu plan privado.
          </p>
          {avisos === "disponible" && (
            <button
              type="button"
              onClick={async () => {
                await activar();
                cerrarBienvenida();
              }}
              disabled={activando}
              className="btn-primario w-full mt-4 disabled:opacity-60"
            >
              {activando ? "Activando…" : "Activar avisos"}
            </button>
          )}
          <button
            type="button"
            onClick={cerrarBienvenida}
            className={`w-full mt-3 ${avisos === "disponible" ? "btn-secundario" : "btn-primario"}`}
          >
            Empezar
          </button>
        </Modal>
      )}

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
      <h2 className="font-black text-lg text-profundo">Piden ayuda</h2>
      {pedidos.length === 0 ? (
        <div className="tarjeta mt-2 flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-verde shrink-0" aria-hidden="true" />
          <p className="text-gris font-semibold">
            Nadie está pidiendo ayuda en este momento.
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

      <h2 className="font-black text-lg text-profundo mt-6">Pueden ayudar</h2>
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
            <p className="text-profundo mt-0.5">
              {o.categorias.map((c) => etiquetaOferta(c)).join(" · ")}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

function FilaBienvenida({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="text-left">
      <p className="font-black text-profundo">{titulo}</p>
      <p className="text-gris leading-snug">{children}</p>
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
      className={`flex flex-col items-center rounded-xl px-2.5 py-2 shadow font-extrabold text-[11px] min-w-[52px] ${
        activo ? "bg-profundo text-white" : "bg-white/95 text-profundo"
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
      <div className="relative w-full sm:max-w-md bg-crema rounded-t-3xl sm:rounded-3xl p-5 pb-8 shadow-2xl max-h-[92dvh] overflow-y-auto">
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

// ── Íconos ─────────────────────────────────────────────────────────────────

const trazoComun = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function IconoCampana() {
  return (
    <svg {...trazoComun} width={24} height={24} viewBox="0 0 24 24" className="shrink-0">
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 19a2 2 0 0 0 4 0" />
    </svg>
  );
}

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
  const comun = { ...trazoComun, width: 28, height: 28, viewBox: "0 0 24 24" };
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
