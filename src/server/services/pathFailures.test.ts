import { expect, it } from "vite-plus/test";
import { pathFailure } from "./pathFailures.ts";
import { PublicPathError } from "./publicPaths.ts";

it.each([
  [new PublicPathError("FORBIDDEN"), "file", 403, "FORBIDDEN"],
  [new PublicPathError("NOT_FOUND"), "directory", 404, "NOT_FOUND"],
  [Object.assign(new Error(), { code: "ENOENT" }), "file", 404, "NOT_FOUND"],
  [Object.assign(new Error(), { code: "ENOTDIR" }), "file", 404, "NOT_FOUND"],
  [Object.assign(new Error(), { code: "ENOTDIR" }), "directory", 400, "NOT_DIRECTORY"],
  [Object.assign(new Error(), { code: "EACCES" }), "directory", 403, "FORBIDDEN"],
  [Object.assign(new Error(), { code: "EPERM" }), "file", 403, "FORBIDDEN"],
  [Object.assign(new Error(), { code: "EISDIR" }), "file", 403, "FORBIDDEN"],
] as const)("maps path error %s for %s", (error, target, status, code) => {
  expect(pathFailure(error, target)).toMatchObject({ status, code });
});

it.each([
  Object.assign(new Error(), { code: "EISDIR" }),
  new Error("private path"),
  { code: "ENOENT" },
])("raises unexpected directory errors (%j)", (error) => {
  expect(() => pathFailure(error, "directory")).toThrow();
});
