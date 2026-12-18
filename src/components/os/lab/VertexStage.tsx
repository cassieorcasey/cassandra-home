import { useMemo, useState } from 'react';
import { getPresetById } from '../../../config/catalog';
import { getHomeCopy, type HomeLang } from '../../../lib/homeCopy';
import { InlineScrubNumber } from './InlineScrubNumber';

const VERTEX_CAPACITY = 100;
const VERTEX_MIN_PRICE = 40;
const VERTEX_MAX_PRICE = 180;
const VERTEX_RISK_LIMIT = 0.05;

/** Aproksimasi cepat CDF normal standar (Abramowitz & Stegun) untuk pratinjau risiko overbooking. */
function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t);
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

function evalVertexPreview(price: number, quota: number, showUpRate: number) {
  const sold = Math.min(quota, Math.max(0, 200 - price));
  const expectedShowUps = sold * showUpRate;
  const std = Math.sqrt(Math.max(sold * showUpRate * (1 - showUpRate), 0.25));
  const z = (VERTEX_CAPACITY + 0.5 - expectedShowUps) / std;
  const overflowProb = Math.max(0, Math.min(1, 1 - normalCdf(z)));
  const phi = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  const expectedOverflow = std * phi + (expectedShowUps - VERTEX_CAPACITY) * overflowProb;
  const revenue = sold * (price - 20);
  const penalty = expectedOverflow * 150 + expectedOverflow * expectedOverflow * 25;
  const profit = revenue - 3000 - penalty;
  return {
    profit,
    expectedFill: Math.min(VERTEX_CAPACITY, Math.round(expectedShowUps)),
    overflowProb,
    feasible: overflowProb <= VERTEX_RISK_LIMIT,
  };
}

export function VertexStage({ presetId, lang = 'en' }: { presetId?: string; lang?: HomeLang }) {
  const preset = getPresetById('vertex', presetId);
  const [price, setPrice] = useState<number>(() => Number(preset?.params.price ?? 107));
  const [quota, setQuota] = useState<number>(() => Number(preset?.params.quota ?? 112));
  const [mode, setMode] = useState<'base' | 'stress'>(() =>
    preset?.params.mode === 'stress' ? 'stress' : 'base',
  );

  const v = getHomeCopy(lang).vertex;
  const showUpRate = mode === 'base' ? 0.88 : 0.93;
  const current = useMemo(() => evalVertexPreview(price, quota, showUpRate), [price, quota, showUpRate]);

  const curve = useMemo(() => {
    const pts: { price: number; profit: number }[] = [];
    for (let p = VERTEX_MIN_PRICE; p <= VERTEX_MAX_PRICE; p += 4) {
      pts.push({ price: p, profit: evalVertexPreview(p, quota, showUpRate).profit });
    }
    const profits = pts.map((pt) => pt.profit);
    const minY = Math.min(...profits, 0);
    const maxY = Math.max(...profits, 1000);
    const spanY = Math.max(maxY - minY, 1);

    const mapX = (p: number) => 12 + ((p - VERTEX_MIN_PRICE) / (VERTEX_MAX_PRICE - VERTEX_MIN_PRICE)) * 296;
    const mapY = (val: number) => 96 - ((val - minY) / spanY) * 80;

    const path = pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.price).toFixed(1)} ${mapY(pt.profit).toFixed(1)}`)
      .join(' ');

    return {
      path,
      zeroY: mapY(0),
      curX: mapX(price),
      curY: mapY(current.profit),
    };
  }, [price, quota, showUpRate, current.profit]);

  const profitText =
    current.profit < 0
      ? `−$${Math.abs(Math.round(current.profit)).toLocaleString('en-US')}`
      : `$${Math.round(current.profit).toLocaleString('en-US')}`;
  const riskPct = `${(current.overflowProb * 100).toFixed(1)}%`;

  return (
    <div className="stage-panel-stack">
      <p className="explorable-sentence" aria-live="polite">
        {v.sellUpTo}{' '}
        <InlineScrubNumber
          value={quota}
          min={100}
          max={120}
          step={1}
          clickStep={2}
          label={v.salesQuota}
          onChange={setQuota}
        />{' '}
        {v.seatsAt}{' '}
        <InlineScrubNumber
          value={price}
          min={VERTEX_MIN_PRICE}
          max={VERTEX_MAX_PRICE}
          step={1}
          clickStep={10}
          format={(val) => `$${val}`}
          label={v.ticketPrice}
          onChange={setPrice}
        />
        . {v.expectedProfitIs} <strong className="explorable-stat">{profitText}</strong> {v.withA}{' '}
        <strong className="explorable-stat" data-warn={!current.feasible}>
          {riskPct}
        </strong>
        {v.bumpRisk ? ` ${v.bumpRisk}` : '.'}
      </p>

      <div className="stage-split">
        <div className="stage-panel-controls" aria-label="Vertex pricing controls">
          <div className="stage-panel-head">
            <span className="stage-panel-label">{v.showUpRate}</span>
            <div className="stage-angle-toggle" role="group" aria-label="Show-up scenario">
              <button
                type="button"
                className="stage-chip stage-chip--compact"
                aria-pressed={mode === 'base'}
                onClick={() => setMode('base')}
              >
                {v.baseLabel}
              </button>
              <button
                type="button"
                className="stage-chip stage-chip--compact"
                aria-pressed={mode === 'stress'}
                onClick={() => setMode('stress')}
              >
                {v.stressLabel}
              </button>
            </div>
          </div>

          <div className="stage-slider-group">
            <div className="stage-slider-row">
              <label htmlFor="stage-vertex-price" className="stage-field-label">
                {v.ticketPrice}
              </label>
              <span className="stage-slider-val">${price}</span>
            </div>
            <input
              id="stage-vertex-price"
              type="range"
              className="stage-slider"
              min={VERTEX_MIN_PRICE}
              max={VERTEX_MAX_PRICE}
              value={price}
              onChange={(event) => setPrice(Number(event.target.value))}
            />
          </div>

          <div className="stage-slider-group">
            <div className="stage-slider-row">
              <label htmlFor="stage-vertex-quota" className="stage-field-label">
                {v.salesQuota}
              </label>
              <span className="stage-slider-val">
                {quota} / {VERTEX_CAPACITY} {v.seatsUnit}
              </span>
            </div>
            <input
              id="stage-vertex-quota"
              type="range"
              className="stage-slider"
              min={100}
              max={120}
              value={quota}
              onChange={(event) => setQuota(Number(event.target.value))}
            />
          </div>
        </div>

        <div className="stage-panel-proof" aria-label="Vertex profit curve and risk metrics">
          <div className="proof-surface">
            <div className="proof-head">
              <span className="proof-title">{v.profitAndRisk}</span>
              <span className="proof-metric" data-level={current.feasible ? 'strong' : 'warn'}>
                {current.feasible ? v.withinLimit : v.aboveLimit}
              </span>
            </div>

            <div className="stage-vertex-chart">
              <svg viewBox="0 0 320 112" className="stage-vertex-svg" aria-hidden focusable="false">
                <line
                  x1={12}
                  y1={curve.zeroY}
                  x2={308}
                  y2={curve.zeroY}
                  stroke="var(--paper-border-strong)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <path d={curve.path} fill="none" stroke="var(--paper-accent)" strokeWidth={2} />
                <line
                  x1={curve.curX}
                  y1={14}
                  x2={curve.curX}
                  y2={100}
                  stroke="var(--paper-border-strong)"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                />
                <circle cx={curve.curX} cy={curve.curY} r={4.5} fill="var(--paper-accent)" />
              </svg>
              <div className="stage-vertex-axis">
                <span>${VERTEX_MIN_PRICE}</span>
                <span>
                  {v.priceAxis}: ${price}
                </span>
                <span>${VERTEX_MAX_PRICE}</span>
              </div>
            </div>

            <div className="vertex-kpi-strip" aria-live="polite">
              <div className="vertex-kpi-box">
                <span className="vertex-kpi-k">{v.profitKpi}</span>
                <strong className="vertex-kpi-v">{profitText}</strong>
              </div>
              <div className="vertex-kpi-box">
                <span className="vertex-kpi-k">{v.expectedFillKpi}</span>
                <strong className="vertex-kpi-v">
                  {current.expectedFill}/{VERTEX_CAPACITY}
                </strong>
              </div>
              <div className="vertex-kpi-box">
                <span className="vertex-kpi-k">{v.bumpRiskKpi}</span>
                <strong className="vertex-kpi-v">{riskPct}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
