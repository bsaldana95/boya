"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Marca } from "@/components/Logo";
import { CATEGORIAS_PEDIDO } from "@/lib/config";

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
      <header className="flex items-center justify-between py-3">
        <Link href="/">
          <Marca size={34} />
        </Link>
        <Link href="/" className="text-agua font-bold">
          ← Volver al mapa
        </Link>
      </header>

      <h1 className="text-3xl font-black mt-4">El barrio, preparado</h1>
      <p className="text-gris text-lg mt-2">
        Lo que el municipio releva casa por casa con papel, acá se arma solo:
        cuántas familias tienen plan y quién necesita ayuda ahora. Esta vista
        es un regalo para Defensa Civil.
      </p>

      {!datos ? (
        <p className="mt-8 text-gris text-lg animate-pulse">Cargando…</p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Tarjeta numero={datos.familias_con_plan} texto="familias con su plan listo" />
            <Tarjeta numero={datos.vecinos_que_ayudan} texto="vecinos que pueden ayudar" />
            <Tarjeta numero={datos.pedidos_activos.length} texto="pedidos de ayuda activos" acento />
            <Tarjeta numero={datos.pedidos_resueltos} texto="pedidos ya resueltos" />
          </div>

          {datos.familias_por_barrio.length > 0 && (
            <section className="tarjeta mt-5">
              <h2 className="text-xl font-black">Familias con plan, por barrio</h2>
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
              <h2 className="text-xl font-black">Pedidos activos, por prioridad</h2>
              <a
                href="/api/comunidad?csv=1"
                className="rounded-xl bg-agua text-white font-bold px-3 py-2 text-sm shrink-0"
              >
                Bajar CSV
              </a>
            </div>
            <p className="text-gris mt-1">
              Personas mayores o enfermas primero, después por antigüedad.
            </p>
            {datos.pedidos_activos.length === 0 ? (
              <p className="mt-4 text-lg font-bold text-verde">
                No hay pedidos de ayuda activos ahora mismo.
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
                      {new Date(p.created_at).toLocaleString("es-AR")}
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
    <div className={`tarjeta ${acento ? "border-2 border-rojo" : ""}`}>
      <p className={`text-4xl font-black ${acento ? "text-rojo" : "text-agua"}`}>{numero}</p>
      <p className="text-gris font-semibold mt-1 leading-tight">{texto}</p>
    </div>
  );
}
