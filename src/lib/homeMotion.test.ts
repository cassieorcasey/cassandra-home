import { describe, expect, it } from 'vitest';
import { contourRingDelay, GARDEN_BLOOM_ORDER, gardenBloomDelay, HOME_MOTION, inViewport, trayDirection } from './homeMotion';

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

  it('blooms Garden nodes starting from center (conway) outward within budget', () => {
    const delays = GARDEN_BLOOM_ORDER.map((id) => gardenBloomDelay(id));
    expect(delays[0]).toBe(HOME_MOTION.gardenBaseDelayMs);
    for (let i = 1; i < delays.length; i += 1) {
      expect(delays[i]).toBeGreaterThan(delays[i - 1]);
    }
    const totalFinish = Math.max(...delays) + HOME_MOTION.gardenBloomMs;
    expect(totalFinish).toBeLessThan(900);
  });

  it('computes directional slide for Live Tray space switcher', () => {
    expect(trayDirection('vault', 'projects')).toBe(1);
    expect(trayDirection('projects', 'vault')).toBe(-1);
    expect(trayDirection('vault', 'vault')).toBe(0);
    expect(trayDirection('projects', 'projects')).toBe(0);
  });

  it('detects whether a tile box is visible in the viewport', () => {
    expect(inViewport({ left: 100, top: 100, width: 64, height: 64 }, 1440, 900)).toBe(true);
    expect(inViewport({ left: -20, top: 10, width: 64, height: 64 }, 1440, 900)).toBe(true);
    expect(inViewport({ left: 100, top: -80, width: 64, height: 64 }, 1440, 900)).toBe(false);
    expect(inViewport({ left: 100, top: 920, width: 64, height: 64 }, 1440, 900)).toBe(false);
    expect(inViewport({ left: 100, top: 100, width: 0, height: 64 }, 1440, 900)).toBe(false);
  });
});
