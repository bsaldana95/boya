// La boya: anillo salvavidas naranja y crema
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="20" fill="var(--naranja)" />
      <path d="M24 4a20 20 0 0 1 14.14 5.86L31.07 16.93A10 10 0 0 0 24 14V4Z" fill="var(--crema)" />
      <path d="M44 24a20 20 0 0 1-5.86 14.14L31.07 31.07A10 10 0 0 0 34 24h10Z" fill="var(--crema)" />
      <path d="M24 44a20 20 0 0 1-14.14-5.86l7.07-7.07A10 10 0 0 0 24 34v10Z" fill="var(--crema)" />
      <path d="M4 24a20 20 0 0 1 5.86-14.14l7.07 7.07A10 10 0 0 0 14 24H4Z" fill="var(--crema)" />
      <circle cx="24" cy="24" r="10" fill="var(--profundo)" />
      <circle cx="24" cy="24" r="6.5" fill="var(--agua-claro)" />
      <path
        d="M18 24.5c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 2.4-1.1 3-.6"
        stroke="var(--agua)"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function Marca({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Logo size={size} />
      <span
        className="font-black tracking-tight text-profundo"
        style={{ fontSize: size * 0.72 }}
      >
        Boya
      </span>
    </span>
  );
}
