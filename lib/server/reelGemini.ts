/**
 * The model call behind the Reel script chain: Gemini Flash through the official
 * @google/genai SDK (Interactions API), constrained to a JSON schema per step.
 */
import { GoogleGenAI } from "@google/genai";
import type { GenerateFn } from "./reel";

export const REEL_MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

/** Each step is one short JSON answer; a call that takes longer than this is abandoned and retried. */
const STEP_TIMEOUT_MS = 45_000;

let client: GoogleGenAI | null = null;

export const geminiGenerate: GenerateFn = async ({ step, system, input, schema, maxOutputTokens }) => {
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const interaction = await client.interactions.create(
    {
      model: REEL_MODEL,
      system_instruction: system,
      input,
      response_format: { type: "text", mime_type: "application/json", schema },
      generation_config: { max_output_tokens: maxOutputTokens },
      // Nothing about the prompt or the answer needs to be kept on Google's side.
      store: false,
    },
    { timeout_ms: STEP_TIMEOUT_MS },
  );
  if (interaction.status !== "completed") throw new Error(`Gemini ended the ${step} step with status "${interaction.status}"`);
  const text = interaction.output_text;
  if (!text) throw new Error(`Gemini returned no text for the ${step} step`);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`Gemini did not return valid JSON for the ${step} step`);
  }
};
