import { mkdtempDisposable, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Hono } from "hono";
import { expect, it } from "vite-plus/test";
import { createThumbnailRoutes } from "./thumbnails.ts";

it("serves the matching JPEG for a URL-encoded PDF path", async () => {
  await using root = await mkdtempDisposable(join(tmpdir(), "thumbnail-api-"));
  const bytes = new Uint8Array([255, 216, 255, 217]);
  await writeFile(join(root.path, "%2e%2e 日本語.jpg"), bytes);

  const app = new Hono().route("/api/thumbnails", createThumbnailRoutes(root.path));
  const query = new URLSearchParams({ path: "%2e%2e 日本語.PDF" });
  const response = await app.request("/api/thumbnails?" + query);

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/jpeg");
  expect(response.headers.get("content-length")).toBe(String(bytes.length));
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
});
