import Link from "next/link";
import { Marca } from "./Logo";

// Encabezado común de las pantallas internas: siempre la misma altura, el mismo
// gesto de volver a la izquierda y, si hace falta, una acción a la derecha.
export function Encabezado({ accion }: { accion?: React.ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 h-14 no-imprimir">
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
      {accion}
    </header>
  );
}
