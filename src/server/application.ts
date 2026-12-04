import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { createBasicAuth } from "@be/http/basicAuth.ts";
import { app } from "./app.ts";
import { notFound, onError } from "./apiErrors.ts";
import { env } from "./env.ts";

export function createServerApp(
  appEnv = env.EPV_APP_ENV,
  clientRoot = fileURLToPath(new URL("../../dist/client/", import.meta.url)),
  credentials = env.EPV_BASIC_AUTH_USER_PASS,
): Hono {
  if (appEnv !== "prod") {
    return app;
  }

  const server = new Hono().onError(onError).notFound(notFound);
  if (credentials !== undefined) {
    // Browsers may fetch installation assets without Basic Auth credentials.
    const servePwaAsset = serveStatic({ root: clientRoot });
    server.use("/app.webmanifest", servePwaAsset);
    server.use("/pwa-192.png", servePwaAsset);
    server.use("/pwa-512.png", servePwaAsset);
    server.use("*", createBasicAuth(credentials));
  }
  server.route("/", app);

  const serveClient = serveStatic({ root: clientRoot, path: "index.html" });

  return server
    .all("/api", (c) => c.notFound())
    .all("/api/*", (c) => c.notFound())
    .use("/*", serveStatic({ root: clientRoot }))
    .use("/*", async (c, next) => {
      const path = c.req.path;
      // Reserve the asset directory and file-like paths for static files.
      if (path === "/assets" || path.startsWith("/assets/") || /\.[^/]+\/?$/.test(path)) {
        return c.notFound();
      }
      return serveClient(c, next);
    });
}
