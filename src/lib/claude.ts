// Toda la IA de Boya pasa por acá. La API key vive SOLO en el servidor.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { MUNICIPIO } from "./config";
import type { AlertaSMN, DatosFamilia, PlanGenerado } from "./types";

const client = new Anthropic();

// Se puede bajar a claude-sonnet-5 / claude-haiku-4-5 vía env para ahorrar costo
const MODEL = process.env.BOYA_MODEL || "claude-opus-5";

// ── Schema del plan (structured outputs: la respuesta SIEMPRE valida) ──────

const ItemPlanSchema = z.object({
  texto: z.string().describe("La acción, en voseo, corta y concreta"),
  detalle: z
    .string()
    .optional()
    .describe("Aclaración breve solo si hace falta"),
});

const PlanSchema = z.object({
  titulo: z
    .string()
    .describe('Título cálido y personal, ej: "El plan de la familia de Marta"'),
  resumen: z
    .string()
    .describe("1-2 líneas: cómo entendiste a esta familia y su situación"),
  integrantes: z
    .array(z.string())
    .describe(
      'Quiénes componen el hogar con lo relevante, ej: "Marta (usa andador)", "2 perros"',
    ),
  fases: z.object({
    hoy: z.array(ItemPlanSchema).describe("Preparate esta semana (5-8 ítems)"),
    alerta: z
      .array(ItemPlanSchema)
      .describe("Cuando hay alerta meteorológica (4-6 ítems)"),
    durante: z.array(ItemPlanSchema).describe("Si el agua llega (4-6 ítems)"),
    despues: z.array(ItemPlanSchema).describe("Cuando el agua baja (3-5 ítems)"),
  }),
  mochila: z
    .array(z.string())
    .describe("Mochila de emergencia ADAPTADA a esta familia (8-12 ítems)"),
  roles: z.array(
    z.object({
      quien: z.string(),
      hace: z.string().describe("Su responsabilidad en la emergencia"),
    }),
  ),
  punto_encuentro: z
    .string()
    .describe(
      "Sugerencia de punto de encuentro familiar (lugar alto/seguro genérico si no hay dato)",
    ),
});

const SYSTEM_PLAN = `Sos parte de Boya, una herramienta comunitaria de prevención de inundaciones para ${MUNICIPIO.nombre}, provincia de ${MUNICIPIO.provincia} (Argentina). Se esperan más lluvias de lo habitual y hay barrios que se anegan.

Tu tarea: a partir de cómo una familia describe su situación, armar SU plan personalizado. No un checklist genérico: el de ELLOS.

Reglas:
- Tono de PREPARACIÓN, nunca alarmista. Nada de meter miedo ni de describir catástrofes: el foco está en lo que se puede dejar resuelto con tiempo. Transmití calma y control.
- Español rioplatense con voseo ("guardá", "subí", "tené"). Cero jerga técnica, cero lenguaje de manual. Como le hablarías a un vecino.
- Ortografía impecable, con TODAS las tildes. El imperativo voseo solo lleva tilde en la última sílaba: "conseguí", "poné", "avisá", "llevá". Si le pegás un pronombre atrás, queda llana y pierde la tilde: "conseguilo", "ponelo", "avisale", "llevalos".
- El imperativo voseo se forma sacándole la -r al infinitivo y acentuando la última vocal, sin cambiar nada más: preparar → "prepará", guardar → "guardá", juntar → "juntá", subir → "subí", tener → "tené", poner → "poné". Nunca uses el pretérito ("preparé", "guardé") en su lugar.
- Van a leerlo personas de barrios vulnerables: frases cortas, acciones concretas, nada abstracto.
- Personalizá TODO con lo que cuenten: medicamentos de esa abuela, comida de esos perros, quién ayuda a quién.
- Si mencionan movilidad reducida, enfermedades o bebés, esas necesidades van PRIMERO en cada fase.
- Si la casa es de una sola planta, incluí a dónde ir si sube el agua. Si tiene planta alta, usala en el plan.
- Realista para Argentina: bidones, linterna, radio, cargador, documentos en bolsa hermética, celular con SUBE/billetera virtual cargada.
- Teléfonos que podés citar: ${MUNICIPIO.telefonos.map((t) => `${t.nombre} ${t.numero}`).join(" · ")}.
- No inventes datos que no te dieron. Si falta info, el plan lo resuelve genérico sin pedir más.`;

export async function generarPlan(datos: DatosFamilia): Promise<PlanGenerado> {
  const descripcionVivienda = {
    planta_baja: "vivienda de una sola planta (planta baja)",
    planta_alta: "vive en un piso alto / planta alta",
    dos_plantas: "vivienda de dos plantas",
  }[datos.vivienda];

  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM_PLAN,
    output_config: { format: zodOutputFormat(PlanSchema) },
    messages: [
      {
        role: "user",
        content: `Una familia del barrio ${datos.barrio} de ${MUNICIPIO.nombre} cuenta:

"${datos.descripcion}"

Datos adicionales: ${descripcionVivienda}; ${datos.vehiculo ? "tienen vehículo propio" : "NO tienen vehículo"}; ${datos.mascotas ? "tienen mascotas" : "sin mascotas"}.

Armá su plan de emergencia personalizado.`,
      },
    ],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("No se pudo generar el plan");
  }
  return response.parsed_output as PlanGenerado;
}

// ── Modo alerta: alerta CAP del SMN → instrucciones personalizadas ─────────

export async function instruccionesAlerta(
  datos: DatosFamilia,
  plan: PlanGenerado,
  alerta: AlertaSMN,
): Promise<string[]> {
  const InstruccionesSchema = z.object({
    instrucciones: z
      .array(z.string())
      .describe(
        "4 a 6 acciones concretas para las próximas horas, en voseo. Cada una es UNA " +
          "sola oración de 20 palabras como máximo: se leen de un vistazo, apurado.",
      ),
  });

  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    system: SYSTEM_PLAN,
    output_config: { format: zodOutputFormat(InstruccionesSchema) },
    messages: [
      {
        role: "user",
        content: `HAY ALERTA METEOROLÓGICA VIGENTE del Servicio Meteorológico Nacional:

Título: ${alerta.titulo}
Severidad: ${alerta.severidad}
Descripción: ${alerta.descripcion}

La familia es: ${plan.resumen}
Integrantes: ${plan.integrantes.join(", ")}
Su situación: "${datos.descripcion}" (barrio ${datos.barrio})

Convertí esta alerta en SUS instrucciones concretas para las próximas horas. Priorizá personas vulnerables y mascotas si las hay. Nada genérico: qué tiene que hacer ESTA familia hoy.

IMPORTANTE: se leen en el celular, apurado y con lluvia. Cada instrucción es UNA oración corta (20 palabras máximo), empezando por el verbo. Nada de párrafos ni de explicaciones: la acción y listo.`,
      },
    ],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("No se pudieron generar instrucciones");
  }
  return response.parsed_output.instrucciones;
}

// ── Moderación del detalle opcional de un pedido de ayuda ──────────────────

export async function moderarTexto(texto: string): Promise<boolean> {
  if (!texto.trim()) return true;
  const ModeracionSchema = z.object({
    publicable: z
      .boolean()
      .describe(
        "true si es un pedido de ayuda legítimo; false si es ofensivo, spam, o expone datos de terceros",
      ),
  });
  try {
    const response = await client.messages.parse({
      model: process.env.BOYA_MODEL_MODERACION || MODEL,
      max_tokens: 2000,
      output_config: { format: zodOutputFormat(ModeracionSchema) },
      messages: [
        {
          role: "user",
          content: `Moderás los textos públicos de una app comunitaria de prevención de inundaciones. ¿Este texto es publicable en el mapa del barrio?\n\n"${texto}"`,
        },
      ],
    });
    return response.parsed_output?.publicable ?? false;
  } catch {
    // Si la moderación falla, no bloqueamos el pedido de ayuda: se publica sin detalle
    return false;
  }
}
