import { mkdtempDisposable, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Hono } from "hono";
import { expect, it } from "vite-plus/test";
import { createThumbnailRoutes } from "./thumbnails.ts";

it("serves the matching JPEG for a URL-encoded PDF path", async () => {
  await using root = await mkdtempDisposable(join(tmpdir(), "thumbnail-api-"));
  const bytes = new Uint8Array([255, 216, 255, 217]);
  const file = join(root.path, "%2e%2e 日本語.jpg");
  await writeFile(file, bytes);

  const app = new Hono().route("/api/thumbnails", createThumbnailRoutes(root.path));
  const query = new URLSearchParams({ path: "%2e%2e 日本語.PDF" });
  const url = "/api/thumbnails?" + query;
  const response = await app.request(url);

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/jpeg");
  expect(response.headers.get("content-length")).toBe(String(bytes.length));
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  expect(response.headers.get("Cache-Control")).toBe("private, no-cache");
  const tag = response.headers.get("ETag")!;
  expect(tag).toMatch(/^W\/".+"$/);
  const headers = { "If-None-Match": `"other", ${tag.slice(2)}` };
  const cached = await app.request(url, { headers });
  expect(cached.status).toBe(304);
  expect(cached.headers.get("Cache-Control")).toBe("private, no-cache");
  expect(cached.headers.get("ETag")).toBe(tag);
  expect(cached.headers.get("Content-Length")).toBeNull();
  expect(cached.body).toBeNull();

  const updatedBytes = new Uint8Array([255, 216, 0, 255, 217]);
  await writeFile(file, updatedBytes);
  const updated = await app.request(url, { headers });
  expect(updated.status).toBe(200);
  expect(updated.headers.get("ETag")).not.toBe(tag);
  expect(new Uint8Array(await updated.arrayBuffer())).toEqual(updatedBytes);
});
