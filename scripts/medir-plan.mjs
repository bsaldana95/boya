// Mide cuánto tarda generar un plan con distintas configuraciones, para elegir
// con datos y no de oído. Corre el MISMO pedido en todas y muestra el tiempo,
// los tokens y el resultado, así se ve qué se pierde al acelerar.
//
//   node scripts/medir-plan.mjs
//
// Es un banco de pruebas, no parte de la app: el esquema está duplicado a
// propósito para no arrastrar el import de TypeScript.

import { readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

for (const linea of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = linea.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
}

const client = new Anthropic();

const Item = z.object({
  texto: z.string().describe("Una sola oración de 16 palabras como máximo, concreta y específica de esta familia."),
});
const PlanSchema = z.object({
  titulo: z.string(),
  resumen: z.string().describe("UNA línea"),
  integrantes: z.array(z.string()),
  fases: z.object({
    hoy: z.array(Item).describe("EXACTAMENTE 4 ítems"),
    alerta: z.array(Item).describe("EXACTAMENTE 3 ítems"),
    durante: z.array(Item).describe("EXACTAMENTE 3 ítems"),
    despues: z.array(Item).describe("EXACTAMENTE 2 ítems"),
  }),
  mochila: z.array(z.string()).describe("EXACTAMENTE 6 ítems de 5 palabras o menos"),
  roles: z.array(z.object({ quien: z.string(), hace: z.string() })).describe("Como mucho 3"),
  punto_encuentro: z.string(),
});

const SYSTEM = readFileSync("scripts/_prompt-real.txt", "utf8"); // el prompt tal cual lo usa la app

const PEDIDO = `Una familia del barrio San Cayetano de Campana cuenta:

"Somos cinco: mi señora, mis dos hijos de 7 y 11, y mi suegra de 79 que usa andador. Casa de una sola planta. Tenemos una perra grande y un gato. No tenemos auto."

Datos adicionales: vivienda de una sola planta; NO tienen vehículo; tienen mascotas.

Armá su plan de emergencia personalizado.`;

const CONFIGS = [
  // Haiku 4.5 no acepta el parámetro de esfuerzo (es anterior a esa API)
  { nombre: "haiku-4.5", model: "claude-haiku-4-5" },
  { nombre: "haiku-4.5 (2ª vuelta)", model: "claude-haiku-4-5" },
  { nombre: "sonnet-5 sin pensar, bajo", model: "claude-sonnet-5", thinking: { type: "disabled" }, effort: "low" },
];

for (const c of CONFIGS) {
  const t0 = Date.now();
  try {
    const r = await client.messages.create({
      model: c.model,
      max_tokens: 4000,
      system: SYSTEM,
      ...(c.thinking ? { thinking: c.thinking } : {}),
      output_config: {
        format: zodOutputFormat(PlanSchema),
        ...(c.effort ? { effort: c.effort } : {}),
      },
      messages: [{ role: "user", content: PEDIDO }],
    });
    const seg = (Date.now() - t0) / 1000;
    const texto = r.content.find((b) => b.type === "text")?.text ?? "{}";
    const plan = JSON.parse(texto);
    const items =
      Object.values(plan.fases).reduce((a, f) => a + f.length, 0) + plan.mochila.length;
    console.log(
      `\n${"─".repeat(64)}\n${c.nombre.padEnd(26)} ${seg.toFixed(1)}s · ` +
        `${r.usage.output_tokens} tokens de salida · ${items} ítems`,
    );
    console.log(`  « ${plan.resumen} »`);
    plan.fases.hoy.slice(0, 2).forEach((i) => console.log(`  · ${i.texto}`));
  } catch (e) {
    console.log(`\n${c.nombre.padEnd(26)} FALLÓ: ${String(e.message).slice(0, 140)}`);
  }
}
