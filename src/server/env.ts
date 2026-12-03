import { z } from "zod";

const envSchema = z.object({
  EPV_APP_ENV: z.enum(["dev", "prod"]).default("dev"),
  EPV_CONTENT_ROOT: z.string().min(1),
  EPV_THUMBNAIL_ROOT: z.string().min(1),
});

export const env = envSchema.parse(process.env);
