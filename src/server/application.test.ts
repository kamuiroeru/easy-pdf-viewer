import { mkdtempDisposable, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hashPassword } from "better-auth/crypto";
import { expect, it } from "vite-plus/test";
import { AUTH_SIGN_IN_PATH, AUTH_SIGN_OUT_PATH, AUTHENTICATED_HEADER } from "@s/auth.ts";
import { createServerApp, isClientRoute } from "./application.ts";

it.each([
  ["/", true],
  ["/folders/nested/", true],
  ["/login", true],
  ["/assets", false],
  ["/assets/missing", false],
  ["/favicon.ico", false],
  ["/missing.js/", false],
])("recognizes client routes (%s)", (path, expected) => {
  expect(isClientRoute(path)).toBe(expected);
});

it("hosts the client and serves API requests after sign-in", async () => {
  await using client = await mkdtempDisposable(join(tmpdir(), "easy-pdf-viewer-"));
  const html = "<!doctype html><h1>PDF Viewer</h1>";
  await writeFile(join(client.path, "index.html"), html);

  const origin = "https://epv.example.test";
  const password = "password-for-tests";
  const server = createServerApp("prod", client.path, {
    EPV_AUTH_ORIGIN: origin,
    EPV_AUTH_USERNAME: "alice",
    EPV_AUTH_PASSWORD_HASH: await hashPassword(password),
  });

  const clientResponse = await server.request("/folders/nested");
  expect(clientResponse.status).toBe(200);
  expect(await clientResponse.text()).toBe(html);

  const login = await server.request(AUTH_SIGN_IN_PATH, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ username: "Alice", password }),
  });
  expect(login.status).toBe(200);
  expect(login.headers.get("Cache-Control")).toBe("no-store");
  const cookie = login.headers
    .getSetCookie()
    .find((value) => value.startsWith("__Secure-epv.session_token="));
  expect(cookie).toMatch(/; HttpOnly/);
  expect(cookie).toMatch(/; Secure/);
  expect(cookie).toMatch(/; SameSite=Lax/);

  const headers = { Cookie: cookie!.split(";")[0]!, Origin: origin };
  const response = await server.request("/api/hello", { headers });
  expect(response.status).toBe(200);
  expect(response.headers.get(AUTHENTICATED_HEADER)).toBe("1");
  expect(await response.json()).toEqual({ message: "Hello from Hono!" });

  const logout = await server.request(AUTH_SIGN_OUT_PATH, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: "{}",
  });
  expect(logout.status).toBe(200);
});
