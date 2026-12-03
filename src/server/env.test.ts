import { afterEach, describe, expect, it, vi } from "vite-plus/test";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("server environment", () => {
  it.each([
    ["EPV_CONTENT_ROOT", "CONTENT_ROOT"],
    ["EPV_THUMBNAIL_ROOT", "THUMBNAIL_ROOT"],
  ])("rejects unset %s even when %s is set", async (key, unprefixedKey) => {
    vi.stubEnv(key, undefined);
    vi.stubEnv(unprefixedKey, "./unrelated");
    await expect(import("./env.ts")).rejects.toThrow(key);
  });

  it("accepts configured public roots containing Japanese and spaces", async () => {
    vi.stubEnv("EPV_CONTENT_ROOT", "/tmp/公開 資料");
    vi.stubEnv("EPV_THUMBNAIL_ROOT", "./サムネイル 画像");
    const { env } = await import("./env.ts");
    expect(env.EPV_CONTENT_ROOT).toBe("/tmp/公開 資料");
    expect(env.EPV_THUMBNAIL_ROOT).toBe("./サムネイル 画像");
  });

  it.each(["EPV_CONTENT_ROOT", "EPV_THUMBNAIL_ROOT"])("rejects empty %s", async (key) => {
    vi.stubEnv(key, "");
    await expect(import("./env.ts")).rejects.toThrow(key);
  });

  it("defaults EPV_APP_ENV to dev when unset", async () => {
    vi.stubEnv("EPV_APP_ENV", undefined);
    vi.stubEnv("APP_ENV", "prod");

    const { env } = await import("./env.ts");

    expect(env.EPV_APP_ENV).toBe("dev");
  });

  it.each(["dev", "prod"])("accepts EPV_APP_ENV=%s", async (value) => {
    vi.stubEnv("EPV_APP_ENV", value);

    const { env } = await import("./env.ts");

    expect(env.EPV_APP_ENV).toBe(value);
  });

  it.each(["invalid", "", "production"])("rejects EPV_APP_ENV=%s on import", async (value) => {
    vi.stubEnv("EPV_APP_ENV", value);

    await expect(import("./env.ts")).rejects.toThrow("EPV_APP_ENV");
  });

  it("returns undefined for unset listen settings", async () => {
    vi.stubEnv("EPV_HOST", undefined);
    vi.stubEnv("EPV_PORT", undefined);
    vi.stubEnv("EPV_DEV_API_PORT", undefined);
    const { env } = await import("./env.ts");
    expect([env.EPV_HOST, env.EPV_PORT, env.EPV_DEV_API_PORT]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("parses configured listen settings", async () => {
    vi.stubEnv("EPV_HOST", "0.0.0.0");
    vi.stubEnv("EPV_PORT", "8080");
    vi.stubEnv("EPV_DEV_API_PORT", "4000");
    const { env } = await import("./env.ts");
    expect([env.EPV_HOST, env.EPV_PORT, env.EPV_DEV_API_PORT]).toEqual(["0.0.0.0", 8080, 4000]);
  });

  it.each(["EPV_PORT", "EPV_DEV_API_PORT"])("rejects invalid %s", async (key) => {
    vi.stubEnv(key, "65536");
    await expect(import("./env.ts")).rejects.toThrow(key);
  });
});
