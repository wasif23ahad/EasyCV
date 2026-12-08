import { z } from "zod";
import { validateDeploymentEnvironment } from "../../scripts/deployment-config.mjs";

const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://easycv:easycv@localhost:5432/easycv"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32)
    .default("dev-only-easycv-secret-key-change-in-production"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  REQUIRE_EMAIL_VERIFICATION: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  EMAIL_FROM: z
    .string()
    .trim()
    .min(1)
    .default("EasyCV <no-reply@easycv.local>"),
  EMAIL_WEBHOOK_URL: z.string().url().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }
  validateDeploymentEnvironment(process.env);

  const runtimePublicUrl =
    process.env["NEXT_PUBLIC_APP_URL"] ||
    process.env["BETTER_AUTH_URL"] ||
    undefined;

  const parsed = serverEnvSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL || undefined,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET || undefined,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || undefined,
    NEXT_PUBLIC_APP_URL: runtimePublicUrl,
    REQUIRE_EMAIL_VERIFICATION:
      process.env.REQUIRE_EMAIL_VERIFICATION || undefined,
    EMAIL_FROM: process.env.EMAIL_FROM || undefined,
    EMAIL_WEBHOOK_URL: process.env.EMAIL_WEBHOOK_URL || undefined,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration: ${parsed.error.message}`,
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
