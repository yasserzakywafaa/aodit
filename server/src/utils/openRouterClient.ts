import CONFIG from "../config";
import {
  createOpenRouterClient as createCoreOpenRouterClient,
  OpenRouterRequestOptions,
} from "@yasserzakywafaa/server-core";
import { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { getEvaluatorOverride } from "./evaluatorContext";
import { assertAllowedOutboundUrl } from "./agentClient";
import { pinnedFetch } from "./pinnedFetch";

const openRouter = createCoreOpenRouterClient({
  apiKey: CONFIG.OPENROUTER_API_KEY,
  appUrl: CONFIG.APP_URL || "https://www.aodit.ai",
  appTitle: "Aodit",
  defaultMaxTokens: CONFIG.AI_MAX_TOKENS.DEFAULT,
  logger: {
    debug: (message, details) => console.log(`🔍 ${message}:`, details),
    error: (message, details) => console.error(`❌ ${message}:`, details),
  },
});

export const handleOpenRouterAIRequest = async (
  modelName: string,
  messages: ChatCompletionMessageParam[],
  options: OpenRouterRequestOptions = {},
) => {
  // Evaluator override (per-agent on-prem endpoint) — takes precedence over
  // OpenRouter.
  const override = getEvaluatorOverride();

  // On-prem air-gap guard: without an override, refuse to let the request leak.
  if (CONFIG.ON_PREM && !override) {
    throw new Error(
      `On-prem: refusing to call without an evaluator override. ` +
        "Configure the agent's Evaluator URL on the Agent page.",
    );
  }

  if (override) {
    // Same outbound rules as the evaluator probes: public addresses only
    // (unless ALLOW_PRIVATE_AGENT_URLS), checked again at connect time, no redirects.
    await assertAllowedOutboundUrl(override.baseURL);
    const evaluator = createCoreOpenRouterClient({
      apiKey: override.apiKey || "no-key",
      baseURL: override.baseURL,
      defaultMaxTokens: CONFIG.AI_MAX_TOKENS.DEFAULT,
      fetch: ((url: string | URL, init?: unknown) =>
        pinnedFetch(String(url), init as never, {
          allowPrivate: CONFIG.ALLOW_PRIVATE_AGENT_URLS,
        })) as never,
    });
    // Local/on-prem servers often can't honor json_object response_format.
    const response_format =
      options.response_format?.type === "json_object"
        ? undefined
        : options.response_format;
    return evaluator.handleOpenRouterAIRequest(modelName, messages, {
      ...options,
      response_format,
    });
  }

  return openRouter.handleOpenRouterAIRequest(modelName, messages, options);
};
