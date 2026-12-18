import { describe, expect, it } from 'vitest';
import { buildHomeUrl, buildLabUrl, parseLabTarget, readLangFromSearch } from './labLink';

describe('labLink', () => {
  it('builds /lab default URL without baseUrl', () => {
    expect(buildLabUrl({})).toBe('/lab');
    expect(buildLabUrl({ open: 'vertex' })).toBe('/lab?open=vertex');
    expect(buildLabUrl({ open: 'vertex', preset: 'stress-peak' })).toBe('/lab?open=vertex&preset=stress-peak');
    expect(buildLabUrl({ folder: 'models' })).toBe('/lab?folder=models');
  });

  it('builds /tools/ URL when baseUrl is provided', () => {
    expect(buildLabUrl({}, '/cassandra-shell/')).toBe('/cassandra-shell/tools/');
    expect(buildLabUrl({ open: 'localkey', preset: 'passphrase-24' }, '/cassandra-shell/')).toBe(
      '/cassandra-shell/tools/?open=localkey&preset=passphrase-24',
    );
    expect(buildLabUrl({ folder: 'media' }, '/cassandra-shell/')).toBe('/cassandra-shell/tools/?folder=media');
    expect(buildLabUrl({ lang: 'id' }, '/cassandra-shell/')).toBe('/cassandra-shell/tools/?lang=id');
    expect(buildLabUrl({ lang: 'en' }, '/cassandra-shell/')).toBe('/cassandra-shell/tools/');
    expect(buildLabUrl({ open: 'vertex', lang: 'id' }, '/cassandra-shell/')).toBe(
      '/cassandra-shell/tools/?open=vertex&lang=id',
    );
  });

  it('builds Home URL and reads lang from search safely', () => {
    expect(buildHomeUrl('/cassandra-shell/', 'en')).toBe('/cassandra-shell/');
    expect(buildHomeUrl('/cassandra-shell/', 'id')).toBe('/cassandra-shell/?lang=id');
    expect(readLangFromSearch('')).toBe('en');
    expect(readLangFromSearch('?lang=id')).toBe('id');
    expect(readLangFromSearch('?open=vertex&lang=id')).toBe('id');
    expect(readLangFromSearch('?lang=fr')).toBe('en');
  });

  it('parses valid open, preset, and folder parameters', () => {
    expect(parseLabTarget('?open=vertex&preset=base-optimal')).toEqual({
      open: 'vertex',
      preset: 'base-optimal',
      folder: undefined,
    });
    expect(parseLabTarget('?folder=tools')).toEqual({
      open: undefined,
      preset: undefined,
      folder: 'tools',
    });
  });

  it('rejects unknown open targets and folders safely', () => {
    expect(parseLabTarget('?open=unknown&folder=bad&preset=  ')).toEqual({
      open: undefined,
      preset: undefined,
      folder: undefined,
    });
  });
});
