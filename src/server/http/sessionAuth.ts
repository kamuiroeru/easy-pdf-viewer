import { randomBytes } from "node:crypto";
import { memoryAdapter } from "better-auth/adapters/memory";
import { verifyPassword } from "better-auth/crypto";
import { betterAuth, type BetterAuthOptions } from "better-auth/minimal";
import { username } from "better-auth/plugins/username";
import type { Context, Hono, Next } from "hono";
import type { HonoRequest } from "hono/request";
import { failureResponse } from "@be/apiErrors.ts";
import { FAILURE } from "@be/services/failures.ts";
import {
  AUTH_SIGN_IN_PATH,
  AUTH_SIGN_OUT_PATH,
  AUTHENTICATED_HEADER,
  PASSWORD_WHITESPACE,
  loginUrl,
} from "@s/auth.ts";
import type { SessionAuthSettings } from "./sessionAuthSettings.ts";

function createAuthDatabase(username: string, password: string): ReturnType<typeof memoryAdapter> {
  const now = new Date();
  const userId = "owner";
  return memoryAdapter({
    user: [
      {
        id: userId,
        name: username,
        username: username.toLowerCase(),
        displayUsername: username,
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
  });
}

export async function verifyLoginPassword(input: {
  hash: string;
  password: string;
}): Promise<boolean> {
  return !PASSWORD_WHITESPACE.test(input.password) && verifyPassword(input);
}

function authOptions(settings: SessionAuthSettings): BetterAuthOptions {
  return {
    baseURL: settings.origin,
    secret: randomBytes(32).toString("hex"),
    database: createAuthDatabase(settings.username, settings.passwordHash),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      password: { verify: verifyLoginPassword },
    },
    plugins: [username()],
    session: {
      expiresIn: 12 * 60 * 60,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    advanced: { useSecureCookies: settings.secure, cookiePrefix: "epv" },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: { "/sign-in/username": { window: 60, max: 5 } },
    },
  };
}

export function fileLoginRedirect(request: HonoRequest): string | undefined {
  if (
    request.method === "GET" &&
    request.path === "/api/files" &&
    request.header("Sec-Fetch-Mode") === "navigate" &&
    request.header("Sec-Fetch-Dest") === "document"
  ) {
    const filePath = request.query("path") ?? "";
    return loginUrl(filePath.slice(0, Math.max(0, filePath.lastIndexOf("/"))));
  }
}

export class SessionAuth {
  private readonly auth: ReturnType<typeof betterAuth>;
  private readonly origin: string;

  constructor(settings: SessionAuthSettings) {
    this.auth = betterAuth(authOptions(settings));
    this.origin = settings.origin;
  }

  register(server: Hono): void {
    const handleAuth = (c: Context): Promise<Response> => this.handleAuth(c);
    server
      .post(AUTH_SIGN_IN_PATH, handleAuth)
      .post(AUTH_SIGN_OUT_PATH, handleAuth)
      .all("/api/auth/*", (c) => c.notFound())
      .use("/api/*", (c, next) => this.requireSession(c, next));
  }

  private async handleAuth(c: Context): Promise<Response> {
    const response =
      c.req.header("Origin") === this.origin
        ? await this.auth.handler(c.req.raw)
        : failureResponse(c, FAILURE.FORBIDDEN);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  private async requireSession(c: Context, next: Next): Promise<Response | void> {
    c.header("Cache-Control", "no-store");
    const session = await this.auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) {
      const location = fileLoginRedirect(c.req);
      return location ? c.redirect(location) : failureResponse(c, FAILURE.UNAUTHENTICATED);
    }
    c.header(AUTHENTICATED_HEADER, "1");
    await next();
  }
}
