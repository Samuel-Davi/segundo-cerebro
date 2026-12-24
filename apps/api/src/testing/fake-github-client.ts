import { GithubClient } from '../github/github-client';
import type { Repository } from '../github/repository-of';

/** Scripted GitHub for tests: `replies` is keyed by `owner/repo`; a missing reply fails. */
export class FakeGithubClient extends GithubClient {
  readonly calls: Repository[] = [];
  readonly replies = new Map<string, Date | Error>();

  override async pushedAt(repository: Repository): Promise<Date> {
    this.calls.push(repository);
    const reply = this.replies.get(`${repository.owner}/${repository.repo}`);
    if (reply instanceof Date) return reply;
    throw reply ?? new Error('FakeGithubClient has no reply for this repository');
  }
}
