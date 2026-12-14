import { heroProjects, type PillarId, type ProjectId } from '../tools/projects';

export interface DossierSpec {
  id: PillarId;
  label: string;
  value: string;
  toolId: ProjectId;
}

export interface FlutedShift {
  x: string;
  y: string;
}

const toolForPillar = (pillar: PillarId, fallback: ProjectId): ProjectId =>
  heroProjects.find((p) => p.pillar === pillar)?.id ?? fallback;

export const DOSSIER_SPECS: readonly DossierSpec[] = [
  { id: 'focus', label: 'Focus', value: 'Security & Offline Crypto', toolId: toolForPillar('focus', 'localkey') },
  { id: 'system', label: 'System', value: 'Local-First Knowledge & Notes', toolId: toolForPillar('system', 'ideavault') },
  { id: 'math', label: 'Math', value: 'Numeric & Modeling Utilities', toolId: toolForPillar('math', 'calculator') },
];

export const DOSSIER_PROFILE = {
  eyebrow: 'Cassandra Su Karpathy / Applied Science Notes',
  eyebrowName: 'Cassandra Su Karpathy',
  eyebrowNote: 'Applied Science Notes',
  lead: 'A personal suite of offline-first Python and TypeScript tools, turning math foundations and decision modeling into working software.',
  name: 'Cassandra Su Karpathy',
  role: 'Applied Science Notes',
  bio: 'A personal suite of offline-first Python and TypeScript tools built around math foundations, statistical modeling, and decision logic. Every utility runs locally in the browser with no external backend.',
  focusAreas: ['Statistical Modeling', 'Decision Intelligence', 'Pricing & Risk', 'Optimization'] as const,
  stackNotes: [
    { label: 'Core', value: 'Python · Pyodide Web Workers' },
    { label: 'Interface', value: 'React · TypeScript · Accessible UI' },
    { label: 'Execution', value: 'Local storage · Zero backend dependency' },
  ] as const,
} as const;

/** Pergeseran halus cahaya fluted glass (2px–4px) sesuai tool aktif; hanya dipakai pada transform. */
const FLUTED_SHIFTS: Record<ProjectId, FlutedShift> = {
  localkey: { x: '0px', y: '0px' },
  ideavault: { x: '3px', y: '-2px' },
  calculator: { x: '-3px', y: '2px' },
  chop: { x: '2px', y: '3px' },
};

export function flutedShiftFor(toolId: ProjectId): FlutedShift {
  return FLUTED_SHIFTS[toolId];
}

export function specForTool(toolId: ProjectId): DossierSpec {
  return DOSSIER_SPECS.find((s) => s.toolId === toolId) ?? DOSSIER_SPECS[0];
}
