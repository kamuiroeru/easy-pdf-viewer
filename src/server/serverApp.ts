import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import { httpInstrumentationMiddleware } from "@hono/otel";
import type { MeterProvider } from "@opentelemetry/sdk-metrics";
import { Hono } from "hono";
import { SessionAuth } from "@be/http/sessionAuth.ts";
import { sessionAuthSettings, type AuthEnvInput } from "@be/http/sessionAuthSettings.ts";
import { notFound, onError } from "./apiErrors.ts";
import { apiRoutes } from "./apiRoutes.ts";
import { env } from "./env.ts";

type ServerAppOptions = {
  appEnv?: typeof env.EPV_APP_ENV;
  clientRoot?: string;
  authEnv?: AuthEnvInput;
  meterProvider?: MeterProvider;
};

export function createServerApp({
  appEnv = env.EPV_APP_ENV,
  clientRoot = fileURLToPath(new URL("../../dist/client/", import.meta.url)),
  authEnv = env,
  meterProvider,
}: ServerAppOptions = {}): Hono {
  const server = new Hono().onError(onError).notFound(notFound);
  if (meterProvider) {
    server.use(httpInstrumentationMiddleware({ meterProvider, disableTracing: true }));
  }
  const auth = sessionAuthSettings(appEnv, authEnv);
  if (auth) new SessionAuth(auth).register(server);
  server.route("/", apiRoutes);
  if (appEnv !== "prod") return server;

  return registerClientHosting(server, clientRoot);
}

function registerClientHosting(server: Hono, clientRoot: string): Hono {
  const serveClient = serveStatic({ root: clientRoot, path: "index.html" });

  return server
    .all("/api", (c) => c.notFound())
    .all("/api/*", (c) => c.notFound())
    .use("/*", serveStatic({ root: clientRoot }))
    .use("/*", async (c, next) =>
      isClientRoute(c.req.path) ? serveClient(c, next) : c.notFound(),
    );
}

export function isClientRoute(path: string): boolean {
  // Reserve the asset directory and file-like paths for static files.
  return path !== "/assets" && !path.startsWith("/assets/") && !/\.[^/]+\/?$/.test(path);
}
