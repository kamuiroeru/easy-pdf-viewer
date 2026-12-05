import { mkdtempDisposable, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Hono } from "hono";
import { expect, it } from "vite-plus/test";
import { createDirectoryRoutes } from "./directories.ts";

it("lists a nested directory with root-relative paths and file sizes", async () => {
  await using root = await mkdtempDisposable(join(tmpdir(), "directory-api-"));
  const path = "資料 空白";
  await mkdir(join(root.path, path, "z-folder"), { recursive: true });
  await writeFile(join(root.path, path, "100%.png"), "png");
  await writeFile(join(root.path, path, "ignore.txt"), "");

  const app = new Hono().route("/api/directories", createDirectoryRoutes(root.path));
  const response = await app.request("/api/directories?" + new URLSearchParams({ path }));

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    entries: [
      { name: "z-folder", path: "資料 空白/z-folder", kind: "directory" },
      { name: "100%.png", path: "資料 空白/100%.png", kind: "file", format: "png", sizeBytes: 3 },
    ],
  });
});
