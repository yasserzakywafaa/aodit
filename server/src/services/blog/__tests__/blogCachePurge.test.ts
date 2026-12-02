import { afterEach, describe, expect, it, vi } from "vitest";
import { blogPublishOptions, createVercelBlogPurge } from "../blogCachePurge";

const quiet = { info: vi.fn(), error: vi.fn() };

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("createVercelBlogPurge", () => {
  it("invalidates the blog tag through the Vercel API, once per burst of changes", async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    const purge = createVercelBlogPurge({ token: "t0ken", projectId: "prj_1", teamId: "team_1", fetchImpl: fetchImpl as unknown as typeof fetch, logger: quiet });

    purge.schedule("published /en/blog/a");
    purge.schedule("updated /en/blog/a");
    await vi.advanceTimersByTimeAsync(5_000);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.vercel.com/v1/edge-cache/invalidate-by-tags?projectIdOrName=prj_1&teamId=team_1");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer t0ken");
    expect(JSON.parse(String(init.body))).toEqual({ tags: ["blog"] });
    expect(quiet.info).toHaveBeenCalledWith(expect.stringContaining("published /en/blog/a, updated /en/blog/a"));
  });

  it("logs a failed purge without throwing and never logs the token", async () => {
    const fetchImpl = vi.fn(async () => new Response("no", { status: 403 }));
    const purge = createVercelBlogPurge({ token: "s3cret", projectId: "prj_1", fetchImpl: fetchImpl as unknown as typeof fetch, logger: quiet });
    await expect(purge.purgeNow("test")).resolves.toBe(false);
    expect(quiet.error).toHaveBeenCalledWith(expect.stringContaining("purge failed"), "HTTP 403");
    expect(JSON.stringify([...quiet.error.mock.calls, ...quiet.info.mock.calls])).not.toContain("s3cret");
    expect(String(fetchImpl.mock.calls[0]?.[0 as never])).not.toContain("teamId");
  });
});

describe("blogPublishOptions", () => {
  it("keeps the deploy hook by default (today's behaviour)", () => {
    expect(blogPublishOptions({}, quiet)).toEqual({});
    expect(blogPublishOptions({ BLOG_CACHE_PURGE: "deploy-hook" }, quiet)).toEqual({});
  });

  it("turns the deploy hook off and purges instead with BLOG_CACHE_PURGE=vercel", () => {
    const options = blogPublishOptions({ BLOG_CACHE_PURGE: "vercel", VERCEL_API_TOKEN: "t", VERCEL_PROJECT_ID: "prj_1" }, quiet);
    expect(options.deployHookUrl).toBe("");
    expect(options.onPublishedChange).toBeTypeOf("function");
  });

  it("falls back to the deploy hook when the Vercel settings are missing or the mode is unknown", () => {
    expect(blogPublishOptions({ BLOG_CACHE_PURGE: "vercel", VERCEL_PROJECT_ID: "prj_1" }, quiet)).toEqual({});
    expect(blogPublishOptions({ BLOG_CACHE_PURGE: "cdn" }, quiet)).toEqual({});
    expect(quiet.error).toHaveBeenCalledTimes(2);
  });
});
