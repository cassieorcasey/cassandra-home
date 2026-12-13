import type { ProjectId } from '../tools/projects';

export interface DossierSpec {
  id: 'focus' | 'system' | 'math';
  label: string;
  value: string;
  toolId: ProjectId;
}

export interface FlutedShift {
  x: string;
  y: string;
}

export const DOSSIER_SPECS: readonly DossierSpec[] = [
  { id: 'focus', label: 'Focus', value: 'Security & Offline Crypto', toolId: 'localkey' },
  { id: 'system', label: 'System', value: 'Local-First Knowledge & Notes', toolId: 'ideavault' },
  { id: 'math', label: 'Math', value: 'Numeric & Modeling Utilities', toolId: 'calculator' },
];

export const DOSSIER_PROFILE = {
  eyebrow: 'CASSANDRA SU · APPLIED SCIENCE STUDENT',
  name: 'Cassandra Su Karpathy',
  role: 'Applied Science Student',
  bio: 'Building a personal lab that bridges applied science with local browser software. Each tool translates mathematical modeling, decision logic, and Python or TypeScript utilities into fast, private interfaces that run directly on your device.',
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
  ideavault: { x: '4px', y: '-2px' },
  calculator: { x: '-3px', y: '3px' },
};

export function flutedShiftFor(toolId: ProjectId): FlutedShift {
  return FLUTED_SHIFTS[toolId];
}

export function specForTool(toolId: ProjectId): DossierSpec {
  return DOSSIER_SPECS.find((s) => s.toolId === toolId) ?? DOSSIER_SPECS[0];
}
