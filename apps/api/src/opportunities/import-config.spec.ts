import { loadEnv } from '../config/env';
import { importConfig } from './import-config';

const complete = { IMPORT_SECRET: ' invented-secret ', TELEGRAM_USER_EMAIL: ' Ana@Example.com ' };

function read(source: Record<string, string>) {
  const warn = jest.fn<void, [string]>();
  const config = importConfig(loadEnv({ DATABASE_URL: 'postgresql://x', ...source }), warn);
  return { config, warnings: warn.mock.calls.map(([message]) => message) };
}

describe('importConfig', () => {
  it('needs only the secret and the e-mail, as login normalizes it', () => {
    expect(read(complete)).toEqual({
      config: { secret: 'invented-secret', userEmail: 'ana@example.com' },
      warnings: [],
    });
  });

  it('is off, in silence, without the secret: the bot may be on by itself', () => {
    expect(read({})).toEqual({ config: null, warnings: [] });
    expect(read({ ...complete, IMPORT_SECRET: ' ' })).toEqual({ config: null, warnings: [] });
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
