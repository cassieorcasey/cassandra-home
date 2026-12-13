import { describe, expect, it } from 'vitest';
import { contourRingDelay, HOME_MOTION, parseOpenTarget, toolsUrl } from './homeMotion';

describe('homeMotion', () => {
  it('ripples contour rings from innermost to outermost', () => {
    expect(contourRingDelay(4, 5)).toBe(0);
    expect(contourRingDelay(3, 5)).toBe(HOME_MOTION.contourStepMs);
    expect(contourRingDelay(0, 5)).toBe(4 * HOME_MOTION.contourStepMs);
  });

  it('clamps out-of-range contour indices safely', () => {
    expect(contourRingDelay(-3, 5)).toBe(4 * HOME_MOTION.contourStepMs);
    expect(contourRingDelay(99, 5)).toBe(0);
  });

  it('builds /tools/ URLs with optional deep-link target', () => {
    expect(toolsUrl('/cassandra-home/')).toBe('/cassandra-home/tools/');
    expect(toolsUrl('/cassandra-home/', 'localkey')).toBe('/cassandra-home/tools/?open=localkey');
    expect(toolsUrl('/cassandra-home/', 'ideavault')).toBe('/cassandra-home/tools/?open=ideavault');
    expect(toolsUrl('/cassandra-home/', 'vertex')).toBe('/cassandra-home/tools/?open=vertex');
    expect(toolsUrl('/cassandra-home/', 'projects')).toBe('/cassandra-home/tools/?open=projects');
  });

  it('parses valid ?open= targets and rejects unknown values', () => {
    expect(parseOpenTarget('?open=localkey')).toBe('localkey');
    expect(parseOpenTarget('?open=ideavault')).toBe('ideavault');
    expect(parseOpenTarget('?open=calculator')).toBe('calculator');
    expect(parseOpenTarget('?open=vertex')).toBe('vertex');
    expect(parseOpenTarget('?open=projects')).toBe('projects');
    expect(parseOpenTarget('?open=unknown')).toBeNull();
    expect(parseOpenTarget('')).toBeNull();
  });
});
