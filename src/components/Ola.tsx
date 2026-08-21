// La superficie del agua: dos capas a distinta velocidad. La de atrás es agua
// clara (cresta), la de adelante cierra contra el fondo de la página.
// El patrón se dibuja al doble de ancho y se desplaza medio ancho: el loop es
// continuo y no se ve el corte.
export function Ola({ className = "" }: { className?: string }) {
  const onda =
    "M0 34 C 45 8, 90 8, 135 26 C 180 44, 225 52, 270 40 C 315 28, 360 8, 405 16 " +
    "C 450 24, 495 48, 540 46 C 585 44, 630 22, 675 16 C 697 13, 710 16, 720 20 " +
    "L720 72 L0 72 Z";
  return (
    <div className={`pointer-events-none select-none ${className}`} aria-hidden="true">
      <div className="relative h-[58px] overflow-hidden">
        <svg
          className="ola-lenta absolute inset-x-0 bottom-[7px] h-full w-[200%]"
          viewBox="0 0 720 72"
          preserveAspectRatio="none"
          fill="none"
        >
          <path d={onda} fill="var(--agua-brillo)" opacity="0.55" />
          <path d={onda} fill="var(--agua-brillo)" opacity="0.55" transform="translate(360)" />
        </svg>
        <svg
          className="ola absolute inset-0 h-full w-[200%]"
          viewBox="0 0 720 72"
          preserveAspectRatio="none"
          fill="none"
        >
          <path d={onda} fill="var(--crema)" />
          <path d={onda} fill="var(--crema)" transform="translate(360)" />
        </svg>
      </div>
    </div>
  );
}
