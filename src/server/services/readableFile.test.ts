import { mkdtempDisposable, open, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { ReadableFile } from "./readableFile.ts";

vi.mock(import("node:fs/promises"), async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, open: vi.fn(actual.open) };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(open).mockClear();
});

it.each([
  ["HEAD", "pdf", true],
  ["GET", "", true],
  ["GET", "pdf", false],
] as const)(
  "closes the handle without a stream for %s with %j (build body: %j)",
  async (method, content, buildBody) => {
    await using root = await mkdtempDisposable(join(tmpdir(), "readable-file-"));
    const path = join(root.path, "sample.pdf");
    await writeFile(path, content);
    const toWeb = vi.spyOn(Readable, "toWeb");
    const request = new Request("http://localhost/sample.pdf", { method });

    const body = await ReadableFile.withFile(path, (file) =>
      buildBody ? file.body(request) : null,
    );

    expect(body).toBeNull();
    expect(toWeb).not.toHaveBeenCalled();
    const handle = await vi.mocked(open).mock.results[0]!.value;
    expect(handle.fd).toBe(-1);
  },
);

it.each(["finish", "cancel", "abort"] as const)("closes the stream's handle on %s", async (end) => {
  await using root = await mkdtempDisposable(join(tmpdir(), "readable-file-"));
  const path = join(root.path, "sample.pdf");
  const bytes = new Uint8Array(512 * 1024).fill(42);
  await writeFile(path, bytes);
  const abort = new AbortController();
  const request = new Request("http://localhost/sample.pdf", { signal: abort.signal });

  const body = await ReadableFile.withFile(path, (file) => file.body(request));

  if (end === "finish") {
    expect(new Uint8Array(await new Response(body).arrayBuffer())).toEqual(bytes);
  } else if (end === "cancel") {
    await body!.cancel();
  } else {
    abort.abort();
    await expect(body!.getReader().read()).rejects.toMatchObject({ name: "AbortError" });
  }
  const handle = await vi.mocked(open).mock.results[0]!.value;
  await vi.waitFor(() => expect(handle.fd).toBe(-1));
});

it.each([false, true])(
  "closes the handle on response failure (stream created: %j)",
  async (buildBody) => {
    await using root = await mkdtempDisposable(join(tmpdir(), "readable-file-"));
    const path = join(root.path, "sample.pdf");
    await writeFile(path, "pdf");
    const request = new Request("http://localhost/sample.pdf");
    const error = new Error("response failed");

    await expect(
      ReadableFile.withFile(path, (file) => {
        if (buildBody) file.body(request);
        throw error;
      }),
    ).rejects.toBe(error);

    const handle = await vi.mocked(open).mock.results[0]!.value;
    expect(handle.fd).toBe(-1);
  },
);
