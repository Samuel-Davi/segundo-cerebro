export interface Repository {
  owner: string;
  repo: string;
}

const OWNER = /^[A-Za-z0-9-]{1,39}$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;

/** The GitHub repository a project's link points at, or null when it is not one. */
export function repositoryOf(url: string | null): Repository | null {
  if (!url || !URL.canParse(url)) return null;
  const { protocol, hostname, pathname } = new URL(url);
  if (protocol !== 'https:' && protocol !== 'http:') return null;
  if (hostname !== 'github.com' && hostname !== 'www.github.com') return null;
  const [, owner = '', name = ''] = pathname.split('/');
  const repo = name.replace(/\.git$/, '');
  if (!OWNER.test(owner) || !REPO.test(repo) || repo === '.' || repo === '..') return null;
  return { owner, repo };
}
