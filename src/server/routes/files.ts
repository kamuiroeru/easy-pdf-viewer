import { Hono } from "hono";
import { validator } from "hono/validator";
import { failureResponse, onError } from "@be/apiErrors.ts";
import { env } from "@be/env.ts";
import { fileResponse } from "@be/http/fileResponse.ts";
import { filePathQuery } from "@be/http/pathQuery.ts";
import { FAILURE } from "@be/services/failures.ts";
import { fileContentType } from "@be/services/fileFormats.ts";
import { resolvePublicPath } from "@be/services/publicPaths.ts";
import { ReadableFile } from "@be/services/readableFile.ts";
import { pathErrorResponse } from "./pathErrors.ts";

/** GET /?path=<URL-encoded relative file path>. */
export function createFileRoutes(root = env.EPV_CONTENT_ROOT) {
  return new Hono().onError(onError).get(
    "/",
    validator("query", (query, c) => {
      const path = filePathQuery(query.path);
      return path === null ? failureResponse(c, FAILURE.INVALID_PATH) : { path };
    }),
    async (c) => {
      try {
        const path = c.req.valid("query").path;
        const file = await resolvePublicPath(root, path);
        const contentType = fileContentType(path, file);
        if (!contentType) return failureResponse(c, FAILURE.FORBIDDEN);

        const response = await ReadableFile.withFile(file, (reader) => {
          const { status, headers, range } = fileResponse(
            reader.size,
            contentType,
            c.req.header("Range"),
            c.req.header("If-Range"),
          );
          for (const [name, value] of Object.entries(headers)) c.header(name, value);
          if (status === 416) return c.body(null, status);
          const body = reader.body(c.req.raw, range);
          return body ? c.body(body, status) : c.body(null, status);
        });
        return response ?? failureResponse(c, FAILURE.FORBIDDEN);
      } catch (error) {
        return pathErrorResponse(c, error, "file");
      }
    },
  );
}
