import { describe, expect, it } from 'vitest';
import { CATALOG_TAGS } from '../config/catalog';
import { detectInitialHomeLang, getHomeCopy, HOME_COPY } from './homeCopy';

describe('homeCopy', () => {
  it('provides complete EN and ID copy bundles with matching prompt ids', () => {
    const en = getHomeCopy('en');
    const id = getHomeCopy('id');

    expect(en.hero.introPrompts.map((p) => p.id)).toEqual(['story', 'local', 'building']);
    expect(id.hero.introPrompts.map((p) => p.id)).toEqual(['story', 'local', 'building']);

    for (const tag of CATALOG_TAGS) {
      expect(en.contents.tags[tag].length).toBeGreaterThan(0);
      expect(id.contents.tags[tag].length).toBeGreaterThan(0);
    }

    expect(en.localkey.strengthLabels).toHaveLength(4);
    expect(id.localkey.strengthLabels).toHaveLength(4);
  });

  it('keeps both language bundles grounded in applied science notes-to-tools identity', () => {
    expect(HOME_COPY.en.hero.name).toBe('Cassandra Su Karpathy');
    expect(HOME_COPY.id.hero.name).toBe('Cassandra Su Karpathy');
    expect(HOME_COPY.en.about.story.toLowerCase()).toContain('applied science');
    expect(HOME_COPY.id.about.story.toLowerCase()).toContain('applied science');
  });

  it('detects Indonesian locale cleanly and falls back to English', () => {
    expect(detectInitialHomeLang('id-ID')).toBe('id');
    expect(detectInitialHomeLang('id')).toBe('id');
    expect(detectInitialHomeLang('en-US')).toBe('en');
    expect(detectInitialHomeLang(undefined)).toBe('en');
  });
});
