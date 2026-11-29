import { expect, test } from 'vitest';
import { projects, readmeUrl, repoUrl, searchProjects, zipUrl } from './projects';

const names = (q: string) => searchProjects(projects, q).map((p) => p.name);

test('search matches name or tagline, ignoring case', () => {
  expect(names('key')).toEqual(['LocalKey']);
  expect(names('PASSWORD')).toEqual(['LocalKey']);
});

test('search with no match is empty', () => expect(names('xyz')).toEqual([]));

test('blank search lists every project', () => expect(names('  ')).toEqual(projects.map((p) => p.name)));

test('LocalKey links point at its repo on main', () => {
  const lk = projects.find((p) => p.id === 'localkey')!;
  expect(readmeUrl(lk)).toBe('https://raw.githubusercontent.com/cassieorcasey/localkey/main/README.md');
  expect(zipUrl(lk)).toBe('https://github.com/cassieorcasey/localkey/archive/refs/heads/main.zip');
  expect(repoUrl(lk)).toBe('https://github.com/cassieorcasey/localkey');
});
