import { randomBytes } from "node:crypto";
import { memoryAdapter } from "better-auth/adapters/memory";
import { verifyPassword } from "better-auth/crypto";
import { betterAuth } from "better-auth/minimal";
import { username } from "better-auth/plugins/username";
import type { Hono, MiddlewareHandler } from "hono";
import { z } from "zod";
import { failureResponse } from "@be/apiErrors.ts";
import type { env } from "@be/env.ts";
import { FAILURE } from "@be/services/failures.ts";
import {
  AUTH_SIGN_IN_PATH,
  AUTH_SIGN_OUT_PATH,
  AUTHENTICATED_HEADER,
  PASSWORD_WHITESPACE,
  loginUrl,
} from "@s/auth.ts";

const authEnvSchema = z.object({
  EPV_AUTH_ORIGIN: z
    .url()
    .transform((value) => new URL(value))
    .refine((url) => url.href === `${url.origin}/`, "Specify an origin without a path"),
  EPV_AUTH_USERNAME: z.string().regex(/^[a-zA-Z0-9_.]{3,30}$/),
  EPV_AUTH_PASSWORD_HASH: z.string().regex(/^[a-f0-9]{32}:[a-f0-9]{128}$/),
});

export type AuthEnvInput = Partial<z.input<typeof authEnvSchema>>;

export function registerSessionAuth(
  server: Hono,
  appEnv: typeof env.EPV_APP_ENV,
  settings: AuthEnvInput,
): void {
  if (
    appEnv === "dev" &&
    settings.EPV_AUTH_ORIGIN === undefined &&
    settings.EPV_AUTH_USERNAME === undefined &&
    settings.EPV_AUTH_PASSWORD_HASH === undefined
  ) {
    return;
  }

  const {
    EPV_AUTH_ORIGIN: url,
    EPV_AUTH_USERNAME: configuredUsername,
    EPV_AUTH_PASSWORD_HASH: password,
  } = authEnvSchema.parse(settings);
  const secure = url.protocol === "https:";
  const localHttp =
    appEnv === "dev" &&
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!secure && !localHttp) {
    throw new Error("EPV_AUTH_ORIGIN must use HTTPS outside local development");
  }

  const now = new Date();
  const userId = "owner";
  const auth = betterAuth({
    baseURL: url.origin,
    secret: randomBytes(32).toString("hex"),
    database: memoryAdapter({
      user: [
        {
          id: userId,
          name: configuredUsername,
          username: configuredUsername.toLowerCase(),
          displayUsername: configuredUsername,
          email: "owner@epv.invalid",
          emailVerified: false,
          createdAt: now,
          updatedAt: now,
        },
      ],
      account: [
        {
          id: "owner-credential",
          userId,
          accountId: userId,
          providerId: "credential",
          password,
          createdAt: now,
          updatedAt: now,
        },
      ],
      session: [],
      verification: [],
      rateLimit: [],
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      password: {
        verify: async (input) => !PASSWORD_WHITESPACE.test(input.password) && verifyPassword(input),
      },
    },
    plugins: [username()],
    session: {
      expiresIn: 12 * 60 * 60,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    advanced: { useSecureCookies: secure, cookiePrefix: "epv" },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: { "/sign-in/username": { window: 60, max: 5 } },
    },
  });

  const handleAuth: MiddlewareHandler = async (c) => {
    const response =
      c.req.header("Origin") === url.origin
        ? await auth.handler(c.req.raw)
        : failureResponse(c, FAILURE.FORBIDDEN);
    response.headers.set("Cache-Control", "no-store");
    return response;
  };

  server
    .post(AUTH_SIGN_IN_PATH, handleAuth)
    .post(AUTH_SIGN_OUT_PATH, handleAuth)
    .all("/api/auth/*", (c) => c.notFound())
    .use("/api/*", async (c, next) => {
      c.header("Cache-Control", "no-store");
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      if (!session) {
        if (
          c.req.method === "GET" &&
          c.req.path === "/api/files" &&
          c.req.header("Sec-Fetch-Mode") === "navigate" &&
          c.req.header("Sec-Fetch-Dest") === "document"
        ) {
          const filePath = c.req.query("path") ?? "";
          return c.redirect(loginUrl(filePath.slice(0, Math.max(0, filePath.lastIndexOf("/")))));
        }
        return failureResponse(c, FAILURE.UNAUTHENTICATED);
      }
      c.header(AUTHENTICATED_HEADER, "1");
      await next();
    });
}
