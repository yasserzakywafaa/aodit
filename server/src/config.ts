import dotenv from "dotenv";
import path from "path";

dotenv.config();

/** Default OpenRouter cloud API; override with OPENROUTER_BASE_URL for on-prem / local LLM. */
const DEFAULT_OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
// const DEFAULT_OPENROUTER_BASE_URL = "http://192.168.1.113:1234/v1";

const resolvedOpenRouterBaseUrl =
  process.env.OPENROUTER_BASE_URL || DEFAULT_OPENROUTER_BASE_URL;

/**
 * Evaluator scoring uses response_format. OpenRouter accepts json_object; many
 * local OpenAI-compatible servers (e.g. LM Studio) only allow json_schema or text.
 * Override with EVALUATOR_JSON_RESPONSE_FORMAT=json_object|text.
 */
const resolveEvaluatorJsonResponseFormat = (): "json_object" | "text" => {
  const env = process.env.EVALUATOR_JSON_RESPONSE_FORMAT;
  if (env === "json_object" || env === "text") return env;
  return resolvedOpenRouterBaseUrl.includes("openrouter.ai")
    ? "json_object"
    : "text";
};

/** Pre-rename email variables, read only on on-prem installs (ON_PREM=true). */
const onPremLegacy = (name: "SMTP" | "EMAIL" | "EMAIL_PASSWORD"): string | undefined =>
  process.env.ON_PREM === "true" ? process.env[name] : undefined;

const CONFIG = {
  DEV_PORT: process.env.DEV_PORT,
  PROD_PORT: process.env.PROD_PORT,

  // Environment
  NODE_ENV: process.env.NODE_ENV,
  IS_LOCAL: process.env.NODE_ENV === "local",
  IS_DEV: process.env.NODE_ENV === "development",
  IS_PROD: process.env.NODE_ENV === "production",
  LOCAL_CLIENT_URL: process.env.LOCAL_CLIENT_URL,
  LOCAL_SERVER_URL: process.env.LOCAL_SERVER_URL,

  // Public URLs
  PUBLIC_URLS_SERVER_DEV: process.env.PUBLIC_URLS_SERVER_DEV,
  PUBLIC_URLS_SERVER_PROD: process.env.PUBLIC_URLS_SERVER_PROD,
  PUBLIC_URLS_CLIENT_DEV: process.env.PUBLIC_URLS_CLIENT_DEV,
  PUBLIC_URLS_CLIENT_PROD: process.env.PUBLIC_URLS_CLIENT_PROD,

  //  Encryption
  ENCRYPTION_PASSWORD: process.env.ENCRYPTION_PASSWORD,
  ENCRYPTION_SALT: process.env.ENCRYPTION_SALT,

  // Paths
  FRONTEND_DEV_PATH: path.resolve("../web/public"),
  FRONTEND_BUILD_PATH:
    process.env.FRONTEND_BUILD_PATH || path.resolve("../web/build/client"),
  SERVE_STATIC_CONTENT: process.env.SERVE_STATIC_CONTENT,

  // GitLab
  GITLAB: {
    GITLAB_PROJECT_ID: process.env.GITLAB_PROJECT_ID,
    GITLAB_ACCESS_TOKEN: process.env.GITLAB_ACCESS_TOKEN,
    FILE_URL: (projectId: string, filePath: string, branch: string) =>
      `https://gitlab.com/api/v4/projects/${projectId}/repository/files/${encodeURIComponent(
        filePath,
      )}/raw?ref=${branch}`,
    UPDATE_URL: (projectId: string) =>
      `https://gitlab.com/api/v4/projects/${projectId}/repository/commits`,
    SITEMAP_PATH: (sitemapFileName: string) =>
      `web/public/sitemaps/${sitemapFileName}`,
  },

  // Google Service Account
  GOOGLE_TYPE: process.env.GOOGLE_TYPE,
  GOOGLE_PROJECT_ID: process.env.GOOGLE_PROJECT_ID,
  GOOGLE_PRIVATE_KEY_ID: process.env.GOOGLE_PRIVATE_KEY_ID,
  GOOGLE_PRIVATE_KEY: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n"), // Fix newline formatting,
  GOOGLE_CLIENT_EMAIL: process.env.GOOGLE_CLIENT_EMAIL,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_AUTH_URI: process.env.GOOGLE_AUTH_URI,
  GOOGLE_TOKEN_URI: process.env.GOOGLE_TOKEN_URI,
  GOOGLE_AUTH_PROVIDER_CERT_URL: process.env.GOOGLE_AUTH_PROVIDER_CERT_URL,
  GOOGLE_CLIENT_CERT_URL: process.env.GOOGLE_CLIENT_CERT_URL,
  GOOGLE_UNIVERSE_DOMAIN: process.env.GOOGLE_UNIVERSE_DOMAIN,

  // // APIs keys for AI

  // AI / LLM provider
  // OPENROUTER_BASE_URL: transport only — where completion requests are sent.
  // For on-prem, set to your internal OpenAI-compatible base (e.g. http://host:11434/v1).
  // Model ids are chosen separately (report modelsToEvaluate / model registry).
  OPENROUTER_BASE_URL: resolvedOpenRouterBaseUrl,

  /** Used for evaluator JSON scoring requests; independent of OPENROUTER_BASE_URL. */
  EVALUATOR_JSON_RESPONSE_FORMAT: resolveEvaluatorJsonResponseFormat(),

  OPENROUTER_API_KEY:
    process.env.NODE_ENV === "development"
      ? process.env.OPENROUTER_API_KEY_DEV
      : process.env.OPENROUTER_API_KEY_PROD,
  OPENROUTER_MODEL_NAME:
    process.env.OPENROUTER_MODEL_NAME || "openai/gpt-5-mini",
  OPENROUTER_WEB_BROWSE_MODEL:
    process.env.OPENROUTER_WEB_BROWSE_MODEL || "openai/gpt-5-mini:online",

  // Legacy OpenAI API key (kept for backward compatibility with externalOpenAiApiKey)
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,

  // Database
  MONGODB_URI: process.env.MONGODB_URI,
  MONGODB_URI_DEV: process.env.MONGODB_URI_DEV,
  MONGODB_URI_PROD: process.env.MONGODB_URI_PROD,

  // Hosting

  // --- Email Service ---
  // Plain SMTP with a Google app password for info@swisslii.com (same as the SwissLII website).
  // On-prem installs may still use the old SMTP / EMAIL / EMAIL_PASSWORD names; hosted never does.
  // Google SMTP is the hosted default only; on-prem must name its own relay.
  SMTP_HOST:
    process.env.SMTP_HOST ||
    onPremLegacy("SMTP") ||
    (process.env.ON_PREM === "true" ? "" : "smtp.gmail.com"),
  // 465 for Google SMTP; on-prem relays kept their old 587 default.
  SMTP_PORT: Number(process.env.SMTP_PORT || (process.env.ON_PREM === "true" ? 587 : 465)),
  SMTP_USER: process.env.SMTP_USER || onPremLegacy("EMAIL") || "",
  SMTP_PASS: process.env.SMTP_PASS || onPremLegacy("EMAIL_PASSWORD") || "",
  /** Where contact form and lead-magnet notifications go (info@swisslii.com). */
  CONTACT_FORWARD_TO: process.env.CONTACT_FORWARD_TO ?? "",

  // Contact form anti-spam (Cloudflare Turnstile secret; the site key is REACT_APP_TURNSTILE_SITE_KEY on the web app)
  TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY ?? "",
  CONTACT_RATE_LIMIT_MAX: Number(process.env.CONTACT_RATE_LIMIT_MAX) || 5,
  CONTACT_RATE_LIMIT_WINDOW_MS: Number(process.env.CONTACT_RATE_LIMIT_WINDOW_MS) || 10 * 60_000,
  // Public lead-magnet subscription anti-spam limits (3/hour, 12/day by default).
  LEAD_MAGNET_RATE_LIMIT_MAX: Number(process.env.LEAD_MAGNET_RATE_LIMIT_MAX) || 3,
  LEAD_MAGNET_RATE_LIMIT_WINDOW_MS: Number(process.env.LEAD_MAGNET_RATE_LIMIT_WINDOW_MS) || 60 * 60_000,

  // Analytics
  GOOGLE_ANALYTICS_MEASUREMENT_ID: process.env.GOOGLE_ANALYTICS_MEASUREMENT_ID,
  GOOGLE_ANALYTICS_API_SECRET: process.env.GOOGLE_ANALYTICS_API_SECRET,
  GOOGLE_ANALYTICS_TRACKING_URL: (MEASUREMENT_ID: string, API_SECRET: string) =>
    `https://www.google-analytics.com/mp/collect?measurement_id=${MEASUREMENT_ID}&api_secret=${API_SECRET}`,

  // Stripe [TEST]
  STRIPE_TEST_PUB_KEY: process.env.STRIPE_TEST_PUB_KEY,
  STRIPE_TEST_SECRET_KEY: process.env.STRIPE_TEST_SECRET_KEY,
  STRIPE_TEST_WEBHOOK_SECRET: process.env.STRIPE_TEST_WEBHOOK_SECRET,

  // Stripe [LIVE]
  STRIPE_LIVE_PUB_KEY: process.env.STRIPE_LIVE_PUB_KEY,
  STRIPE_LIVE_SECRET_KEY: process.env.STRIPE_LIVE_SECRET_KEY,
  STRIPE_LIVE_WEBHOOK_SECRET: process.env.STRIPE_LIVE_WEBHOOK_SECRET,

  // Auth
  GOOGLE_OAUTH_CLIENT_ID: process.env.GOOGLE_OAUTH_CLIENT_ID,
  GOOGLE_OAUTH_CLIENT_SECRET: process.env.GOOGLE_OAUTH_CLIENT_SECRET,
  LINKEDIN_CLIENT_ID: process.env.LINKEDIN_CLIENT_ID,
  LINKEDIN_CLIENT_SECRET: process.env.LINKEDIN_CLIENT_SECRET,
  OAUTH_CALLBACK_URL: (baseURL: string, userId: string, provider: string) =>
    `${baseURL}?authStatus=success&provider=${provider}&userId=${userId}`,
  JWT_SECRET: process.env.JWT_SECRET,
  // ON_PREM: hides Google/LinkedIn/Phone auth in the UI; email+password only
  ON_PREM: process.env.ON_PREM === "true",
  // Agent / evaluator URLs may point at private networks (localhost, 10.x, ...).
  // Off in the cloud (SSRF protection); defaults to on for on-prem installs.
  ALLOW_PRIVATE_AGENT_URLS:
    process.env.ALLOW_PRIVATE_AGENT_URLS !== undefined
      ? process.env.ALLOW_PRIVATE_AGENT_URLS === "true"
      : process.env.ON_PREM === "true",
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
  TWILIO_VERIFY_SERVICE_SID: process.env.TWILIO_VERIFY_SERVICE_SID,
  PHONE_OTP_EXPIRY_SECONDS: Number(process.env.PHONE_OTP_EXPIRY_SECONDS) || 300,
  PHONE_OTP_MAX_ATTEMPTS: Number(process.env.PHONE_OTP_MAX_ATTEMPTS) || 5,

  // App Constants
  MAX_PROJECTS_LIMIT_FREE: 4,
  MAX_PROJECTS_LIMIT_LITE: 20,
  MAX_PROJECTS_LIMIT_BASIC: 50,
  MAX_PROJECTS_LIMIT_ESSENTIAL: 100,
  MAX_PROJECTS_LIMIT_PREMIUM: 500,

  // AI Token Limits (1 token ≈ 0.75 words, 1 word ≈ 1.33 tokens)
  AI_MAX_TOKENS: {
    URL_FETCH: 2000, // URL data fetching
    DEFAULT: 4000, // Default for general content
  },
  // App Main URL
  APP_URL:
    process.env.LOCAL_CLIENT_URL ||
    (process.env.NODE_ENV === "development"
      ? "https://dev.aodit.ai"
      : "https://www.aodit.ai"),

  SERVER_URL:
    process.env.LOCAL_SERVER_URL ||
    (process.env.NODE_ENV === "development"
      ? "https://api-dev.aodit.ai"
      : "https://api.aodit.ai"),

  APP_DOCS_LINK:
    process.env.NODE_ENV === "development"
      ? "https://docs-dev.aodit.ai"
      : "https://docs.aodit.ai",

  INTEGRATION: {
    TEST_WORDPRESS_URL: (websiteUrl: string) => `${websiteUrl}/wp-json/wp/v2/`,
    PUBLISH_WORDPRESS_URL: (websiteUrl: string) =>
      `${websiteUrl}/wp-json/wp/v2/posts/`,
    PUBLISH_WORDPRESS_MEDIA_URL: (websiteUrl: string) =>
      `${websiteUrl}/wp-json/wp/v2/media/`,
    PUBLISH_WORDPRESS_CATEGORIES_URL: (websiteUrl: string) =>
      `${websiteUrl}/wp-json/wp/v2/categories/`,
    PUBLISH_WORDPRESS_TAGS_URL: (websiteUrl: string) =>
      `${websiteUrl}/wp-json/wp/v2/tags/`,
    TEST_GHOST_URL: (websiteUrl: string) => `${websiteUrl}/ghost/`,
    PUBLISH_GHOST_URL: (websiteUrl: string) =>
      `${websiteUrl}/ghost/api/admin/posts/?source=html`,
  },
};

export default CONFIG;
