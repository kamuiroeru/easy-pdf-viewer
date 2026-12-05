import { Hono } from "hono";
import { validator } from "hono/validator";
import { failureResponse, onError } from "@be/apiErrors.ts";
import { directoryPathQuery } from "@be/http/pathQuery.ts";
import { listDirectoryResult } from "@be/services/directoryListing.ts";
import { FAILURE } from "@be/services/failures.ts";

/** GET /?path=<URL-encoded relative path>; omitted or empty path selects the root. */
export function createDirectoryRoutes(root?: string) {
  return new Hono().onError(onError).get(
    "/",
    validator("query", (query, c) => {
      const path = directoryPathQuery(query.path);
      return path === null ? failureResponse(c, FAILURE.INVALID_PATH) : { path };
    }),
    async (c) => {
      const result = await listDirectoryResult(c.req.valid("query").path, root);
      if (!result.ok) return failureResponse(c, result.error);
      return c.json({ entries: result.value }, 200);
    },
  );
}
