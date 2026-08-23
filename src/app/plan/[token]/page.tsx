"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { Marca } from "@/components/Logo";
import { INSTRUCCIONES_ALERTA, MUNICIPIO } from "@/lib/config";
import type { AlertaSMN, ItemPlan, PlanGenerado } from "@/lib/types";

interface Respuesta {
  plan: PlanGenerado;
  barrio: string;
  alerta: AlertaSMN | null;
}

const FASES: { clave: keyof PlanGenerado["fases"]; titulo: string; sub: string }[] = [
  { clave: "hoy", titulo: "Preparate esta semana", sub: "Antes de que llueva" },
  { clave: "alerta", titulo: "Cuando hay alerta", sub: "Las horas antes de la tormenta" },
  { clave: "durante", titulo: "Si el agua llega", sub: "Durante la emergencia" },
  { clave: "despues", titulo: "Cuando el agua baja", sub: "Después" },
];

export default function MiPlan() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<Respuesta | null>(null);
  const [error, setError] = useState(false);
  const [hechos, setHechos] = useState<Record<string, boolean>>({});
  const [copiado, setCopiado] = useState(false);
  // La alerta entra como aviso a pantalla completa: si hay una vigente es lo
  // primero y lo único que se ve, hasta que la cerrás y aparece el plan.
  const [alertaVista, setAlertaVista] = useState(false);

  useEffect(() => {
    fetch(`/api/plan/${token}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Respuesta) => {
        setData(d);
        // Recién armado: se ve el plan, no el aviso. Interrumpir con una alerta
        // a pantalla completa justo cuando terminás de armarlo tapa lo único
        // que la persona está esperando ver.
        try {
          if (sessionStorage.getItem("boya_plan_recien") === token) {
            sessionStorage.removeItem("boya_plan_recien");
            setAlertaVista(true);
          }
        } catch {}
      })
      .catch(() => setError(true));
    try {
      setHechos(JSON.parse(localStorage.getItem(`boya_hechos_${token}`) ?? "{}"));
    } catch {}
  }, [token]);

  const marcar = useCallback(
    (clave: string) => {
      setHechos((prev) => {
        const sig = { ...prev, [clave]: !prev[clave] };
        localStorage.setItem(`boya_hechos_${token}`, JSON.stringify(sig));
        return sig;
      });
    },
    [token],
  );

  async function compartir() {
    const url = window.location.href;
    const texto = "Nuestro plan de emergencia para las lluvias, armado con Boya:";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Nuestro plan — Boya", text: texto, url });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(`${texto} ${url}`);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  }

  if (error) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
        <Marca size={44} />
        <h1 className="display text-[26px] leading-tight">No encontramos ese plan</h1>
        <Link href="/plan/nuevo" className="btn-primario">
          Armar un plan nuevo
        </Link>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center gap-4 p-8">
        <div className="animate-pulse">
          <Marca size={44} />
        </div>
        <p className="text-gris text-lg">Cargando tu plan…</p>
      </main>
    );
  }

  const { plan, alerta } = data;

  return (
    <main className="flex-1 mx-auto w-full max-w-2xl p-5 pb-20">
      <Encabezado
        accion={
          <Link
            href="/mapa"
            className="flex items-center rounded-xl bg-agua text-white font-extrabold px-3.5 min-h-11 text-sm"
          >
            Ver el mapa
          </Link>
        }
      />

      {alerta && !alertaVista && (
        <AvisoAlerta alerta={alerta} onCerrar={() => setAlertaVista(true)} />
      )}

      <h1 className="display text-[34px] mt-6 leading-[1.08]">{plan.titulo}</h1>
      <p className="text-gris text-lg mt-2">{plan.resumen}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        {plan.integrantes.map((p) => (
          <span
            key={p}
            className="rounded-full bg-agua-claro text-profundo font-bold px-3 py-1.5"
          >
            {p}
          </span>
        ))}
      </div>

      <div className="mt-5 flex gap-3 no-imprimir">
        <button type="button" onClick={() => window.print()} className="btn-secundario flex-1">
          Imprimir
        </button>
        <button type="button" onClick={compartir} className="btn-primario flex-1">
          {copiado ? "¡Link copiado!" : "Compartir"}
        </button>
      </div>

      <p className="mt-3 text-sm text-gris text-center no-imprimir">
        Este plan queda guardado en tu teléfono: se abre aunque te quedes sin señal.
      </p>

      {FASES.map(({ clave, titulo, sub }) => (
        <section key={clave} className="tarjeta mt-5">
          <h2 className="display text-[21px] leading-tight">{titulo}</h2>
          <p className="text-gris font-semibold">{sub}</p>
          <ul className="mt-3 space-y-1">
            {plan.fases[clave].map((item, i) => (
              <ItemCheck
                key={i}
                item={item}
                hecho={Boolean(hechos[`${clave}_${i}`])}
                onToggle={() => marcar(`${clave}_${i}`)}
              />
            ))}
          </ul>
        </section>
      ))}

      <section className="tarjeta mt-5">
        <h2 className="display text-[21px] leading-tight">La mochila de emergencia</h2>
        <p className="text-gris font-semibold">Armada para tu familia. Dejala a mano.</p>
        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          {plan.mochila.map((item, i) => (
            <ItemCheck
              key={i}
              item={{ texto: item }}
              hecho={Boolean(hechos[`mochila_${i}`])}
              onToggle={() => marcar(`mochila_${i}`)}
            />
          ))}
        </ul>
      </section>

      {plan.roles.length > 0 && (
        <section className="tarjeta mt-5">
          <h2 className="display text-[21px] leading-tight">Quién hace qué</h2>
          <ul className="mt-3 space-y-2">
            {plan.roles.map((rol, i) => (
              <li key={i} className="text-lg">
                <span className="font-extrabold">{rol.quien}:</span> {rol.hace}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="tarjeta mt-5">
        <h2 className="display text-[21px] leading-tight">Punto de encuentro</h2>
        <p className="text-lg mt-1">{plan.punto_encuentro}</p>
      </section>

      <section className="tarjeta mt-5">
        <h2 className="display text-[21px] leading-tight">Teléfonos útiles</h2>
        <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4">
          {MUNICIPIO.telefonos.map((t) => (
            <li key={t.numero}>
              {/* Toda la fila es tocable: en el celular se llama de un toque */}
              <a
                href={`tel:${t.numero.replace(/[^0-9]/g, "")}`}
                className="flex items-center justify-between gap-2 min-h-11 text-lg"
              >
                <span className="font-semibold">{t.nombre}</span>
                <span className="font-black text-agua shrink-0">{t.numero}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 rounded-2xl bg-verde/10 border-2 border-verde p-5 no-imprimir">
        <h2 className="display text-[21px] leading-tight text-verde">¿Podés dar una mano?</h2>
        <p className="text-lg mt-1">
          Si tenés planta alta, vehículo o herramientas, sumate al mapa del
          barrio. Cuando alguien pida ayuda, va a saber que estás cerca.
        </p>
        <Link
          href="/mapa?ofrecer=1"
          className="btn mt-4 bg-verde text-white w-full shadow-[0_6px_18px_rgb(30_142_90/0.32)]"
        >
          Sumarme al mapa de ayuda
        </Link>
      </section>
    </main>
  );
}

// Aviso de alerta: ocupa la pantalla entera. Cuando el SMN publica algo, eso
// es lo único que importa hasta que lo leíste; el plan queda esperando atrás.
function AvisoAlerta({
  alerta,
  onCerrar,
}: {
  alerta: AlertaSMN;
  onCerrar: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Alerta del Servicio Meteorológico"
      className="fixed inset-0 z-[2000] grid place-items-center bg-abismo/80 backdrop-blur-md p-4"
    >
      <div className="agua-profunda grano entra relative overflow-hidden w-full max-w-lg rounded-3xl text-white p-6 shadow-[var(--sombra-alta)] ring-2 ring-naranja/70">
        <div className="relative z-10">
          <p className="flex items-center gap-2 font-black text-naranja uppercase tracking-wide text-sm">
            <IconoAlerta />
            Alerta del Servicio Meteorológico
          </p>
          {alerta.es_demo && (
            <p className="text-[11px] font-bold text-agua-claro/80 mt-1">
              Demostración con una alerta real archivada
            </p>
          )}
          <h2 className="display text-[28px] leading-tight mt-1.5">{alerta.titulo}</h2>
          <p className="mt-3 font-bold text-agua-claro">Por dónde empezar, ahora:</p>
          <ul className="mt-3 space-y-2.5">
            {INSTRUCCIONES_ALERTA.map((inst, i) => (
              <li key={i} className="flex gap-3 text-lg leading-snug">
                <span className="display shrink-0 grid h-7 w-7 place-items-center rounded-full bg-naranja text-white text-[15px]">
                  {i + 1}
                </span>
                <span className="pt-0.5">{inst}</span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onCerrar} className="btn-primario w-full mt-6">
            Ver mi plan
          </button>
        </div>
      </div>
    </div>
  );
}

function IconoAlerta() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.5 22 20.5H2L12 3.5ZM12 10v4M12 17.5v.4" />
    </svg>
  );
}

function ItemCheck({
  item,
  hecho,
  onToggle,
}: {
  item: ItemPlan;
  hecho: boolean;
  onToggle: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        className="flex items-start gap-3 py-2 text-left w-full"
      >
        <span
          aria-hidden="true"
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 text-white font-black ${
            hecho ? "bg-verde border-verde" : "border-agua-claro bg-white"
          }`}
        >
          {hecho ? "✓" : ""}
        </span>
        <span className={`text-lg leading-snug ${hecho ? "line-through text-gris" : ""}`}>
          {item.texto}
          {item.detalle && (
            <span className="block text-base text-gris">{item.detalle}</span>
          )}
        </span>
      </button>
    </li>
  );
}
