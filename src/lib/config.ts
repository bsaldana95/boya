// Configuración del piloto: Campana, Provincia de Buenos Aires.
// Para llevar Boya a otra ciudad alcanza con editar este archivo.

export const MUNICIPIO = {
  nombre: "Campana",
  provincia: "Buenos Aires",
  // Centro del mapa (ciudad de Campana) y zoom inicial
  centro: { lat: -34.1633, lng: -58.9592 },
  zoom: 14,
  // Palabras que identifican a la zona en las alertas del SMN (áreas CAP)
  zonasAlertaSMN: ["Campana", "Zárate", "Exaltación de la Cruz", "Escobar"],
  telefonos: [
    { nombre: "Emergencias", numero: "911" },
    { nombre: "Defensa Civil", numero: "103" },
    { nombre: "CeMAV (reclamos)", numero: "0800-122-7171" },
    { nombre: "Bomberos", numero: "100" },
    { nombre: "Emergencias médicas", numero: "107" },
  ],
  // Barrios con riesgo hídrico documentado (obras/censo 2026) + resto
  barrios: [
    "San Cayetano",
    "San Luciano",
    "Los Pioneros",
    "Canal Irigoyen / zona ribereña",
    "Centro",
    "Otro barrio de Campana",
  ],
} as const;

export const CATEGORIAS_PEDIDO = [
  { id: "agua_en_casa", etiqueta: "Me entra agua a la casa", icono: "agua" },
  { id: "necesito_salir", etiqueta: "Necesito salir de acá", icono: "salir" },
  { id: "persona_mayor", etiqueta: "Persona mayor o enferma", icono: "persona" },
  { id: "otro", etiqueta: "Otra urgencia", icono: "sos" },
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

// Prioridad para el panel: más alto = más urgente
export const PESO_CATEGORIA: Record<CategoriaPedido, number> = {
  persona_mayor: 3,
  agua_en_casa: 2,
  necesito_salir: 2,
  otro: 1,
};

// Un pedido de ayuda expira a las 12 horas si nadie lo resuelve
export const HORAS_EXPIRACION_PEDIDO = 12;
