import { EnvValidationError, loadEnv } from './env';

const base = { DATABASE_URL: 'postgresql://segundo:segundo@localhost:5433/segundo_cerebro' };

describe('loadEnv', () => {
  it('applies defaults that never collide with Routinely (3000/3001)', () => {
    const env = loadEnv(base);
    expect(env).toMatchObject({
      PORT: 3101,
      CORS_ORIGINS: ['http://localhost:3100'],
      LLM_PROVIDER: 'gemini',
      GEMINI_MODEL: 'gemini-3.5-flash-lite',
      GEMINI_RETRY_MODEL: 'gemini-3.6-flash',
      DEFAULT_TIMEZONE: 'America/Manaus',
      LLM_MAX_ATTEMPTS: 3,
    });
    expect(env.GEMINI_API_KEY).toBeUndefined();
  });

  it('has nothing left from Routinely (planning, demo, AI quota, fixed user)', () => {
    const env = loadEnv(base) as Record<string, unknown>;
    for (const key of [
      'AI_PLANNING_STRATEGY',
      'AI_DAILY_LIMIT',
      'AI_GLOBAL_DAILY_LIMIT',
      'AI_RATE_LIMIT_MAX',
      'DEMO_ENABLED',
      'DEMO_EMAIL',
      'DEFAULT_USER_ID',
      'BACKGROUND_JOBS_ENABLED',
    ]) {
      expect(env).not.toHaveProperty(key);
    }
  });

  it('parses lists, numbers and treats blank secrets as missing', () => {
    const env = loadEnv({
      ...base,
      PORT: '4000',
      CORS_ORIGINS: 'http://a.test, http://b.test',
      GEMINI_API_KEY: '   ',
      ANTHROPIC_API_KEY: ' key ',
    });
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.ANTHROPIC_API_KEY).toBe('key');
  });

  it('requires DATABASE_URL', () => {
    expect(() => loadEnv({})).toThrow(EnvValidationError);
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
  });

  it('fails with a readable message and without leaking values', () => {
    expect(() => loadEnv({ LLM_PROVIDER: 'openai', GEMINI_API_KEY: 'super-secret' })).toThrow(
      EnvValidationError,
    );
    try {
      loadEnv({ LLM_PROVIDER: 'openai', GEMINI_API_KEY: 'super-secret' });
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain('DATABASE_URL');
      expect(message).toContain('LLM_PROVIDER');
      expect(message).not.toContain('super-secret');
    }
  });

  it('requires strong secrets and the trusted proxy in production, with signup closed', () => {
    const production = {
      ...base,
      NODE_ENV: 'production',
      JWT_SECRET: 'x'.repeat(32),
      PROXY_SECRET: 'y'.repeat(32),
      TRUST_PROXY: '1',
    };
    expect(loadEnv(production)).toMatchObject({
      JWT_SECRET: 'x'.repeat(32),
      REGISTRATION_ENABLED: false,
      COOKIE_SECURE: true,
    });
    expect(() => loadEnv({ ...production, JWT_SECRET: '' })).toThrow(/JWT_SECRET/);
    expect(() => loadEnv({ ...production, PROXY_SECRET: 'curto' })).toThrow(/PROXY_SECRET/);
    expect(() => loadEnv({ ...production, TRUST_PROXY: '0' })).toThrow(/TRUST_PROXY/);
  });
});
