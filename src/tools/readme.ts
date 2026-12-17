import type { Project } from './projects';

export function absolutize(href: string, p: Project, kind: 'link' | 'image'): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('//')) return href;
  const path = href.replace(/^\.?\/+/, '');
  return kind === 'image'
    ? `https://raw.githubusercontent.com/${p.repo}/${p.branch}/${path}`
    : `https://github.com/${p.repo}/blob/${p.branch}/${path}`;
}
