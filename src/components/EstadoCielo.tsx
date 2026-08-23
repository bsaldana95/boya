"use client";

import Link from "next/link";
import { MUNICIPIO } from "@/lib/config";
import { horaCorta, nivelAlerta } from "@/lib/texto";
import type { AlertaSMN } from "@/lib/types";

// El estado del cielo: cuando hay alerta manda; cuando no, la calma también
// es información (y recuerda que este es el momento de prepararse).
export function EstadoCielo({
  alerta,
  chequeado,
  tengoPlan,
}: {
  alerta: AlertaSMN | null;
  chequeado: string | null;
  tengoPlan: string | null;
}) {
  if (!alerta) {
    // Mientras no volvió la consulta al SMN no sabemos si hay alerta: decir
    // "sin alertas" ahí sería afirmar algo que todavía no chequeamos.
    const chequeando = !chequeado;
    return (
      <div className="bg-white/95 border-b border-agua-claro px-4 py-2 flex items-center gap-2">
        <span
          className={`h-2.5 w-2.5 rounded-full shrink-0 ${chequeando ? "bg-gris animate-pulse" : "bg-verde"}`}
          aria-hidden="true"
        />
        <p className="text-sm font-bold text-profundo">
          {chequeando
            ? "Chequeando el Servicio Meteorológico…"
            : "Sin alertas del SMN en tu zona"}
        </p>
        {chequeado && (
          <p className="ml-auto text-xs text-gris font-semibold">
            Chequeado {horaCorta(chequeado)}
          </p>
        )}
      </div>
    );
  }

  const nivel = nivelAlerta(alerta.severidad);
  return (
    <div className="bg-profundo text-white px-4 py-3">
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
            {"Ver qué hacer en mi plan →"}
          </Link>
        ) : (
          <Link href="/plan/nuevo" className="underline font-bold text-naranja">
            {"Armá tu plan →"}
          </Link>
        )}
      </p>
    </div>
  );
}
