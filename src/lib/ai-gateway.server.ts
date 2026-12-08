import { createOpenAI } from "@ai-sdk/openai";

/**
 * Lovable AI Gateway — Responses API provider (server-only).
 * Create inside a request boundary so the run-id fetch wrapper stays per-request.
 */
export function createLovableResponsesProvider(lovableApiKey: string) {
  return createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey: lovableApiKey,
    headers: {
      "Lovable-API-Key": lovableApiKey,
      "X-Lovable-AIG-SDK": "vercel-ai-sdk",
    },
  });
}
