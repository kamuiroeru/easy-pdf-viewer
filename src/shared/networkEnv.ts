import { z } from "zod";

const portSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(65535))
  .optional();

export const networkEnvSchema = z.object({
  EPV_HOST: z.ipv4().optional(),
  EPV_PORT: portSchema,
  EPV_DEV_API_PORT: portSchema,
});
