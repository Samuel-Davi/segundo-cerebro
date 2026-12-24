import { z } from 'zod';
import type { AppConfig } from '../config/config.module';
import type { Repository } from './repository-of';

const TIMEOUT_MS = 8000;

const answerSchema = z.object({ pushed_at: z.iso.datetime({ offset: true }) });

export abstract class GithubClient {
  /** When the repository last received a push, on any branch. Throws when it cannot tell. */
  abstract pushedAt(repository: Repository): Promise<Date>;
}

export class HttpGithubClient extends GithubClient {
  constructor(
    private readonly config: AppConfig,
    private readonly doFetch: typeof fetch = fetch,
  ) {
    super();
  }

  override async pushedAt({ owner, repo }: Repository): Promise<Date> {
    const token = this.config.GITHUB_TOKEN;
    // Fixed host, owner and repo already validated by `repositoryOf`: no need for `PageReader`.
    const response = await this.doFetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'segundo-cerebro',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((error: unknown) => {
      // `fetch` quotes a header it rejects, token and all.
      const reason = String(error);
      throw new Error(token ? reason.replaceAll(token, '[redacted]') : reason);
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    return new Date(answerSchema.parse(await response.json()).pushed_at);
  }
}
