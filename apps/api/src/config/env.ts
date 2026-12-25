import { randomBytes } from 'node:crypto';
import { DEFAULT_TIMEZONE, isValidTimeZone } from '@segundo-cerebro/shared';
import { z } from 'zod';

const optionalSecret = z
  .string()
  .optional()
  .transform((value) => (value && value.trim() !== '' ? value.trim() : undefined));

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3101),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DIRECT_URL: z.string().optional(),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3100')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  DEFAULT_TIMEZONE: z
    .string()
    .refine(isValidTimeZone, 'Invalid IANA timezone')
    .default(DEFAULT_TIMEZONE),

  LLM_PROVIDER: z.enum(['gemini', 'anthropic', 'ollama']).default('gemini'),
  GEMINI_API_KEY: optionalSecret,
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_RETRY_MODEL: z.string().default('gemini-3.6-flash'),
  /** Thinking effort; unset = the model's default. Lower is faster and cheaper. */
  GEMINI_THINKING_LEVEL: z.enum(['minimal', 'low', 'medium', 'high']).optional(),
  ANTHROPIC_API_KEY: optionalSecret,
  ANTHROPIC_MODEL: z.string().default('claude-haiku-5-5'),
  OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().default('llama3.1'),
  LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30_000),
  LLM_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(256).default(8192),
  /** Input budget (tokens) for a single prompt. */
  LLM_MAX_INPUT_TOKENS: z.coerce.number().int().min(500).default(12_000),
  LLM_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(5).default(3),
  LLM_BACKOFF_BASE_MS: z.coerce.number().int().min(0).default(1000),

  /** Read-only token. Unset: only public repositories, under GitHub's anonymous limit. */
  GITHUB_TOKEN: optionalSecret,

  /** Telegram bot: all five or it stays off (see `telegramConfig`). */
  TELEGRAM_BOT_TOKEN: optionalSecret,
  TELEGRAM_CHAT_ID: optionalSecret,
  TELEGRAM_USER_EMAIL: optionalSecret,
  TELEGRAM_WEBHOOK_SECRET: optionalSecret,
  CRON_SECRET: optionalSecret,
  /** Address of the web app, for the bot's link to it. */
  APP_URL: optionalSecret,

  /** Lets the job search send what it finds, to the account of `TELEGRAM_USER_EMAIL`. */
  IMPORT_SECRET: optionalSecret,

  /** Open signup. Default: on in development, off in production. */
  REGISTRATION_ENABLED: z.enum(['true', 'false']).optional(),

  /** Signs access tokens. Required in production (>= 32 chars); in dev a random one is used. */
  JWT_SECRET: optionalSecret,
  /** Shared with the web app; when set, nobody else can call the API. Required in production. */
  PROXY_SECRET: optionalSecret,
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(30),
  /** `Secure` cookies. Default: on in production only (plain-http dev servers would drop them). */
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  /** Login/signup attempts per e-mail (twice that per IP) in each window. */
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
  AUTH_RATE_LIMIT_TTL_MS: z.coerce.number().int().min(1000).default(900_000),
  /** Reverse proxies in front of the API whose X-Forwarded-For is trusted (for the client IP). */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

export const envSchema = baseEnvSchema
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    for (const name of ['JWT_SECRET', 'PROXY_SECRET'] as const) {
      if ((env[name]?.length ?? 0) >= 32) continue;
      ctx.addIssue({
        code: 'custom',
        path: [name],
        message:
          'is required in production and must have at least 32 characters (openssl rand -base64 48)',
      });
    }
    // `X-Client-Ip` becomes the one forwarded address: it must be believed, and only that hop.
    if (env.TRUST_PROXY !== 1) {
      ctx.addIssue({ code: 'custom', path: ['TRUST_PROXY'], message: 'must be 1 in production' });
    }
  })
  .transform((env) => ({
    ...env,
    // Without a configured secret (dev/test only) sessions last until the process restarts.
    JWT_SECRET: env.JWT_SECRET ?? randomBytes(48).toString('base64url'),
    COOKIE_SECURE: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : env.NODE_ENV === 'production',
    REGISTRATION_ENABLED: env.REGISTRATION_ENABLED
      ? env.REGISTRATION_ENABLED === 'true'
      : env.NODE_ENV !== 'production',
  }));

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(
      `Invalid environment configuration:\n${issues.map((issue) => `  - ${issue}`).join('\n')}`,
    );
    this.name = 'EnvValidationError';
  }
}

/** Parses and validates `process.env`. Never includes secret values in errors. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new EnvValidationError(
      result.error.issues.map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`),
    );
  }
  return result.data;
}
