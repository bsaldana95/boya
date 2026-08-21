"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EstadoCielo } from "@/components/EstadoCielo";
import { Marca } from "@/components/Logo";
import { MUNICIPIO } from "@/lib/config";
import { activarAvisos, estadoAvisos, type EstadoAvisos } from "@/lib/push-cliente";
import type { AlertaSMN } from "@/lib/types";

// Inicio: lo primero no es el mapa, es prepararse. Desde acá se llega a todo
// en un toque, y la acción de emergencia queda siempre a mano abajo.
export default function Inicio() {
  const [alerta, setAlerta] = useState<AlertaSMN | null>(null);
  const [chequeado, setChequeado] = useState<string | null>(null);
  const [tengoPlan, setTengoPlan] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<EstadoAvisos | null>(null);
  const [activando, setActivando] = useState(false);
  const [resumen, setResumen] = useState<{ familias: number; ayudan: number } | null>(null);

  useEffect(() => {
    fetch("/api/alertas")
      .then((r) => r.json())
      .then((d) => {
        setAlerta(d.alertas?.[0] ?? null);
        if (d.chequeado) setChequeado(d.chequeado);
      })
      .catch(() => {});
    fetch("/api/comunidad")
      .then((r) => r.json())
      .then((d) =>
        setResumen({
          familias: d.familias_con_plan ?? 0,
          ayudan: d.vecinos_que_ayudan ?? 0,
        }),
      )
      .catch(() => {});
    estadoAvisos().then(setAvisos).catch(() => {});
    try {
      setTengoPlan(localStorage.getItem("boya_plan_token"));
    } catch {}
  }, []);

  async function activar() {
    setActivando(true);
    try {
      setAvisos(await activarAvisos());
    } finally {
      setActivando(false);
    }
  }

  return (
    <main className="flex-1 flex flex-col pb-36">
      <header className="bg-white/95 border-b border-agua-claro px-4 py-3 flex justify-center">
        <Marca size={34} />
      </header>

      <EstadoCielo alerta={alerta} chequeado={chequeado} tengoPlan={tengoPlan} />

      <div className="mx-auto w-full max-w-2xl px-4">
        {/* Qué es Boya, en tres líneas */}
        <section className="mt-5">
          <h1 className="text-[26px] leading-tight font-black text-profundo">
            Preparate hoy para la inundación que puede venir
          </h1>
          <p className="text-gris text-lg mt-2 leading-snug">
            Este año se espera un El Niño fuerte, con más lluvias entre septiembre y
            diciembre. Boya te ayuda a llegar preparado: tu familia con un plan, tu
            barrio organizado y las alertas del SMN en el bolsillo.
          </p>
        </section>

        {/* Acción principal: el plan */}
        <Link
          href={tengoPlan ? `/plan/${tengoPlan}` : "/plan/nuevo"}
          className="mt-5 block rounded-2xl bg-naranja text-white p-5 shadow-lg shadow-naranja/30 active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-3">
            <IconoPlan />
            <div className="flex-1">
              <p className="text-xl font-black leading-tight">
                {tengoPlan ? "Ver mi plan" : "Armá tu plan"}
              </p>
              <p className="text-white/90 leading-snug mt-0.5">
                {tengoPlan
                  ? "Tu plan familiar, siempre a mano (funciona sin señal)."
                  : "Contanos cómo vive tu familia y en 3 minutos tenés tu plan hecho a medida."}
              </p>
            </div>
            <span className="text-2xl font-black" aria-hidden="true">›</span>
          </div>
        </Link>

        {/* El resto de los accesos */}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Acceso href="/mapa" titulo="Mapa del barrio" detalle="Quién necesita y quién puede ayudar">
            <IconoMapa />
          </Acceso>
          <Acceso href="/mapa?ofrecer=1" titulo="Puedo ayudar" detalle="Sumate a la red del barrio" color="verde">
            <IconoManos />
          </Acceso>
          <Acceso href="/comunidad" titulo="Comunidad" detalle="Cómo viene la preparación del barrio">
            <IconoComunidad />
          </Acceso>
          <Acceso href="/telefonos" titulo="Teléfonos útiles" detalle="Emergencias y Defensa Civil">
            <IconoTelefono />
          </Acceso>
        </div>

        {/* Avisos */}
        {avisos === "disponible" && (
          <section className="tarjeta mt-4 flex items-center gap-3">
            <IconoCampana />
            <div className="flex-1">
              <p className="font-black text-profundo leading-tight">Activá los avisos</p>
              <p className="text-gris leading-snug">
                Te avisamos cuando el SMN saca una alerta para {MUNICIPIO.nombre} y cuando
                un vecino cerca tuyo necesita ayuda.
              </p>
            </div>
            <button
              type="button"
              onClick={activar}
              disabled={activando}
              className="rounded-xl bg-agua text-white font-extrabold px-4 py-2.5 shrink-0 disabled:opacity-60"
            >
              {activando ? "…" : "Activar"}
            </button>
          </section>
        )}
        {avisos === "instalar_iphone" && (
          <section className="tarjeta mt-4 flex items-center gap-3">
            <IconoCampana />
            <p className="text-gris leading-snug flex-1">
              <span className="font-black text-profundo">Para recibir avisos en iPhone: </span>
              tocá Compartir abajo y después «Agregar a inicio». Abrí Boya desde ese ícono.
            </p>
          </section>
        )}

        {/* Cómo viene el barrio */}
        {resumen && (resumen.familias > 0 || resumen.ayudan > 0) && (
          <p className="text-center text-gris mt-5">
            En {MUNICIPIO.nombre} ya hay{" "}
            <span className="font-black text-profundo">{resumen.familias}</span>{" "}
            {resumen.familias === 1 ? "familia" : "familias"} con su plan y{" "}
            <span className="font-black text-verde">{resumen.ayudan}</span>{" "}
            {resumen.ayudan === 1 ? "vecino" : "vecinos"} listos para dar una mano.
          </p>
        )}

        <p className="text-center text-sm text-gris mt-5">
          Gratis, sin registro. Lo que contás de tu familia queda solo en tu plan privado.
        </p>
      </div>

      {/* La emergencia, siempre a un toque */}
      <div className="fixed bottom-0 inset-x-0 z-[1000] bg-white border-t border-agua-claro p-3 pb-4">
        <div className="mx-auto w-full max-w-2xl flex gap-3">
          <Link href="/mapa?panico=1" className="btn-panico flex-[2] text-xl">
            NECESITO AYUDA
          </Link>
          <Link href="/mapa?ofrecer=1" className="btn flex-1 bg-verde text-white">
            Puedo ayudar
          </Link>
        </div>
      </div>
    </main>
  );
}

function Acceso({
  href,
  titulo,
  detalle,
  color = "agua",
  children,
}: {
  href: string;
  titulo: string;
  detalle: string;
  color?: "agua" | "verde";
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="tarjeta flex flex-col active:scale-[0.98] transition-transform"
    >
      <span className={color === "verde" ? "text-verde" : "text-agua"}>{children}</span>
      <span className="font-black text-profundo mt-2 leading-tight">{titulo}</span>
      <span className="text-gris text-sm leading-snug mt-0.5">{detalle}</span>
    </Link>
  );
}

// ── Íconos ─────────────────────────────────────────────────────────────────

const trazo = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  width: 28,
  height: 28,
  viewBox: "0 0 24 24",
};

function IconoPlan() {
  return (
    <svg {...trazo} width={34} height={34} className="shrink-0">
      <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v5h5M9 13l2 2 4-4" />
    </svg>
  );
}

function IconoMapa() {
  return (
    <svg {...trazo}>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14" />
    </svg>
  );
}

function IconoManos() {
  return (
    <svg {...trazo}>
      <path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 11V5.5a1.5 1.5 0 0 1 3 0V11M13 11V6.5a1.5 1.5 0 0 1 3 0V13" />
      <path d="M16 9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.2-3l-2.4-4.2a1.5 1.5 0 0 1 2.5-1.6L7 14" />
    </svg>
  );
}

function IconoComunidad() {
  return (
    <svg {...trazo}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20M16 4.2a3 3 0 0 1 0 7.6M17 14.2a4.5 4.5 0 0 1 4 4.3V20" />
    </svg>
  );
}

function IconoTelefono() {
  return (
    <svg {...trazo}>
      <path d="M5 3h3.5l1.8 4.4-2.2 1.6a12 12 0 0 0 5.9 5.9l1.6-2.2L20 14.5V18a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 3 5.2 2 2 0 0 1 5 3Z" />
    </svg>
  );
}

function IconoCampana() {
  return (
    <svg {...trazo} className="shrink-0 text-agua">
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 19a2 2 0 0 0 4 0" />
    </svg>
  );
}
