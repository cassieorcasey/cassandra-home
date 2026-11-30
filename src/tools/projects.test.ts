import { expect, test } from 'vitest';
import { projects, readmeUrl, repoUrl, searchProjects, zipUrl } from './projects';
import { isRunnable } from './tools';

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

test('search finds the calculator by name or tagline', () => {
  expect(names('calc')).toEqual(['Calculator']);
  expect(names('parser')).toEqual(['Calculator']);
});

test('Calculator links point at its repo on main, with no separate web demo', () => {
  const c = projects.find((p) => p.id === 'calculator')!;
  expect(readmeUrl(c)).toBe('https://raw.githubusercontent.com/cassieorcasey/calculator/main/README.md');
  expect(zipUrl(c)).toBe('https://github.com/cassieorcasey/calculator/archive/refs/heads/main.zip');
  expect(c.demoUrl).toBeNull();
  expect(c.install.unix).toContain("pip install -e .");
  expect(c.install.windows).toContain('.venv\\Scripts\\Activate.ps1');
});

test('IdeaVault is listed, points at its repo, and installs without dependencies', () => {
  const iv = projects.find((p) => p.id === 'ideavault')!;
  expect(iv).toBeDefined();
  expect(names('markdown')).toContain('IdeaVault');
  expect(readmeUrl(iv)).toBe('https://raw.githubusercontent.com/cassieorcasey/ideavault/main/README.md');
  expect(iv.demoUrl).toBeNull();
  expect(iv.install.windows).toContain('python idea.py add');
  expect(iv.install.unix).toContain('python3 idea.py add');
});

test('projects that are also Tools can run here', () => {
  expect(isRunnable('localkey')).toBe(true);
  expect(isRunnable('calculator')).toBe(true);
  expect(isRunnable('ideavault')).toBe(true);
  expect(isRunnable('nope')).toBe(false);
  for (const p of projects) expect(isRunnable(p.id)).toBe(true);
});
