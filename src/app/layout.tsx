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
  title: "Boya — El barrio preparado para El Niño",
  description:
    "Armá el plan de emergencia de tu familia en 3 minutos, pedí ayuda con un botón y mirá las alertas del SMN. Gratis, para Campana.",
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
