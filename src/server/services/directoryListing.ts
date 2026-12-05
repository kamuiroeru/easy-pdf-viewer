import { lstat, readdir } from "node:fs/promises";
import { extname, join, posix } from "node:path";
import { env } from "@be/env.ts";
import { pathFailure, type PathFailure } from "./pathFailures.ts";
import { resolvePublicPath } from "./publicPaths.ts";
import { FILE_FORMAT, type DirectoryEntry, type FileFormat } from "@s/directory.ts";

const fileFormats = new Map<string, FileFormat>([
  [".pdf", FILE_FORMAT.PDF],
  [".gif", FILE_FORMAT.GIF],
  [".webm", FILE_FORMAT.WEBM],
  [".png", FILE_FORMAT.PNG],
  [".jpg", FILE_FORMAT.JPEG],
  [".jpeg", FILE_FORMAT.JPEG],
  [".webp", FILE_FORMAT.WEBP],
]);

export async function listDirectory(
  path = "",
  root = env.EPV_CONTENT_ROOT,
): Promise<DirectoryEntry[]> {
  const directory = await resolvePublicPath(root, path);
  const entries: DirectoryEntry[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const base = { name: entry.name, path: posix.join(path, entry.name) };
    if (entry.isDirectory()) {
      entries.push({ ...base, kind: "directory" });
    } else if (entry.isFile()) {
      const format = fileFormats.get(extname(entry.name).toLowerCase());
      if (!format) continue;

      try {
        const stats = await lstat(join(directory, entry.name));
        if (stats.isFile()) {
          entries.push({ ...base, kind: "file", format, sizeBytes: stats.size });
        }
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "ENOENT") continue;
        throw error;
      }
    }
  }
  return entries.sort((a, b) => {
    if ((a.kind === "directory") !== (b.kind === "directory")) {
      return a.kind === "directory" ? -1 : 1;
    }
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  });
}

export async function listDirectoryResult(
  path = "",
  root = env.EPV_CONTENT_ROOT,
): Promise<{ ok: true; value: DirectoryEntry[] } | { ok: false; error: PathFailure }> {
  try {
    return { ok: true, value: await listDirectory(path, root) };
  } catch (error) {
    return { ok: false, error: pathFailure(error, "directory") };
  }
}
