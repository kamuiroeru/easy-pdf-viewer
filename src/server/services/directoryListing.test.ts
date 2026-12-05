import { mkdir, mkdtempDisposable, readdir, rename, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vite-plus/test";
import type { DirectoryEntry } from "@s/directory.ts";
import { compareDirectoryEntries, readDirectoryEntry } from "./directoryListing.ts";

it.each([
  ["資料 空白", { name: "資料 空白", path: "parent/資料 空白", kind: "directory" }],
  [
    "100%.PDF",
    { name: "100%.PDF", path: "parent/100%.PDF", kind: "file", format: "pdf", sizeBytes: 3 },
  ],
  ["ignore.txt", undefined],
  ["linked.pdf", undefined],
  ["broken.pdf", undefined],
  ["disappeared.pdf", undefined],
  ["replaced.pdf", undefined],
])("reads the listing entry for %s", async (name, expected) => {
  await using root = await mkdtempDisposable(join(tmpdir(), "directory-listing-"));
  await mkdir(join(root.path, "資料 空白"));
  for (const file of ["100%.PDF", "ignore.txt", "disappeared.pdf", "replaced.pdf"]) {
    await writeFile(join(root.path, file), "pdf");
  }
  await symlink(join(root.path, "100%.PDF"), join(root.path, "linked.pdf"));
  await symlink(join(root.path, "missing.pdf"), join(root.path, "broken.pdf"));
  const entry = (await readdir(root.path, { withFileTypes: true })).find(
    (item) => item.name === name,
  );
  await rename(join(root.path, "disappeared.pdf"), join(root.path, "moved.pdf"));
  await rename(join(root.path, "replaced.pdf"), join(root.path, "old.pdf"));
  await mkdir(join(root.path, "replaced.pdf"));

  expect(entry).toBeDefined();
  expect(await readDirectoryEntry(root.path, "./parent/", entry!)).toEqual(expected);
});

const folder: DirectoryEntry = { name: "z-folder", path: "z-folder", kind: "directory" };
const a: DirectoryEntry = {
  name: "A.pdf",
  path: "A.pdf",
  kind: "file",
  format: "pdf",
  sizeBytes: 3,
};
const b: DirectoryEntry = { ...a, name: "b.pdf", path: "b.pdf" };

it.each([
  [folder, a, -1],
  [a, folder, 1],
  [a, b, -1],
  [b, a, 1],
  [a, a, 0],
])("compares $0.name with $1.name", (left, right, expected) => {
  expect(compareDirectoryEntries(left, right)).toBe(expected);
});
