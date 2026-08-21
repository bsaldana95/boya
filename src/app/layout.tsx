import type { Metadata, Viewport } from "next";
import { Nunito, Outfit } from "next/font/google";
import { RegistroSW } from "@/components/RegistroSW";
import "./globals.css";

// Nunito para leer (alta legibilidad), Outfit para los títulos (impacto)
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "Boya — Una ciudad organizada antes de las lluvias",
  description:
    "Armá el plan de tu familia en 3 minutos, pedí una mano a los vecinos para dejar tu casa lista y seguí las alertas del SMN. Gratis, para Campana.",
  appleWebApp: {
    capable: true,
    title: "Boya",
    statusBarStyle: "black-translucent",
  },
  icons: {
    apple: "/iconos/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0e3a5c",
  width: "device-width",
  initialScale: 1,
  // La app usa toda la pantalla; el CSS respeta las zonas seguras del teléfono
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${nunito.variable} ${outfit.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <RegistroSW />
        {children}
      </body>
    </html>
  );
}
