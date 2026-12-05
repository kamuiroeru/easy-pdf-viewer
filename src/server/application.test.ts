import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hashPassword } from "better-auth/crypto";
import type { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { AUTH_SIGN_IN_PATH, AUTH_SIGN_OUT_PATH } from "@s/auth.ts";
import { createServerApp } from "./application.ts";

const origin = "https://epv.example.test";
const password = "password-for-tests";
const authEnv = {
  EPV_AUTH_ORIGIN: origin,
  EPV_AUTH_USERNAME: "alice",
  EPV_AUTH_PASSWORD_HASH: "",
};

async function signIn(
  server: Hono,
  requestOrigin: string | null = origin,
  enteredPassword = password,
): Promise<Response> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (requestOrigin !== null) headers.set("Origin", requestOrigin);
  return server.request(AUTH_SIGN_IN_PATH, {
    method: "POST",
    headers,
    body: JSON.stringify({ username: "Alice", password: enteredPassword }),
  });
}

function sessionCookie(response: Response): string {
  const cookie = response.headers
    .getSetCookie()
    .find((value) => value.startsWith("__Secure-epv.session_token="));
  expect(cookie).toMatch(/; HttpOnly/);
  expect(cookie).toMatch(/; Secure/);
  expect(cookie).toMatch(/; SameSite=Lax/);
  return cookie!.split(";")[0]!;
}

describe("client and API hosting", () => {
  let clientRoot: string;

  beforeAll(async () => {
    authEnv.EPV_AUTH_PASSWORD_HASH = await hashPassword(password);
    clientRoot = await mkdtemp(join(tmpdir(), "easy-pdf-viewer-"));
    await mkdir(join(clientRoot, "assets"));
    await writeFile(join(clientRoot, "index.html"), "<!doctype html><h1>PDF Viewer</h1>");
    await writeFile(join(clientRoot, "assets", "app.js"), "console.log('client');");
    await writeFile(join(clientRoot, "app.webmanifest"), "{}");
    await writeFile(join(clientRoot, "pwa-192.png"), "192px icon");
    await writeFile(join(clientRoot, "pwa-512.png"), "512px icon");
  });

  afterAll(async () => {
    await rm(clientRoot, { recursive: true, force: true });
  });

  it("serves the client HTML at the root", async () => {
    const response = await createServerApp("prod", clientRoot, authEnv).request("/");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain("<h1>PDF Viewer</h1>");
  });

  it("serves client assets", async () => {
    const response = await createServerApp("prod", clientRoot, authEnv).request("/assets/app.js");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("javascript");
    expect(await response.text()).toBe("console.log('client');");
  });

  it.each([
    ["/app.webmanifest", "application/manifest+json", "{}"],
    ["/pwa-192.png", "image/png", "192px icon"],
    ["/pwa-512.png", "image/png", "512px icon"],
  ])("serves %s without a session", async (path, contentType, body) => {
    const server = createServerApp("prod", clientRoot, authEnv);
    const response = await server.request(path);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(contentType);
    expect(await response.text()).toBe(body);
    expect((await server.request(path, { method: "HEAD" })).status).toBe(200);
    expect((await server.request(path, { method: "POST" })).status).toBe(404);
  });

  it.each(["/login", "/some-route", "/folders/nested/?sort=name"])(
    "serves the client HTML for direct navigation to %s",
    async (path) => {
      const response = await createServerApp("prod", clientRoot, authEnv).request(path);

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("text/html");
      expect(await response.text()).toContain("<h1>PDF Viewer</h1>");
    },
  );

  it("supports HEAD requests to client routes", async () => {
    const response = await createServerApp("prod", clientRoot, authEnv).request("/some-route", {
      method: "HEAD",
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toBe("");
  });

  it("does not serve client HTML for POST requests", async () => {
    const response = await createServerApp("prod", clientRoot, authEnv).request("/some-route", {
      method: "POST",
    });

    expect(response.status).toBe(404);
  });

  it("serves the API alongside the client", async () => {
    const server = createServerApp("prod", clientRoot, authEnv);
    const loggedIn = await signIn(server);
    expect(loggedIn.status).toBe(200);
    expect(loggedIn.headers.get("Cache-Control")).toBe("no-store");
    const response = await server.request("/api/hello", {
      headers: { Cookie: sessionCookie(loggedIn) },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: "Hello from Hono!" });
  });

  it("returns 404 for unknown API routes and missing assets", async () => {
    const website = createServerApp("prod", clientRoot, authEnv);
    const headers = { Cookie: sessionCookie(await signIn(website)) };

    expect((await website.request("/api/unknown", { headers })).status).toBe(404);
    expect((await website.request("/api", { headers })).status).toBe(404);
    expect((await website.request("/assets/missing.js")).status).toBe(404);
    expect((await website.request("/assets/missing")).status).toBe(404);
    expect((await website.request("/assets")).status).toBe(404);
    expect((await website.request("/favicon.ico")).status).toBe(404);
    expect((await website.request("/missing.js/")).status).toBe(404);
  });

  it.each(["/api/directories", "/api/files", "/api/thumbnails", "/api/hello"])(
    "requires a session for %s",
    async (path) => {
      const server = createServerApp("prod", clientRoot, authEnv);
      const response = await server.request(path, { headers: { Range: "bytes=0-7" } });

      expect(response.status).toBe(401);
      expect(response.headers.get("WWW-Authenticate")).toBeNull();
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect((await server.request(path, { method: "HEAD" })).status).toBe(401);
    },
  );

  it("rejects passwords with whitespace even when the hash matches", async () => {
    const passwordWithWhitespace = "password with spaces";
    const server = createServerApp("prod", clientRoot, {
      ...authEnv,
      EPV_AUTH_PASSWORD_HASH: await hashPassword(passwordWithWhitespace),
    });

    expect((await signIn(server, origin, passwordWithWhitespace)).status).toBe(401);
  });

  it("rejects incorrect passwords and limits login attempts", async () => {
    const server = createServerApp("prod", clientRoot, authEnv);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await signIn(server, origin, "incorrect");
      expect(response.status).toBe(401);
      expect(response.headers.getSetCookie()).toEqual([]);
    }
    expect((await signIn(server)).status).toBe(429);
  });

  it("requires the configured origin for login and logout and keeps registration private", async () => {
    const server = createServerApp("prod", clientRoot, authEnv);
    expect((await signIn(server, null)).status).toBe(403);
    expect((await signIn(server, "https://other.example.test")).status).toBe(403);
    expect(
      (
        await server.request("/api/auth/sign-up/email", {
          method: "POST",
          headers: { Origin: origin },
        })
      ).status,
    ).toBe(404);
    const headers = {
      Cookie: sessionCookie(await signIn(server)),
      Origin: "https://other.example.test",
    };
    expect((await server.request(AUTH_SIGN_OUT_PATH, { method: "POST", headers })).status).toBe(
      403,
    );
    expect((await server.request("/api/hello", { headers })).status).toBe(200);
  });

  it("revokes a session on logout and on restart", async () => {
    const server = createServerApp("prod", clientRoot, authEnv);
    const headers = { Cookie: sessionCookie(await signIn(server)) };
    expect((await server.request("/api/hello", { headers })).status).toBe(200);
    expect(
      (await createServerApp("prod", clientRoot, authEnv).request("/api/hello", { headers }))
        .status,
    ).toBe(401);
    const logout = await server.request(AUTH_SIGN_OUT_PATH, {
      method: "POST",
      headers: { ...headers, Origin: origin, "Content-Type": "application/json" },
      body: "{}",
    });
    expect(logout.status).toBe(200);
    expect(logout.headers.get("Cache-Control")).toBe("no-store");
    expect((await server.request("/api/hello", { headers })).status).toBe(401);
  });

  it.each([
    ["資料 空白/100%.pdf", "/login?path=%E8%B3%87%E6%96%99+%E7%A9%BA%E7%99%BD"],
    ["report.pdf", "/login"],
  ])("redirects file navigation without a session for %s", async (path, location) => {
    const server = createServerApp("prod", clientRoot, authEnv);
    const fileUrl = `/api/files?${new URLSearchParams({ path }).toString()}`;
    const response = await server.request(fileUrl, {
      headers: { "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document" },
    });

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(location);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect((await server.request(fileUrl)).status).toBe(401);
    expect(
      (
        await server.request(fileUrl, {
          headers: { "Sec-Fetch-Mode": "no-cors", "Sec-Fetch-Dest": "image" },
        })
      ).status,
    ).toBe(401);
  });

  it("requires complete and valid authentication settings in production", () => {
    expect(() => createServerApp("prod", clientRoot, {})).toThrow("EPV_AUTH_ORIGIN");
    expect(() =>
      createServerApp("prod", clientRoot, { ...authEnv, EPV_AUTH_ORIGIN: "http://localhost:5173" }),
    ).toThrow("EPV_AUTH_ORIGIN");
    expect(() =>
      createServerApp("prod", clientRoot, { ...authEnv, EPV_AUTH_PASSWORD_HASH: "plain-password" }),
    ).toThrow("EPV_AUTH_PASSWORD_HASH");
  });

  it("serves only the API in dev and allows omitted authentication settings", async () => {
    const server = createServerApp("dev", clientRoot, {});

    expect((await server.request("/")).status).toBe(404);
    expect((await server.request("/assets/app.js")).status).toBe(404);
    expect((await server.request("/api/hello")).status).toBe(200);
  });
});
