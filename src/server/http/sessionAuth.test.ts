import { hashPassword } from "better-auth/crypto";
import { HonoRequest } from "hono/request";
import { expect, it } from "vite-plus/test";
import { fileLoginRedirect, verifyLoginPassword } from "./sessionAuth.ts";

it.each([
  [
    "GET",
    "/api/files",
    "navigate",
    "document",
    "資料 空白/100%.pdf",
    "/login?path=%E8%B3%87%E6%96%99+%E7%A9%BA%E7%99%BD",
  ],
  ["GET", "/api/files", "navigate", "document", "report.pdf", "/login"],
  ["GET", "/api/files", "no-cors", "image", "report.pdf", undefined],
  ["GET", "/api/files", "navigate", "iframe", "report.pdf", undefined],
  ["HEAD", "/api/files", "navigate", "document", "report.pdf", undefined],
  ["GET", "/api/thumbnails", "navigate", "document", "report.pdf", undefined],
])(
  "resolves the login redirect for %s %s (%s, %s)",
  (method, pathname, mode, dest, path, expected) => {
    const request = new Request(
      "https://epv.example.test" + pathname + "?" + new URLSearchParams({ path }),
      {
        method,
        headers: { "Sec-Fetch-Mode": mode, "Sec-Fetch-Dest": dest },
      },
    );
    expect(fileLoginRedirect(new HonoRequest(request, pathname))).toBe(expected);
  },
);

it.each([
  ["valid-password", "valid-password", true],
  ["valid-password", "wrong-password", false],
  ["has whitespace", "has whitespace", false],
])("checks the configured password against %j", async (configured, entered, expected) => {
  const hash = await hashPassword(configured);
  await expect(verifyLoginPassword({ hash, password: entered })).resolves.toBe(expected);
});
