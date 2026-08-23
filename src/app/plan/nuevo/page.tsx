"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Encabezado } from "@/components/Encabezado";
import { Logo } from "@/components/Logo";
import { MUNICIPIO } from "@/lib/config";

const EJEMPLO =
  'Por ejemplo: "Somos cuatro. Mi mamá tiene 78 años y usa andador. Los chicos tienen 6 y 9. Tenemos un perro grande. Cuando llueve fuerte se junta agua en la esquina."';

type Vivienda = "planta_baja" | "planta_alta" | "dos_plantas";

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>; resultIndex: number }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export default function NuevoPlan() {
  const router = useRouter();
  const [descripcion, setDescripcion] = useState("");
  const [barrio, setBarrio] = useState<string>(MUNICIPIO.barrios[0]);
  const [vivienda, setVivienda] = useState<Vivienda>("planta_baja");
  const [vehiculo, setVehiculo] = useState(false);
  const [mascotas, setMascotas] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState("");
  const [grabando, setGrabando] = useState(false);
  const [hayVoz, setHayVoz] = useState(false);
  const recRef = useRef<RecognitionLike | null>(null);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => RecognitionLike;
      webkitSpeechRecognition?: new () => RecognitionLike;
    };
    setHayVoz(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  function toggleDictado() {
    const w = window as unknown as {
      SpeechRecognition?: new () => RecognitionLike;
      webkitSpeechRecognition?: new () => RecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    if (grabando) {
      recRef.current?.stop();
      setGrabando(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = "es-AR";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let texto = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) texto += e.results[i][0].transcript + " ";
      }
      if (texto) setDescripcion((prev) => (prev ? prev + " " : "") + texto.trim());
    };
    rec.onend = () => setGrabando(false);
    rec.onerror = () => setGrabando(false);
    recRef.current = rec;
    rec.start();
    setGrabando(true);
  }

  async function generar() {
    if (!descripcion.trim()) {
      setError("Contanos un poco de tu familia para poder armar el plan.");
      return;
    }
    setError("");
    setGenerando(true);
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ descripcion, barrio, vivienda, vehiculo, mascotas }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      localStorage.setItem("boya_plan_token", data.token);
      // Avisamos que el plan se acaba de crear: al llegar, lo primero que tiene
      // que ver es SU plan. Si justo hay una alerta del SMN vigente, el aviso a
      // pantalla completa espera a la próxima vez que entre.
      sessionStorage.setItem("boya_plan_recien", data.token);
      router.push(`/plan/${data.token}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo salió mal. Probá de nuevo.");
      setGenerando(false);
    }
  }

  if (generando) {
    return (
      <main className="agua-profunda grano fixed inset-0 flex flex-col items-center justify-center gap-6 p-8 text-center text-white">
        <div className="relative z-10 flex flex-col items-center gap-5">
          <span className="flota inline-block">
            <Logo size={72} />
          </span>
          <h1 className="display text-[28px] leading-tight">
            Armando el plan de tu familia…
          </h1>
          <p className="text-agua-claro max-w-sm text-lg leading-snug">
            Estamos leyendo lo que nos contaste y preparando un plan hecho a
            medida. Son unos segundos.
          </p>
          {/* Barra indeterminada: da señal de progreso durante la espera larga */}
          <span
            aria-hidden="true"
            className="mt-1 block h-1.5 w-52 overflow-hidden rounded-full bg-white/15"
          >
            <span className="barra-viaja block h-full w-1/3 rounded-full bg-naranja" />
          </span>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 mx-auto w-full max-w-xl p-5 pb-16">
      <Encabezado />

      <h1 className="display text-[34px] mt-4 leading-[1.08]">
        El plan de tu familia, en 3 minutos
      </h1>
      <p className="text-gris text-lg mt-2">
        Contanos cómo es tu familia, como se lo contarías a un vecino. Con eso
        armamos un plan de emergencia hecho para ustedes.
      </p>

      <section className="mt-6">
        <label htmlFor="descripcion" className="font-extrabold text-lg">
          ¿Quiénes viven en tu casa?
        </label>
        <textarea
          id="descripcion"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder={EJEMPLO}
          rows={6}
          maxLength={3000}
          className="mt-2 w-full rounded-2xl border-2 border-agua-claro bg-white p-4 text-lg outline-none focus:border-agua"
        />
        {hayVoz && (
          <button
            type="button"
            onClick={toggleDictado}
            className={`mt-2 w-full ${grabando ? "btn bg-rojo text-white" : "btn-secundario"}`}
          >
            <MicIcono />
            {grabando ? "Escuchando… tocá para frenar" : "Contalo hablando"}
          </button>
        )}
      </section>

      <section className="mt-6">
        <p className="font-extrabold text-lg">¿En qué barrio están?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {MUNICIPIO.barrios.map((b) => (
            <Chip key={b} activo={barrio === b} onClick={() => setBarrio(b)}>
              {b}
            </Chip>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <p className="font-extrabold text-lg">La casa es…</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip activo={vivienda === "planta_baja"} onClick={() => setVivienda("planta_baja")}>
            De una planta
          </Chip>
          <Chip activo={vivienda === "dos_plantas"} onClick={() => setVivienda("dos_plantas")}>
            De dos plantas
          </Chip>
          <Chip activo={vivienda === "planta_alta"} onClick={() => setVivienda("planta_alta")}>
            Un piso alto
          </Chip>
        </div>
      </section>

      <section className="mt-6 flex flex-wrap gap-2">
        <Chip activo={vehiculo} onClick={() => setVehiculo(!vehiculo)}>
          {vehiculo ? "✓ " : ""}Tenemos auto o camioneta
        </Chip>
        <Chip activo={mascotas} onClick={() => setMascotas(!mascotas)}>
          {mascotas ? "✓ " : ""}Tenemos mascotas
        </Chip>
      </section>

      {error && (
        <p className="mt-4 rounded-xl bg-rojo/10 text-rojo font-bold p-3">{error}</p>
      )}

      <button type="button" onClick={generar} className="btn-primario w-full mt-8 text-xl">
        Armar nuestro plan
      </button>
      <p className="text-center text-gris mt-3">
        Es gratis y no te pedimos ningún dato personal.
      </p>
    </main>
  );
}

function Chip({
  activo,
  onClick,
  children,
}: {
  activo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2.5 font-bold text-base border-2 transition-colors ${
        activo
          ? "bg-agua text-white border-agua"
          : "bg-white text-profundo border-agua-claro"
      }`}
    >
      {children}
    </button>
  );
}

function MicIcono() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path
        d="M5 11a7 7 0 0 0 14 0M12 18v3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
