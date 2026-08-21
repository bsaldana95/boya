import type { CategoriaOferta, CategoriaPedido } from "./config";

// ── Plan familiar ──────────────────────────────────────────────────────────

export interface DatosFamilia {
  descripcion: string; // texto libre: "somos cinco, mi suegra usa andador..."
  barrio: string;
  vivienda: "planta_baja" | "planta_alta" | "dos_plantas";
  vehiculo: boolean;
  mascotas: boolean;
}

export interface ItemPlan {
  texto: string;
  detalle?: string;
}

export interface PlanGenerado {
  titulo: string; // ej: "El plan de la familia de Marta"
  resumen: string; // 1-2 líneas: cómo leyó la IA a la familia
  integrantes: string[]; // ["Marta (movilidad reducida)", "2 perros", ...]
  fases: {
    hoy: ItemPlan[]; // preparate esta semana
    alerta: ItemPlan[]; // cuando hay alerta meteorológica
    durante: ItemPlan[]; // si el agua llega
    despues: ItemPlan[]; // cuando baja
  };
  mochila: string[]; // mochila de emergencia adaptada
  roles: { quien: string; hace: string }[];
  punto_encuentro: string;
}

export interface Familia {
  id: number;
  token: string;
  datos: DatosFamilia;
  plan: PlanGenerado;
  barrio: string;
  created_at: string;
}

// ── Red de ayuda ───────────────────────────────────────────────────────────

export interface Pedido {
  id: number;
  categoria: CategoriaPedido;
  detalle: string | null;
  lat: number;
  lng: number;
  estado: "activo" | "resuelto" | "expirado";
  en_camino: number;
  created_at: string;
}

export interface Oferta {
  id: number;
  nombre: string;
  categorias: CategoriaOferta[];
  detalle: string | null; // texto libre: "tengo una escalera y un carro"
  lat: number;
  lng: number;
  activo: boolean;
  created_at: string;
}

// ── Alertas SMN ────────────────────────────────────────────────────────────

export interface AlertaSMN {
  id_cap: string;
  titulo: string;
  severidad: string; // Minor | Moderate | Severe | Extreme
  urgencia: string;
  descripcion: string;
  instruccion: string;
  zonas: string[];
  vigencia_hasta: string | null;
  es_demo?: boolean;
}
