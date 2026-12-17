import fs from "node:fs";
import path from "node:path";

export interface SitemapAlternate {
  hreflang: string;
  href: string;
}

export interface SitemapEntry {
  /** Absolute path, e.g. "/en/pricing". */
  path: string;
  priority: string;
  lastmod?: string;
  alternates?: SitemapAlternate[];
}

const urlXml = (origin: string, entry: SitemapEntry, lastmod: string) => {
  const alternates = (entry.alternates ?? [])
    .map(
      ({ hreflang, href }) =>
        `\n    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}" />`,
    )
    .join("");
  return `  <url>\n    <loc>${origin}${entry.path}</loc>${alternates}\n    <lastmod>${entry.lastmod ?? lastmod}</lastmod>\n    <priority>${entry.priority}</priority>\n  </url>`;
};

/** sitemap.xml with hreflang alternates (xhtml:link). */
export const buildSitemapXml = (siteUrl: string, entries: SitemapEntry[]) => {
  const origin = siteUrl.replace(/\/$/, "");
  const lastmod = new Date().toISOString();
  const urls = entries.map((entry) => urlXml(origin, entry, lastmod)).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
};

export const writeSitemap = (
  outDir: string,
  siteUrl: string,
  entries: SitemapEntry[],
) => {
  const outputPath = path.join(outDir, "sitemap.xml");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outputPath, buildSitemapXml(siteUrl, entries), "utf8");
  console.log(`[sitemap] Wrote ${entries.length} URLs to ${outputPath}`);
};
