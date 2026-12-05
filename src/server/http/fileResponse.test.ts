import { expect, it } from "vite-plus/test";
import { fileResponse } from "./fileResponse.ts";

it.each([
  { size: 5, status: 200, length: "5" },
  { size: 5, rangeHeader: "bytes=garbage", status: 200, length: "5" },
  { size: 5, rangeHeader: "bytes=1-", ifRange: '"old"', status: 200, length: "5" },
  {
    size: 5,
    rangeHeader: "bytes=1-3",
    status: 206,
    length: "3",
    contentRange: "bytes 1-3/5",
    range: { start: 1, end: 3 },
  },
  { size: 5, rangeHeader: "bytes=5-", status: 416, length: "0", contentRange: "bytes */5" },
  { size: 0, status: 200, length: "0" },
  { size: 0, rangeHeader: "bytes=0-", status: 416, length: "0", contentRange: "bytes */0" },
])("builds a $status response for $size bytes and Range $rangeHeader", (testCase) => {
  const { size, rangeHeader, ifRange, status, length, contentRange, range } = testCase;
  const type = "application/pdf";
  const result = fileResponse(size, type, rangeHeader, ifRange);

  expect(result.status).toBe(status);
  expect(result.range).toEqual(range);
  expect(result.headers).toEqual({
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Content-Length": length,
    ...(status !== 416 && { "Content-Type": type }),
    ...(contentRange && { "Content-Range": contentRange }),
  });
});
