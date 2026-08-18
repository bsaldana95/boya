// Genera los íconos PWA (y el apple-touch-icon) desde el SVG de la boya.
// Uso: node scripts/generar-iconos.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

// El logo de src/components/Logo.tsx con colores resueltos, sobre fondo profundo
function svgBoya({ fondo = "#0e3a5c", margen = 0 }) {
  // margen: fracción del lado que queda libre alrededor (para maskable)
  const s = 48 / (1 - margen * 2);
  const off = (s - 48) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="${fondo}"/>
  <g transform="translate(${off},${off})">
    <circle cx="24" cy="24" r="20" fill="#ff6b35"/>
    <path d="M24 4a20 20 0 0 1 14.14 5.86L31.07 16.93A10 10 0 0 0 24 14V4Z" fill="#faf4e8"/>
    <path d="M44 24a20 20 0 0 1-5.86 14.14L31.07 31.07A10 10 0 0 0 34 24h10Z" fill="#faf4e8"/>
    <path d="M24 44a20 20 0 0 1-14.14-5.86l7.07-7.07A10 10 0 0 0 24 34v10Z" fill="#faf4e8"/>
    <path d="M4 24a20 20 0 0 1 5.86-14.14l7.07 7.07A10 10 0 0 0 14 24H4Z" fill="#faf4e8"/>
    <circle cx="24" cy="24" r="10" fill="#0e3a5c"/>
    <circle cx="24" cy="24" r="6.5" fill="#e3eef5"/>
    <path d="M18 24.5c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 2.4-1.1 3-.6"
      stroke="#16628f" stroke-width="1.8" stroke-linecap="round" fill="none"/>
  </g>
</svg>`;
}

// Insignia monocroma para la barra de estado de Android (silueta blanca)
const svgInsignia = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <path fill="#ffffff" fill-rule="evenodd" d="M24 2a22 22 0 1 1 0 44 22 22 0 0 1 0-44Zm0 12a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z"/>
</svg>`;

mkdirSync("public/iconos", { recursive: true });

const trabajos = [
  { svg: svgBoya({ margen: 0.09 }), tam: 192, salida: "public/iconos/icono-192.png" },
  { svg: svgBoya({ margen: 0.09 }), tam: 512, salida: "public/iconos/icono-512.png" },
  { svg: svgBoya({ margen: 0.2 }), tam: 512, salida: "public/iconos/icono-maskable-512.png" },
  { svg: svgBoya({ margen: 0.12 }), tam: 180, salida: "public/iconos/apple-touch-icon.png" },
  { svg: svgInsignia, tam: 96, salida: "public/iconos/insignia-96.png" },
];

for (const { svg, tam, salida } of trabajos) {
  await sharp(Buffer.from(svg)).resize(tam, tam).png().toFile(salida);
  console.log("✓", salida);
}
