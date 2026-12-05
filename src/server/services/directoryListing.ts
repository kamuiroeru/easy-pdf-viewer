import type { Dirent } from "node:fs";
import { lstat, readdir } from "node:fs/promises";
import { join, posix } from "node:path";
import { env } from "@be/env.ts";
import type { DirectoryEntry } from "@s/directory.ts";
import { fileFormat } from "./fileFormats.ts";
import { pathFailure, type PathFailure } from "./pathFailures.ts";
import { resolvePublicPath } from "./publicPaths.ts";

export async function readDirectoryEntry(
  directory: string,
  path: string,
  entry: Dirent,
): Promise<DirectoryEntry | undefined> {
  const base = { name: entry.name, path: posix.join(path, entry.name) };
  if (entry.isDirectory()) return { ...base, kind: "directory" };
  if (!entry.isFile()) return;

  const format = fileFormat(entry.name);
  if (!format) return;

  try {
    const stats = await lstat(join(directory, entry.name));
    if (stats.isFile()) return { ...base, kind: "file", format, sizeBytes: stats.size };
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return;
    throw error;
  }
}

export function compareDirectoryEntries(a: DirectoryEntry, b: DirectoryEntry): number {
  if (a.kind !== b.kind) return a.kind === "directory" ? -1 : 1;
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

async function listDirectory(path: string, root: string): Promise<DirectoryEntry[]> {
  const directory = await resolvePublicPath(root, path);
  const entries: DirectoryEntry[] = [];
  for (const dirent of await readdir(directory, { withFileTypes: true })) {
    const entry = await readDirectoryEntry(directory, path, dirent);
    if (entry) entries.push(entry);
  }
  return entries.sort(compareDirectoryEntries);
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
