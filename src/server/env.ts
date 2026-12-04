import { z } from "zod";

import { networkEnvSchema } from "@s/networkEnv.ts";

export const envSchema = networkEnvSchema.extend({
  EPV_APP_ENV: z.enum(["dev", "prod"]).default("dev"),
  EPV_BASIC_AUTH_USER_PASS: z.string().optional(),
  EPV_CONTENT_ROOT: z.string().min(1),
  EPV_THUMBNAIL_ROOT: z.string().min(1),
});

export const env = envSchema.parse(process.env);
