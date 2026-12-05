import { FAILURE } from "@be/services/failures.ts";
import { open, stat } from "node:fs/promises";
import { extname } from "node:path";
import { Readable } from "node:stream";
import { Hono } from "hono";
import { validator } from "hono/validator";
import { failureResponse, onError } from "@be/apiErrors.ts";
import { env } from "@be/env.ts";
import { resolvePublicPath } from "@be/services/publicPaths.ts";
import { BYTE_RANGE_KIND, parseByteRange, type ByteRangeResult } from "@be/http/byteRange.ts";
import { pathErrorResponse } from "./pathErrors.ts";

const contentTypes = new Map([
  [".pdf", "application/pdf"],
  [".gif", "image/gif"],
  [".webm", "video/webm"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
]);

/** GET /?path=<URL-encoded relative file path>. */
export function createFileRoutes(root = env.EPV_CONTENT_ROOT) {
  return new Hono().onError(onError).get(
    "/",
    validator("query", (query, c) => {
      if (typeof query.path !== "string" || query.path === "") {
        return failureResponse(c, FAILURE.INVALID_PATH);
      }
      return { path: query.path };
    }),
    async (c) => {
      try {
        const path = c.req.valid("query").path;
        const file = await resolvePublicPath(root, path);
        const contentType = contentTypes.get(extname(path).toLowerCase());
        // Validate the real target too, so aliases cannot expose unsupported files.
        if (!contentType || !contentTypes.has(extname(file).toLowerCase())) {
          return failureResponse(c, FAILURE.FORBIDDEN);
        }
        if (!(await stat(file)).isFile()) return failureResponse(c, FAILURE.FORBIDDEN);
        const handle = await open(file, "r");
        try {
          const info = await handle.stat();
          if (!info.isFile()) {
            await handle.close();
            return failureResponse(c, FAILURE.FORBIDDEN);
          }
          c.header("Accept-Ranges", "bytes");
          c.header("X-Content-Type-Options", "nosniff");
          const range: ByteRangeResult =
            c.req.header("If-Range") === undefined
              ? parseByteRange(c.req.header("Range"), info.size)
              : { kind: BYTE_RANGE_KIND.IGNORE };
          if (range.kind === BYTE_RANGE_KIND.UNSATISFIABLE) {
            await handle.close();
            c.header("Content-Range", `bytes */${info.size}`);
            c.header("Content-Length", "0");
            return c.body(null, 416);
          }
          c.header("Content-Type", contentType);
          const partial = range.kind === BYTE_RANGE_KIND.PARTIAL;
          const status = partial ? 206 : 200;
          if (partial) {
            c.header("Content-Range", `bytes ${range.start}-${range.end}/${info.size}`);
            c.header("Content-Length", String(range.end - range.start + 1));
          } else {
            c.header("Content-Length", String(info.size));
          }
          // Hono dispatches HEAD through GET and discards the returned body.
          if (c.req.raw.method === "HEAD" || info.size === 0) {
            await handle.close();
            return c.body(null, status);
          }
          const signal = c.req.raw.signal;
          return c.body(
            Readable.toWeb(
              handle.createReadStream(
                partial ? { start: range.start, end: range.end, signal } : { signal },
              ),
            ) as ReadableStream<Uint8Array>,
            status,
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
