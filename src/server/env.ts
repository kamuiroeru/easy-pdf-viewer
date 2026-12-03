import { z } from "zod";

const portSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(65535))
  .optional();

export const envSchema = z.object({
  EPV_APP_ENV: z.enum(["dev", "prod"]).default("dev"),
  EPV_CONTENT_ROOT: z.string().min(1),
  EPV_THUMBNAIL_ROOT: z.string().min(1),
  EPV_HOST: z.ipv4().optional(),
  EPV_PORT: portSchema,
  EPV_DEV_API_PORT: portSchema,
});

export const env = envSchema.parse(process.env);
