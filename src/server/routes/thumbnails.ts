import { extname } from "node:path";
import { Hono } from "hono";
import { validator } from "hono/validator";
import { failureResponse, onError } from "@be/apiErrors.ts";
import { env } from "@be/env.ts";
import { thumbnailPathQuery } from "@be/http/pathQuery.ts";
import { FAILURE } from "@be/services/failures.ts";
import { resolvePublicPath } from "@be/services/publicPaths.ts";
import { ReadableFile } from "@be/services/readableFile.ts";
import { pathErrorResponse } from "./pathErrors.ts";

function matchesThumbnailETag(header: string | undefined, tag: string): boolean {
  return header === "*" || (header?.match(/"[^"]*"/g)?.includes(tag) ?? false);
}

/** GET /?path=<URL-encoded relative PDF path>. */
export function createThumbnailRoutes(root = env.EPV_THUMBNAIL_ROOT) {
  return new Hono().onError(onError).get(
    "/",
    validator("query", (query, c) => {
      const path = thumbnailPathQuery(query.path);
      return path === null ? failureResponse(c, FAILURE.INVALID_PATH) : { path };
    }),
    async (c) => {
      try {
        const file = await resolvePublicPath(root, c.req.valid("query").path);
        if (extname(file).toLowerCase() !== ".jpg") {
          return failureResponse(c, FAILURE.FORBIDDEN);
        }
        const response = await ReadableFile.withFile(file, (reader, info) => {
          const tag = `"${[info.dev, info.ino, info.size, info.mtimeMs, info.ctimeMs].join("-")}"`;
          const headers = { ETag: `W/${tag}`, "Cache-Control": "private, no-cache" };
          if (matchesThumbnailETag(c.req.header("If-None-Match"), tag)) {
            return c.body(null, 304, headers);
          }
          const imageHeaders = {
            ...headers,
            "Content-Type": "image/jpeg",
            "Content-Length": String(reader.size),
            "X-Content-Type-Options": "nosniff",
          };
          const body = reader.body(c.req.raw);
          return body ? c.body(body, 200, imageHeaders) : c.body(null, 200, imageHeaders);
        });
        return response ?? failureResponse(c, FAILURE.FORBIDDEN);
      } catch (error) {
        return pathErrorResponse(c, error, "file");
      }
    },
  );
}
