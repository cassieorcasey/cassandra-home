/**
 * Mesin simulasi harga dan risiko overbooking kuadratik Vertex (TypeScript murni, tanpa React/DOM).
 * Mengimplementasikan Common Random Numbers (CRN), tabel CDF & ekor atas binomial, pemeriksaan
 * risiko eksak dua lapis (`verifyRisk`), kurva harga, dan solver dua tahap (25×25 + lokal 3×3)
 * yang dapat diproses dalam potongan ~6 ms per frame.
 */

export const VERTEX_ENGINE_VERSION = '1.0.0-crn2' as const;
export const PRNG_ALGORITHM = 'mulberry32-box-muller-v1' as const;
export const DEFAULT_SAMPLE_COUNT = 2000;
export const DEFAULT_SESSION_SEED = 20261213;
export const MAX_ALLOC_QUOTA = 1000;
export const MAX_PRICE_GRID_POINTS = 50000;
export const MAX_CURVE_POINTS = 141;
export const SCORE_TIE_TOLERANCE = 1e-9;

export type SalesConvention = 'pdf-continuous' | 'whole-ticket';
export type RiskMode = 'base' | 'stress';
export type FeasibilityLayer = 'empirical' | 'exact' | 'verified';

export interface ScenarioInput {
  capacity: number;
  demandIntercept: number;
  priceSensitivity: number;
  demandStdDev: number;
  minPrice: number;
  maxPrice: number;
  priceStep: number;
  showUpRate: number;
  stressShowUpRate?: number;
  variableCost: number;
  fixedCost: number;
  overflowCost: number;
  quadraticPenalty: number;
  maxOverbookingRate: number;
  maxOverflowProbability: number;
  riskAversion: number;
  salesConvention?: SalesConvention;
}

export interface ScenarioDecision {
  price: number;
  quota: number;
}

export const DEFAULT_SCENARIO: Readonly<ScenarioInput> = {
  capacity: 100,
  demandIntercept: 200,
  priceSensitivity: 1,
  demandStdDev: 12,
  minPrice: 40,
  maxPrice: 180,
  priceStep: 1,
  showUpRate: 0.88,
  stressShowUpRate: 0.93,
  variableCost: 20,
  fixedCost: 3000,
  overflowCost: 150,
  quadraticPenalty: 25,
  maxOverbookingRate: 0.2,
  maxOverflowProbability: 0.05,
  riskAversion: 0.0002,
  salesConvention: 'pdf-continuous',
};

export const PRESET_DECISION: Readonly<ScenarioDecision> = {
  price: 107,
  quota: 112,
};

export type ScenarioField = keyof ScenarioInput | 'price' | 'quota';

export type ValidationErrorCode =
  | 'NON_FINITE'
  | 'INVALID_CAPACITY'
  | 'INVALID_DEMAND'
  | 'INVALID_PRICE_BOUNDS'
  | 'INVALID_PRICE_STEP'
  | 'INVALID_SHOW_UP_RATE'
  | 'INVALID_STRESS_RATE'
  | 'NEGATIVE_COST_OR_PENALTY'
  | 'INVALID_OVERBOOKING_RATE'
  | 'QUOTA_ALLOC_EXCEEDED'
  | 'INVALID_RISK_LIMIT'
  | 'INVALID_RISK_AVERSION'
  | 'PRICE_OUT_OF_RANGE'
  | 'PRICE_STEP_MISMATCH'
  | 'QUOTA_NOT_INTEGER'
  | 'QUOTA_OUT_OF_RANGE';

export interface ScenarioValidationError {
  code: ValidationErrorCode;
  field: ScenarioField;
  message: string;
}

export interface CrnSamples {
  readonly seed: number;
  readonly count: number;
  readonly z: Float64Array;
  readonly u: Float64Array;
}

/** Tabel segitiga binomial untuk n = 0..maxQuota pada tingkat hadir theta tertentu. */
export interface BinomialTable {
  readonly maxQuota: number;
  readonly theta: number;
  readonly offsets: Int32Array;
  /** P(Bin(n, theta) <= k) untuk kuantil inverseBinomialCDF */
  readonly cdf: Float64Array;
  /** P(Bin(n, theta) >= k), dijumlahkan dari ekor kanan agar bebas kehilangan presisi */
  readonly upperTail: Float64Array;
}

export type BinomialTableCache = Map<string, BinomialTable>;

export interface ScenarioContext {
  readonly input: Readonly<Required<Omit<ScenarioInput, 'stressShowUpRate'>> & { stressShowUpRate?: number }>;
  readonly samples: CrnSamples;
  readonly maxQuota: number;
  readonly priceScale: number;
  readonly minPriceScaled: number;
  readonly priceStepScaled: number;
  readonly prices: Float64Array;
  readonly baseTable: BinomialTable | null;
  readonly stressTable: BinomialTable | null;
  /** Cache evaluasi titik pada sesi konteks ini, dikunci oleh `${priceKey}:${quota}` */
  readonly evalCache: Map<string, ScenarioEvaluation>;
  /** Cache verifikasi risiko eksak pada sesi konteks ini */
  readonly riskCache: Map<string, VerifiedRiskResult>;
}

export interface VerifiedRiskResult {
  readonly price: number;
  readonly quota: number;
  readonly baseExactRisk: number;
  readonly stressExactRisk: number | null;
  readonly baseExactFeasible: boolean;
  readonly stressExactFeasible: boolean | null;
}

export interface ScenarioEvaluation {
  readonly price: number;
  readonly quota: number;
  readonly salesConvention: SalesConvention;
  /** E[S] untuk pdf-continuous, atau E[floor(S)] untuk whole-ticket */
  readonly expectedSales: number;
  /** E[floor(S)] */
  readonly expectedAttendanceTrials: number;
  /** E[N] pada skenario dasar */
  readonly expectedAttendance: number;
  readonly expectedProfit: number;
  readonly profitVariance: number;
  readonly profitStdDev: number;
  readonly expectedOccupied: number;
  readonly expectedOverflow: number;
  readonly baseIncidents: number;
  readonly baseRisk: number;
  readonly stressIncidents: number | null;
  readonly stressRisk: number | null;
  readonly baseFeasible: boolean;
  readonly stressFeasible: boolean | null;
  readonly baseExactRisk: number;
  readonly stressExactRisk: number | null;
  readonly baseExactFeasible: boolean;
  readonly stressExactFeasible: boolean | null;
  readonly verifiedBaseFeasible: boolean;
  readonly verifiedStressFeasible: boolean | null;
  readonly scoreJ: number;
}

export type OptimizationStatus = 'optimal-found' | 'negative-profit';

export interface OptimizationResult {
  readonly best: ScenarioEvaluation;
  readonly withoutOverbooking: ScenarioEvaluation;
  readonly mode: RiskMode;
  readonly salesConvention: SalesConvention;
  readonly evaluatedCount: number;
  readonly fullSearchEvaluatedCount: number;
  readonly baselineEvaluatedCount: number;
  readonly empiricalFeasibleCount: number;
  readonly feasibleCount: number;
  readonly rejectedByExactCount: number;
  readonly seed: number;
  readonly count: number;
  readonly sampleCount: number;
  readonly status: OptimizationStatus;
}

export interface OptimizationJob {
  readonly done: boolean;
  readonly result: OptimizationResult | null;
  step(budgetMs?: number, nowFn?: () => number): { done: boolean; result: OptimizationResult | null };
}

export interface PriceCurveJob {
  readonly done: boolean;
  readonly points: ScenarioEvaluation[] | null;
  step(budgetMs?: number, nowFn?: () => number): { done: boolean; points: ScenarioEvaluation[] | null };
}

const SCALE_CANDIDATES = [1, 10, 100, 1000, 10000, 100000, 1000000] as const;
const ALIGN_EPS = 1e-8;

/** Cari skala integer 10^d terkecil yang merepresentasikan a, b, c secara tepat. */
function detectDecimalScale(a: number, b: number, c: number): number | null {
  for (const s of SCALE_CANDIDATES) {
    if (
      Math.abs(a * s - Math.round(a * s)) <= 1e-7 &&
      Math.abs(b * s - Math.round(b * s)) <= 1e-7 &&
      Math.abs(c * s - Math.round(c * s)) <= 1e-7
    ) {
      return s;
    }
  }
  return null;
}

export function maxAllowedQuota(capacity: number, maxOverbookingRate: number): number {
  return Math.floor(capacity * (1 + maxOverbookingRate) + 1e-12);
}

/**
 * Validasi parameter model dan (opsional) pasangan keputusan manual.
 * Keputusan valid yang melampaui ambang risiko TIDAK dianggap kesalahan input.
 */
export function validateScenario(input: ScenarioInput, decision?: ScenarioDecision): ScenarioValidationError[] {
  const errors: ScenarioValidationError[] = [];
  const push = (code: ValidationErrorCode, field: ScenarioField, message: string) => {
    errors.push({ code, field, message });
  };

  const numericFields: [keyof ScenarioInput, number][] = [
    ['capacity', input.capacity],
    ['demandIntercept', input.demandIntercept],
    ['priceSensitivity', input.priceSensitivity],
    ['demandStdDev', input.demandStdDev],
    ['minPrice', input.minPrice],
    ['maxPrice', input.maxPrice],
    ['priceStep', input.priceStep],
    ['showUpRate', input.showUpRate],
    ['variableCost', input.variableCost],
    ['fixedCost', input.fixedCost],
    ['overflowCost', input.overflowCost],
    ['quadraticPenalty', input.quadraticPenalty],
    ['maxOverbookingRate', input.maxOverbookingRate],
    ['maxOverflowProbability', input.maxOverflowProbability],
    ['riskAversion', input.riskAversion],
  ];

  for (const [field, val] of numericFields) {
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      push('NON_FINITE', field, `${field} must be a finite number.`);
    }
  }
  if (input.stressShowUpRate !== undefined && !Number.isFinite(input.stressShowUpRate)) {
    push('NON_FINITE', 'stressShowUpRate', 'Stress show-up rate must be a finite number.');
  }
  if (decision) {
    if (typeof decision.price !== 'number' || !Number.isFinite(decision.price)) {
      push('NON_FINITE', 'price', 'Enter a valid ticket price.');
    }
    if (typeof decision.quota !== 'number' || !Number.isFinite(decision.quota)) {
      push('NON_FINITE', 'quota', 'Enter a valid sales quota.');
    }
  }

  // Hentikan pemeriksaan relasional bila parameter dasar ada yang NaN/Infinity
  if (errors.some((e) => e.field !== 'price' && e.field !== 'quota')) {
    return errors;
  }

  if (!Number.isInteger(input.capacity) || input.capacity < 1) {
    push('INVALID_CAPACITY', 'capacity', 'Capacity K must be a positive integer.');
  }
  if (input.demandIntercept <= 0) {
    push('INVALID_DEMAND', 'demandIntercept', 'Demand intercept must be positive.');
  }
  if (input.priceSensitivity <= 0) {
    push('INVALID_DEMAND', 'priceSensitivity', 'Price sensitivity must be positive.');
  }
  if (input.demandStdDev < 0) {
    push('INVALID_DEMAND', 'demandStdDev', 'Demand standard deviation cannot be negative.');
  }

  const chokePrice = input.demandIntercept / input.priceSensitivity;
  if (input.minPrice < 0) {
    push('INVALID_PRICE_BOUNDS', 'minPrice', 'Minimum price cannot be negative.');
  }
  if (input.maxPrice < input.minPrice || input.maxPrice >= chokePrice) {
    push(
      'INVALID_PRICE_BOUNDS',
      'maxPrice',
      `Maximum price must be at least ${input.minPrice} and below choke price (${chokePrice}).`,
    );
  }
  if (input.priceStep <= 0) {
    push('INVALID_PRICE_STEP', 'priceStep', 'Price step must be positive.');
  } else if (input.maxPrice >= input.minPrice) {
    const span = input.maxPrice - input.minPrice;
    const rawSteps = span / input.priceStep;
    if (Math.abs(rawSteps - Math.round(rawSteps)) > ALIGN_EPS) {
      push('INVALID_PRICE_STEP', 'priceStep', 'Price step must divide the price range evenly.');
    } else if (Math.round(rawSteps) + 1 > MAX_PRICE_GRID_POINTS) {
      push('INVALID_PRICE_STEP', 'priceStep', 'Price grid exceeds maximum supported resolution.');
    }
  }

  if (input.showUpRate <= 0 || input.showUpRate > 1) {
    push('INVALID_SHOW_UP_RATE', 'showUpRate', 'Show-up rate must be within (0, 1].');
  }
  if (
    input.stressShowUpRate !== undefined &&
    (input.stressShowUpRate < input.showUpRate || input.stressShowUpRate > 1)
  ) {
    push('INVALID_STRESS_RATE', 'stressShowUpRate', 'Stress show-up rate must be between base show-up rate and 1.');
  }

  if (input.variableCost < 0) push('NEGATIVE_COST_OR_PENALTY', 'variableCost', 'Variable cost cannot be negative.');
  if (input.fixedCost < 0) push('NEGATIVE_COST_OR_PENALTY', 'fixedCost', 'Fixed cost cannot be negative.');
  if (input.overflowCost < 0) push('NEGATIVE_COST_OR_PENALTY', 'overflowCost', 'Overflow cost cannot be negative.');
  if (input.quadraticPenalty < 0) {
    push('NEGATIVE_COST_OR_PENALTY', 'quadraticPenalty', 'Quadratic penalty cannot be negative.');
  }

  if (input.maxOverbookingRate < 0 || input.maxOverbookingRate > 1) {
    push('INVALID_OVERBOOKING_RATE', 'maxOverbookingRate', 'Max overbooking rate must be within [0, 1].');
  } else if (Number.isInteger(input.capacity) && input.capacity >= 1) {
    const qMax = maxAllowedQuota(input.capacity, input.maxOverbookingRate);
    if (qMax > MAX_ALLOC_QUOTA) {
      push('QUOTA_ALLOC_EXCEEDED', 'capacity', `Maximum quota (${qMax}) exceeds simulator guard (${MAX_ALLOC_QUOTA}).`);
    }
  }

  if (input.maxOverflowProbability < 0 || input.maxOverflowProbability > 1) {
    push('INVALID_RISK_LIMIT', 'maxOverflowProbability', 'Max overflow risk limit must be within [0, 1].');
  }
  if (input.riskAversion < 0) {
    push('INVALID_RISK_AVERSION', 'riskAversion', 'Risk aversion cannot be negative.');
  }

  if (decision && errors.filter((e) => e.field !== 'price' && e.field !== 'quota').length === 0) {
    if (Number.isFinite(decision.price)) {
      if (decision.price < input.minPrice - ALIGN_EPS || decision.price > input.maxPrice + ALIGN_EPS) {
        push(
          'PRICE_OUT_OF_RANGE',
          'price',
          `Price must be between ${input.minPrice} and ${input.maxPrice}.`,
        );
      } else {
        const offset = (decision.price - input.minPrice) / input.priceStep;
        if (Math.abs(offset - Math.round(offset)) > ALIGN_EPS) {
          push(
            'PRICE_STEP_MISMATCH',
            'price',
            `Price must align to step ${input.priceStep} from ${input.minPrice}.`,
          );
        }
      }
    }
    if (Number.isFinite(decision.quota)) {
      const qMax = maxAllowedQuota(input.capacity, input.maxOverbookingRate);
      if (!Number.isInteger(decision.quota)) {
        push('QUOTA_NOT_INTEGER', 'quota', 'Sales quota must be a whole number.');
      } else if (decision.quota < 0 || decision.quota > qMax) {
        push('QUOTA_OUT_OF_RANGE', 'quota', `Quota must be between 0 and ${qMax}.`);
      }
    }
  }

  return errors;
}

/**
 * Bangkitkan sampel CRN ber-seed: `z` normal baku (Box-Muller dari uniform terbuka)
 * dan `u` uniform terbuka independen dalam (0, 1).
 */
export function createSamples(seed = DEFAULT_SESSION_SEED, count = DEFAULT_SAMPLE_COUNT): CrnSamples {
  if (!Number.isFinite(seed)) throw new RangeError('Sample seed must be a finite number.');
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError('Sample count must be a positive integer.');
  }

  let state = seed >>> 0;
  const nextOpenUniform = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const u32 = (t ^ (t >>> 14)) >>> 0;
    return (u32 + 0.5) / 4294967296;
  };

  const z = new Float64Array(count);
  for (let i = 0; i < count; i += 2) {
    const u1 = nextOpenUniform();
    const u2 = nextOpenUniform();
    const radius = Math.sqrt(-2 * Math.log(u1));
    const angle = 2 * Math.PI * u2;
    z[i] = radius * Math.cos(angle);
    if (i + 1 < count) {
      z[i + 1] = radius * Math.sin(angle);
    }
  }

  const u = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    u[i] = nextOpenUniform();
  }

  return { seed: seed >>> 0, count, z, u };
}

/**
 * Bangun tabel segitiga CDF dan ekor atas binomial untuk n = 0..maxQuota dan 0 < theta < 1.
 * Bobot dihitung relatif terhadap modus agar bebas underflow, dinormalisasi, dipastikan monoton,
 * dan elemen CDF terakhir ditetapkan 1.
 */
export function buildBinomialTable(maxQuota: number, theta: number): BinomialTable {
  const totalEntries = ((maxQuota + 1) * (maxQuota + 2)) / 2;
  const offsets = new Int32Array(maxQuota + 1);
  const cdf = new Float64Array(totalEntries);
  const upperTail = new Float64Array(totalEntries);
  const weights = new Float64Array(maxQuota + 1);

  let cursor = 0;
  for (let n = 0; n <= maxQuota; n += 1) {
    offsets[n] = cursor;
    if (n === 0) {
      cdf[cursor] = 1;
      upperTail[cursor] = 1;
      cursor += 1;
      continue;
    }

    const mode = Math.min(n, Math.floor((n + 1) * theta));
    weights[mode] = 1;
    const leftRatio = (1 - theta) / theta;
    const rightRatio = theta / (1 - theta);

    for (let k = mode; k > 0; k -= 1) {
      weights[k - 1] = weights[k] * (k / (n - k + 1)) * leftRatio;
    }
    for (let k = mode; k < n; k += 1) {
      weights[k + 1] = weights[k] * ((n - k) / (k + 1)) * rightRatio;
    }

    // Jumlahkan dari ekor ke arah modus agar ekor kecil tidak tertelan pembulatan
    let sumLeft = 0;
    for (let k = 0; k < mode; k += 1) sumLeft += weights[k];
    let sumRight = 0;
    for (let k = n; k > mode; k -= 1) sumRight += weights[k];
    const total = sumLeft + sumRight + weights[mode];

    let runningCdf = 0;
    for (let k = 0; k < n; k += 1) {
      runningCdf += weights[k] / total;
      const clamped = runningCdf > 1 ? 1 : runningCdf;
      cdf[cursor + k] = k > 0 && clamped < cdf[cursor + k - 1] ? cdf[cursor + k - 1] : clamped;
    }
    cdf[cursor + n] = 1;

    let runningTail = 0;
    for (let k = n; k >= 1; k -= 1) {
      runningTail += weights[k] / total;
      const clamped = runningTail > 1 ? 1 : runningTail;
      upperTail[cursor + k] = k < n && clamped < upperTail[cursor + k + 1] ? upperTail[cursor + k + 1] : clamped;
    }
    upperTail[cursor] = 1;

    cursor += n + 1;
  }

  return { maxQuota, theta, offsets, cdf, upperTail };
}

function getOrBuildTable(maxQuota: number, theta: number, cache?: BinomialTableCache): BinomialTable | null {
  if (theta >= 1) return null;
  const key = `${maxQuota}:${theta.toPrecision(17)}`;
  const hit = cache?.get(key);
  if (hit) return hit;
  const built = buildBinomialTable(maxQuota, theta);
  cache?.set(key, built);
  return built;
}

/** Cari jumlah hadir terkecil k dalam 0..trials dengan CDF(k; trials, theta) >= u. */
export function inverseBinomialCDF(u: number, trials: number, theta: number, table: BinomialTable | null): number {
  if (trials <= 0) return 0;
  if (theta >= 1 || !table) return trials;
  const offset = table.offsets[trials];
  const cdf = table.cdf;
  let lo = 0;
  let hi = trials;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (cdf[offset + mid] >= u) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** Siapkan konteks simulasi immutable berisi kisi harga, batas kuota, dan tabel CDF binomial. */
export function prepareScenario(
  input: ScenarioInput,
  samples: CrnSamples,
  tableCache?: BinomialTableCache,
): ScenarioContext {
  const errors = validateScenario(input);
  if (errors.length > 0) {
    throw new RangeError(`Invalid Vertex scenario (${errors[0].code} on ${errors[0].field}): ${errors[0].message}`);
  }
  if (!samples || !Number.isInteger(samples.count) || samples.count < 1) {
    throw new RangeError('CRN samples count must be a positive integer.');
  }
  if (samples.z.length < samples.count || samples.u.length < samples.count) {
    throw new RangeError('CRN sample arrays are shorter than declared count.');
  }

  const normalized = {
    ...input,
    salesConvention: input.salesConvention ?? 'pdf-continuous',
  };
  const maxQuota = maxAllowedQuota(normalized.capacity, normalized.maxOverbookingRate);
  const detectedScale = detectDecimalScale(normalized.minPrice, normalized.maxPrice, normalized.priceStep);
  const priceScale = detectedScale ?? 1000000;
  const minPriceScaled = Math.round(normalized.minPrice * priceScale);
  const priceStepScaled = Math.max(1, Math.round(normalized.priceStep * priceScale));
  const stepCount = Math.round((normalized.maxPrice - normalized.minPrice) / normalized.priceStep);
  const prices = new Float64Array(stepCount + 1);
  for (let i = 0; i <= stepCount; i += 1) {
    prices[i] = detectedScale
      ? (minPriceScaled + i * priceStepScaled) / priceScale
      : normalized.minPrice + i * normalized.priceStep;
  }
  prices[0] = normalized.minPrice;
  prices[stepCount] = normalized.maxPrice;

  const baseTable = getOrBuildTable(maxQuota, normalized.showUpRate, tableCache);
  const stressTable =
    normalized.stressShowUpRate === undefined
      ? null
      : normalized.stressShowUpRate === normalized.showUpRate
        ? baseTable
        : getOrBuildTable(maxQuota, normalized.stressShowUpRate, tableCache);

  return {
    input: normalized,
    samples,
    maxQuota,
    priceScale,
    minPriceScaled,
    priceStepScaled,
    prices,
    baseTable,
    stressTable,
    evalCache: new Map(),
    riskCache: new Map(),
  };
}

// ---- Aproksimasi rasional Chebyshev Cody (1969) untuk erf / erfc & ekor normal baku ----

const CODY_THRESH = 0.46875;
const SQRT_PI = Math.sqrt(Math.PI);
const INV_SQRT_2 = Math.SQRT1_2;

const ERF_A = [3.1611237438705655, 113.86415415105016, 377.485237685302, 3209.3775891384694, 0.18577770618460315] as const;
const ERF_B = [23.601290952344122, 244.02463793444417, 1282.6165260773723, 2844.236833439171] as const;

const ERFC_C = [
  0.5641884969886701,
  8.883149794388377,
  66.11919063714163,
  298.6351381974001,
  881.952221241769,
  1712.0476126340707,
  2051.0783778260716,
  1230.3393547979972,
  2.1531153547440383e-8,
] as const;
const ERFC_D = [
  15.744926110709835,
  117.6939508913125,
  537.1811018620099,
  1621.3895745666903,
  3290.7992357334597,
  4362.619090143247,
  3439.3676741437216,
  1230.3393548037495,
] as const;

const ERFC_P = [
  0.30532663496123236,
  0.36034489994980445,
  0.12578172611122926,
  0.016083785148742275,
  0.0006587491615298378,
  0.016315387137302097,
] as const;
const ERFC_Q = [
  2.568520192289822,
  1.8729528499234604,
  0.5279051029514285,
  0.06051834131244132,
  0.0023352049762686918,
] as const;

function erfCore(x: number): number {
  const ax = Math.abs(x);
  if (ax <= CODY_THRESH) {
    const y = ax * ax;
    let num = ERF_A[4] * y;
    let den = y;
    for (let i = 0; i < 3; i += 1) {
      num = (num + ERF_A[i]) * y;
      den = (den + ERF_B[i]) * y;
    }
    const res = x * (num + ERF_A[3]) / (den + ERF_B[3]);
    return res;
  }
  const c = erfcPositive(ax);
  return x < 0 ? c - 1 : 1 - c;
}

function erfcPositive(ax: number): number {
  if (ax > 26.6) return 0;
  if (ax <= CODY_THRESH) return 1 - erfCore(ax);
  let result: number;
  if (ax <= 4) {
    let num = ERFC_C[8] * ax;
    let den = ax;
    for (let i = 0; i < 7; i += 1) {
      num = (num + ERFC_C[i]) * ax;
      den = (den + ERFC_D[i]) * ax;
    }
    result = (num + ERFC_C[7]) / (den + ERFC_D[7]);
  } else {
    const y = 1 / (ax * ax);
    let num = ERFC_P[5] * y;
    let den = y;
    for (let i = 0; i < 4; i += 1) {
      num = (num + ERFC_P[i]) * y;
      den = (den + ERFC_Q[i]) * y;
    }
    const poly = y * (num + ERFC_P[4]) / (den + ERFC_Q[4]);
    result = (1 / SQRT_PI - poly) / ax;
  }
  // Pemisahan eksponen x = xInt/16 + del agar exp(-x^2) akurat penuh di ekor
  const xInt = Math.floor(ax * 16) / 16;
  const del = (ax - xInt) * (ax + xInt);
  return Math.exp(-xInt * xInt) * Math.exp(-del) * result;
}

/** Peluang ekor atas normal baku P(Z >= z) = 0.5 * erfc(z / sqrt(2)). */
export function normalUpperTail(z: number): number {
  if (z <= -38) return 1;
  if (z >= 38) return 0;
  if (z >= 0) return 0.5 * erfcPositive(z * INV_SQRT_2);
  return 1 - 0.5 * erfcPositive(-z * INV_SQRT_2);
}

/** Peluang interval normal baku P(zLow <= Z < zHigh) tanpa pengurangan dekat 1. */
function normalIntervalProb(zLow: number, zHigh: number): number {
  if (zHigh <= zLow) return 0;
  if (zLow >= 0) {
    return Math.max(0, normalUpperTail(zLow) - normalUpperTail(zHigh));
  }
  if (zHigh <= 0) {
    return Math.max(0, normalUpperTail(-zHigh) - normalUpperTail(-zLow));
  }
  return Math.max(0, 0.5 * (erfCore(-zLow * INV_SQRT_2) + erfCore(zHigh * INV_SQRT_2)));
}

function binomialOverflowProb(trials: number, capacity: number, theta: number, table: BinomialTable | null): number {
  if (trials <= capacity) return 0;
  if (theta >= 1 || !table) return 1;
  return table.upperTail[table.offsets[trials] + capacity + 1];
}

function decisionCacheKey(context: ScenarioContext, price: number, quota: number): string {
  const scaled = Math.round(price * context.priceScale);
  const priceToken = Math.abs(price * context.priceScale - scaled) <= 1e-6 ? `s${scaled}` : price.toPrecision(17);
  return `${priceToken}:${quota}`;
}

/**
 * Hitung peluang risiko kelebihan kapasitas eksak berdasarkan distribusi model:
 * riskExact = sum_{s=0..Q} w(s) * P(Binomial(s, theta) > K).
 */
export function verifyRisk(context: ScenarioContext, decision: ScenarioDecision): VerifiedRiskResult {
  const errors = validateScenario(context.input, decision);
  if (errors.length > 0) {
    throw new RangeError(`Invalid decision (${errors[0].code} on ${errors[0].field}): ${errors[0].message}`);
  }

  const key = decisionCacheKey(context, decision.price, decision.quota);
  const cached = context.riskCache.get(key);
  if (cached) return cached;

  const { input, baseTable, stressTable } = context;
  const K = input.capacity;
  const Q = decision.quota;
  const limit = input.maxOverflowProbability;
  const hasStress = input.stressShowUpRate !== undefined;

  if (Q <= K) {
    const zeroResult: VerifiedRiskResult = {
      price: decision.price,
      quota: Q,
      baseExactRisk: 0,
      stressExactRisk: hasStress ? 0 : null,
      baseExactFeasible: 0 <= limit,
      stressExactFeasible: hasStress ? 0 <= limit : null,
    };
    context.riskCache.set(key, zeroResult);
    return zeroResult;
  }

  const mu = input.demandIntercept - input.priceSensitivity * decision.price;
  const sigma = input.demandStdDev;
  let baseExactRisk = 0;
  let stressExactRisk = 0;

  if (sigma === 0) {
    const trials = Math.min(Q, Math.max(0, Math.floor(mu)));
    baseExactRisk = binomialOverflowProb(trials, K, input.showUpRate, baseTable);
    if (hasStress) {
      stressExactRisk = binomialOverflowProb(trials, K, input.stressShowUpRate!, stressTable);
    }
  } else {
    // Hanya s >= K + 1 yang memiliki P(Binomial(s, theta) > K) > 0
    for (let s = K + 1; s <= Q; s += 1) {
      const zLow = (s - mu) / sigma;
      const weight = s < Q ? normalIntervalProb(zLow, (s + 1 - mu) / sigma) : normalUpperTail(zLow);
      if (weight <= 0) continue;
      baseExactRisk += weight * binomialOverflowProb(s, K, input.showUpRate, baseTable);
      if (hasStress) {
        stressExactRisk += weight * binomialOverflowProb(s, K, input.stressShowUpRate!, stressTable);
      }
    }
  }

  const clampedBase = Math.min(1, Math.max(0, baseExactRisk));
  const clampedStress = hasStress ? Math.min(1, Math.max(0, stressExactRisk)) : null;

  const res: VerifiedRiskResult = {
    price: decision.price,
    quota: Q,
    baseExactRisk: clampedBase,
    stressExactRisk: clampedStress,
    baseExactFeasible: clampedBase <= limit,
    stressExactFeasible: clampedStress !== null ? clampedStress <= limit : null,
  };
  context.riskCache.set(key, res);
  return res;
}

/** Satu aturan kelayakan terpadu untuk kartu ringkasan, arsiran grafik, tabel, dan Snap to Optimal. */
export function isDecisionFeasible(
  evaluation: ScenarioEvaluation,
  mode: RiskMode,
  layer: FeasibilityLayer = 'verified',
): boolean {
  if (layer === 'empirical') {
    return mode === 'stress' && evaluation.stressFeasible !== null
      ? evaluation.baseFeasible && evaluation.stressFeasible
      : evaluation.baseFeasible;
  }
  if (layer === 'exact') {
    return mode === 'stress' && evaluation.stressExactFeasible !== null
      ? evaluation.baseExactFeasible && evaluation.stressExactFeasible
      : evaluation.baseExactFeasible;
  }
  return mode === 'stress' && evaluation.verifiedStressFeasible !== null
    ? evaluation.verifiedStressFeasible
    : evaluation.verifiedBaseFeasible;
}

/** Evaluasi satu pasangan keputusan (price, quota) menggunakan CRN + Welford + verifikasi risiko eksak. */
export function evaluateScenario(context: ScenarioContext, decision: ScenarioDecision): ScenarioEvaluation {
  const errors = validateScenario(context.input, decision);
  if (errors.length > 0) {
    throw new RangeError(`Invalid decision (${errors[0].code} on ${errors[0].field}): ${errors[0].message}`);
  }

  const key = decisionCacheKey(context, decision.price, decision.quota);
  const hit = context.evalCache.get(key);
  if (hit) return hit;

  const { input, samples, baseTable, stressTable } = context;
  const p = decision.price;
  const Q = decision.quota;
  const K = input.capacity;
  const mu = input.demandIntercept - input.priceSensitivity * p;
  const sigma = input.demandStdDev;
  const thetaBase = input.showUpRate;
  const hasStress = input.stressShowUpRate !== undefined;
  const thetaStress = hasStress ? input.stressShowUpRate! : thetaBase;
  const c = input.variableCost;
  const F = input.fixedCost;
  const b = input.overflowCost;
  const halfGamma = 0.5 * input.quadraticPenalty;
  const convention = input.salesConvention;
  const useContinuousSales = convention === 'pdf-continuous';
  const M = samples.count;
  const zArr = samples.z;
  const uArr = samples.u;

  const verified = verifyRisk(context, decision);

  if (Q === 0) {
    const profitZero = -F;
    const zeroEval: ScenarioEvaluation = {
      price: p,
      quota: 0,
      salesConvention: convention,
      expectedSales: 0,
      expectedAttendanceTrials: 0,
      expectedAttendance: 0,
      expectedProfit: profitZero,
      profitVariance: 0,
      profitStdDev: 0,
      expectedOccupied: 0,
      expectedOverflow: 0,
      baseIncidents: 0,
      baseRisk: 0,
      stressIncidents: hasStress ? 0 : null,
      stressRisk: hasStress ? 0 : null,
      baseFeasible: 0 <= input.maxOverflowProbability,
      stressFeasible: hasStress ? 0 <= input.maxOverflowProbability : null,
      baseExactRisk: verified.baseExactRisk,
      stressExactRisk: verified.stressExactRisk,
      baseExactFeasible: verified.baseExactFeasible,
      stressExactFeasible: verified.stressExactFeasible,
      verifiedBaseFeasible: 0 <= input.maxOverflowProbability && verified.baseExactFeasible,
      verifiedStressFeasible:
        hasStress && verified.stressExactFeasible !== null
          ? 0 <= input.maxOverflowProbability && verified.baseExactFeasible && verified.stressExactFeasible
          : null,
      scoreJ: profitZero,
    };
    context.evalCache.set(key, zeroEval);
    return zeroEval;
  }

  let meanProfit = 0;
  let m2Profit = 0;
  let sumSales = 0;
  let sumTrials = 0;
  let sumAttend = 0;
  let sumOccupied = 0;
  let sumOverflow = 0;
  let baseIncidents = 0;
  let stressIncidents = 0;

  for (let i = 0; i < M; i += 1) {
    const rawDemand = sigma === 0 ? mu : mu + sigma * zArr[i];
    const demand = rawDemand > 0 ? rawDemand : 0;
    const sales = demand < Q ? demand : Q;
    const attendanceTrials = Math.floor(sales);
    const ui = uArr[i];

    const attended =
      attendanceTrials < 1
        ? 0
        : thetaBase >= 1
          ? attendanceTrials
          : inverseBinomialCDF(ui, attendanceTrials, thetaBase, baseTable);

    const overflow = attended > K ? attended - K : 0;
    const occupied = attended < K ? attended : K;
    if (overflow > 0) baseIncidents += 1;

    if (hasStress && attendanceTrials > K) {
      if (thetaStress === thetaBase) {
        if (overflow > 0) stressIncidents += 1;
      } else {
        const stressAttended =
          thetaStress >= 1
            ? attendanceTrials
            : inverseBinomialCDF(ui, attendanceTrials, thetaStress, stressTable);
        if (stressAttended > K) stressIncidents += 1;
      }
    }

    const billableSales = useContinuousSales ? sales : attendanceTrials;
    const revenue = p * billableSales;
    const profit = revenue - c * attended - F - b * overflow - halfGamma * overflow * overflow;

    const delta = profit - meanProfit;
    meanProfit += delta / (i + 1);
    m2Profit += delta * (profit - meanProfit);

    sumSales += billableSales;
    sumTrials += attendanceTrials;
    sumAttend += attended;
    sumOccupied += occupied;
    sumOverflow += overflow;
  }

  const profitVariance = M > 1 ? Math.max(0, m2Profit / (M - 1)) : 0;
  const profitStdDev = Math.sqrt(profitVariance);
  const baseRisk = baseIncidents / M;
  const stressRisk = hasStress ? stressIncidents / M : null;
  const limit = input.maxOverflowProbability;
  const baseFeasible = baseRisk <= limit;
  const stressFeasible = stressRisk !== null ? stressRisk <= limit : null;
  const verifiedBaseFeasible = baseFeasible && verified.baseExactFeasible;
  const verifiedStressFeasible =
    stressFeasible !== null && verified.stressExactFeasible !== null
      ? verifiedBaseFeasible && stressFeasible && verified.stressExactFeasible
      : null;
  const scoreJ = meanProfit - input.riskAversion * profitVariance;

  const evaluation: ScenarioEvaluation = {
    price: p,
    quota: Q,
    salesConvention: convention,
    expectedSales: sumSales / M,
    expectedAttendanceTrials: sumTrials / M,
    expectedAttendance: sumAttend / M,
    expectedProfit: meanProfit,
    profitVariance,
    profitStdDev,
    expectedOccupied: sumOccupied / M,
    expectedOverflow: sumOverflow / M,
    baseIncidents,
    baseRisk,
    stressIncidents: hasStress ? stressIncidents : null,
    stressRisk,
    baseFeasible,
    stressFeasible,
    baseExactRisk: verified.baseExactRisk,
    stressExactRisk: verified.stressExactRisk,
    baseExactFeasible: verified.baseExactFeasible,
    stressExactFeasible: verified.stressExactFeasible,
    verifiedBaseFeasible,
    verifiedStressFeasible,
    scoreJ,
  };

  context.evalCache.set(key, evaluation);
  return evaluation;
}

/** Pilih maksimal `maxPoints` harga terurut termasuk kedua batas kisi dan `activePrice` bila valid. */
export function selectCurvePrices(
  context: ScenarioContext,
  activePrice?: number,
  maxPoints = MAX_CURVE_POINTS,
): number[] {
  const cap = Math.max(2, Math.floor(maxPoints));
  const grid = context.prices;
  const total = grid.length;
  const chosen: number[] = [];

  if (total <= cap) {
    for (let i = 0; i < total; i += 1) chosen.push(grid[i]);
  } else {
    let lastIdx = -1;
    for (let i = 0; i < cap; i += 1) {
      const idx = Math.round((i * (total - 1)) / (cap - 1));
      if (idx !== lastIdx) {
        chosen.push(grid[idx]);
        lastIdx = idx;
      }
    }
  }

  if (
    activePrice !== undefined &&
    Number.isFinite(activePrice) &&
    activePrice >= context.input.minPrice - ALIGN_EPS &&
    activePrice <= context.input.maxPrice + ALIGN_EPS
  ) {
    const offset = (activePrice - context.input.minPrice) / context.input.priceStep;
    if (Math.abs(offset - Math.round(offset)) <= ALIGN_EPS) {
      const idx = Math.max(0, Math.min(total - 1, Math.round(offset)));
      const exactPrice = grid[idx];
      const exists = chosen.some((p) => Math.abs(p - exactPrice) <= 1e-9);
      if (!exists) {
        if (chosen.length < cap) {
          chosen.push(exactPrice);
          chosen.sort((a, b) => a - b);
        } else {
          // Ganti titik interior terdekat agar batas bawah & atas tetap terjaga
          let bestPos = 1;
          let bestDist = Infinity;
          for (let i = 1; i < chosen.length - 1; i += 1) {
            const dist = Math.abs(chosen[i] - exactPrice);
            if (dist < bestDist) {
              bestDist = dist;
              bestPos = i;
            }
          }
          chosen[bestPos] = exactPrice;
          chosen.sort((a, b) => a - b);
        }
      }
    }
  }

  return chosen;
}

/** Iterator evaluasi kurva harga bertahap (~6 ms per frame) untuk menjaga kelancaran slider kuota. */
export function createPriceCurveJob(
  context: ScenarioContext,
  quota: number,
  activePrice?: number,
  maxPoints = MAX_CURVE_POINTS,
): PriceCurveJob {
  const prices = selectCurvePrices(context, activePrice, maxPoints);
  const out: ScenarioEvaluation[] = new Array(prices.length);
  let cursor = 0;
  let finished = false;

  const job: PriceCurveJob = {
    get done() {
      return finished;
    },
    get points() {
      return finished ? out : null;
    },
    step(budgetMs = 6, nowFn = () => performance.now()) {
      if (finished) return { done: true, points: out };
      const deadline = Number.isFinite(budgetMs) ? nowFn() + Math.max(0.5, budgetMs) : Infinity;
      while (cursor < prices.length) {
        out[cursor] = evaluateScenario(context, { price: prices[cursor], quota });
        cursor += 1;
        if (cursor < prices.length && nowFn() >= deadline) {
          return { done: false, points: null };
        }
      }
      finished = true;
      return { done: true, points: out };
    },
  };
  return job;
}

/** Bangun kurva metrik terurut menurut harga pada kuota tertentu (maks. 141 titik). */
export function buildPriceCurve(
  context: ScenarioContext,
  quota: number,
  activePrice?: number,
  maxPoints = MAX_CURVE_POINTS,
): ScenarioEvaluation[] {
  const job = createPriceCurveJob(context, quota, activePrice, maxPoints);
  while (!job.done) job.step(Infinity);
  return job.points!;
}

// ---- Solver dua tahap (25×25 kasar + lingkungan lokal 3×3) dengan filter risiko dua lapis ----

function coarseAxisIndices(length: number, slots = 25): number[] {
  if (length <= 0) return [];
  if (length <= slots) {
    const all: number[] = new Array(length);
    for (let i = 0; i < length; i += 1) all[i] = i;
    return all;
  }
  const indices: number[] = [];
  let prev = -1;
  for (let i = 0; i < slots; i += 1) {
    const idx = Math.round((i * (length - 1)) / (slots - 1));
    if (idx !== prev) {
      indices.push(idx);
      prev = idx;
    }
  }
  return indices;
}

function initialLocalStep(coarseIndices: readonly number[]): number {
  if (coarseIndices.length <= 1) return 1;
  let maxGap = 1;
  for (let i = 1; i < coarseIndices.length; i += 1) {
    const gap = coarseIndices[i] - coarseIndices[i - 1];
    if (gap > maxGap) maxGap = gap;
  }
  return Math.max(1, Math.ceil(maxGap / 2));
}

function shrinkStep(step: number): number {
  if (step <= 2) return 1;
  return Math.ceil(step / 2);
}

interface IndexedCandidate {
  readonly pIdx: number;
  readonly quota: number;
  readonly evaluation: ScenarioEvaluation;
}

/**
 * Pemilihan kandidat layak terbaik secara non-akumulatif:
 * 1) Saring dengan kelayakan terverifikasi (empiris <= batas DAN eksak <= batas).
 * 2) Cari maxScore global sejati dari seluruh kandidat layak yang telah dinilai.
 * 3) Dalam pita `maxScore - c.scoreJ <= 1e-9`, pilih kuota terendah lalu harga terendah.
 */
function pickBestCandidate(candidates: readonly IndexedCandidate[], mode: RiskMode): IndexedCandidate | null {
  let maxScore = -Infinity;
  const feasible: IndexedCandidate[] = [];
  for (const c of candidates) {
    if (isDecisionFeasible(c.evaluation, mode, 'verified')) {
      feasible.push(c);
      if (c.evaluation.scoreJ > maxScore) {
        maxScore = c.evaluation.scoreJ;
      }
    }
  }
  if (feasible.length === 0) return null;

  let winner: IndexedCandidate | null = null;
  for (const c of feasible) {
    if (maxScore - c.evaluation.scoreJ <= SCORE_TIE_TOLERANCE) {
      if (
        !winner ||
        c.quota < winner.quota ||
        (c.quota === winner.quota && c.pIdx < winner.pIdx)
      ) {
        winner = c;
      }
    }
  }
  return winner;
}

interface DomainSearchMachine {
  readonly quotaMax: number;
  readonly coarsePairs: readonly [number, number][];
  coarseCursor: number;
  stepP: number;
  stepQ: number;
  center: IndexedCandidate | null;
  pendingLocal: [number, number][];
  localCursor: number;
  readonly visited: Set<number>;
  readonly settledCenters: Set<string>;
  readonly evaluated: IndexedCandidate[];
  done: boolean;
}

function createDomainMachine(priceCount: number, quotaMax: number, quotaStride: number): DomainSearchMachine {
  const coarseP = coarseAxisIndices(priceCount, 25);
  const coarseQ = coarseAxisIndices(quotaMax + 1, 25);
  // Pastikan Q = 0 dan Q = quotaMax selalu disertakan
  if (coarseQ.length > 0 && coarseQ[0] !== 0) coarseQ.unshift(0);
  if (coarseQ.length > 0 && coarseQ[coarseQ.length - 1] !== quotaMax) coarseQ.push(quotaMax);

  const pairs: [number, number][] = [];
  for (const q of coarseQ) {
    for (const pIdx of coarseP) {
      pairs.push([pIdx, q]);
    }
  }

  return {
    quotaMax,
    coarsePairs: pairs,
    coarseCursor: 0,
    stepP: initialLocalStep(coarseP),
    stepQ: initialLocalStep(coarseQ),
    center: null,
    pendingLocal: [],
    localCursor: 0,
    visited: new Set<number>(),
    settledCenters: new Set<string>(),
    evaluated: [],
    done: pairs.length === 0 || quotaStride <= 0,
  };
}

function enqueueNeighborhood(machine: DomainSearchMachine, priceCount: number, quotaStride: number): void {
  machine.pendingLocal = [];
  machine.localCursor = 0;
  const center = machine.center;
  if (!center) return;

  for (let dq = -1; dq <= 1; dq += 1) {
    const nq = Math.max(0, Math.min(machine.quotaMax, center.quota + dq * machine.stepQ));
    for (let dp = -1; dp <= 1; dp += 1) {
      const np = Math.max(0, Math.min(priceCount - 1, center.pIdx + dp * machine.stepP));
      const id = np * quotaStride + nq;
      if (!machine.visited.has(id)) {
        machine.pendingLocal.push([np, nq]);
      }
    }
  }
}

/**
 * Buat iterator pekerjaan solver dua tahap yang membagi evaluasi dalam potongan `~6 ms` per langkah.
 */
export function createOptimizationJob(context: ScenarioContext, mode: RiskMode = 'base'): OptimizationJob {
  const priceCount = context.prices.length;
  const maxQuota = context.maxQuota;
  const quotaStride = maxQuota + 1;
  const baselineQuotaMax = Math.min(context.input.capacity, maxQuota);

  const fullMachine = createDomainMachine(priceCount, maxQuota, quotaStride);
  const baseMachine = createDomainMachine(priceCount, baselineQuotaMax, quotaStride);
  const globalById = new Map<number, IndexedCandidate>();

  let finished = false;
  let finalResult: OptimizationResult | null = null;

  const evalPair = (machine: DomainSearchMachine, pIdx: number, quota: number): void => {
    const id = pIdx * quotaStride + quota;
    if (machine.visited.has(id)) return;
    machine.visited.add(id);

    let candidate = globalById.get(id);
    if (!candidate) {
      const evaluation = evaluateScenario(context, { price: context.prices[pIdx], quota });
      candidate = { pIdx, quota, evaluation };
      globalById.set(id, candidate);
    }
    machine.evaluated.push(candidate);
  };

  const advanceMachineOneUnit = (machine: DomainSearchMachine): void => {
    if (machine.done) return;

    // Tahap 1: kisi kasar 25×25
    if (machine.coarseCursor < machine.coarsePairs.length) {
      const [pIdx, q] = machine.coarsePairs[machine.coarseCursor];
      machine.coarseCursor += 1;
      evalPair(machine, pIdx, q);
      if (machine.coarseCursor === machine.coarsePairs.length) {
        machine.center = pickBestCandidate(machine.evaluated, mode);
        if (!machine.center) {
          machine.done = true;
          return;
        }
        enqueueNeighborhood(machine, priceCount, quotaStride);
      }
      return;
    }

    // Tahap 2: lingkungan lokal 3×3
    while (machine.localCursor < machine.pendingLocal.length) {
      const [np, nq] = machine.pendingLocal[machine.localCursor];
      machine.localCursor += 1;
      const id = np * quotaStride + nq;
      if (!machine.visited.has(id)) {
        evalPair(machine, np, nq);
        return;
      }
    }

    // Semua titik lingkungan saat ini selesai dinilai: periksa perbaikan pusat
    const prevCenter = machine.center;
    const nextBest = pickBestCandidate(machine.evaluated, mode);
    if (!nextBest) {
      machine.done = true;
      return;
    }

    const stateKey = `${nextBest.pIdx}:${nextBest.quota}:${machine.stepP}:${machine.stepQ}`;
    const moved = !prevCenter || nextBest.pIdx !== prevCenter.pIdx || nextBest.quota !== prevCenter.quota;

    if (moved && !machine.settledCenters.has(stateKey)) {
      machine.settledCenters.add(stateKey);
      machine.center = nextBest;
      enqueueNeighborhood(machine, priceCount, quotaStride);
      return;
    }

    machine.center = nextBest;
    if (machine.stepP === 1 && machine.stepQ === 1) {
      machine.done = true;
      return;
    }

    machine.stepP = shrinkStep(machine.stepP);
    machine.stepQ = shrinkStep(machine.stepQ);
    enqueueNeighborhood(machine, priceCount, quotaStride);
  };

  const finalize = (): OptimizationResult => {
    const allCandidates = [...globalById.values()];
    const withoutWinner =
      pickBestCandidate(baseMachine.evaluated, mode) ??
      ({ pIdx: 0, quota: 0, evaluation: evaluateScenario(context, { price: context.prices[0], quota: 0 }) } satisfies IndexedCandidate);
    const overallWinner = pickBestCandidate(allCandidates, mode) ?? withoutWinner;

    let empiricalFeasibleCount = 0;
    let feasibleCount = 0;
    let rejectedByExactCount = 0;
    for (const c of allCandidates) {
      const empOk = isDecisionFeasible(c.evaluation, mode, 'empirical');
      const verOk = isDecisionFeasible(c.evaluation, mode, 'verified');
      if (empOk) {
        empiricalFeasibleCount += 1;
        if (!verOk) rejectedByExactCount += 1;
      }
      if (verOk) feasibleCount += 1;
    }

    const bestEval = overallWinner.evaluation;
    const status: OptimizationStatus = bestEval.expectedProfit < 0 ? 'negative-profit' : 'optimal-found';

    return {
      best: bestEval,
      withoutOverbooking: withoutWinner.evaluation,
      mode,
      salesConvention: context.input.salesConvention,
      evaluatedCount: allCandidates.length,
      fullSearchEvaluatedCount: fullMachine.visited.size,
      baselineEvaluatedCount: baseMachine.visited.size,
      empiricalFeasibleCount,
      feasibleCount,
      rejectedByExactCount,
      seed: context.samples.seed,
      count: context.samples.count,
      sampleCount: context.samples.count,
      status,
    };
  };

  const job: OptimizationJob = {
    get done() {
      return finished;
    },
    get result() {
      return finalResult;
    },
    step(budgetMs = 6, nowFn = () => performance.now()) {
      if (finished) return { done: true, result: finalResult };
      const deadline = Number.isFinite(budgetMs) ? nowFn() + Math.max(0.5, budgetMs) : Infinity;

      while (!fullMachine.done || !baseMachine.done) {
        if (!fullMachine.done) advanceMachineOneUnit(fullMachine);
        else advanceMachineOneUnit(baseMachine);

        if ((!fullMachine.done || !baseMachine.done) && nowFn() >= deadline) {
          return { done: false, result: null };
        }
      }

      finalResult = finalize();
      finished = true;
      return { done: true, result: finalResult };
    },
  };

  return job;
}

/** Jalankan solver dua tahap secara penuh dan kembalikan kandidat terbaik beserta pembanding tanpa overbooking. */
export function optimizeScenario(context: ScenarioContext, mode: RiskMode = 'base'): OptimizationResult {
  const job = createOptimizationJob(context, mode);
  while (!job.done) job.step(Infinity);
  return job.result!;
}

// ---- Pembangun ringkasan "Decision insight" dinamis dari data mentah ----

function formatSignedNumber(value: number, decimals = 2): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return value < 0 ? `-${abs}` : abs;
}

function formatRiskForComparison(
  probA: number,
  feasibleA: boolean,
  incidentsA: number | null,
  probB: number,
  feasibleB: boolean,
  incidentsB: number | null,
  sampleCount: number,
): [string, string] {
  const pctA2 = (probA * 100).toFixed(2);
  const pctB2 = (probB * 100).toFixed(2);
  // Bila dua peluang tampak sama setelah pembulatan 2 desimal namun statusnya berbeda, tambah desimal & insiden
  const expand = pctA2 === pctB2 && feasibleA !== feasibleB;
  const digits = expand ? 3 : 2;
  const fmt = (p: number, inc: number | null) => {
    const base = `${(p * 100).toFixed(digits)}%`;
    return expand && inc !== null ? `${base} (${inc.toLocaleString('en-US')}/${sampleCount.toLocaleString('en-US')})` : base;
  };
  return [fmt(probA, incidentsA), fmt(probB, incidentsB)];
}

/**
 * Rangkum perubahan kuota, harga, profit, dan risiko antara dua kebijakan eksplisit secara dinamis
 * tanpa menanam angka tetap.
 */
export function buildDecisionInsight(
  fromPolicy: ScenarioEvaluation,
  toPolicy: ScenarioEvaluation,
  fromLabel: string,
  toLabel: string,
  mode: RiskMode,
  sampleCount: number,
): string {
  if (Math.abs(fromPolicy.price - toPolicy.price) <= 1e-9 && fromPolicy.quota === toPolicy.quota) {
    return `${fromLabel} matches ${toLabel} at price ${fromPolicy.price} and quota ${fromPolicy.quota}.`;
  }

  const dq = toPolicy.quota - fromPolicy.quota;
  const dp = toPolicy.price - fromPolicy.price;
  const dProfit = toPolicy.expectedProfit - fromPolicy.expectedProfit;

  const actionParts: string[] = [];
  if (dq !== 0) {
    const absQ = Math.abs(dq);
    const word = dq < 0 ? 'Reducing' : 'Raising';
    actionParts.push(`${word} quota by ${absQ} ${absQ === 1 ? 'ticket' : 'tickets'} (${fromPolicy.quota} to ${toPolicy.quota})`);
  }
  if (Math.abs(dp) > 1e-9) {
    const absP = formatSignedNumber(Math.abs(dp), Number.isInteger(dp) ? 0 : 2);
    const word = dp < 0 ? 'lowering' : 'raising';
    const prefix = actionParts.length === 0 ? (dp < 0 ? 'Lowering' : 'Raising') : word;
    actionParts.push(`${prefix} price by ${absP} (${fromPolicy.price} to ${toPolicy.price})`);
  }

  const useStress = mode === 'stress' && fromPolicy.stressExactRisk !== null && toPolicy.stressExactRisk !== null;
  const riskName = useStress ? 'verified stress risk' : 'verified base risk';
  const rFrom = useStress ? fromPolicy.stressExactRisk! : fromPolicy.baseExactRisk;
  const rTo = useStress ? toPolicy.stressExactRisk! : toPolicy.baseExactRisk;
  const fFrom = isDecisionFeasible(fromPolicy, mode, 'verified');
  const fTo = isDecisionFeasible(toPolicy, mode, 'verified');
  const incFrom = useStress ? fromPolicy.stressIncidents : fromPolicy.baseIncidents;
  const incTo = useStress ? toPolicy.stressIncidents : toPolicy.baseIncidents;
  const [riskFromText, riskToText] = formatRiskForComparison(rFrom, fFrom, incFrom, rTo, fTo, incTo, sampleCount);

  const riskVerb = Math.abs(rTo - rFrom) <= 1e-6 ? 'keeps' : rTo < rFrom ? 'lowers' : 'changes';
  const riskClause =
    riskVerb === 'keeps'
      ? `keeps ${riskName} at ${riskToText}`
      : `${riskVerb} ${riskName} from ${riskFromText} to ${riskToText}`;

  const profitClause =
    Math.abs(dProfit) < 0.005
      ? 'Expected profit stays unchanged.'
      : dProfit > 0
        ? `Expected profit rises by ${formatSignedNumber(dProfit, 2)} units.`
        : `Expected profit falls by ${formatSignedNumber(Math.abs(dProfit), 2)} units.`;

  return `From ${fromLabel} to ${toLabel}: ${actionParts.join(' and ')} ${riskClause}. ${profitClause}`;
}
