import Link from "next/link";
import { Marca } from "@/components/Logo";
import { MUNICIPIO } from "@/lib/config";

export const metadata = {
  title: "Teléfonos útiles — Boya",
};

// Los números a mano, tocables, y disponibles sin señal de datos
// (el service worker guarda esta página).
export default function Telefonos() {
  return (
    <main className="flex-1 mx-auto w-full max-w-2xl p-5 pb-16">
      <header className="flex items-center justify-between py-3">
        <Link href="/">
          <Marca size={34} />
        </Link>
        <Link href="/" className="text-agua font-bold">
          ← Inicio
        </Link>
      </header>

      <h1 className="display text-[34px] mt-4 leading-[1.08]">Teléfonos útiles</h1>
      <p className="text-gris text-lg mt-2">
        Tocá el número para llamar. Guardalos en tu agenda antes de necesitarlos.
      </p>

      <ul className="mt-5 space-y-3">
        {MUNICIPIO.telefonos.map((t) => (
          <li key={t.numero}>
            <a
              href={`tel:${t.numero.replace(/[^0-9]/g, "")}`}
              className="tarjeta flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
            >
              <span className="min-w-0">
                <span className="block font-black text-lg text-profundo leading-tight">
                  {t.nombre}
                </span>
                <span className="text-gris">Tocá para llamar</span>
              </span>
              {/* Los 0800 son largos: bajan un punto de tamaño para no apretar el nombre */}
              <span
                className={`font-black text-agua shrink-0 ${
                  t.numero.length > 6 ? "text-lg" : "text-2xl"
                }`}
              >
                {t.numero}
              </span>
            </a>
          </li>
        ))}
      </ul>

    </main>
  );
}
