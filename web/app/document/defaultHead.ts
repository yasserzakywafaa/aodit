import { headTag, type HeadTags } from "@yasserzakywafaa/client-core/web/framework";

const TITLE = "AI Customer Service Agent Testing & Risk Evaluation | aodit";
const DESCRIPTION =
  "Stress-test your AI customer support agent before launch. Catch policy drift, refund mistakes, and escalation failures with independent evaluation and audit-ready scores.";
const SHARE_TITLE = "AI Customer Service Agent Testing | aodit";
const SHARE_DESCRIPTION =
  "Independent evaluation for AI customer support agents. Stress-test refunds, policies, and escalations before customers see the failure.";

/**
 * Default title and share tags (what index.html had). A page's own tags
 * replace these by key; the SPA fallback page keeps them.
 */
export const defaultHead = (): HeadTags =>
  new Map([
    headTag.title(TITLE),
    headTag.meta("name", "description", DESCRIPTION),
    headTag.meta("name", "robots", "index, follow"),
    headTag.meta("property", "og:url", "https://www.aodit.ai"),
    headTag.meta("property", "og:type", "website"),
    headTag.meta("property", "og:title", SHARE_TITLE),
    headTag.meta("property", "og:description", SHARE_DESCRIPTION),
    headTag.meta("property", "og:image", "/icons/icon_512x512.png"),
    headTag.meta("name", "twitter:card", "summary_large_image"),
    headTag.meta("name", "twitter:title", SHARE_TITLE),
    headTag.meta("name", "twitter:description", SHARE_DESCRIPTION),
    headTag.meta("name", "twitter:image", "/icons/icon_512x512.png"),
    headTag.canonical("https://www.aodit.ai/"),
  ]);
