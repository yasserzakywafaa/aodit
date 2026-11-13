import { next, rewrite } from "@vercel/functions";

export const config = {
  matcher: ["/", "/en", "/ch"],
};

const REGION_COOKIE = "aodit-region";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

type RegionTarget = "ch" | "global";

function parseCookie(cookieHeader: string): Record<string, string> {
  return cookieHeader.split(";").reduce<Record<string, string>>((acc, part) => {
    const [key, ...rest] = part.trim().split("=");
    if (key) acc[key] = rest.join("=");
    return acc;
  }, {});
}

const SWISS_ALIASES = new Set(["ch", "swiss", "switzerland"]);
const GLOBAL_ALIASES = new Set(["global", "intl", "international"]);

function normalizeRegionParam(value: string | null): RegionTarget | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  if (SWISS_ALIASES.has(v)) return "ch";
  if (GLOBAL_ALIASES.has(v)) return "global";
  return undefined;
}

function resolveTarget(
  country: string,
  cookieRegion: string | undefined,
  explicit: string | null,
): RegionTarget {
  const fromQuery = normalizeRegionParam(explicit);
  if (fromQuery) return fromQuery;
  const fromCookie = normalizeRegionParam(cookieRegion ?? null);
  if (fromCookie) return fromCookie;
  return country === "CH" ? "ch" : "global";
}

/** Locales that have prerendered pages (dist/<locale>/index.html). */
const LOCALES = ["en", "de", "fr", "ar"] as const;
type Locale = (typeof LOCALES)[number];

/** Best supported locale from Accept-Language (q-ordered), else "en". */
export function pickLocale(acceptLanguage: string): Locale {
  const tags = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { lang: tag.trim().toLowerCase().split("-")[0], q: q ? Number(q.trim().slice(2)) || 0 : 1, index };
    })
    .filter((t) => t.lang && t.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  const hit = tags.find((t) => (LOCALES as readonly string[]).includes(t.lang));
  return (hit?.lang as Locale) ?? "en";
}

export default function middleware(req: Request) {
  const url = new URL(req.url);
  const country = req.headers.get("x-vercel-ip-country") ?? "";
  const cookies = parseCookie(req.headers.get("cookie") ?? "");
  const explicit = url.searchParams.get("region");
  const target = resolveTarget(country, cookies[REGION_COOKIE], explicit);

  const headers = new Headers();
  const secure = url.protocol === "https:" ? "; Secure" : "";
  headers.append(
    "set-cookie",
    `${REGION_COOKIE}=${target}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`,
  );

  if (
    (url.pathname === "/" || url.pathname === "/en") &&
    target === "ch"
  ) {
    return rewrite(new URL("/ch", url), { headers });
  }

  // "/" has no prerendered HTML of its own: serving the SPA shell made the
  // browser download and run the whole app before LocaleRedirect could show
  // anything (mobile LCP ~10 s). Redirect at the edge to the prerendered home
  // for the browser's language instead (as Hopover does); a redirect rather
  // than a rewrite so the URL matches the markup and React can hydrate it.
  if (url.pathname === "/") {
    const locale = pickLocale(req.headers.get("accept-language") ?? "");
    const location = new URL(`/${locale}${url.search}`, url);
    headers.set("location", location.toString());
    headers.set("vary", "Accept-Language");
    headers.set("cache-control", "private, no-store");
    return new Response(null, { status: 307, headers });
  }

  if (url.pathname === "/ch" && target === "global") {
    return rewrite(new URL("/en", url), { headers });
  }

  return next({ headers });
}
