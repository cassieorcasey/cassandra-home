import { describe, expect, test } from 'vitest';
import {
  buildBinomialTable,
  buildDecisionInsight,
  buildPriceCurve,
  createOptimizationJob,
  createPriceCurveJob,
  createSamples,
  DEFAULT_SAMPLE_COUNT,
  DEFAULT_SCENARIO,
  evaluateScenario,
  inverseBinomialCDF,
  isDecisionFeasible,
  normalUpperTail,
  optimizeScenario,
  prepareScenario,
  PRESET_DECISION,
  validateScenario,
  verifyRisk,
  type BinomialTableCache,
  type SalesConvention,
  type ScenarioDecision,
  type ScenarioInput,
} from './vertex';

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

function stdNormalPdf(z: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * z * z);
}

/**
 * Generator acuan distribusi langsung (analitis) untuk pengujian §2.3:
 * Menghitung E[Π], Var(Π), dan J tanpa sampling Monte Carlo untuk pdf-continuous maupun whole-ticket.
 */
function exactReferenceMetrics(
  input: ScenarioInput,
  decision: ScenarioDecision,
  convention: SalesConvention,
): { expectedProfit: number; scoreJ: number; baseRisk: number; stressRisk: number | null } {
  const K = input.capacity;
  const Q = decision.quota;
  const p = decision.price;
  const c = input.variableCost;
  const F = input.fixedCost;
  const b = input.overflowCost;
  const halfGamma = 0.5 * input.quadraticPenalty;
  const theta = input.showUpRate;
  const mu = input.demandIntercept - input.priceSensitivity * p;
  const sigma = input.demandStdDev;

  const dummySamples = createSamples(1, 2);
  const ctx = prepareScenario({ ...input, salesConvention: convention }, dummySamples);
  const risk = verifyRisk(ctx, decision);

  if (Q === 0) {
    return {
      expectedProfit: -F,
      scoreJ: -F,
      baseRisk: 0,
      stressRisk: risk.stressExactRisk,
    };
  }

  // Hitung E[C | s] dan E[C^2 | s] untuk s = 0..Q dengan distribusi Binomial(s, theta)
  const table = buildBinomialTable(Q, theta);
  const costMean = new Float64Array(Q + 1);
  const costSecond = new Float64Array(Q + 1);

  for (let s = 0; s <= Q; s += 1) {
    if (s === 0) {
      costMean[0] = F;
      costSecond[0] = F * F;
      continue;
    }
    const off = table.offsets[s];
    let m1 = 0;
    let m2 = 0;
    for (let n = 0; n <= s; n += 1) {
      const pmf =
        theta >= 1
          ? n === s
            ? 1
            : 0
          : n === 0
            ? table.cdf[off]
            : Math.max(0, table.cdf[off + n] - table.cdf[off + n - 1]);
      const ov = n > K ? n - K : 0;
      const totalCost = F + c * n + b * ov + halfGamma * ov * ov;
      m1 += pmf * totalCost;
      m2 += pmf * totalCost * totalCost;
    }
    costMean[s] = m1;
    costSecond[s] = m2;
  }

  let eProfit = 0;
  let eProfitSq = 0;

  if (sigma === 0) {
    const rawS = Math.min(Q, Math.max(0, mu));
    const trials = Math.floor(rawS);
    const rev = p * (convention === 'pdf-continuous' ? rawS : trials);
    eProfit = rev - costMean[trials];
    eProfitSq = rev * rev - 2 * rev * costMean[trials] + costSecond[trials];
  } else {
    // Massa permintaan <= 0 jatuh pada penjualan S = 0, percobaan 0
    const zZero = (0 - mu) / sigma;
    const probBelowZero = 1 - normalUpperTail(zZero);
    eProfit += -probBelowZero * costMean[0];
    eProfitSq += probBelowZero * costSecond[0];

    // Interval [s, s + 1) untuk s = 0 .. Q - 1, di mana floor(S) === s
    for (let s = 0; s < Q; s += 1) {
      const a = (s - mu) / sigma;
      const bZ = (s + 1 - mu) / sigma;
      const prob = Math.max(0, normalUpperTail(a) - normalUpperTail(bZ));
      if (prob <= 0) continue;

      if (convention === 'whole-ticket') {
        const rev = p * s;
        eProfit += prob * rev - prob * costMean[s];
        eProfitSq += prob * rev * rev - 2 * rev * prob * costMean[s] + prob * costSecond[s];
      } else {
        // Momen normal X = mu + sigma Z pada [s, s+1):
        // int_a^b z phi(z) dz = phi(a) - phi(b)
        // int_a^b z^2 phi(z) dz = prob + a phi(a) - b phi(b)
        const phiA = stdNormalPdf(a);
        const phiB = stdNormalPdf(bZ);
        const intZ = phiA - phiB;
        const intZ2 = prob + a * phiA - bZ * phiB;
        const intX = mu * prob + sigma * intZ;
        const intX2 = mu * mu * prob + 2 * mu * sigma * intZ + sigma * sigma * intZ2;

        eProfit += p * intX - prob * costMean[s];
        eProfitSq += p * p * intX2 - 2 * p * intX * costMean[s] + prob * costSecond[s];
      }
    }

    // Massa ekor atas D >= Q: penjualan terjepit di S = Q, percobaan Q
    const zQ = (Q - mu) / sigma;
    const probTail = normalUpperTail(zQ);
    const revQ = p * Q;
    eProfit += probTail * (revQ - costMean[Q]);
    eProfitSq += probTail * (revQ * revQ - 2 * revQ * costMean[Q] + costSecond[Q]);
  }

  const variance = Math.max(0, eProfitSq - eProfit * eProfit);
  const scoreJ = eProfit - input.riskAversion * variance;
  return {
    expectedProfit: eProfit,
    scoreJ,
    baseRisk: risk.baseExactRisk,
    stressRisk: risk.stressExactRisk,
  };
}

describe('validateScenario', () => {
  test('accepts default calibration and preset decision, as well as high-risk valid decisions', () => {
    expect(validateScenario(DEFAULT_SCENARIO, PRESET_DECISION)).toEqual([]);
    // Keputusan berisiko tinggi (p rendah, Q maksimum) tetap valid untuk dieksplorasi
    expect(validateScenario(DEFAULT_SCENARIO, { price: 40, quota: 120 })).toEqual([]);
  });

  test('rejects NaN, Infinity, misaligned price steps, non-integer quotas, and allocation guard violations', () => {
    expect(validateScenario({ ...DEFAULT_SCENARIO, capacity: Number.NaN })[0]?.code).toBe('NON_FINITE');
    expect(validateScenario(DEFAULT_SCENARIO, { price: Number.POSITIVE_INFINITY, quota: 100 })[0]?.code).toBe(
      'NON_FINITE',
    );
    expect(validateScenario(DEFAULT_SCENARIO, { price: 39, quota: 100 })[0]?.code).toBe('PRICE_OUT_OF_RANGE');
    expect(validateScenario(DEFAULT_SCENARIO, { price: 107.5, quota: 100 })[0]?.code).toBe('PRICE_STEP_MISMATCH');
    expect(validateScenario(DEFAULT_SCENARIO, { price: 107, quota: 100.5 })[0]?.code).toBe('QUOTA_NOT_INTEGER');
    expect(validateScenario(DEFAULT_SCENARIO, { price: 107, quota: 121 })[0]?.code).toBe('QUOTA_OUT_OF_RANGE');
    expect(validateScenario({ ...DEFAULT_SCENARIO, maxPrice: 200 })[0]?.code).toBe('INVALID_PRICE_BOUNDS');
    expect(validateScenario({ ...DEFAULT_SCENARIO, priceStep: 3 })[0]?.code).toBe('INVALID_PRICE_STEP');
    expect(validateScenario({ ...DEFAULT_SCENARIO, stressShowUpRate: 0.85 })[0]?.code).toBe('INVALID_STRESS_RATE');
    expect(validateScenario({ ...DEFAULT_SCENARIO, capacity: 900, maxOverbookingRate: 0.2 })[0]?.code).toBe(
      'QUOTA_ALLOC_EXCEEDED',
    );
  });
});

describe('sales convention & deterministic edge cases', () => {
  test('distinguishes pdf-continuous revenue (9,924.25) from whole-ticket revenue (9,844) at S = 92.75 with 92 trials', () => {
    // D = 200 - 1 * 107 = 93 pada beta=1; gunakan demandIntercept=199.75 agar D = 92.75 persis saat sigmaD = 0
    const fractionalScenario: ScenarioInput = {
      ...DEFAULT_SCENARIO,
      demandIntercept: 199.75,
      demandStdDev: 0,
      showUpRate: 1,
      stressShowUpRate: 1,
    };
    const samples = createSamples(42, 16);

    const pdfCtx = prepareScenario({ ...fractionalScenario, salesConvention: 'pdf-continuous' }, samples);
    const wholeCtx = prepareScenario({ ...fractionalScenario, salesConvention: 'whole-ticket' }, samples);

    const pdfEval = evaluateScenario(pdfCtx, { price: 107, quota: 112 });
    const wholeEval = evaluateScenario(wholeCtx, { price: 107, quota: 112 });

    expect(pdfEval.expectedSales).toBeCloseTo(92.75, 10);
    expect(pdfEval.expectedAttendanceTrials).toBe(92);
    expect(pdfEval.expectedAttendance).toBe(92);
    expect(wholeEval.expectedSales).toBe(92);
    expect(wholeEval.expectedAttendanceTrials).toBe(92);

    // Selisih pendapatan tepat 107 * 0.75 = 80.25
    const expectedPdfProfit = 9924.25 - 20 * 92 - 3000;
    const expectedWholeProfit = 9844 - 20 * 92 - 3000;
    expect(pdfEval.expectedProfit).toBeCloseTo(expectedPdfProfit, 10);
    expect(wholeEval.expectedProfit).toBeCloseTo(expectedWholeProfit, 10);
    expect(pdfEval.expectedProfit - wholeEval.expectedProfit).toBeCloseTo(80.25, 10);
  });

  test('handles Q = 0 (-F), Q <= K zero risk, theta = 1, price bounds, and quadratic overflow O = 0, 1, >1', () => {
    const det: ScenarioInput = {
      ...DEFAULT_SCENARIO,
      demandStdDev: 0,
      showUpRate: 1,
      stressShowUpRate: 1,
    };
    const samples = createSamples(7, 32);
    const ctx = prepareScenario(det, samples);

    // Q = 0 selalu layak dengan E[Π] = J = -F = -3000
    const qZero = evaluateScenario(ctx, { price: 107, quota: 0 });
    expect(qZero.expectedProfit).toBe(-3000);
    expect(qZero.scoreJ).toBe(-3000);
    expect(qZero.expectedSales).toBe(0);
    expect(qZero.baseRisk).toBe(0);
    expect(qZero.verifiedBaseFeasible).toBe(true);

    // p = 40 -> D = 160; pada Q = 100 (O = 0), Q = 101 (O = 1), Q = 104 (O = 4)
    const o0 = evaluateScenario(ctx, { price: 40, quota: 100 });
    expect(o0.expectedOverflow).toBe(0);
    expect(o0.baseRisk).toBe(0);
    expect(o0.expectedProfit).toBe(40 * 100 - 20 * 100 - 3000);

    const o1 = evaluateScenario(ctx, { price: 40, quota: 101 });
    expect(o1.expectedOverflow).toBe(1);
    expect(o1.baseRisk).toBe(1);
    expect(o1.expectedProfit).toBe(40 * 101 - 20 * 101 - 3000 - 150 * 1 - 0.5 * 25 * 1);

    const o4 = evaluateScenario(ctx, { price: 40, quota: 104 });
    expect(o4.expectedOverflow).toBe(4);
    expect(o4.expectedProfit).toBe(40 * 104 - 20 * 104 - 3000 - 150 * 4 - 0.5 * 25 * 16);

    // p = 180 -> D = 20 < K: bahkan pada Q = 120, risiko tetap 0
    const highPrice = evaluateScenario(ctx, { price: 180, quota: 120 });
    expect(highPrice.expectedSales).toBe(20);
    expect(highPrice.baseRisk).toBe(0);
    expect(highPrice.baseExactRisk).toBe(0);
  });

  test('matches continuous deterministic analytical sanity check p*_det = 108.8 and break-even roots outside [40, 180]', () => {
    const { demandIntercept: alpha, priceSensitivity: beta, variableCost: c, showUpRate: theta, fixedCost: F } =
      DEFAULT_SCENARIO;
    const pStarDet = (alpha + beta * c * theta) / (2 * beta);
    expect(pStarDet).toBeCloseTo(108.8, 10);

    const sAtOpt = alpha - beta * pStarDet;
    const nAtOpt = theta * sAtOpt;
    expect(sAtOpt).toBeCloseTo(91.2, 10);
    expect(nAtOpt).toBeCloseTo(80.256, 10);

    // Π(p) = (p - c*theta)(alpha - beta*p) - F = -beta p^2 + (alpha + beta*c*theta) p - (alpha*c*theta + F)
    const A = beta;
    const B = -(alpha + beta * c * theta);
    const C = alpha * c * theta + F;
    const disc = B * B - 4 * A * C;
    const r1 = (-B - Math.sqrt(disc)) / (2 * A);
    const r2 = (-B + Math.sqrt(disc)) / (2 * A);
    expect(r1).toBeCloseTo(35.88, 2);
    expect(r2).toBeCloseTo(181.72, 2);
    expect(r1).toBeLessThan(DEFAULT_SCENARIO.minPrice);
    expect(r2).toBeGreaterThan(DEFAULT_SCENARIO.maxPrice);
  });
});

describe('exact reference table (§2.3), binomial stability, and two-layer risk verification', () => {
  test('reproduces all six direct-distribution reference rows for pdf-continuous and whole-ticket', () => {
    const pdfNoOb = exactReferenceMetrics(DEFAULT_SCENARIO, { price: 111, quota: 100 }, 'pdf-continuous');
    expect(pdfNoOb.expectedProfit).toBeCloseTo(5210.68, 2);
    expect(pdfNoOb.scoreJ).toBeCloseTo(5029.36, 2);
    expect(pdfNoOb.baseRisk * 100).toBeCloseTo(0, 2);
    expect(pdfNoOb.stressRisk! * 100).toBeCloseTo(0, 2);

    const pdfBase = exactReferenceMetrics(DEFAULT_SCENARIO, { price: 108, quota: 112 }, 'pdf-continuous');
    expect(pdfBase.expectedProfit).toBeCloseTo(5294.88, 2);
    expect(pdfBase.scoreJ).toBeCloseTo(5082.85, 2);
    expect(pdfBase.baseRisk * 100).toBeCloseTo(1.94, 2);
    expect(pdfBase.stressRisk! * 100).toBeCloseTo(8.6, 2);

    const pdfStress = exactReferenceMetrics(DEFAULT_SCENARIO, { price: 108, quota: 107 }, 'pdf-continuous');
    expect(pdfStress.expectedProfit).toBeCloseTo(5269.13, 2);
    expect(pdfStress.scoreJ).toBeCloseTo(5074.15, 2);
    expect(pdfStress.baseRisk * 100).toBeCloseTo(0.25, 2);
    expect(pdfStress.stressRisk! * 100).toBeCloseTo(4.73, 2);

    const wtNoOb = exactReferenceMetrics(DEFAULT_SCENARIO, { price: 111, quota: 100 }, 'whole-ticket');
    expect(wtNoOb.expectedProfit).toBeCloseTo(5164.95, 2);
    expect(wtNoOb.scoreJ).toBeCloseTo(4979.01, 2);

    const wtBase = exactReferenceMetrics(DEFAULT_SCENARIO, { price: 107, quota: 112 }, 'whole-ticket');
    expect(wtBase.expectedProfit).toBeCloseTo(5235.7, 2);
    expect(wtBase.scoreJ).toBeCloseTo(5030.12, 2);
    expect(wtBase.baseRisk * 100).toBeCloseTo(2.27, 2);
    expect(wtBase.stressRisk! * 100).toBeCloseTo(9.92, 2);

    const wtStress = exactReferenceMetrics(DEFAULT_SCENARIO, { price: 108, quota: 107 }, 'whole-ticket');
    expect(wtStress.expectedProfit).toBeCloseTo(5220.7, 2);
    expect(wtStress.scoreJ).toBeCloseTo(5022.43, 2);
    expect(wtStress.baseRisk * 100).toBeCloseTo(0.25, 2);
    expect(wtStress.stressRisk! * 100).toBeCloseTo(4.73, 2);
  });

  test('enforces monotone CDF, cache reuse, attendance monotonicity in theta, and 100 vs 101 incident boundary', () => {
    const cache: BinomialTableCache = new Map();
    const samples = createSamples(2026, DEFAULT_SAMPLE_COUNT);
    const ctx1 = prepareScenario(DEFAULT_SCENARIO, samples, cache);
    const ctx2 = prepareScenario({ ...DEFAULT_SCENARIO, stressShowUpRate: 0.88 }, samples, cache);

    expect(ctx1.baseTable).toBe(ctx2.baseTable);
    expect(ctx2.stressTable).toBe(ctx2.baseTable);
    // Untuk Qmax = 120 terdapat tepat 7.381 elemen segitiga
    expect(ctx1.baseTable!.cdf.length).toBe(7381);

    // CDF monoton tak-turun dengan ujung 1, dan kehadiran pada theta lebih tinggi >= theta lebih rendah
    const lowTable = buildBinomialTable(120, 0.88);
    const highTable = buildBinomialTable(120, 0.93);
    for (let n = 1; n <= 120; n += 17) {
      const off = lowTable.offsets[n];
      for (let k = 1; k <= n; k += 1) {
        expect(lowTable.cdf[off + k]).toBeGreaterThanOrEqual(lowTable.cdf[off + k - 1]);
      }
      expect(lowTable.cdf[off + n]).toBe(1);

      for (let i = 0; i < 50; i += 1) {
        const u = samples.u[i];
        const nLow = inverseBinomialCDF(u, n, 0.88, lowTable);
        const nHigh = inverseBinomialCDF(u, n, 0.93, highTable);
        expect(nHigh).toBeGreaterThanOrEqual(nLow);
      }
    }

    // stressShowUpRate === showUpRate menghasilkan risiko identik
    const sameRateEval = evaluateScenario(ctx2, PRESET_DECISION);
    expect(sameRateEval.stressRisk).toBe(sameRateEval.baseRisk);
    expect(sameRateEval.stressExactRisk).toBe(sameRateEval.baseExactRisk);

    // Batas 5% pada M = 2.000: 100 insiden lolos (0.05 <= 0.05), 101 insiden gagal (0.0505 > 0.05)
    const craftedZ = new Float64Array(2000);
    const craftedU = new Float64Array(2000);
    craftedU.fill(0.001);
    for (let i = 0; i < 100; i += 1) craftedU[i] = 0.999;
    const detDemandScenario: ScenarioInput = {
      ...DEFAULT_SCENARIO,
      demandStdDev: 0,
      showUpRate: 0.9,
      stressShowUpRate: undefined,
    };
    const ctx100 = prepareScenario(detDemandScenario, { seed: 1, count: 2000, z: craftedZ, u: craftedU });
    const ev100 = evaluateScenario(ctx100, { price: 80, quota: 120 });
    expect(ev100.baseIncidents).toBe(100);
    expect(ev100.baseRisk).toBe(0.05);
    expect(ev100.baseFeasible).toBe(true);

    const craftedU101 = new Float64Array(craftedU);
    craftedU101[100] = 0.999;
    const ctx101 = prepareScenario(detDemandScenario, { seed: 1, count: 2000, z: craftedZ, u: craftedU101 });
    const ev101 = evaluateScenario(ctx101, { price: 80, quota: 120 });
    expect(ev101.baseIncidents).toBe(101);
    expect(ev101.baseFeasible).toBe(false);
  });

  test('rejects empirically lucky candidates whose exact verified model risk exceeds the limit', () => {
    // Buat sampel u sangat rendah agar secara empiris tampak 0% risiko, padahal risiko eksak model > 5%
    const z = new Float64Array(100);
    const u = new Float64Array(100).fill(0.01);
    const ctx = prepareScenario(DEFAULT_SCENARIO, { seed: 99, count: 100, z, u });

    const riskyOverbook = evaluateScenario(ctx, { price: 90, quota: 120 });
    expect(riskyOverbook.baseFeasible).toBe(true);
    expect(riskyOverbook.baseExactFeasible).toBe(false);
    expect(isDecisionFeasible(riskyOverbook, 'base', 'verified')).toBe(false);

    const opt = optimizeScenario(ctx, 'base');
    expect(opt.rejectedByExactCount).toBeGreaterThan(0);
    expect(opt.best.baseExactRisk).toBeLessThanOrEqual(DEFAULT_SCENARIO.maxOverflowProbability);
  });
});

describe('price curve, two-stage solver, and chunked job scheduling', () => {
  test('reproduces identical metrics across same seed and caps curve sampling at 141 ordered points with active price', () => {
    const s1 = createSamples(12345, 2000);
    const s2 = createSamples(12345, 2000);
    const ctx1 = prepareScenario(DEFAULT_SCENARIO, s1);
    const ctx2 = prepareScenario(DEFAULT_SCENARIO, s2);

    const e1 = evaluateScenario(ctx1, PRESET_DECISION);
    const e2 = evaluateScenario(ctx2, PRESET_DECISION);
    expect(e1.expectedProfit).toBe(e2.expectedProfit);
    expect(e1.scoreJ).toBe(e2.scoreJ);

    // Kisi rapat (step 0.25 -> 561 harga): kurva harus dibatasi <= 141 titik, terurut, memuat ujung & activePrice
    const fineCtx = prepareScenario({ ...DEFAULT_SCENARIO, priceStep: 0.25 }, s1);
    const curve = buildPriceCurve(fineCtx, 112, 107.25);
    expect(curve.length).toBeLessThanOrEqual(141);
    expect(curve[0].price).toBe(40);
    expect(curve[curve.length - 1].price).toBe(180);
    expect(curve.some((pt) => pt.price === 107.25)).toBe(true);
    for (let i = 1; i < curve.length; i += 1) {
      expect(curve[i].price).toBeGreaterThan(curve[i - 1].price);
    }
  });

  test('matches full grid enumeration on small grids and handles single-price, zero-quota, negative-profit, and non-accumulating ties', () => {
    const smallScenario: ScenarioInput = {
      ...DEFAULT_SCENARIO,
      minPrice: 95,
      maxPrice: 120,
      priceStep: 5,
      capacity: 20,
      demandIntercept: 45,
      priceSensitivity: 0.25,
      demandStdDev: 3,
      fixedCost: 400,
    };
    const samples = createSamples(777, 800);
    const ctx = prepareScenario(smallScenario, samples);
    const opt = optimizeScenario(ctx, 'base');

    // Bandingkan terhadap enumerasi penuh seluruh kisi pada sampel identik
    let enumMax = -Infinity;
    for (let q = 0; q <= ctx.maxQuota; q += 1) {
      for (const p of ctx.prices) {
        const ev = evaluateScenario(ctx, { price: p, quota: q });
        if (isDecisionFeasible(ev, 'base', 'verified') && ev.scoreJ > enumMax) {
          enumMax = ev.scoreJ;
        }
      }
    }
    expect(opt.best.scoreJ).toBeCloseTo(enumMax, 9);
    expect(opt.best.scoreJ).toBeGreaterThanOrEqual(opt.withoutOverbooking.scoreJ - 1e-9);
    expect(evaluateScenario(ctx, { price: opt.best.price, quota: opt.best.quota }).scoreJ).toBe(opt.best.scoreJ);

    // Harga tunggal (minPrice === maxPrice) & biaya tetap sangat besar (semua profit negatif)
    const singlePriceNeg: ScenarioInput = {
      ...DEFAULT_SCENARIO,
      minPrice: 108,
      maxPrice: 108,
      fixedCost: 50000,
    };
    const singleCtx = prepareScenario(singlePriceNeg, createSamples(55, 500));
    const singleOpt = optimizeScenario(singleCtx, 'stress');
    expect(singleOpt.best.price).toBe(108);
    expect(singleOpt.status).toBe('negative-profit');
    expect(isDecisionFeasible(singleOpt.best, 'stress', 'verified')).toBe(true);

    // Biaya variabel per peserta melebihi harga tiket: semua Q >= 1 merugi lebih besar dari -F,
    // sedangkan untuk Q = 0 setiap p dalam [40, 60] menghasilkan scoreJ = -500 yang identik!
    // Tie-break wajib memilih Q = 0 dan p terendah (40).
    const tieScenario: ScenarioInput = {
      ...DEFAULT_SCENARIO,
      demandIntercept: 200,
      priceSensitivity: 1,
      demandStdDev: 0,
      showUpRate: 1,
      stressShowUpRate: 1,
      variableCost: 500,
      minPrice: 40,
      maxPrice: 60,
      priceStep: 1,
      fixedCost: 500,
    };
    const tieCtx = prepareScenario(tieScenario, createSamples(1, 50));
    const tieOpt = optimizeScenario(tieCtx, 'base');
    expect(tieOpt.best.quota).toBe(0);
    expect(tieOpt.best.price).toBe(40);
  });

  test('chunked optimization and curve jobs yield bit-identical results and can stop mid-flight on revision change', () => {
    const samples = createSamples(314159, 1000);
    const ctxSync = prepareScenario(DEFAULT_SCENARIO, samples);
    const syncRes = optimizeScenario(ctxSync, 'stress');

    const ctxChunk = prepareScenario(DEFAULT_SCENARIO, samples);
    const job = createOptimizationJob(ctxChunk, 'stress');
    let fakeClock = 0;
    let slices = 0;
    // Simulasikan setiap panggilan .step hanya memiliki anggaran 6ms sementara jam maju 2ms per pemeriksaan
    while (!job.done) {
      slices += 1;
      job.step(6, () => {
        fakeClock += 2;
        return fakeClock;
      });
    }
    expect(slices).toBeGreaterThan(1);
    expect(job.result).not.toBeNull();
    expect(job.result!.best.price).toBe(syncRes.best.price);
    expect(job.result!.best.quota).toBe(syncRes.best.quota);
    expect(job.result!.best.scoreJ).toBe(syncRes.best.scoreJ);
    expect(job.result!.evaluatedCount).toBe(syncRes.evaluatedCount);

    // Pembatalan berbasis revision: berhenti memanggil step() meninggalkan job belum selesai tanpa efek samping
    const abortedJob = createOptimizationJob(prepareScenario(DEFAULT_SCENARIO, samples), 'base');
    let tick = 0;
    abortedJob.step(6, () => {
      tick += 10;
      return tick;
    });
    expect(abortedJob.done).toBe(false);
    expect(abortedJob.result).toBeNull();

    const curveJob = createPriceCurveJob(prepareScenario(DEFAULT_SCENARIO, samples), 112, 107);
    let curveTick = 0;
    let curveSlices = 0;
    while (!curveJob.done) {
      curveSlices += 1;
      curveJob.step(6, () => {
        curveTick += 2;
        return curveTick;
      });
    }
    expect(curveSlices).toBeGreaterThan(1);
    expect(curveJob.points).toHaveLength(141);
  });

  test('maintains high direct-distribution score quality and zero exact risk violations across 20 independent seeds', () => {
    const refOptBase = exactReferenceMetrics(DEFAULT_SCENARIO, { price: 108, quota: 112 }, 'pdf-continuous');
    const refOptStress = exactReferenceMetrics(DEFAULT_SCENARIO, { price: 108, quota: 107 }, 'pdf-continuous');
    const sharedTables: BinomialTableCache = new Map();
    const refCache = new Map<string, ReturnType<typeof exactReferenceMetrics>>();
    const cachedRef = (p: number, q: number) => {
      const k = `${p}:${q}`;
      const hit = refCache.get(k);
      if (hit) return hit;
      const val = exactReferenceMetrics(DEFAULT_SCENARIO, { price: p, quota: q }, 'pdf-continuous');
      refCache.set(k, val);
      return val;
    };

    for (let seed = 1001; seed <= 1020; seed += 1) {
      const ctx = prepareScenario(DEFAULT_SCENARIO, createSamples(seed, 2000), sharedTables);
      const baseOpt = optimizeScenario(ctx, 'base');
      const stressOpt = optimizeScenario(ctx, 'stress');

      expect(baseOpt.best.baseExactRisk).toBeLessThanOrEqual(0.05);
      expect(stressOpt.best.baseExactRisk).toBeLessThanOrEqual(0.05);
      expect(stressOpt.best.stressExactRisk!).toBeLessThanOrEqual(0.05);

      const trueBase = cachedRef(baseOpt.best.price, baseOpt.best.quota);
      const trueStress = cachedRef(stressOpt.best.price, stressOpt.best.quota);

      // Skor J sebenarnya dari kandidat terpilih harus berada sangat dekat dengan optimum acuan global
      expect(refOptBase.scoreJ - trueBase.scoreJ).toBeLessThan(15);
      expect(refOptStress.scoreJ - trueStress.scoreJ).toBeLessThan(15);
    }
  }, 15000);

  test('builds dynamic Decision insight summaries including expanded decimals when rounded risks disagree on status', () => {
    const ctx = prepareScenario(DEFAULT_SCENARIO, createSamples(20261213, 2000));
    const current = evaluateScenario(ctx, { price: 108, quota: 112 });
    const tighter = evaluateScenario(ctx, { price: 108, quota: 107 });
    const summary = buildDecisionInsight(current, tighter, 'Current', 'Best found', 'stress', 2000);
    expect(summary).toContain('Reducing quota by 5 tickets');
    expect(summary).toContain('verified stress risk');
    expect(summary).toContain('8.60%');
    expect(summary).toContain('4.73%');

    const identical = buildDecisionInsight(current, current, 'Current', 'Best found', 'base', 2000);
    expect(identical).toContain('Current matches Best found');
  });
});
