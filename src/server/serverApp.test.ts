import { mkdtempDisposable, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  AggregationTemporality,
  InMemoryMetricExporter,
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import { hashPassword } from "better-auth/crypto";
import { expect, it, vi } from "vite-plus/test";
import * as directoryListing from "@be/services/directoryListing.ts";
import { AUTH_SIGN_IN_PATH, AUTH_SIGN_OUT_PATH, AUTHENTICATED_HEADER } from "@s/auth.ts";
import { createServerApp, isClientRoute } from "./serverApp.ts";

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

it.each(["/api", "/api/missing", "/folders/nested"])(
  "returns a JSON 404 in development for %s",
  async (path) => {
    const server = createServerApp({ appEnv: "dev", authEnv: {} });
    const response = await server.request(path);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "ROUTE_NOT_FOUND", message: "ルートが見つかりません" },
    });
  },
);

it("records request duration with the original HTTP method and response status", async () => {
  const exporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
  const meterProvider = new MeterProvider({
    readers: [new PeriodicExportingMetricReader({ exporter })],
  });
  const server = createServerApp({ appEnv: "dev", authEnv: {}, meterProvider });

  try {
    await server.request("/api/hello", { method: "HEAD" });
    await server.request("/api/missing");
    await meterProvider.forceFlush();

    const metrics = exporter.getMetrics()[0]?.scopeMetrics[0]?.metrics;
    const duration = metrics?.find(
      (metric) => metric.descriptor.name === "http.server.request.duration",
    );
    expect(duration?.dataPoints.map(({ attributes }) => attributes)).toEqual([
      expect.objectContaining({ "http.request.method": "HEAD", "http.response.status_code": 200 }),
      expect.objectContaining({ "http.request.method": "GET", "http.response.status_code": 404 }),
    ]);
  } finally {
    await meterProvider.shutdown();
  }
});

it("hosts the client and handles API requests after sign-in in production", async () => {
  await using client = await mkdtempDisposable(join(tmpdir(), "easy-pdf-viewer-"));
  const html = "<!doctype html><h1>PDF Viewer</h1>";
  await writeFile(join(client.path, "index.html"), html);
  await writeFile(join(client.path, "asset.js"), "export {};");

  const origin = "https://epv.example.test";
  const password = "password-for-tests";
  const server = createServerApp({
    appEnv: "prod",
    clientRoot: client.path,
    authEnv: {
      EPV_AUTH_ORIGIN: origin,
      EPV_AUTH_USERNAME: "alice",
      EPV_AUTH_PASSWORD_HASH: await hashPassword(password),
    },
  });

  const clientResponse = await server.request("/folders/nested");
  expect(clientResponse.status).toBe(200);
  expect(await clientResponse.text()).toBe(html);

  const asset = await server.request("/asset.js");
  expect(asset.status).toBe(200);
  expect(await asset.text()).toBe("export {};");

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

  for (const path of ["/api", "/api/missing", "/assets/missing"]) {
    const missing = await server.request(path, { headers });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({
      error: { code: "ROUTE_NOT_FOUND", message: "ルートが見つかりません" },
    });
  }

  using failure = vi
    .spyOn(directoryListing, "listDirectoryResult")
    .mockRejectedValueOnce(new Error("private"));
  using log = vi.spyOn(console, "error").mockImplementation(() => {});
  const failed = await server.request("/api/directories", { headers });
  expect(failed.status).toBe(500);
  expect(await failed.json()).toEqual({
    error: { code: "INTERNAL_ERROR", message: "サーバーでエラーが起きました" },
  });
  expect(failure).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledOnce();

  const logout = await server.request(AUTH_SIGN_OUT_PATH, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: "{}",
  });
  expect(logout.status).toBe(200);
});
