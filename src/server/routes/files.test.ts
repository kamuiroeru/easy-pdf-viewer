import { mkdtempDisposable, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Hono } from "hono";
import { expect, it } from "vite-plus/test";
import { createFileRoutes } from "./files.ts";

it("serves a byte range from a URL-encoded file path", async () => {
  await using root = await mkdtempDisposable(join(tmpdir(), "file-api-"));
  const path = "資料 空白/日本語 100% + #?.PDF";
  const bytes = new Uint8Array([0, 1, 127, 128, 255]);
  await mkdir(join(root.path, "資料 空白"));
  await writeFile(join(root.path, path), bytes);

  const app = new Hono().route("/api/files", createFileRoutes(root.path));
  const response = await app.request("/api/files?" + new URLSearchParams({ path }), {
    headers: { Range: "bytes=1-3" },
  });

  expect(response.status).toBe(206);
  expect(response.headers.get("content-type")).toBe("application/pdf");
  expect(response.headers.get("content-range")).toBe("bytes 1-3/5");
  expect(response.headers.get("content-length")).toBe("3");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes.slice(1, 4));
});
