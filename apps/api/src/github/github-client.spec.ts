import { loadEnv } from '../config/env';
import { HttpGithubClient } from './github-client';

const horta = { owner: 'ana', repo: 'horta' };
const token = 'invented-token';

function clientAnswering(response: Response | Error, githubToken = '') {
  const doFetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  const config = loadEnv({ DATABASE_URL: 'postgresql://x', GITHUB_TOKEN: githubToken });
  return { client: new HttpGithubClient(config, doFetch), doFetch };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const pushed = () => json({ pushed_at: '2026-12-21T14:30:00Z', name: 'horta' });

describe('HttpGithubClient', () => {
  it('asks the fixed address and returns the last push', async () => {
    const { client, doFetch } = clientAnswering(pushed());
    await expect(client.pushedAt(horta)).resolves.toEqual(new Date('2026-12-21T14:30:00Z'));
    expect(doFetch).toHaveBeenCalledTimes(1);
    const [url, init] = doFetch.mock.calls[0]!;
    expect(url).toBe('https://api.github.com/repos/ana/horta');
    expect(init?.headers).toEqual({
      Accept: 'application/vnd.github+json',
      'User-Agent': 'segundo-cerebro',
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('sends the token only when there is one', async () => {
    const { client, doFetch } = clientAnswering(pushed(), token);
    await client.pushedAt(horta);
    expect(doFetch.mock.calls[0]![1]?.headers).toMatchObject({ Authorization: `Bearer ${token}` });
  });

  it.each([
    ['403', json({ message: 'rate limit' }, 403)],
    ['404', json({ message: 'Not Found' }, 404)],
    ['a repository never pushed to', json({ pushed_at: null })],
    ['invalid JSON', new Response('<html>', { status: 200 })],
    ['a network error', new TypeError(`invalid header value "Bearer ${token}"`)],
  ])('throws on %s, without the token in the message', async (_case, response) => {
    const { client } = clientAnswering(response, token);
    const error = await client.pushedAt(horta).then(
      () => null,
      (reason: Error) => reason,
    );
    // Not `instanceof Error`: what `response.json()` throws comes from another realm under Jest.
    expect(error?.message).toEqual(expect.any(String));
    expect(error?.message).not.toContain(token);
  });
});
