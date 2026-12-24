import { repositoryOf } from './repository-of';

describe('repositoryOf', () => {
  it.each([
    'https://github.com/ana/horta',
    'http://www.github.com/ana/horta/',
    'https://github.com/ana/horta.git',
    'https://github.com/ana/horta/tree/dev?x=1#y',
  ])('reads %s', (url) => {
    expect(repositoryOf(url)).toEqual({ owner: 'ana', repo: 'horta' });
  });

  it.each([
    null,
    'https://github.com/ana',
    'https://gitlab.com/ana/horta',
    'https://github.com.exemplo.com/ana/horta',
    'https://github.com/ana/..',
    'https://github.com/ana/..git',
    'https://github.com/an%2Fa/horta',
    'ftp://github.com/ana/horta',
    'not a url',
  ])('ignores %s', (url) => {
    expect(repositoryOf(url)).toBeNull();
  });
});
