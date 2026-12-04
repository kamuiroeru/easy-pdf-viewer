import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { createServerApp } from "./application.ts";

describe("client and API hosting", () => {
  let clientRoot: string;

  beforeAll(async () => {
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
    const response = await createServerApp("prod", clientRoot).request("/");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain("<h1>PDF Viewer</h1>");
  });

  it("serves client assets", async () => {
    const response = await createServerApp("prod", clientRoot).request("/assets/app.js");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("javascript");
    expect(await response.text()).toBe("console.log('client');");
  });

  it.each([
    ["/app.webmanifest", "application/manifest+json", "{}"],
    ["/pwa-192.png", "image/png", "192px icon"],
    ["/pwa-512.png", "image/png", "512px icon"],
  ])("serves %s without Basic authentication", async (path, contentType, body) => {
    const server = createServerApp("prod", clientRoot, "alice:one");
    const response = await server.request(path);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(contentType);
    expect(await response.text()).toBe(body);
    expect((await server.request(path, { method: "HEAD" })).status).toBe(200);
    expect((await server.request(path, { method: "POST" })).status).toBe(401);
  });

  it.each(["/some-route", "/folders/nested/?sort=name"])(
    "serves the client HTML for direct navigation to %s",
    async (path) => {
      const response = await createServerApp("prod", clientRoot).request(path);

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("text/html");
      expect(await response.text()).toContain("<h1>PDF Viewer</h1>");
    },
  );

  it("supports HEAD requests to client routes", async () => {
    const response = await createServerApp("prod", clientRoot).request("/some-route", {
      method: "HEAD",
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toBe("");
  });

  it("does not serve client HTML for POST requests", async () => {
    const response = await createServerApp("prod", clientRoot).request("/some-route", {
      method: "POST",
    });

    expect(response.status).toBe(404);
  });

  it("serves the API alongside the client", async () => {
    const response = await createServerApp("prod", clientRoot).request("/api/hello");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: "Hello from Hono!" });
  });

  it("returns 404 for unknown API routes and missing assets", async () => {
    const website = createServerApp("prod", clientRoot);

    expect((await website.request("/api/unknown")).status).toBe(404);
    expect((await website.request("/api")).status).toBe(404);
    expect((await website.request("/assets/missing.js")).status).toBe(404);
    expect((await website.request("/assets/missing")).status).toBe(404);
    expect((await website.request("/assets")).status).toBe(404);
    expect((await website.request("/favicon.ico")).status).toBe(404);
    expect((await website.request("/missing.js/")).status).toBe(404);
  });

  it.each(["/", "/folders/nested", "/assets/app.js", "/api/hello"])(
    "requires Basic authentication for %s",
    async (path) => {
      const server = createServerApp("prod", clientRoot, "alice:one,bob:two:parts");
      const response = await server.request(path);

      expect(response.status).toBe(401);
      expect(response.headers.get("WWW-Authenticate")).toBe('Basic realm="Easy PDF Viewer"');

      for (const credentials of ["alice:one", "bob:two:parts"]) {
        const headers = { Authorization: `Basic ${Buffer.from(credentials).toString("base64")}` };
        expect((await server.request(path, { headers })).status).toBe(200);
      }
    },
  );

  it("rejects credentials that mix a username and password from different pairs", async () => {
    const server = createServerApp("prod", clientRoot, "alice:one,bob:two");
    const headers = { Authorization: `Basic ${Buffer.from("alice:two").toString("base64")}` };

    expect((await server.request("/api/hello", { headers })).status).toBe(401);
  });

  it.each(["", "alice", ":one", "alice:", "alice:one,"])(
    "rejects malformed Basic Auth configuration %j",
    (credentials) => {
      expect(() => createServerApp("prod", clientRoot, credentials)).toThrow(
        "EPV_BASIC_AUTH_USER_PASS",
      );
    },
  );

  it("serves only the API in dev, without requiring Basic authentication", async () => {
    const server = createServerApp("dev", clientRoot, "alice:one");

    expect((await server.request("/")).status).toBe(404);
    expect((await server.request("/assets/app.js")).status).toBe(404);
    expect((await server.request("/api/hello")).status).toBe(200);
  });
});
