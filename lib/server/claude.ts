import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

import { fail } from "./http";

export { fail, rateLimited } from "./http";

const short = z.string().max(200);
const long = z.string().max(3000);

export const ResumeSchema = z.object({
  name: short,
  headline: short,
  email: short,
  phone: short,
  city: short,
  link: short,
  summary: long,
  skills: long,
  education: z.array(z.object({ degree: short, school: short, year: short, score: short })).max(8),
  projects: z.array(z.object({ title: short, description: long })).max(8),
  experience: long,
  achievements: long,
});

export const TargetSchema = z.object({ role: short, company: short, skills: z.array(short).max(20) });

/** Maps SDK errors to the JSON error shape the client understands. */
export function aiErrorResponse(error: unknown) {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return fail(503, "not_configured", "AI is not configured.");
  }
  if (error instanceof Anthropic.RateLimitError) {
    return fail(429, "rate_limited", "The AI service is busy. Please try again shortly.");
  }
  if (error instanceof Anthropic.APIError) {
    console.error("AI request failed", error.status, error.message);
    return fail(502, "upstream_error", "The AI service had a problem. Please try again.");
  }
  if (error instanceof Anthropic.AnthropicError) {
    // Thrown before any request is sent, e.g. when no credentials can be resolved.
    return fail(503, "not_configured", "AI is not configured.");
  }
  console.error("AI request failed", error);
  return fail(500, "internal_error", "Something went wrong.");
}
