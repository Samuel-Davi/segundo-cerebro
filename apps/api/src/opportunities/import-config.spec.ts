import { loadEnv } from '../config/env';
import { importConfig } from './import-config';

const SECRET = 'invented-secret-invented-secret-'; // 32 characters, the minimum
const complete = { IMPORT_SECRET: ` ${SECRET} `, TELEGRAM_USER_EMAIL: ' Ana@Example.com ' };

function read(source: Record<string, string>) {
  const warn = jest.fn<void, [string]>();
  const config = importConfig(loadEnv({ DATABASE_URL: 'postgresql://x', ...source }), warn);
  return { config, warnings: warn.mock.calls.map(([message]) => message) };
}

describe('importConfig', () => {
  it('needs only the secret and the e-mail, as login normalizes it', () => {
    expect(read(complete)).toEqual({
      config: { secret: SECRET, userEmail: 'ana@example.com' },
      warnings: [],
    });
  });

  it('is off, in silence, without the secret: the bot may be on by itself', () => {
    expect(read({})).toEqual({ config: null, warnings: [] });
    expect(read({ ...complete, IMPORT_SECRET: ' ' })).toEqual({ config: null, warnings: [] });
  });

  it('is off and says the minimum, but not the value nor its length, when the secret is short', () => {
    const short = SECRET.slice(1);
    const { config, warnings } = read({ ...complete, IMPORT_SECRET: ` ${short} ` });
    expect(config).toBeNull();
    expect(warnings).toEqual([expect.stringMatching(/IMPORT_SECRET.*32/)]);
    expect(warnings[0]).not.toMatch(/invented|31|33/);
  });

  it.each(['', 'not-an-email'])(
    'is off and names the variable when the e-mail is "%s"',
    (email) => {
      const { config, warnings } = read({ ...complete, TELEGRAM_USER_EMAIL: email });
      expect(config).toBeNull();
      expect(warnings).toEqual([expect.stringContaining('TELEGRAM_USER_EMAIL')]);
      expect(warnings[0]).not.toMatch(/invented-secret|not-an-email/);
    },
  );
});
