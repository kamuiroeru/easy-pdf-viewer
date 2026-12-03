import { serve } from "@hono/node-server";
import { createServerApp } from "./application.ts";
import { validatePublicRoots } from "@be/services/publicPaths.ts";
import { env } from "./env.ts";

await validatePublicRoots();

const app = createServerApp();

const hostname = env.EPV_APP_ENV === "dev" ? "127.0.0.1" : (env.EPV_HOST ?? "127.0.0.1");
const serverPort =
  env.EPV_APP_ENV === "dev" ? (env.EPV_DEV_API_PORT ?? 3000) : (env.EPV_PORT ?? 3000);

serve({ fetch: app.fetch, hostname, port: serverPort }, (info) => {
  console.log(`Server listening on ${hostname}:${info.port}`);
});
