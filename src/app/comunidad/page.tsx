"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { CATEGORIAS_PEDIDO, MUNICIPIO } from "@/lib/config";
import { haceCuanto } from "@/lib/texto";

interface Datos {
  familias_con_plan: number;
  familias_por_barrio: { barrio: string; n: number }[];
  pedidos_activos: {
    id: number;
    categoria: string;
    detalle: string | null;
    en_camino: number;
    created_at: string;
  }[];
  pedidos_resueltos: number;
  vecinos_que_ayudan: number;
}

export default function Comunidad() {
  const [datos, setDatos] = useState<Datos | null>(null);

  useEffect(() => {
    fetch("/api/comunidad")
      .then((r) => r.json())
      .then(setDatos)
      .catch(() => {});
  }, []);

  return (
    <main className="flex-1 mx-auto w-full max-w-2xl p-5 pb-16">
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

      <h1 className="display text-[34px] mt-4 leading-[1.08]">Cómo viene la ciudad</h1>
      <p className="text-gris text-lg mt-2">
        El censo de {MUNICIPIO.nombre} en Boya: cuántas familias ya tienen su plan,
        cuántos vecinos se ofrecieron a dar una mano y quién está necesitando
        ayuda para prepararse.
      </p>

      {!datos ? (
        <p className="mt-8 text-gris text-lg animate-pulse">Cargando…</p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Tarjeta numero={datos.familias_con_plan} texto="familias con su plan listo" />
            <Tarjeta numero={datos.vecinos_que_ayudan} texto="vecinos que pueden ayudar" />
            <Tarjeta
              numero={datos.pedidos_activos.length}
              texto="piden ayuda para prepararse"
              acento
            />
            <Tarjeta numero={datos.pedidos_resueltos} texto="pedidos ya resueltos" />
          </div>

          {datos.familias_por_barrio.length > 0 && (
            <section className="tarjeta mt-5">
              <h2 className="display text-[21px] leading-tight">Familias con plan, por barrio</h2>
              <ul className="mt-3 space-y-2">
                {datos.familias_por_barrio.map((f) => (
                  <li key={f.barrio} className="flex justify-between text-lg">
                    <span>{f.barrio}</span>
                    <span className="font-black">{f.n}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="tarjeta mt-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="display text-[21px] leading-tight">
                Piden ayuda para prepararse
              </h2>
              <a
                href="/api/comunidad?csv=1"
                className="flex items-center rounded-xl bg-agua text-white font-bold px-3.5 min-h-11 text-sm shrink-0"
              >
                Bajar CSV
              </a>
            </div>
            <p className="text-gris mt-1">
              Personas mayores o enfermas primero, después por antigüedad. La lista se
              puede bajar en CSV para coordinar con quien esté organizando la ayuda.
            </p>
            {datos.pedidos_activos.length === 0 ? (
              <p className="mt-4 text-lg font-bold text-verde">
                Por ahora nadie pidió ayuda para prepararse.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-agua-claro">
                {datos.pedidos_activos.map((p) => (
                  <li key={p.id} className="py-3">
                    <p className="font-extrabold text-lg">
                      {CATEGORIAS_PEDIDO.find((c) => c.id === p.categoria)?.etiqueta ?? p.categoria}
                    </p>
                    {p.detalle && <p className="text-gris">{p.detalle}</p>}
                    <p className="text-sm text-gris mt-1">
                      {haceCuanto(p.created_at)}
                      {p.en_camino > 0 && (
                        <span className="text-verde font-bold">
                          {" "}· {p.en_camino} en camino
                        </span>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-6 rounded-2xl bg-agua-claro border-2 border-agua p-5">
            <h2 className="display text-[21px] leading-tight text-profundo">
              Sumá tu casa al censo
            </h2>
            <p className="text-lg mt-1">
              Armar tu plan lleva 3 minutos y suma a tu barrio a la red.
            </p>
            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              <Link href="/plan/nuevo" className="btn-primario flex-1">
                Armá tu plan
              </Link>
              <Link href="/mapa?ofrecer=1" className="btn flex-1 bg-verde text-white">
                Puedo ayudar
              </Link>
            </div>
          </section>
        </>
      )}
    </main>
  );
}

function Tarjeta({
  numero,
  texto,
  acento,
}: {
  numero: number;
  texto: string;
  acento?: boolean;
}) {
  return (
    <div
      className={`tarjeta relative overflow-hidden ${acento ? "!border-rojo/30" : ""}`}
    >
      {/* Halo de color detrás del número: da jerarquía sin cargar la tarjeta */}
      <span
        aria-hidden="true"
        className={`absolute -top-8 -left-6 h-24 w-24 rounded-full blur-2xl ${
          acento ? "bg-rojo/15" : "bg-agua/10"
        }`}
      />
      <p
        className={`display relative text-[42px] leading-none ${
          acento ? "text-rojo" : "text-agua"
        }`}
      >
        {numero}
      </p>
      <p className="relative text-gris font-semibold mt-1.5 leading-tight">{texto}</p>
    </div>
  );
}
