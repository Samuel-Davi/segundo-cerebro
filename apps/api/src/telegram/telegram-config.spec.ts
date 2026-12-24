import { loadEnv } from '../config/env';
import { telegramConfig } from './telegram-config';

const complete = {
  TELEGRAM_BOT_TOKEN: '123:invented-token',
  TELEGRAM_CHAT_ID: '4242',
  TELEGRAM_USER_EMAIL: ' Ana@Example.com ',
  TELEGRAM_WEBHOOK_SECRET: 'invented-webhook-secret',
  CRON_SECRET: 'invented-cron-secret',
};

function read(source: Record<string, string>) {
  const warn = jest.fn<void, [string]>();
  const config = telegramConfig(loadEnv({ DATABASE_URL: 'postgresql://x', ...source }), warn);
  return { config, warnings: warn.mock.calls.map(([message]) => message) };
}

describe('telegramConfig', () => {
  it('reads the whole configuration, with the e-mail as login normalizes it', () => {
    expect(read({ ...complete, APP_URL: 'https://app.example.com/' })).toEqual({
      config: {
        token: '123:invented-token',
        chatId: '4242',
        userEmail: 'ana@example.com',
        webhookSecret: 'invented-webhook-secret',
        cronSecret: 'invented-cron-secret',
        appUrl: 'https://app.example.com',
      },
      warnings: [],
    });
  });

  it('is off, in silence, when nothing is set', () => {
    const blank = Object.fromEntries(Object.keys(complete).map((name) => [name, ' ']));
    expect(read({})).toEqual({ config: null, warnings: [] });
    expect(read({ ...blank, APP_URL: 'https://app.example.com' })).toEqual({
      config: null,
      warnings: [],
    });
  });

  it.each(Object.keys(complete))('is off and names %s when only it is missing', (name) => {
    const { config, warnings } = read({ ...complete, [name]: '' });
    expect(config).toBeNull();
    expect(warnings).toHaveLength(1);
    for (const other of Object.keys(complete)) {
      if (other === name) expect(warnings[0]).toContain(other);
      else expect(warnings[0]).not.toContain(other);
    }
    for (const value of Object.values(complete)) expect(warnings[0]).not.toContain(value.trim());
  });

  it('an invalid e-mail counts as missing, and its value is not logged', () => {
    const { config, warnings } = read({ ...complete, TELEGRAM_USER_EMAIL: 'not-an-email' });
    expect(config).toBeNull();
    expect(warnings).toEqual([expect.stringContaining('TELEGRAM_USER_EMAIL')]);
    expect(warnings[0]).not.toContain('not-an-email');
  });

  // Telegram refuses a button with anything but https, and the whole message with it.
  it.each([
    'app.example.com',
    'javascript:alert(1)',
    'http://app.example.com',
    'http://localhost:3100',
    '',
  ])('ignores the APP_URL "%s"', (APP_URL) => {
    const { config, warnings } = read({ ...complete, APP_URL });
    expect(config).not.toBeNull();
    expect(config?.appUrl).toBeUndefined();
    expect(warnings).toEqual([]);
  });
});
