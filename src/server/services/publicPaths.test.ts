import { mkdir, mkdtempDisposable, realpath, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vite-plus/test";
import {
  isRelativePublicPath,
  resolvePublicPath,
  validatePublicRoot,
  validatePublicRoots,
} from "./publicPaths.ts";

it.each([
  ["", true],
  [".", true],
  ["日本語 フォルダ/資料 1.pdf", true],
  ["%2e%2e.pdf", true],
  ["../sibling/file.pdf", false],
  ["a/../b", false],
  ["..\\outside.pdf", false],
  ["/absolute.pdf", false],
  ["bad\0path", false],
])("checks the relative path %j", (path, expected) => {
  expect(isRelativePublicPath(path)).toBe(expected);
});

it("opens both configured public directories during startup", async () => {
  await using root = await mkdtempDisposable(join(tmpdir(), "public-paths-"));
  const thumbnails = join(root.path, "日本語 フォルダ");
  await mkdir(thumbnails);
  await expect(
    validatePublicRoots({ EPV_CONTENT_ROOT: root.path, EPV_THUMBNAIL_ROOT: thumbnails }),
  ).resolves.toBeUndefined();
});

it.each([
  ["EPV_CONTENT_ROOT", "missing"],
  ["EPV_THUMBNAIL_ROOT", "not-directory"],
] as const)("reports %s for an unreadable directory (%s)", async (setting, name) => {
  await using root = await mkdtempDisposable(join(tmpdir(), "public-paths-"));
  await writeFile(join(root.path, "not-directory"), "");
  const path = join(root.path, name);
  await expect(validatePublicRoot(setting, path)).rejects.toThrow(setting);
});

it.each([
  { path: ".", target: "." },
  { path: "日本語 フォルダ/資料 1.pdf", target: "日本語 フォルダ/資料 1.pdf" },
  { path: "inside/資料 1.pdf", target: "日本語 フォルダ/資料 1.pdf" },
  { path: "outside/missing.pdf", error: "FORBIDDEN" },
  { path: "outside-file.pdf", error: "FORBIDDEN" },
  { path: "日本語 フォルダ/資料 1.pdf/child", error: "NOT_FOUND" },
  { path: "missing.pdf", error: "NOT_FOUND" },
])("resolves $path within the canonical public root", async ({ path, target, error }) => {
  await using temporary = await mkdtempDisposable(join(tmpdir(), "public-paths-"));
  const root = join(temporary.path, "content");
  const directory = join(root, "日本語 フォルダ");
  const sibling = join(temporary.path, "content-other");
  const rootLink = join(temporary.path, "root-link");
  await mkdir(directory, { recursive: true });
  await mkdir(sibling);
  await writeFile(join(directory, "資料 1.pdf"), "pdf");
  await writeFile(join(sibling, "secret.pdf"), "pdf");
  await symlink(directory, join(root, "inside"));
  await symlink(sibling, join(root, "outside"));
  await symlink(join(sibling, "secret.pdf"), join(root, "outside-file.pdf"));
  await symlink(root, rootLink);

  const resolved = resolvePublicPath(rootLink, path);
  if (target === undefined) {
    await expect(resolved).rejects.toMatchObject({ code: error });
  } else {
    await expect(resolved).resolves.toBe(await realpath(join(root, target)));
  }
});
