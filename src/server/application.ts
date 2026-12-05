import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { registerSessionAuth, type AuthEnvInput } from "@be/http/sessionAuth.ts";
import { app } from "./app.ts";
import { notFound, onError } from "./apiErrors.ts";
import { env } from "./env.ts";

export function createServerApp(
  appEnv = env.EPV_APP_ENV,
  clientRoot = fileURLToPath(new URL("../../dist/client/", import.meta.url)),
  authEnv: AuthEnvInput = env,
): Hono {
  const server = new Hono().onError(onError).notFound(notFound);
  registerSessionAuth(server, appEnv, authEnv);
  server.route("/", app);
  if (appEnv !== "prod") return server;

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
