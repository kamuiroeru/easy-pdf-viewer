import { BYTE_RANGE_KIND, parseByteRange } from "./byteRange.ts";

type FileResponse = {
  status: 200 | 206 | 416;
  headers: Record<string, string>;
  range?: { start: number; end: number };
};

export function fileResponse(
  size: number,
  contentType: string,
  rangeHeader?: string,
  ifRange?: string,
): FileResponse {
  const headers: Record<string, string> = {
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };
  const range = parseByteRange(ifRange === undefined ? rangeHeader : undefined, size);
  if (range.kind === BYTE_RANGE_KIND.UNSATISFIABLE) {
    headers["Content-Range"] = `bytes */${size}`;
    headers["Content-Length"] = "0";
    return { status: 416, headers };
  }

  headers["Content-Type"] = contentType;
  if (range.kind === BYTE_RANGE_KIND.PARTIAL) {
    const { start, end } = range;
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    headers["Content-Length"] = String(end - start + 1);
    return { status: 206, headers, range: { start, end } };
  }

  headers["Content-Length"] = String(size);
  return { status: 200, headers };
}
