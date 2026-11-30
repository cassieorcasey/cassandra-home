/** Katalog project di desktop Tools. Menambah project = menambah satu entri di `projects`. */
export interface Project {
  id: 'localkey' | 'calculator' | 'ideavault';
  name: string;
  tagline: string;
  /** owner/nama repo di GitHub */
  repo: string;
  branch: string;
  version: string;
  language: string;
  format: string;
  demoUrl: string | null;
  /** perintah instal, disalin dari README project */
  install: { windows: string; unix: string };
}

export const projects: readonly Project[] = [
  {
    id: 'localkey',
    name: 'LocalKey',
    tagline: 'Password generator that refuses weak passwords.',
    repo: 'cassieorcasey/localkey',
    branch: 'main',
    version: '0.1.0',
    language: 'Python 3.10+',
    format: 'CLI + web demo',
    demoUrl: 'https://cassieorcasey.github.io/localkey/',
    install: {
      windows: [
        'git clone https://github.com/cassieorcasey/localkey.git',
        'cd localkey',
        'python -m venv .venv',
        '.venv\\Scripts\\Activate.ps1',
        'pip install -e .',
      ].join('\n'),
      unix: [
        'git clone https://github.com/cassieorcasey/localkey.git',
        'cd localkey',
        'python3 -m venv .venv',
        'source .venv/bin/activate',
        'pip install -e .',
      ].join('\n'),
    },
  },
  {
    id: 'calculator',
    name: 'Calculator',
    tagline: 'A scientific calculator with its own parser, no eval.',
    repo: 'cassieorcasey/calculator',
    branch: 'main',
    version: '0.1.0',
    language: 'Python 3.10+',
    format: 'Python library',
    // berjalan di folder Tools (Run it here), tanpa halaman demo sendiri
    demoUrl: null,
    install: {
      windows: [
        'git clone https://github.com/cassieorcasey/calculator.git',
        'cd calculator',
        'python -m venv .venv',
        '.venv\\Scripts\\Activate.ps1',
        'pip install -e .',
        `python -c "from calculator import evaluate; print(evaluate('2sin(30)')['display'])"`,
      ].join('\n'),
      unix: [
        'git clone https://github.com/cassieorcasey/calculator.git',
        'cd calculator',
        'python3 -m venv .venv',
        'source .venv/bin/activate',
        'pip install -e .',
        `python3 -c "from calculator import evaluate; print(evaluate('2sin(30)')['display'])"`,
      ].join('\n'),
    },
  },
  {
    id: 'ideavault',
    name: 'IdeaVault',
    tagline: 'Capture ideas fast, turn them into markdown notes.',
    repo: 'cassieorcasey/ideavault',
    branch: 'main',
    version: '0.1.0',
    language: 'Python 3.9+',
    format: 'CLI',
    // berjalan di folder Tools (Run it here), tanpa halaman demo sendiri
    demoUrl: null,
    install: {
      windows: ['git clone https://github.com/cassieorcasey/ideavault.git', 'cd ideavault', 'python idea.py add "first idea #test"'].join('\n'),
      unix: ['git clone https://github.com/cassieorcasey/ideavault.git', 'cd ideavault', 'python3 idea.py add "first idea #test"'].join('\n'),
    },
  },
];

export function searchProjects(list: readonly Project[], q: string): Project[] {
  const t = q.trim().toLowerCase();
  if (!t) return [...list];
  return list.filter((p) => `${p.name} ${p.tagline}`.toLowerCase().includes(t));
}

export const repoUrl = (p: Project) => `https://github.com/${p.repo}`;
export const zipUrl = (p: Project) => `https://github.com/${p.repo}/archive/refs/heads/${p.branch}.zip`;
export const readmeUrl = (p: Project) => `https://raw.githubusercontent.com/${p.repo}/${p.branch}/README.md`;
