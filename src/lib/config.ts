// Configuración del piloto: Campana, Provincia de Buenos Aires.
// Para llevar Boya a otra ciudad alcanza con editar este archivo.

// Barrios reales de Campana con sus coordenadas (relevados de OpenStreetMap),
// para que lo que dice el censo coincida con dónde aparece en el mapa.
export const BARRIOS = [
  { nombre: "San Cayetano", lat: -34.15604, lng: -59.00627 },
  { nombre: "Santa Lucía", lat: -34.14672, lng: -59.00572 },
  { nombre: "Barrio Dálmine", lat: -34.16101, lng: -58.97464 },
  { nombre: "Villa Nueva", lat: -34.1821, lng: -58.96719 },
  { nombre: "Las Acacias", lat: -34.19729, lng: -58.96633 },
  { nombre: "Lubo", lat: -34.18735, lng: -58.9381 },
  { nombre: "Centro", lat: -34.1633, lng: -58.9592 },
] as const;

export const MUNICIPIO = {
  nombre: "Campana",
  provincia: "Buenos Aires",
  // Centro y zoom que encuadran todos los barrios del piloto
  centro: { lat: -34.1715, lng: -58.972 },
  zoom: 13,
  // Palabras que identifican a la zona en las alertas del SMN (áreas CAP)
  zonasAlertaSMN: ["Campana", "Zárate", "Exaltación de la Cruz", "Escobar"],
  telefonos: [
    { nombre: "Emergencias", numero: "911" },
    { nombre: "Defensa Civil", numero: "103" },
    { nombre: "CeMAV (reclamos)", numero: "0800-122-7171" },
    { nombre: "Bomberos", numero: "100" },
    { nombre: "Emergencias médicas", numero: "107" },
  ],
  barrios: [...BARRIOS.map((b) => b.nombre), "Otro barrio de Campana"],
} as const;

// Con qué necesita una mano una familia PARA PREPARARSE. Boya es prevención:
// todo esto se pide y se resuelve antes de que llueva, no durante la inundación.
export const CATEGORIAS_PEDIDO = [
  {
    id: "levantar_cosas",
    etiqueta: "Ayuda para levantar las cosas",
    ayuda: "Subir muebles, heladera o herramientas",
    icono: "levantar",
  },
  {
    id: "persona_mayor",
    etiqueta: "Vivo con una persona mayor o enferma",
    ayuda: "Para organizar cómo sale a tiempo",
    icono: "persona",
  },
  {
    id: "sin_transporte",
    etiqueta: "No tengo cómo salir si hay que evacuar",
    ayuda: "Necesito coordinar con alguien que tenga vehículo",
    icono: "salir",
  },
  {
    id: "materiales",
    etiqueta: "Me faltan materiales",
    ayuda: "Tarimas, bolsas, bomba, cinta",
    icono: "herramientas",
  },
  { id: "otro", etiqueta: "Otra cosa", ayuda: "Contanos qué necesitás", icono: "mano" },
] as const;

export type CategoriaPedido = (typeof CATEGORIAS_PEDIDO)[number]["id"];

export const CATEGORIAS_OFERTA = [
  { id: "planta_alta", etiqueta: "Tengo planta alta" },
  { id: "vehiculo", etiqueta: "Tengo auto o camioneta" },
  { id: "herramientas", etiqueta: "Tengo bomba o herramientas" },
  { id: "lugar", etiqueta: "Puedo recibir gente" },
  { id: "manos", etiqueta: "Puedo ir a dar una mano" },
] as const;

export type CategoriaOferta = (typeof CATEGORIAS_OFERTA)[number]["id"];

// Orden del panel: primero lo que más tarda en resolverse si no se prevé
export const PESO_CATEGORIA: Record<CategoriaPedido, number> = {
  persona_mayor: 3,
  sin_transporte: 3,
  levantar_cosas: 2,
  materiales: 2,
  otro: 1,
};

// Un pedido queda en el mapa 3 días: hay tiempo de sobra para coordinar
// entre vecinos antes de que llueva, y el mapa no se llena de cosas viejas.
export const HORAS_EXPIRACION_PEDIDO = 72;
