import type { ReadStream, Stats } from "node:fs";
import { open, stat, type FileHandle } from "node:fs/promises";
import { Readable } from "node:stream";

export class ReadableFile {
  private readonly handle: FileHandle;
  private stream?: ReadStream;
  readonly size: number;

  private constructor(handle: FileHandle, size: number) {
    this.handle = handle;
    this.size = size;
  }

  static async withFile<T>(
    path: string,
    respond: (file: ReadableFile, info: Stats) => T,
  ): Promise<T | undefined> {
    if (!(await stat(path)).isFile()) return;

    const handle = await open(path, "r");
    let file: ReadableFile | undefined;
    let streamOwnsHandle = false;
    try {
      const info = await handle.stat();
      if (!info.isFile()) return;

      file = new ReadableFile(handle, info.size);
      const response = respond(file, info);
      streamOwnsHandle = file.stream !== undefined;
      return response;
    } finally {
      // After a response is built, the stream closes the handle on completion or cancellation.
      if (!streamOwnsHandle) {
        file?.stream?.destroy();
        await handle.close();
      }
    }
  }

  body(
    request: Request,
    range?: { start: number; end: number },
  ): ReadableStream<Uint8Array> | null {
    // Hono dispatches HEAD through GET and discards the returned body.
    if (request.method === "HEAD" || this.size === 0) return null;
    this.stream = this.handle.createReadStream({ ...range, signal: request.signal });
    return Readable.toWeb(this.stream) as ReadableStream<Uint8Array>;
  }
}
