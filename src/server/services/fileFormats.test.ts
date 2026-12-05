import { expect, it } from "vite-plus/test";
import { fileContentType, fileFormat } from "./fileFormats.ts";

it.each([
  ["A.PDF", "pdf", "application/pdf"],
  ["b.gif", "gif", "image/gif"],
  ["c.WEBM", "webm", "video/webm"],
  ["d.png", "png", "image/png"],
  ["e.jpg", "jpeg", "image/jpeg"],
  ["f.jpeg", "jpeg", "image/jpeg"],
  ["g.WEBP", "webp", "image/webp"],
  [".pdf", undefined, undefined],
  ["fake.pdf.txt", undefined, undefined],
  ["no-extension", undefined, undefined],
])("recognizes format and MIME type for %s", (path, format, contentType) => {
  expect(fileFormat(path)).toBe(format);
  expect(fileContentType(path, path)).toBe(contentType);
});

it.each([
  ["alias.pdf", "target.png", "application/pdf"],
  ["alias.pdf", "target.txt", undefined],
  ["alias.txt", "target.pdf", undefined],
])("checks requested and resolved file types for %s → %s", (path, target, expected) => {
  expect(fileContentType(path, target)).toBe(expected);
});
