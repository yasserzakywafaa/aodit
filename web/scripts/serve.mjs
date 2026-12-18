// Serves a production build locally, the way it runs when deployed:
// prerendered files from build/client first, then the server render (blog,
// sitemap). On-prem builds have no server render: other paths get the SPA
// shell (build/client/index.html), as the API server serves them.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequestListener } from "@react-router/node";

const port = Number(process.env.PORT ?? 5000);
const client = path.resolve("build/client");
const serverDir = path.resolve("build/server");

// The Vercel preset writes the server bundle to build/server/<function>/.
const bundle = fs.existsSync(serverDir)
  ? fs
      .readdirSync(serverDir, { recursive: true })
      .find((file) => path.basename(String(file)) === "index.js")
  : undefined;
const render = bundle
  ? createRequestListener({
      build: await import(path.join(serverDir, String(bundle))),
      mode: "production",
    })
  : undefined;

const TYPES = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

const fileFor = (pathname) => {
  const base = path.join(client, path.normalize(pathname).replace(/\/$/, ""));
  if (!base.startsWith(client)) return undefined;
  return [base, path.join(base, "index.html")].find(
    (file) => fs.existsSync(file) && fs.statSync(file).isFile(),
  );
};

const send = (res, file) => {
  res.setHeader(
    "Content-Type",
    TYPES[path.extname(file)] ?? "application/octet-stream",
  );
  fs.createReadStream(file).pipe(res);
};

http
  .createServer((req, res) => {
    let file;
    try {
      const { pathname } = new URL(req.url ?? "/", "http://localhost");
      file = fileFor(decodeURIComponent(pathname));
    } catch {
      res.statusCode = 400;
      return res.end("Bad request");
    }
    if (file) return send(res, file);
    if (render) return render(req, res);
    send(res, path.join(client, "index.html"));
  })
  .listen(port, () =>
    console.log(
      `Serving build on http://localhost:${port} (${render ? "with server render" : "static"})`,
    ),
  );
