import type { Request, Response } from 'express';
import { proxyOnly } from './proxy-only';

const secret = 'invented-proxy-secret';

function call(path: string, headers: Record<string, string> = {}) {
  const req = { path, headers, get: (name: string) => headers[name] } as unknown as Request;
  const status = jest.fn().mockReturnValue({ json: jest.fn() });
  const next = jest.fn();
  proxyOnly(secret)(req, { status } as unknown as Response, next);
  return { headers, passed: next.mock.calls.length === 1, status: status.mock.calls[0]?.[0] };
}

describe('proxyOnly', () => {
  it.each(['/health', '/telegram/webhook', '/telegram/daily', '/opportunities/import'])(
    'leaves %s open',
    (path) => {
      expect(call(path)).toMatchObject({ passed: true, status: undefined });
    },
  );

  it.each([
    '/projects',
    '/telegram/outro',
    '/telegram/webhook/x',
    '/telegram/webhook/',
    '/healthx',
    '/opportunities',
    '/opportunities/import/x',
    '/opportunities/import/',
    '/Opportunities/Import',
  ])('closes %s to whoever lacks the secret', (path) => {
    expect(call(path)).toMatchObject({ passed: false, status: 403 });
    expect(call(path, { 'x-proxy-secret': 'wrong' })).toMatchObject({
      passed: false,
      status: 403,
    });
  });

  it('lets the web app in, with the client address it vouches for', () => {
    const { passed, headers } = call('/projects', {
      'x-proxy-secret': secret,
      'x-client-ip': '203.0.113.7',
    });
    expect(passed).toBe(true);
    expect(headers).toEqual({ 'x-client-ip': '203.0.113.7', 'x-forwarded-for': '203.0.113.7' });
  });
});
