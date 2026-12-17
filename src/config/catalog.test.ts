import { describe, expect, it } from 'vitest';
import {
  CATALOG_NOTES,
  CATALOG_PROJECTS,
  filterCatalogByTag,
  getNoteBySlug,
  getPresetById,
  getProjectById,
  searchCatalog,
  STAGE_PROJECTS,
} from './catalog';

describe('catalog', () => {
  it('provides unique numbered projects with valid presets', () => {
    const ids = new Set(CATALOG_PROJECTS.map((p) => p.id));
    expect(ids.size).toBe(CATALOG_PROJECTS.length);
    expect(STAGE_PROJECTS.length).toBeGreaterThanOrEqual(3);
    expect(getProjectById('vertex')?.defaultPresetId).toBe('base-optimal');
    expect(getPresetById('vertex', 'stress-peak')?.params.mode).toBe('stress');
    expect(getPresetById('vertex')?.id).toBe('base-optimal');
  });

  it('filters by tag and searches by query', () => {
    expect(filterCatalogByTag('All').length).toBe(CATALOG_PROJECTS.length);
    expect(filterCatalogByTag('Math').map((p) => p.id)).toEqual(['vertex', 'calculator']);
    expect(searchCatalog('pyodide').length).toBeGreaterThanOrEqual(3);
  });

  it('links notes cleanly by slug', () => {
    for (const note of CATALOG_NOTES) {
      expect(getNoteBySlug(note.slug)).toBe(note);
      expect(getProjectById(note.projectId)).toBeDefined();
    }
  });
});
