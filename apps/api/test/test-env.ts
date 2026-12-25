/** Points the app at the dedicated e2e database. Loaded before every test file. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://segundo:segundo@localhost:5433/segundo_cerebro_test?schema=public';

/**
 * The e2e suite truncates every table, so it only ever runs against the local test database
 * on port 5433 (never Routinely's 5432, never the dev database).
 */
export function assertTestDatabase(url: string): void {
  const { hostname, port, pathname } = new URL(url);
  const target = `${hostname}:${port}${pathname}`;
  if (
    !['localhost', '127.0.0.1'].includes(hostname) ||
    port !== '5433' ||
    !pathname.endsWith('_test')
  ) {
    throw new Error(`Refusing to run e2e tests against ${target}: expected localhost:5433/*_test`);
  }
}
assertTestDatabase(TEST_DATABASE_URL);

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.DIRECT_URL = TEST_DATABASE_URL;
// Never call a real LLM from tests.
process.env.GEMINI_API_KEY = '';
process.env.ANTHROPIC_API_KEY = '';
process.env.LLM_BACKOFF_BASE_MS = '0';
// Never send a real GitHub token from tests.
process.env.GITHUB_TOKEN = '';
// Never reach a real Telegram chat from tests: the bot is off unless a spec configures a fake one.
process.env.TELEGRAM_BOT_TOKEN = '';
process.env.TELEGRAM_CHAT_ID = '';
process.env.TELEGRAM_USER_EMAIL = '';
process.env.TELEGRAM_WEBHOOK_SECRET = '';
process.env.CRON_SECRET = '';
process.env.APP_URL = '';
// The import route does not exist unless a spec configures it.
process.env.IMPORT_SECRET = '';
// Auth: a fixed test secret. Cookies are not Secure so supertest agents replay them over http.
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456';
process.env.COOKIE_SECURE = 'false';
process.env.REGISTRATION_ENABLED = 'true';
// Many users are registered from the same IP across a run; the rate-limit spec lowers it again.
process.env.AUTH_RATE_LIMIT_MAX = '1000';
