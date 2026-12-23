import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEV_JWT_FALLBACK = 'dev-logistics-optimizer-secret-key-change-me';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5001),
    CLIENT_ORIGIN: z
      .string()
      .default('http://localhost:5173,https://client-lemon-five-45.vercel.app'),
    MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/logistics_optimizer'),
    JWT_SECRET: z.string().min(8).default(DEV_JWT_FALLBACK),
    JWT_EXPIRES_IN: z.string().default('24h'),
    REDIS_URL: z.string().optional().default(''),
    RABBITMQ_URL: z.string().optional().default(''),
    RABBITMQ_QUEUE_TRAFFIC: z.string().default('traffic.recalculation'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(40),
    CACHE_TTL_OPTIMIZE: z.coerce.number().int().positive().default(60),
    CACHE_TTL_TOP_ROUTES: z.coerce.number().int().positive().default(120),
    CACHE_TTL_CYCLES: z.coerce.number().int().positive().default(120),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && data.JWT_SECRET === DEV_JWT_FALLBACK) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be explicitly configured in production',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
