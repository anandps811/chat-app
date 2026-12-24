import { z } from "zod";
const positive = z.coerce.number().int().positive();
export const env = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: positive.max(65535).default(3001),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    MONGODB_MAX_POOL_SIZE: positive.default(10),
    MONGODB_SERVER_SELECTION_TIMEOUT_MS: positive.default(10000),
    JWT_SECRET: z.string().trim().min(32),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^[1-9]\d?[mh]$/)
      .default("15m"),
    JWT_REFRESH_EXPIRES_IN: z
      .string()
      .regex(/^[1-9]\d?d$/)
      .default("7d"),
    LOG_LEVEL: z.enum(["error", "warn", "info", "http", "debug"]).optional(),
    ALLOWED_ORIGINS: z.string().optional(),
  })
  .parse(process.env);
export const origins = (
  env.ALLOWED_ORIGINS ??
  (env.NODE_ENV === "production" ? "" : "http://localhost:5173,http://127.0.0.1:5173")
)
  .split(",")
  .map((v) => v.trim())
  .filter(Boolean);
if (
  !origins.length ||
  origins.some(
    (o) => new URL(o).origin !== o || (env.NODE_ENV === "production" && !o.startsWith("https://")),
  )
)
  throw Error("Configure ALLOWED_ORIGINS with exact web origins");
