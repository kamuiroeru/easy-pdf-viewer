import { z } from "zod";
import type { env } from "@be/env.ts";

const authEnvSchema = z.object({
  EPV_AUTH_ORIGIN: z
    .url()
    .transform((value) => new URL(value))
    .refine((url) => url.href === `${url.origin}/`, "Specify an origin without a path"),
  EPV_AUTH_USERNAME: z.string().regex(/^[a-zA-Z0-9_.]{3,30}$/),
  EPV_AUTH_PASSWORD_HASH: z.string().regex(/^[a-f0-9]{32}:[a-f0-9]{128}$/),
});

export type AuthEnvInput = Partial<z.input<typeof authEnvSchema>>;

export type SessionAuthSettings = {
  origin: string;
  secure: boolean;
  username: string;
  passwordHash: string;
};

export function sessionAuthSettings(
  appEnv: typeof env.EPV_APP_ENV,
  settings: AuthEnvInput,
): SessionAuthSettings | undefined {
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
    EPV_AUTH_USERNAME: username,
    EPV_AUTH_PASSWORD_HASH: passwordHash,
  } = authEnvSchema.parse(settings);
  const secure = url.protocol === "https:";
  const localHttp =
    appEnv === "dev" &&
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!secure && !localHttp) {
    throw new Error("EPV_AUTH_ORIGIN must use HTTPS outside local development");
  }
  return { origin: url.origin, secure, username, passwordHash };
}
