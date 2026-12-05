import { expect, it } from "vite-plus/test";
import { sessionAuthSettings } from "./sessionAuthSettings.ts";

const settings = {
  EPV_AUTH_USERNAME: "Alice",
  EPV_AUTH_PASSWORD_HASH: "a".repeat(32) + ":" + "b".repeat(128),
};

it.each([
  ["prod", "https://epv.example.test:3339/", "https://epv.example.test:3339", true],
  ["dev", "http://localhost:5173", "http://localhost:5173", false],
  ["dev", "http://127.0.0.1:5173", "http://127.0.0.1:5173", false],
  ["dev", "http://[::1]:5173", "http://[::1]:5173", false],
] as const)("accepts %s with origin %s", (appEnv, url, origin, secure) => {
  expect(sessionAuthSettings(appEnv, { ...settings, EPV_AUTH_ORIGIN: url })).toEqual({
    origin,
    secure,
    username: settings.EPV_AUTH_USERNAME,
    passwordHash: settings.EPV_AUTH_PASSWORD_HASH,
  });
});

it.each([
  ["prod", {}, "EPV_AUTH_ORIGIN"],
  ["dev", { EPV_AUTH_USERNAME: "Alice" }, "EPV_AUTH_ORIGIN"],
  ["prod", { ...settings, EPV_AUTH_ORIGIN: "http://localhost:5173" }, "HTTPS"],
  ["dev", { ...settings, EPV_AUTH_ORIGIN: "http://epv.example.test" }, "HTTPS"],
  [
    "prod",
    { ...settings, EPV_AUTH_ORIGIN: "https://epv.example.test/path" },
    "origin without a path",
  ],
  [
    "prod",
    {
      ...settings,
      EPV_AUTH_ORIGIN: "https://epv.example.test",
      EPV_AUTH_PASSWORD_HASH: "plaintext",
    },
    "EPV_AUTH_PASSWORD_HASH",
  ],
] as const)("rejects incomplete or invalid %s settings (%s)", (appEnv, input, error) => {
  expect(() => sessionAuthSettings(appEnv, input)).toThrow(error);
});

it("allows development without authentication settings", () => {
  expect(sessionAuthSettings("dev", {})).toBeUndefined();
});
