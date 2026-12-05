import { FAILURE } from "@be/services/failures.ts";
import { open, stat } from "node:fs/promises";
import { extname } from "node:path";
import { Readable } from "node:stream";
import { Hono } from "hono";
import { validator } from "hono/validator";
import { failureResponse, onError } from "@be/apiErrors.ts";
import { env } from "@be/env.ts";
import { resolvePublicPath } from "@be/services/publicPaths.ts";
import { pathErrorResponse } from "./pathErrors.ts";

/** GET /?path=<URL-encoded relative PDF path>. */
export function createThumbnailRoutes(root = env.EPV_THUMBNAIL_ROOT) {
  return new Hono().onError(onError).get(
    "/",
    validator("query", (query, c) => {
      if (typeof query.path !== "string" || !/\.pdf$/i.test(query.path)) {
        return failureResponse(c, FAILURE.INVALID_PATH);
      }
      return { path: query.path };
    }),
    async (c) => {
      try {
        const path = c.req.valid("query").path.replace(/\.pdf$/i, ".jpg");
        const file = await resolvePublicPath(root, path);
        if (extname(file).toLowerCase() !== ".jpg" || !(await stat(file)).isFile()) {
          return failureResponse(c, FAILURE.FORBIDDEN);
        }
        const handle = await open(file, "r");
        try {
          const info = await handle.stat();
          if (!info.isFile()) {
            await handle.close();
            return failureResponse(c, FAILURE.FORBIDDEN);
          }
          c.header("Content-Type", "image/jpeg");
          c.header("Content-Length", String(info.size));
          c.header("X-Content-Type-Options", "nosniff");
          // Hono dispatches HEAD through GET and discards the returned body.
          if (c.req.raw.method === "HEAD" || info.size === 0) {
            await handle.close();
            return c.body(null, 200);
          }
          return c.body(
            Readable.toWeb(
              handle.createReadStream({ signal: c.req.raw.signal }),
            ) as ReadableStream<Uint8Array>,
            200,
          );
        } catch (error) {
          await handle.close();
          throw error;
        }
      } catch (error) {
        return pathErrorResponse(c, error, "file");
      }
    },
  );
}
