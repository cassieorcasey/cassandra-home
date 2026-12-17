import DOMPurify from 'dompurify';
import { Marked } from 'marked';
import { useEffect, useState } from 'react';
import { readmeUrl, repoUrl, type Project } from './projects';
import { absolutize } from './readme';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; html: string };

const README_TIMEOUT_MS = 10000;

function render(md: string, p: Project) {
  const html = new Marked({ gfm: true }).parse(md, { async: false });
  // Satu lintasan DOMPurify: absolutkan tautan relatif tanpa parse ulang.
  const hook = (node: Element) => {
    if (node.tagName === 'A' && node.hasAttribute('href')) {
      const href = absolutize(node.getAttribute('href')!, p, 'link');
      node.setAttribute('href', href);
      if (!href.startsWith('#')) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener');
      }
    }
    if (node.tagName === 'IMG' && node.hasAttribute('src')) node.setAttribute('src', absolutize(node.getAttribute('src')!, p, 'image'));
  };
  DOMPurify.addHook('afterSanitizeAttributes', hook);
  try {
    return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
  } finally {
    DOMPurify.removeHook('afterSanitizeAttributes', hook);
  }
}

export function Readme({ project }: { project: Project }) {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    const ac = new AbortController();
    const timeout = window.setTimeout(() => ac.abort('timeout'), README_TIMEOUT_MS);
    fetch(readmeUrl(project), { signal: ac.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.text();
      })
      .then((md) => setState({ kind: 'ready', html: render(md, project) }))
      .catch(() => {
        if (!ac.signal.aborted || ac.signal.reason === 'timeout') setState({ kind: 'error' });
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      ac.abort();
    };
  }, [project]);

  if (state.kind === 'loading') {
    return (
      <div className="readme readme-loading" aria-busy="true">
        <span className="sr-only">Memuat README…</span>
        <i />
        <i />
        <i />
      </div>
    );
  }
  if (state.kind === 'error') {
    return (
      <div className="readme readme-error" role="status">
        <p>Couldn't load the README.</p>
        <a href={repoUrl(project)} target="_blank" rel="noopener">
          Read it on GitHub
        </a>
      </div>
    );
  }
  return <article className="readme" dangerouslySetInnerHTML={{ __html: state.html }} />;
}
