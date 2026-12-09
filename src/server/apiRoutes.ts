import { Hono } from "hono";
import type { ApplyGlobalResponse } from "hono/client";
import { createDirectoryRoutes } from "@be/routes/directories.ts";
import { createFileRoutes } from "@be/routes/files.ts";
import { createThumbnailRoutes } from "@be/routes/thumbnails.ts";

export const apiRoutes = new Hono()
  .route("/api/directories", createDirectoryRoutes())
  .route("/api/files", createFileRoutes())
  .route("/api/thumbnails", createThumbnailRoutes())
  .get("/api/hello", (c) => {
    return c.json({ message: "Hello from Hono!" }, 200);
  });

export type ApiRoutesType = ApplyGlobalResponse<
  typeof apiRoutes,
  {
    401: { json: { error: { code: "UNAUTHENTICATED"; message: string } } };
    500: { json: { error: { code: "INTERNAL_ERROR"; message: string } } };
  }
>;
