import createCache, { type EmotionCache } from "@emotion/cache";
import createEmotionServer from "@emotion/server/create-instance";

/**
 * Emotion for prerendering: a fresh cache per page, and the critical CSS of
 * the rendered HTML as <style data-emotion="key …"> tags. The browser cache
 * with the same key adopts these tags on hydration instead of re-inserting.
 */
export const createEmotionSsr = (options: { key: string; nonce?: string }) => {
  const cache: EmotionCache = createCache(options);
  // No inline <style> next to each component: the styles go in the head.
  cache.compat = true;
  const server = createEmotionServer(cache);
  return {
    cache,
    styleTags: (html: string) =>
      server.constructStyleTagsFromChunks(server.extractCriticalToChunks(html)),
  };
};
