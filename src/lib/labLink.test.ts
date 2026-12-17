import { describe, expect, it } from 'vitest';
import { buildLabUrl, parseLabTarget } from './labLink';

describe('labLink', () => {
  it('builds /lab default URL without baseUrl', () => {
    expect(buildLabUrl({})).toBe('/lab');
    expect(buildLabUrl({ open: 'vertex' })).toBe('/lab?open=vertex');
    expect(buildLabUrl({ open: 'vertex', preset: 'stress-peak' })).toBe('/lab?open=vertex&preset=stress-peak');
    expect(buildLabUrl({ folder: 'models' })).toBe('/lab?folder=models');
  });

  it('builds /tools/ URL when baseUrl is provided', () => {
    expect(buildLabUrl({}, '/cassandra-suite/')).toBe('/cassandra-suite/tools/');
    expect(buildLabUrl({ open: 'localkey', preset: 'passphrase-24' }, '/cassandra-suite/')).toBe(
      '/cassandra-suite/tools/?open=localkey&preset=passphrase-24',
    );
    expect(buildLabUrl({ folder: 'media' }, '/cassandra-suite/')).toBe('/cassandra-suite/tools/?folder=media');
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
