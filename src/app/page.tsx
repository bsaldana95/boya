"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Ola } from "@/components/Ola";
import { MUNICIPIO } from "@/lib/config";
import { activarAvisos, estadoAvisos, type EstadoAvisos } from "@/lib/push-cliente";
import { horaCorta, nivelAlerta } from "@/lib/texto";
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

  const nivel = alerta ? nivelAlerta(alerta.severidad) : null;

  return (
    <main className="flex-1 flex flex-col pb-36">
      {/* ── Hero: el agua profunda, la boya que flota y el estado del cielo ── */}
      <header className="agua-profunda grano relative overflow-hidden text-white">
        <div className="relative z-10 mx-auto w-full max-w-2xl px-5 pt-7 pb-2">
          <div className="entra flex items-center gap-3">
            <span className="flota inline-block">
              <Logo size={44} />
            </span>
            <span className="display text-[34px] leading-none text-white">Boya</span>
          </div>

          <h1
            className="entra display mt-6 text-[34px] leading-[1.06] text-white"
            style={{ "--demora": "70ms" } as React.CSSProperties}
          >
            Cuando el agua llega,
            <br />
            ya es tarde para organizarse.
          </h1>
          <p
            className="entra mt-3 text-[17px] leading-snug text-agua-claro"
            style={{ "--demora": "140ms" } as React.CSSProperties}
          >
            Se espera un El Niño fuerte, con más lluvias entre septiembre y diciembre.
            Boya prepara a tu familia y organiza a tu barrio <strong className="text-white">antes</strong>.
          </p>

          {/* Estado del cielo, en vidrio sobre el agua */}
          <div
            className="entra mt-5 mb-7"
            style={{ "--demora": "210ms" } as React.CSSProperties}
          >
            {alerta && nivel ? (
              <Link
                href={tengoPlan ? `/plan/${tengoPlan}` : "/plan/nuevo"}
                className="pastilla-vidrio block rounded-2xl p-3.5"
              >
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
                    className="text-[11px] font-black tracking-wider px-2 py-0.5 rounded-md"
                    style={{ background: nivel.color }}
                  >
                    {nivel.texto}
                  </span>
                  {alerta.es_demo && (
                    <span className="text-[11px] font-bold text-agua-claro border border-white/25 rounded-md px-1.5 py-0.5">
                      DEMO · alerta real archivada
                    </span>
                  )}
                  {chequeado && (
                    <span className="ml-auto text-[11px] text-agua-claro font-semibold">
                      {horaCorta(chequeado)}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 font-black leading-tight">{alerta.titulo}</p>
                <p className="text-sm text-agua-claro leading-snug">
                  Alerta del SMN para {MUNICIPIO.nombre}.{" "}
                  <span className="text-naranja font-bold underline">
                    {tengoPlan ? "Ver qué hacer" : "Armá tu plan"}
                  </span>
                </p>
              </Link>
            ) : (
              <div className="pastilla-vidrio flex items-center gap-2.5 rounded-2xl px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-verde shrink-0" aria-hidden="true" />
                <p className="text-sm font-bold">Sin alertas del SMN en tu zona</p>
                {chequeado && (
                  <p className="ml-auto text-xs text-agua-claro font-semibold">
                    {horaCorta(chequeado)}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
        <Ola className="relative z-10 -mb-px" />
      </header>

      <div className="mx-auto w-full max-w-2xl px-5">
        {/* Acción principal: el plan */}
        <Link
          href={tengoPlan ? `/plan/${tengoPlan}` : "/plan/nuevo"}
          className="entra btn-primario tarjeta-tocable -mt-3 flex w-full items-center gap-3.5 !rounded-3xl !px-5 !py-5 text-left"
          style={{ "--demora": "280ms" } as React.CSSProperties}
        >
          <span className="rounded-2xl bg-white/20 p-2.5 shrink-0">
            <IconoPlan />
          </span>
          <span className="flex-1">
            <span className="display block text-[21px] leading-tight text-white">
              {tengoPlan ? "Ver mi plan" : "Armá el plan de tu familia"}
            </span>
            <span className="block text-[15px] font-semibold leading-snug text-white/90 mt-0.5">
              {tengoPlan
                ? "Siempre a mano, y funciona sin señal."
                : "Contanos cómo viven y en 3 minutos lo tenés."}
            </span>
          </span>
          <span className="text-2xl font-black text-white/80" aria-hidden="true">›</span>
        </Link>

        {/* El resto de los accesos */}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Acceso
            href="/mapa"
            titulo="Mapa del barrio"
            detalle="Quién necesita y quién puede ayudar"
            demora={340}
          >
            <IconoMapa />
          </Acceso>
          <Acceso
            href="/mapa?ofrecer=1"
            titulo="Puedo ayudar"
            detalle="Sumate a la red del barrio"
            color="verde"
            demora={390}
          >
            <IconoManos />
          </Acceso>
          <Acceso
            href="/comunidad"
            titulo="Comunidad"
            detalle="Cómo viene la preparación"
            demora={440}
          >
            <IconoComunidad />
          </Acceso>
          <Acceso
            href="/telefonos"
            titulo="Teléfonos útiles"
            detalle="Emergencias y Defensa Civil"
            demora={490}
          >
            <IconoTelefono />
          </Acceso>
        </div>

        {/* Avisos */}
        {avisos === "disponible" && (
          <section
            className="entra tarjeta mt-3 flex items-center gap-3"
            style={{ "--demora": "540ms" } as React.CSSProperties}
          >
            <span className="rounded-2xl bg-agua-claro p-2.5 text-agua shrink-0">
              <IconoCampana />
            </span>
            <div className="flex-1">
              <p className="display text-[17px] leading-tight text-profundo">
                Activá los avisos
              </p>
              <p className="text-gris leading-snug text-[15px]">
                Te avisamos si el SMN saca una alerta y si un vecino cerca necesita ayuda.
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
          <section
            className="entra tarjeta mt-3 flex items-center gap-3"
            style={{ "--demora": "540ms" } as React.CSSProperties}
          >
            <span className="rounded-2xl bg-agua-claro p-2.5 text-agua shrink-0">
              <IconoCampana />
            </span>
            <p className="text-gris leading-snug flex-1 text-[15px]">
              <span className="display text-[17px] text-profundo">Avisos en iPhone: </span>
              tocá Compartir abajo y después «Agregar a inicio». Abrí Boya desde ese ícono.
            </p>
          </section>
        )}

        {/* Cómo viene el barrio */}
        {resumen && (resumen.familias > 0 || resumen.ayudan > 0) && (
          <Link
            href="/comunidad"
            className="entra mt-4 flex items-stretch gap-3 rounded-2xl border-2 border-dashed border-agua/25 p-4"
            style={{ "--demora": "590ms" } as React.CSSProperties}
          >
            <Cifra numero={resumen.familias} texto={resumen.familias === 1 ? "familia con plan" : "familias con plan"} />
            <span className="w-px bg-agua/15" aria-hidden="true" />
            <Cifra
              numero={resumen.ayudan}
              texto={resumen.ayudan === 1 ? "vecino puede ayudar" : "vecinos pueden ayudar"}
              verde
            />
          </Link>
        )}

        <p className="text-center text-sm text-gris mt-5 leading-snug">
          Gratis y sin registro. Lo que contás de tu familia queda solo en tu plan privado.
        </p>
      </div>

      {/* La emergencia, siempre a un toque */}
      <div className="fixed bottom-0 inset-x-0 z-[1000] border-t border-agua-claro bg-white/95 backdrop-blur p-3 pb-4">
        <div className="mx-auto w-full max-w-2xl flex gap-3">
          <Link href="/mapa?panico=1" className="btn-panico flex-[2] text-xl">
            NECESITO AYUDA
          </Link>
          <Link
            href="/mapa?ofrecer=1"
            className="btn flex-1 bg-verde text-white shadow-[0_6px_18px_rgb(30_142_90/0.32)]"
          >
            Puedo ayudar
          </Link>
        </div>
      </div>
    </main>
  );
}

function Cifra({
  numero,
  texto,
  verde,
}: {
  numero: number;
  texto: string;
  verde?: boolean;
}) {
  return (
    <span className="flex-1 text-center">
      <span
        className={`display block text-[30px] leading-none ${verde ? "text-verde" : "text-agua"}`}
      >
        {numero}
      </span>
      <span className="block text-[13px] font-bold text-gris leading-tight mt-1">{texto}</span>
    </span>
  );
}

function Acceso({
  href,
  titulo,
  detalle,
  color = "agua",
  demora,
  children,
}: {
  href: string;
  titulo: string;
  detalle: string;
  color?: "agua" | "verde";
  demora: number;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="entra tarjeta tarjeta-tocable flex flex-col !p-4"
      style={{ "--demora": `${demora}ms` } as React.CSSProperties}
    >
      <span
        className={`rounded-2xl p-2.5 w-fit ${
          color === "verde" ? "bg-verde/10 text-verde" : "bg-agua-claro text-agua"
        }`}
      >
        {children}
      </span>
      <span className="display text-[17px] text-profundo mt-2.5 leading-tight">{titulo}</span>
      <span className="text-gris text-[14px] leading-snug mt-0.5">{detalle}</span>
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
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
};

function IconoPlan() {
  return (
    <svg {...trazo} width={28} height={28} className="text-white">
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
    <svg {...trazo}>
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 19a2 2 0 0 0 4 0" />
    </svg>
  );
}
