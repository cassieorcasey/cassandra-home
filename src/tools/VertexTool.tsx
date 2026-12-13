import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  buildDecisionInsight,
  createOptimizationJob,
  createPriceCurveJob,
  createSamples,
  DEFAULT_SAMPLE_COUNT,
  DEFAULT_SCENARIO,
  evaluateScenario,
  isDecisionFeasible,
  maxAllowedQuota,
  prepareScenario,
  PRESET_DECISION,
  PRNG_ALGORITHM,
  validateScenario,
  VERTEX_ENGINE_VERSION,
  type BinomialTableCache,
  type OptimizationResult,
  type RiskMode,
  type ScenarioContext,
  type ScenarioDecision,
  type ScenarioEvaluation,
} from './vertex';

interface SessionBundle {
  readonly seed: number;
  readonly context: ScenarioContext;
  readonly initialEval: ScenarioEvaluation;
}

function createInitialSession(): SessionBundle {
  // Seed unik per pembukaan jendela; dipertahankan selama jendela terpasang dan saat Reset preset
  const randomSeed =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? crypto.getRandomValues(new Uint32Array(1))[0] || 20261213
      : ((Date.now() >>> 0) ^ 0x5f3759df) >>> 0;
  const tableCache: BinomialTableCache = new Map();
  const samples = createSamples(randomSeed, DEFAULT_SAMPLE_COUNT);
  const context = prepareScenario(DEFAULT_SCENARIO, samples, tableCache);
  const initialEval = evaluateScenario(context, PRESET_DECISION);
  return { seed: samples.seed, context, initialEval };
}

function fmtMoney(n: number, digits = 2): string {
  const abs = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return n < 0 ? `−${abs}` : abs;
}

function fmtSignedDelta(n: number, digits = 2): string {
  if (Math.abs(n) < 0.005) return '0.00';
  const abs = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return n > 0 ? `+${abs}` : `−${abs}`;
}

function fmtPercent(prob: number, digits = 2): string {
  return `${(prob * 100).toFixed(digits)}%`;
}

function quotaRelationText(quota: number, capacity: number): string {
  if (quota === 0) return `No ticket sales · capacity ${capacity}`;
  const diff = quota - capacity;
  if (diff === 0) return `At capacity (${capacity} seats)`;
  if (diff > 0) return `${diff} ${diff === 1 ? 'ticket' : 'tickets'} above capacity (${capacity})`;
  const under = Math.abs(diff);
  return `${under} ${under === 1 ? 'ticket' : 'tickets'} below capacity (${capacity})`;
}

interface RiskInterval {
  readonly x0: number;
  readonly x1: number;
}

/** Bentuk interval harga kontinu yang melampaui ambang risiko pada titik kurva terurut. */
function computeInfeasibleIntervals(
  curve: readonly ScenarioEvaluation[],
  mode: RiskMode,
  minPrice: number,
  maxPrice: number,
): RiskInterval[] {
  if (curve.length === 0) return [];
  if (curve.length === 1) {
    return isDecisionFeasible(curve[0], mode, 'verified') ? [] : [{ x0: minPrice, x1: maxPrice }];
  }

  const out: RiskInterval[] = [];
  let openStart: number | null = null;

  for (let i = 0; i < curve.length; i += 1) {
    const infeasible = !isDecisionFeasible(curve[i], mode, 'verified');
    const leftBound = i === 0 ? curve[0].price : 0.5 * (curve[i - 1].price + curve[i].price);
    const rightBound = i === curve.length - 1 ? curve[i].price : 0.5 * (curve[i].price + curve[i + 1].price);

    if (infeasible) {
      if (openStart === null) openStart = leftBound;
      if (i === curve.length - 1 && openStart !== null) {
        out.push({ x0: openStart, x1: rightBound });
      }
    } else if (openStart !== null) {
      out.push({ x0: openStart, x1: leftBound });
      openStart = null;
    }
  }

  return out;
}

const CHART_W = 560;
const CHART_H = 264;
const PAD = { top: 18, right: 18, bottom: 34, left: 60 } as const;
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

/**
 * Simulator harga dan risiko overbooking kuadratik Vertex di desktop /tools/.
 * Seluruh salinan internal berbahasa Inggris (`lang="en"`); fokus awal di `.vertex-price`.
 */
export function VertexTool() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const hatchId = `vx-hatch-${uid}`;
  const clipId = `vx-clip-${uid}`;

  const [session] = useState<SessionBundle>(createInitialSession);
  const { context } = session;
  const { input } = context;
  const maxQuota = useMemo(
    () => maxAllowedQuota(input.capacity, input.maxOverbookingRate),
    [input.capacity, input.maxOverbookingRate],
  );

  // State formulir dipisah dari keputusan numerik valid terakhir
  const [priceText, setPriceText] = useState<string>(() => String(PRESET_DECISION.price));
  const [quotaText, setQuotaText] = useState<string>(() => String(PRESET_DECISION.quota));
  const [validDecision, setValidDecision] = useState<ScenarioDecision>(() => ({ ...PRESET_DECISION }));
  const [activeEval, setActiveEval] = useState<ScenarioEvaluation>(() => session.initialEval);
  const [curveQuota, setCurveQuota] = useState<number>(() => PRESET_DECISION.quota);

  const [enforceStress, setEnforceStress] = useState(false);
  const riskMode: RiskMode = enforceStress ? 'stress' : 'base';

  const [curveState, setCurveState] = useState<{
    quota: number;
    points: ScenarioEvaluation[];
    ready: boolean;
  }>(() => ({ quota: PRESET_DECISION.quota, points: [session.initialEval], ready: false }));

  const [optState, setOptState] = useState<{
    mode: RiskMode;
    result: OptimizationResult | null;
    ready: boolean;
  }>({ mode: 'base', result: null, ready: false });

  const [undoDecision, setUndoDecision] = useState<ScenarioDecision | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [tooltipPinned, setTooltipPinned] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const priceInputRef = useRef<HTMLInputElement>(null);
  const quotaRafRef = useRef<number>(0);
  const pendingQuotaDecisionRef = useRef<ScenarioDecision | null>(null);
  const scenarioRevRef = useRef(0);
  const curveRevRef = useRef(0);

  // Fokus awal menuju input harga `.vertex-price`
  useEffect(() => {
    priceInputRef.current?.focus({ preventScroll: true });
  }, []);

  // Bersihkan rAF slider kuota saat jendela ditutup
  useEffect(() => {
    return () => {
      if (quotaRafRef.current) {
        cancelAnimationFrame(quotaRafRef.current);
        quotaRafRef.current = 0;
      }
    };
  }, []);

  // Esc berlapis: tutup tooltip grafik atau panel accordion internal lebih dulu sebelum menutup jendela
  useEffect(() => {
    const onKeyCapture = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const root = rootRef.current;
      if (!root || root.closest('[inert]')) return;
      const winEl = root.closest('.tool-window');
      if (winEl && document.activeElement && !winEl.contains(document.activeElement)) return;

      if (tooltipPinned) {
        e.preventDefault();
        setTooltipPinned(false);
        return;
      }
      if (detailsOpen || assumptionsOpen) {
        e.preventDefault();
        setDetailsOpen(false);
        setAssumptionsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyCapture, true);
    return () => window.removeEventListener('keydown', onKeyCapture, true);
  }, [tooltipPinned, detailsOpen, assumptionsOpen]);

  // Penjadwalan kurva harga bertahap (~6 ms per frame) dengan curveRevision
  useEffect(() => {
    const rev = ++curveRevRef.current;
    let cancelled = false;
    let rafId = 0;
    const job = createPriceCurveJob(context, curveQuota, validDecision.price);

    const tick = () => {
      if (cancelled || rev !== curveRevRef.current) return;
      const step = job.step(6);
      if (cancelled || rev !== curveRevRef.current) return;
      if (step.done && step.points) {
        setCurveState({ quota: curveQuota, points: step.points, ready: true });
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
    // validDecision.price sengaja tidak me-reset kurva saat Q tetap pada kisi standar 141 titik
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [context, curveQuota]);

  // Penjadwalan solver dua tahap (~6 ms per frame) dengan scenarioRevision (aman untuk StrictMode)
  useEffect(() => {
    const rev = ++scenarioRevRef.current;
    let cancelled = false;
    let rafId = 0;
    const job = createOptimizationJob(context, riskMode);

    const tick = () => {
      if (cancelled || rev !== scenarioRevRef.current) return;
      const step = job.step(6);
      if (cancelled || rev !== scenarioRevRef.current) return;
      if (step.done && step.result) {
        setOptState({ mode: riskMode, result: step.result, ready: true });
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [context, riskMode]);

  // Validasi teks formulir saat ini
  const validation = useMemo(() => {
    const rawPrice = priceText.trim() === '' ? Number.NaN : Number(priceText);
    const rawQuota = quotaText.trim() === '' ? Number.NaN : Number(quotaText);
    const errs = validateScenario(input, { price: rawPrice, quota: rawQuota });
    const priceErr = errs.find((e) => e.field === 'price')?.message ?? null;
    const quotaErr = errs.find((e) => e.field === 'quota')?.message ?? null;
    return {
      rawPrice,
      rawQuota,
      priceError: priceErr,
      quotaError: quotaErr,
      hasError: priceErr !== null || quotaErr !== null,
    };
  }, [input, priceText, quotaText]);

  const commitValidDecision = (next: ScenarioDecision, throttleQuota: boolean) => {
    setValidDecision(next);
    if (next.quota === curveQuota && !quotaRafRef.current) {
      // Harga berubah pada Q tetap: perbarui metrik titik aktif seketika (< 1 ms)
      setActiveEval(evaluateScenario(context, next));
      return;
    }

    if (!throttleQuota) {
      if (quotaRafRef.current) {
        cancelAnimationFrame(quotaRafRef.current);
        quotaRafRef.current = 0;
      }
      pendingQuotaDecisionRef.current = null;
      setActiveEval(evaluateScenario(context, next));
      setCurveQuota(next.quota);
      return;
    }

    // Slider kuota digeser: satukan lewat requestAnimationFrame, prioritaskan metrik aktif lalu kurva baru
    pendingQuotaDecisionRef.current = next;
    if (!quotaRafRef.current) {
      quotaRafRef.current = requestAnimationFrame(() => {
        quotaRafRef.current = 0;
        const latest = pendingQuotaDecisionRef.current;
        pendingQuotaDecisionRef.current = null;
        if (!latest) return;
        setActiveEval(evaluateScenario(context, latest));
        setCurveQuota(latest.quota);
      });
    }
  };

  const handlePriceInputChange = (nextText: string, fromSlider = false) => {
    setPriceText(nextText);
    const parsedPrice = nextText.trim() === '' ? Number.NaN : Number(nextText);
    const parsedQuota = quotaText.trim() === '' ? Number.NaN : Number(quotaText);
    const errs = validateScenario(input, { price: parsedPrice, quota: parsedQuota });
    const priceInvalid = errs.some((e) => e.field === 'price');
    const quotaInvalid = errs.some((e) => e.field === 'quota');
    if (!priceInvalid) {
      const targetQuota = quotaInvalid ? validDecision.quota : parsedQuota;
      commitValidDecision({ price: parsedPrice, quota: targetQuota }, false);
    } else if (fromSlider) {
      setPriceText(String(validDecision.price));
    }
  };

  const handleQuotaInputChange = (nextText: string, fromSlider = false) => {
    setQuotaText(nextText);
    const parsedQuota = nextText.trim() === '' ? Number.NaN : Number(nextText);
    const parsedPrice = priceText.trim() === '' ? Number.NaN : Number(priceText);
    const errs = validateScenario(input, { price: parsedPrice, quota: parsedQuota });
    const quotaInvalid = errs.some((e) => e.field === 'quota');
    const priceInvalid = errs.some((e) => e.field === 'price');
    if (!quotaInvalid) {
      const targetPrice = priceInvalid ? validDecision.price : parsedPrice;
      commitValidDecision({ price: targetPrice, quota: parsedQuota }, fromSlider);
    } else if (fromSlider) {
      setQuotaText(String(validDecision.quota));
    }
  };

  const optAligned = optState.ready && optState.mode === riskMode && optState.result !== null;
  const optResult = optAligned ? optState.result : null;
  const curveAligned = curveState.ready && curveState.quota === curveQuota;
  const isBusy = !optAligned || !curveAligned;

  const matchesOptimal =
    !!optResult &&
    Math.abs(validDecision.price - optResult.best.price) <= 1e-9 &&
    validDecision.quota === optResult.best.quota &&
    !validation.hasError;

  const canSnap = !validation.hasError && optAligned && !matchesOptimal;

  const handleSnapToOptimal = () => {
    if (!optResult || validation.hasError || !optAligned) return;
    const best = optResult.best;
    if (Math.abs(validDecision.price - best.price) > 1e-9 || validDecision.quota !== best.quota) {
      setUndoDecision({ ...validDecision });
    }
    const next = { price: best.price, quota: best.quota };
    setPriceText(String(next.price));
    setQuotaText(String(next.quota));
    commitValidDecision(next, false);
    const bindingRisk =
      riskMode === 'stress' && best.stressExactRisk !== null ? best.stressExactRisk : best.baseExactRisk;
    setAnnouncement(
      `Snapped to optimal policy: price ${next.price}, quota ${next.quota}, expected profit ${fmtMoney(best.expectedProfit)}, verified risk ${fmtPercent(bindingRisk)}.`,
    );
  };

  const handleUndo = () => {
    if (!undoDecision) return;
    if (validateScenario(input, undoDecision).length > 0) {
      setUndoDecision(null);
      return;
    }
    const prev = undoDecision;
    setUndoDecision(null);
    setPriceText(String(prev.price));
    setQuotaText(String(prev.quota));
    commitValidDecision(prev, false);
    setAnnouncement(`Restored previous manual policy: price ${prev.price}, quota ${prev.quota}.`);
  };

  const handleReset = () => {
    setUndoDecision(null);
    setEnforceStress(false);
    setPriceText(String(PRESET_DECISION.price));
    setQuotaText(String(PRESET_DECISION.quota));
    commitValidDecision({ ...PRESET_DECISION }, false);
    setAnnouncement(
      `Reset to preset policy: price ${PRESET_DECISION.price}, quota ${PRESET_DECISION.quota}, base risk mode.`,
    );
  };

  // ---- Derivasi risiko pengikat, selisih estimasi, dan metrik grafik ----
  const currentFeasible = isDecisionFeasible(activeEval, riskMode, 'verified');
  const empiricalFeasible = isDecisionFeasible(activeEval, riskMode, 'empirical');
  const exactFeasible = isDecisionFeasible(activeEval, riskMode, 'exact');
  const riskDisagrees = empiricalFeasible !== exactFeasible;

  const bindingEstRisk =
    riskMode === 'stress' && activeEval.stressRisk !== null ? activeEval.stressRisk : activeEval.baseRisk;
  const bindingExactRisk =
    riskMode === 'stress' && activeEval.stressExactRisk !== null
      ? activeEval.stressExactRisk
      : activeEval.baseExactRisk;
  const bindingIncidents =
    riskMode === 'stress' && activeEval.stressIncidents !== null
      ? activeEval.stressIncidents
      : activeEval.baseIncidents;

  const riskLimitPct = fmtPercent(input.maxOverflowProbability, 1);
  const occupancyPct = ((activeEval.expectedOccupied / input.capacity) * 100).toFixed(1);

  const curvePoints = curveState.points;

  // Skala sumbu X dan Y grafik SVG
  const chartGeom = useMemo(() => {
    const xMin = input.minPrice;
    const xMax = input.maxPrice;
    const xSpan = Math.max(1e-6, xMax - xMin);
    const toX = (p: number) =>
      xMax === xMin ? PAD.left + PLOT_W / 2 : PAD.left + ((p - xMin) / xSpan) * PLOT_W;

    let rawMinY = Math.min(activeEval.scoreJ, activeEval.expectedProfit);
    let rawMaxY = Math.max(activeEval.scoreJ, activeEval.expectedProfit);
    for (const pt of curvePoints) {
      if (pt.scoreJ < rawMinY) rawMinY = pt.scoreJ;
      if (pt.expectedProfit < rawMinY) rawMinY = pt.expectedProfit;
      if (pt.scoreJ > rawMaxY) rawMaxY = pt.scoreJ;
      if (pt.expectedProfit > rawMaxY) rawMaxY = pt.expectedProfit;
    }

    const flat = Math.abs(rawMaxY - rawMinY) < 1;
    const padY = flat ? Math.max(200, Math.abs(rawMaxY) * 0.15) : (rawMaxY - rawMinY) * 0.11;
    const yMin = rawMinY - padY;
    const yMax = rawMaxY + padY;
    const ySpan = Math.max(1, yMax - yMin);
    const toY = (v: number) => PAD.top + ((yMax - v) / ySpan) * PLOT_H;

    const scorePath =
      curvePoints.length > 1
        ? curvePoints
            .map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.price).toFixed(1)} ${toY(pt.scoreJ).toFixed(1)}`)
            .join(' ')
        : '';
    const profitPath =
      curvePoints.length > 1
        ? curvePoints
            .map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.price).toFixed(1)} ${toY(pt.expectedProfit).toFixed(1)}`)
            .join(' ')
        : '';

    const riskBands = computeInfeasibleIntervals(curvePoints, riskMode, xMin, xMax).map((iv) => {
      const left = Math.max(PAD.left, toX(iv.x0));
      const right = Math.min(PAD.left + PLOT_W, toX(iv.x1));
      return { x: left, w: Math.max(2, right - left) };
    });

    const yTicks = [0, 0.5, 1].map((t) => {
      const val = yMax - t * ySpan;
      return { val, y: PAD.top + t * PLOT_H };
    });

    const xTicks =
      xMax === xMin
        ? [{ val: xMin, x: toX(xMin) }]
        : [0, 0.25, 0.5, 0.75, 1].map((t) => {
            const val = Math.round((xMin + t * xSpan) / input.priceStep) * input.priceStep;
            return { val, x: toX(val) };
          });

    const crossesZero = yMin < 0 && yMax > 0;
    const zeroY = crossesZero ? toY(0) : null;

    let curvePeak = curvePoints[0] ?? activeEval;
    for (const pt of curvePoints) {
      if (pt.scoreJ > curvePeak.scoreJ) curvePeak = pt;
    }

    return {
      toX,
      toY,
      scorePath,
      profitPath,
      riskBands,
      yTicks,
      xTicks,
      zeroY,
      curvePeak,
    };
  }, [activeEval, curvePoints, input, riskMode]);

  const pickPriceFromPointer = (clientX: number, svgEl: SVGSVGElement) => {
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * CHART_W;
    const ratio = Math.max(0, Math.min(1, (svgX - PAD.left) / PLOT_W));
    const raw = input.minPrice + ratio * (input.maxPrice - input.minPrice);
    const steps = Math.round((raw - input.minPrice) / input.priceStep);
    const snapped = Math.max(input.minPrice, Math.min(input.maxPrice, input.minPrice + steps * input.priceStep));
    setPriceText(String(snapped));
    setQuotaText(String(validDecision.quota));
    commitValidDecision({ price: snapped, quota: validDecision.quota }, false);
  };

  const bestOnSameQuota = !!optResult && optResult.best.quota === validDecision.quota;

  const decisionInsightText = useMemo(() => {
    if (!optResult) return 'Evaluating candidate grid across price and quota policies…';
    if (!matchesOptimal) {
      return buildDecisionInsight(
        activeEval,
        optResult.best,
        'Current',
        'Best found',
        riskMode,
        context.samples.count,
      );
    }
    return buildDecisionInsight(
      optResult.withoutOverbooking,
      optResult.best,
      'No overbooking',
      'Best found',
      riskMode,
      context.samples.count,
    );
  }, [activeEval, context.samples.count, matchesOptimal, optResult, riskMode]);

  const chartSummaryText = useMemo(() => {
    const bandCount = chartGeom.riskBands.length;
    const bandNote =
      bandCount === 0
        ? `All prices at quota ${validDecision.quota} stay within the ${riskLimitPct} overflow limit.`
        : `${bandCount} price ${bandCount === 1 ? 'interval exceeds' : 'intervals exceed'} the ${riskLimitPct} overflow limit.`;
    return `Profit by price chart at sales quota ${validDecision.quota}. Peak unconstrained Score J on this curve is ${fmtMoney(chartGeom.curvePeak.scoreJ)} at price ${chartGeom.curvePeak.price}. Active price ${validDecision.price} yields expected profit ${fmtMoney(activeEval.expectedProfit)} and Score J ${fmtMoney(activeEval.scoreJ)}. ${bandNote}`;
  }, [activeEval.expectedProfit, activeEval.scoreJ, chartGeom.curvePeak, chartGeom.riskBands.length, riskLimitPct, validDecision.price, validDecision.quota]);

  const policyRows: {
    id: 'current' | 'best' | 'no-ob';
    label: string;
    note?: string;
    evalData: ScenarioEvaluation | null;
  }[] = [
    {
      id: 'current',
      label: 'Current',
      note: validation.hasError ? 'Previous result' : undefined,
      evalData: activeEval,
    },
    {
      id: 'best',
      label: 'Best found',
      evalData: optResult ? optResult.best : null,
    },
    {
      id: 'no-ob',
      label: 'No overbooking',
      evalData: optResult ? optResult.withoutOverbooking : null,
    },
  ];

  const baselineProfit = optResult?.withoutOverbooking.expectedProfit ?? null;
  const priceFillPct =
    input.maxPrice > input.minPrice
      ? `${(((validDecision.price - input.minPrice) / (input.maxPrice - input.minPrice)) * 100).toFixed(1)}%`
      : '100%';
  const quotaFillPct = maxQuota > 0 ? `${((validDecision.quota / maxQuota) * 100).toFixed(1)}%` : '0%';

  const activeMarkerX = chartGeom.toX(validDecision.price);
  const activeScoreY = chartGeom.toY(activeEval.scoreJ);
  const activeProfitY = chartGeom.toY(activeEval.expectedProfit);

  return (
    <div ref={rootRef} className="vertex-scroll">
      <div className="vertex" lang="en">
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>

        {validation.hasError && (
          <div className="vertex-stale-banner" role="status">
            <span className="vertex-badge is-warn">Previous result</span>
            <span>
              Showing metrics for valid policy <b>p = {validDecision.price}</b>, <b>Q = {validDecision.quota}</b> until
              input errors are resolved.
            </span>
          </div>
        )}

        {/* Zona 1: Top KPI Strip */}
        <section className="vertex-kpis" aria-label="Policy key performance indicators">
          <article className="vertex-kpi">
            <div className="vertex-kpi-head">
              <span className="vertex-kpi-label">Expected profit</span>
              {validation.hasError && <span className="vertex-mini-tag">Previous result</span>}
            </div>
            <strong className="vertex-kpi-value">{fmtMoney(activeEval.expectedProfit)}</strong>
            <span className="vertex-kpi-sub">
              Score J <b>{fmtMoney(activeEval.scoreJ)}</b>
              {activeEval.quota === 0 ? ' · No ticket sales (fixed cost)' : ''}
            </span>
          </article>

          <article className="vertex-kpi">
            <div className="vertex-kpi-head">
              <span className="vertex-kpi-label">
                Overflow risk ({enforceStress ? '93% stress' : '88% base'} ≤ {riskLimitPct})
              </span>
              <span className={currentFeasible ? 'vertex-badge is-ok' : 'vertex-badge is-over'}>
                <span aria-hidden>{currentFeasible ? '✓' : '!'}</span>
                {currentFeasible ? 'Within limit' : 'Over limit'}
              </span>
            </div>
            <strong className="vertex-kpi-value">{fmtPercent(bindingExactRisk)}</strong>
            <span className="vertex-kpi-sub">
              Verified {fmtPercent(bindingExactRisk)} · Estimated {fmtPercent(bindingEstRisk)} (
              {bindingIncidents.toLocaleString('en-US')}/{context.samples.count.toLocaleString('en-US')})
            </span>
            {riskDisagrees && (
              <span className="vertex-disagree" role="note">
                ! Risk estimates disagree: empirical {fmtPercent(bindingEstRisk, 3)} vs verified{' '}
                {fmtPercent(bindingExactRisk, 3)}
              </span>
            )}
          </article>

          <article className="vertex-kpi">
            <div className="vertex-kpi-head">
              <span className="vertex-kpi-label">Expected occupancy</span>
              <span className="vertex-mini-tag">{occupancyPct}%</span>
            </div>
            <strong className="vertex-kpi-value">
              {activeEval.expectedOccupied.toFixed(1)} <span className="vertex-kpi-unit">/ {input.capacity} seats</span>
            </strong>
            <span className="vertex-kpi-sub">
              Sold {activeEval.expectedSales.toFixed(1)} · Avg overflow {activeEval.expectedOverflow.toFixed(2)}
            </span>
          </article>
        </section>

        {/* Zona 2: Split Workspace (Grafik SVG di kiri + Panel Kontrol 280px di kanan pada >= 800px) */}
        <div className="vertex-workspace">
          <section className="vertex-chart-card" aria-labelledby={`vx-chart-title-${uid}`}>
            <div className="vertex-chart-head">
              <div>
                <h3 id={`vx-chart-title-${uid}`} className="vertex-section-title">
                  Profit by price
                </h3>
                <p className="vertex-chart-meta">
                  Quota Q = <b>{validDecision.quota}</b> · Capacity K = <b>{input.capacity}</b>
                  {isBusy ? <span className="vertex-calculating"> · Calculating…</span> : null}
                </p>
              </div>
              <div className="vertex-legend" aria-hidden>
                <span className="vertex-legend-item">
                  <i className="vertex-swatch is-solid" /> Score J
                </span>
                <span className="vertex-legend-item">
                  <i className="vertex-swatch is-dashed" /> Expected profit
                </span>
                <span className="vertex-legend-item">
                  <i className="vertex-swatch is-hatch" /> Risk &gt; {riskLimitPct}
                </span>
              </div>
            </div>

            <p className="sr-only">{chartSummaryText}</p>

            <div className="vertex-chart-stage">
              <svg
                className="vertex-svg"
                viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                role="group"
                tabIndex={0}
                aria-label={`Interactive Profit by price curve at quota ${validDecision.quota}. Use Left and Right arrow keys to adjust ticket price, or Enter to toggle active readout.`}
                onFocus={() => setTooltipPinned(true)}
                onBlur={() => setTooltipPinned(false)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    const dir = e.key === 'ArrowRight' ? 1 : -1;
                    const nextP = Math.max(
                      input.minPrice,
                      Math.min(input.maxPrice, validDecision.price + dir * input.priceStep),
                    );
                    handlePriceInputChange(String(nextP), true);
                  } else if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setTooltipPinned((v) => !v);
                  }
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  pickPriceFromPointer(e.clientX, e.currentTarget);
                }}
                onPointerMove={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                  pickPriceFromPointer(e.clientX, e.currentTarget);
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                }}
              >
                <defs>
                  <pattern
                    id={hatchId}
                    width="8"
                    height="8"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect width="8" height="8" className="vertex-hatch-bg" />
                    <line x1="0" y1="0" x2="0" y2="8" strokeWidth="2.2" className="vertex-hatch-line" />
                  </pattern>
                  <clipPath id={clipId}>
                    <rect x={PAD.left} y={PAD.top} width={PLOT_W} height={PLOT_H} rx="6" />
                  </clipPath>
                </defs>

                {/* Garis kisi Y dan label satuan moneter */}
                {chartGeom.yTicks.map((t, idx) => (
                  <g key={idx}>
                    <line
                      x1={PAD.left}
                      y1={t.y}
                      x2={PAD.left + PLOT_W}
                      y2={t.y}
                      className="vertex-grid-line"
                    />
                    <text x={PAD.left - 8} y={t.y + 4} textAnchor="end" className="vertex-axis-text">
                      {fmtMoney(t.val, 0)}
                    </text>
                  </g>
                ))}

                {/* Garis bantu nol bila kurva melintasinya */}
                {chartGeom.zeroY !== null && (
                  <g>
                    <line
                      x1={PAD.left}
                      y1={chartGeom.zeroY}
                      x2={PAD.left + PLOT_W}
                      y2={chartGeom.zeroY}
                      className="vertex-zero-line"
                    />
                    <text x={PAD.left + 6} y={chartGeom.zeroY - 4} className="vertex-zero-label">
                      0
                    </text>
                  </g>
                )}

                {/* Pita risiko berarsir diagonal pada interval harga yang melewati batas risiko */}
                <g clipPath={`url(#${clipId})`}>
                  {chartGeom.riskBands.map((band, idx) => (
                    <g key={idx}>
                      <rect
                        x={band.x}
                        y={PAD.top + PLOT_H - 22}
                        width={band.w}
                        height={22}
                        fill={`url(#${hatchId})`}
                        className="vertex-risk-band"
                      />
                      <line
                        x1={band.x}
                        y1={PAD.top + PLOT_H - 22}
                        x2={band.x + band.w}
                        y2={PAD.top + PLOT_H - 22}
                        className="vertex-risk-cap"
                      />
                    </g>
                  ))}

                  {/* Kurva Expected profit (putus-putus) dan Score J (solid) */}
                  {curvePoints.length > 1 ? (
                    <>
                      <path d={chartGeom.profitPath} fill="none" className="vertex-line-profit" />
                      <path d={chartGeom.scorePath} fill="none" className="vertex-line-score" />
                    </>
                  ) : (
                    <circle cx={activeMarkerX} cy={activeScoreY} r="5.5" className="vertex-dot-score" />
                  )}

                  {/* Penanda Best found pada kurva hanya bila kuota kandidat sama dengan kuota grafik */}
                  {bestOnSameQuota && optResult && (
                    <g className="vertex-best-marker">
                      <circle
                        cx={chartGeom.toX(optResult.best.price)}
                        cy={chartGeom.toY(optResult.best.scoreJ)}
                        r="6.5"
                        className="vertex-dot-best-ring"
                      />
                      <circle
                        cx={chartGeom.toX(optResult.best.price)}
                        cy={chartGeom.toY(optResult.best.scoreJ)}
                        r="3.2"
                        className="vertex-dot-best"
                      />
                    </g>
                  )}

                  {/* Penanda vertikal harga aktif */}
                  <line
                    x1={activeMarkerX}
                    y1={PAD.top}
                    x2={activeMarkerX}
                    y2={PAD.top + PLOT_H}
                    className="vertex-active-line"
                  />
                  <circle cx={activeMarkerX} cy={activeProfitY} r="4" className="vertex-dot-profit" />
                  <circle cx={activeMarkerX} cy={activeScoreY} r="5" className="vertex-dot-score" />
                </g>

                {/* Label sumbu X */}
                {chartGeom.xTicks.map((t, idx) => (
                  <text key={idx} x={t.x} y={CHART_H - 10} textAnchor="middle" className="vertex-axis-text">
                    {t.val}
                  </text>
                ))}
              </svg>

              {/* Readout titik aktif: selalu terbaca jelas, menonjol saat grafik difokuskan */}
              <div className={tooltipPinned ? 'vertex-readout is-pinned' : 'vertex-readout'}>
                <span>
                  Price <b>{validDecision.price}</b>
                </span>
                <span>
                  Profit <b>{fmtMoney(activeEval.expectedProfit)}</b>
                </span>
                <span>
                  Score J <b>{fmtMoney(activeEval.scoreJ)}</b>
                </span>
                <span>
                  Base 88%: <b>{fmtPercent(activeEval.baseExactRisk)}</b> (est. {fmtPercent(activeEval.baseRisk)})
                </span>
                {activeEval.stressExactRisk !== null && activeEval.stressRisk !== null && (
                  <span>
                    Stress 93%: <b>{fmtPercent(activeEval.stressExactRisk)}</b> (est.{' '}
                    {fmtPercent(activeEval.stressRisk)})
                  </span>
                )}
              </div>
            </div>

            <p className="vertex-chart-foot">
              {optResult ? (
                bestOnSameQuota ? (
                  <>
                    Best found lies on this quota curve at <b>p = {optResult.best.price}</b> (Score J{' '}
                    {fmtMoney(optResult.best.scoreJ)}).
                  </>
                ) : (
                  <>
                    Best found uses <b>Q = {optResult.best.quota}</b> at <b>p = {optResult.best.price}</b> — compare in
                    the policy table below or press <b>Snap to Optimal</b>.
                  </>
                )
              ) : (
                <>Searching candidate grid for optimal price and quota…</>
              )}
            </p>
          </section>

          {/* Panel Kontrol (280px di kanan pada >= 800px; 2 kolom sejajar di bawah pada 560-799px; 1 kolom pada < 560px) */}
          <aside className="vertex-controls" aria-label="Pricing and overbooking controls">
            <div className="vertex-fields-grid">
              <div className="vertex-field">
                <div className="vertex-field-head">
                  <label className="vertex-label" htmlFor={`vx-price-${uid}`}>
                    Ticket price
                  </label>
                  <input
                    ref={priceInputRef}
                    id={`vx-price-${uid}`}
                    className="vertex-num vertex-price"
                    type="number"
                    inputMode="numeric"
                    min={input.minPrice}
                    max={input.maxPrice}
                    step={input.priceStep}
                    value={priceText}
                    aria-invalid={validation.priceError !== null || undefined}
                    aria-describedby={validation.priceError ? `vx-price-err-${uid}` : `vx-price-hint-${uid}`}
                    onChange={(e) => handlePriceInputChange(e.target.value, false)}
                  />
                </div>
                <input
                  className="vertex-range"
                  type="range"
                  aria-label="Ticket price slider"
                  min={input.minPrice}
                  max={input.maxPrice}
                  step={input.priceStep}
                  value={validDecision.price}
                  style={{ '--fill': priceFillPct } as React.CSSProperties}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => handlePriceInputChange(e.target.value, true)}
                />
                {validation.priceError ? (
                  <p id={`vx-price-err-${uid}`} className="vertex-field-err" role="alert">
                    {validation.priceError}
                  </p>
                ) : (
                  <p id={`vx-price-hint-${uid}`} className="vertex-field-hint">
                    Range {input.minPrice} to {input.maxPrice} (step {input.priceStep})
                  </p>
                )}
              </div>

              <div className="vertex-field">
                <div className="vertex-field-head">
                  <label className="vertex-label" htmlFor={`vx-quota-${uid}`}>
                    Sales quota
                  </label>
                  <input
                    id={`vx-quota-${uid}`}
                    className="vertex-num vertex-quota"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={maxQuota}
                    step={1}
                    value={quotaText}
                    aria-invalid={validation.quotaError !== null || undefined}
                    aria-describedby={validation.quotaError ? `vx-quota-err-${uid}` : `vx-quota-hint-${uid}`}
                    onChange={(e) => handleQuotaInputChange(e.target.value, false)}
                  />
                </div>
                <input
                  className="vertex-range"
                  type="range"
                  aria-label="Sales quota slider"
                  min={0}
                  max={maxQuota}
                  step={1}
                  value={validDecision.quota}
                  style={{ '--fill': quotaFillPct } as React.CSSProperties}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => handleQuotaInputChange(e.target.value, true)}
                />
                {validation.quotaError ? (
                  <p id={`vx-quota-err-${uid}`} className="vertex-field-err" role="alert">
                    {validation.quotaError}
                  </p>
                ) : (
                  <p id={`vx-quota-hint-${uid}`} className="vertex-field-hint">
                    {quotaRelationText(validDecision.quota, input.capacity)}
                  </p>
                )}
              </div>
            </div>

            <label className="vertex-switch">
              <input
                type="checkbox"
                checked={enforceStress}
                onChange={(e) => setEnforceStress(e.target.checked)}
              />
              <span className="vertex-switch-track" aria-hidden />
              <span className="vertex-switch-copy">
                <span className="vertex-switch-title">Enforce stress limit</span>
                <span className="vertex-switch-sub">
                  Cap overflow ≤ {riskLimitPct} at 93% show-up
                </span>
              </span>
            </label>

            {optResult?.status === 'negative-profit' && (
              <p className="vertex-neg-notice" role="status">
                Best estimated profit is negative ({fmtMoney(optResult.best.expectedProfit)}).
              </p>
            )}

            <div className="vertex-actions">
              <button
                type="button"
                className="vertex-btn is-primary"
                disabled={!canSnap}
                onClick={handleSnapToOptimal}
              >
                {!optAligned ? 'Calculating…' : matchesOptimal ? 'At Optimal Policy' : 'Snap to Optimal'}
              </button>
              <div className="vertex-actions-row">
                <button
                  type="button"
                  className="vertex-btn"
                  disabled={undoDecision === null}
                  onClick={handleUndo}
                >
                  Undo
                </button>
                <button type="button" className="vertex-btn" onClick={handleReset}>
                  Reset
                </button>
              </div>
            </div>
          </aside>
        </div>

        {/* Zona 3: Decision Insight + Tabel/Kartu Perbandingan + Accordion Rincian */}
        <section className="vertex-compare-card" aria-labelledby={`vx-cmp-title-${uid}`}>
          <div className="vertex-compare-head">
            <h3 id={`vx-cmp-title-${uid}`} className="vertex-section-title">
              Policy comparison
            </h3>
            <span className="vertex-compare-mode">
              Active rule: {enforceStress ? `Base 88% & Stress 93% ≤ ${riskLimitPct}` : `Base 88% ≤ ${riskLimitPct}`}
            </span>
          </div>

          <p className="vertex-insight">
            <span className="vertex-insight-tag">Decision insight</span>
            <span>{decisionInsightText}</span>
          </p>

          <div className="vertex-table-wrap">
            <table className="vertex-table">
              <thead>
                <tr>
                  <th scope="col">Policy</th>
                  <th scope="col">Price</th>
                  <th scope="col">Quota</th>
                  <th scope="col">Expected profit</th>
                  <th scope="col">Score J</th>
                  <th scope="col">Base risk (88%)</th>
                  <th scope="col">Stress risk (93%)</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {policyRows.map((row) => {
                  const ev = row.evalData;
                  if (!ev) {
                    return (
                      <tr key={row.id} className="vertex-policy-row">
                        <th scope="row" data-label="Policy">
                          <span className="vertex-policy-name">{row.label}</span>
                        </th>
                        <td colSpan={7} className="vertex-policy-loading">
                          Calculating…
                        </td>
                      </tr>
                    );
                  }
                  const ok = isDecisionFeasible(ev, riskMode, 'verified');
                  const profitDelta =
                    baselineProfit !== null && row.id !== 'no-ob' ? ev.expectedProfit - baselineProfit : null;
                  return (
                    <tr key={row.id} className={`vertex-policy-row is-${row.id}`}>
                      <th scope="row" data-label="Policy">
                        <span className="vertex-policy-name">{row.label}</span>
                        {row.note && <span className="vertex-mini-tag">{row.note}</span>}
                        {ev.quota === 0 && <span className="vertex-mini-tag">No ticket sales</span>}
                      </th>
                      <td data-label="Price">{ev.price}</td>
                      <td data-label="Quota">{ev.quota}</td>
                      <td data-label="Expected profit">
                        <span>{fmtMoney(ev.expectedProfit)}</span>
                        {profitDelta !== null && (
                          <span className="vertex-delta"> ({fmtSignedDelta(profitDelta)} vs no-OB)</span>
                        )}
                      </td>
                      <td data-label="Score J">{fmtMoney(ev.scoreJ)}</td>
                      <td data-label="Base risk (88%)">
                        {fmtPercent(ev.baseExactRisk)}{' '}
                        <span className="vertex-cell-muted">(est. {fmtPercent(ev.baseRisk)})</span>
                      </td>
                      <td data-label="Stress risk (93%)">
                        {ev.stressExactRisk !== null && ev.stressRisk !== null ? (
                          <>
                            {fmtPercent(ev.stressExactRisk)}{' '}
                            <span className="vertex-cell-muted">(est. {fmtPercent(ev.stressRisk)})</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-label="Status">
                        <span className={ok ? 'vertex-badge is-ok' : 'vertex-badge is-over'}>
                          <span aria-hidden>{ok ? '✓' : '!'}</span>
                          {ok ? 'Within limit' : 'Over limit'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Accordion Lipat: Assumptions & Calculation details */}
        <section className="vertex-accordions" aria-label="Model assumptions and calculation details">
          <div className="vertex-acc">
            <button
              type="button"
              className="vertex-acc-btn"
              aria-expanded={assumptionsOpen}
              aria-controls={`vx-assump-${uid}`}
              onClick={() => setAssumptionsOpen((v) => !v)}
            >
              <span>Assumptions</span>
              <span className="vertex-acc-summary">
                K = {input.capacity} · α = {input.demandIntercept}, β = {input.priceSensitivity}, σD ={' '}
                {input.demandStdDev} · θ = 88% / 93%
              </span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden className="vertex-acc-chev">
                <path
                  d="m6 9 6 6 6-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div id={`vx-assump-${uid}`} className="vertex-acc-panel" hidden={!assumptionsOpen}>
              <dl className="vertex-dl">
                <div>
                  <dt>Demand</dt>
                  <dd>
                    D = max(0, {input.demandIntercept} − {input.priceSensitivity}p + {input.demandStdDev}z); price{' '}
                    {input.minPrice}–{input.maxPrice} (step {input.priceStep})
                  </dd>
                </div>
                <div>
                  <dt>Costs &amp; penalties</dt>
                  <dd>
                    Variable c = {input.variableCost}, fixed F = {input.fixedCost.toLocaleString('en-US')}, overflow b ={' '}
                    {input.overflowCost}, quadratic γ = {input.quadraticPenalty}
                  </dd>
                </div>
                <div>
                  <dt>Attendance &amp; quota</dt>
                  <dd>
                    Capacity K = {input.capacity}, max overbooking {(input.maxOverbookingRate * 100).toFixed(0)}% (Q ≤{' '}
                    {maxQuota}), base θ = {(input.showUpRate * 100).toFixed(0)}%, stress θ ={' '}
                    {((input.stressShowUpRate ?? input.showUpRate) * 100).toFixed(0)}%
                  </dd>
                </div>
                <div>
                  <dt>Risk preference</dt>
                  <dd>
                    Overflow limit αrisk = {riskLimitPct}, risk aversion λ = {input.riskAversion}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="vertex-acc">
            <button
              type="button"
              className="vertex-acc-btn"
              aria-expanded={detailsOpen}
              aria-controls={`vx-details-${uid}`}
              onClick={() => setDetailsOpen((v) => !v)}
            >
              <span>Calculation details</span>
              <span className="vertex-acc-summary">
                M = {context.samples.count.toLocaleString('en-US')} CRN · Seed {session.seed} · PDF continuous S
              </span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden className="vertex-acc-chev">
                <path
                  d="m6 9 6 6 6-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div id={`vx-details-${uid}`} className="vertex-acc-panel" hidden={!detailsOpen}>
              <dl className="vertex-dl">
                <div>
                  <dt>Active dispersion</dt>
                  <dd>
                    Profit std dev σΠ = {fmtMoney(activeEval.profitStdDev)} · Expected sold E[S] ={' '}
                    {activeEval.expectedSales.toFixed(2)} (trials E[⌊S⌋] ={' '}
                    {activeEval.expectedAttendanceTrials.toFixed(2)}) · Avg overflow E[O] ={' '}
                    {activeEval.expectedOverflow.toFixed(3)}
                  </dd>
                </div>
                <div>
                  <dt>Sales convention</dt>
                  <dd>
                    {input.salesConvention} — continuous revenue p × min(D, Q), integer binomial attendance trials
                    ⌊min(D, Q)⌋
                  </dd>
                </div>
                <div>
                  <dt>Risk verification</dt>
                  <dd>
                    Two-layer filter: empirical CRN ({activeEval.baseIncidents}/{context.samples.count} base
                    {activeEval.stressIncidents !== null
                      ? `, ${activeEval.stressIncidents}/${context.samples.count} stress`
                      : ''}
                    ) verified against exact Normal-Binomial tail
                  </dd>
                </div>
                <div>
                  <dt>Simulation &amp; solver</dt>
                  <dd>
                    M = {context.samples.count.toLocaleString('en-US')} · Seed {session.seed} · {PRNG_ALGORITHM} ·
                    25×25 coarse + 3×3 local ({optResult ? `${optResult.evaluatedCount} unique pairs evaluated, ${optResult.feasibleCount} verified feasible` : 'evaluating…'}) · Engine v{VERTEX_ENGINE_VERSION}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
