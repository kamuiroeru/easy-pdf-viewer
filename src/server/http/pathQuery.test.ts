import { expect, it } from "vite-plus/test";
import { directoryPathQuery, filePathQuery, thumbnailPathQuery } from "./pathQuery.ts";

it.each([
  [undefined, "", null, null],
  ["", "", null, null],
  [["a.pdf", "b.pdf"], null, null, null],
  ["資料 空白", "資料 空白", "資料 空白", null],
  ["file.jpg", "file.jpg", "file.jpg", null],
  ["%2e%2e/資料.PDF", "%2e%2e/資料.PDF", "%2e%2e/資料.PDF", "%2e%2e/資料.jpg"],
])("interprets the route path queries for %j", (value, directory, file, thumbnail) => {
  expect(directoryPathQuery(value)).toBe(directory);
  expect(filePathQuery(value)).toBe(file);
  expect(thumbnailPathQuery(value)).toBe(thumbnail);
});
