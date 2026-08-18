// Textos compartidos entre el mapa y la vista de lista

import { CATEGORIAS_OFERTA, CATEGORIAS_PEDIDO } from "./config";

export function etiquetaPedido(id: string): string {
  return CATEGORIAS_PEDIDO.find((c) => c.id === id)?.etiqueta ?? "Necesita ayuda";
}

export function etiquetaOferta(id: string): string {
  return CATEGORIAS_OFERTA.find((c) => c.id === id)?.etiqueta ?? id;
}

export function haceCuanto(iso: string): string {
  const min = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return `hace ${h} h`;
}

export function horaCorta(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

// El SMN usa niveles amarillo/naranja/rojo; CAP los codifica como severity
export function nivelAlerta(severidad: string): { texto: string; color: string } {
  switch (severidad) {
    case "Extreme":
      return { texto: "ALERTA ROJA", color: "#d9342b" };
    case "Severe":
      return { texto: "ALERTA NARANJA", color: "#ff6b35" };
    case "Moderate":
      return { texto: "ALERTA AMARILLA", color: "#d9a406" };
    default:
      return { texto: "AVISO", color: "#d9a406" };
  }
}
