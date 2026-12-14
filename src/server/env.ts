import { z } from "zod";

import { networkEnvSchema } from "@s/networkEnv.ts";

export const envSchema = networkEnvSchema.extend({
  EPV_APP_ENV: z.enum(["dev", "prod"]).default("dev"),
  EPV_AUTH_ORIGIN: z.string().optional(),
  EPV_AUTH_USERNAME: z.string().optional(),
  EPV_AUTH_PASSWORD_HASH: z.string().optional(),
  EPV_CONTENT_ROOT: z.string().min(1),
  EPV_THUMBNAIL_ROOT: z.string().min(1),
  OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
});

export const env = envSchema.parse(process.env);
