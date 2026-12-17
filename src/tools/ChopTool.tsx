import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import {
  ACCEPT_ATTR,
  buildStoredZip,
  CHOP_VERSION,
  clampOpacity,
  clampQuality,
  clampWidth,
  DEFAULTS,
  formatBytes,
  isSupportedImage,
  OPACITY_MAX,
  OPACITY_MIN,
  OPTION_ERROR_MESSAGES,
  outputWebpName,
  planChopBatch,
  QUALITY_MAX,
  QUALITY_MIN,
  savingsPercent,
  summarizeResults,
  validateChopOptions,
  WIDTH_MAX,
  WIDTH_MIN,
  WIDTH_PRESETS,
  type ChopOptions,
  type ChopPlan,
  type ExistingPolicy,
  type PlanStatus,
  type WatermarkMode,
} from './chop';
import { chopEngineStatus, ensureChopEngine, processChopBatch, retryChopEngine, subscribeChopEngine } from './chopEngine';
import { useReportWorkerStatus } from './workerStatusBus';

interface QueueItem {
  id: string;
  file: File;
  status: 'queued' | 'processing' | 'done' | 'skipped' | 'error';
  outputName: string;
  inputBytes: number;
  outputBytes?: number;
  width?: number;
  height?: number;
  bytes?: Uint8Array;
  previewUrl?: string;
  error?: string;
  planStatus?: PlanStatus;
  planReason?: string;
}

const WATERMARK_MODES: readonly { id: WatermarkMode; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'text', label: 'Text' },
  { id: 'png', label: 'PNG' },
];

const EXISTING_POLICIES: readonly { id: ExistingPolicy; label: string }[] = [
  { id: 'replace', label: 'Replace' },
  { id: 'skip', label: 'Skip' },
  { id: 'error', label: 'Error' },
];

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Chop Slice 0.2.5 sebagai tool native di jendela /tools/: menjalankan processor.py asli lewat
 * Pyodide + Pillow di Web Worker terpisah, dengan Editorial Seal watermark, perencana batch
 * (dry run, deteksi benturan nama, dan kebijakan file yang sudah ada). Tanpa localStorage.
 */
export function ChopTool() {
  const status = useSyncExternalStore(subscribeChopEngine, chopEngineStatus);
  useReportWorkerStatus('chop', status, retryChopEngine);
  const uid = useId();
  const [opts, setOpts] = useState<ChopOptions>(DEFAULTS);
  const [widthText, setWidthText] = useState(String(DEFAULTS.maxWidth));
  const [wmPngBytes, setWmPngBytes] = useState<ArrayBuffer | null>(null);
  const [wmReadError, setWmReadError] = useState<string | null>(null);

  const [items, setItems] = useState<QueueItem[]>([]);
  const [skippedCount, setSkippedCount] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [running, setRunning] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const [plannedTotal, setPlannedTotal] = useState(0);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [dryPlan, setDryPlan] = useState<ChopPlan | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const wmInputRef = useRef<HTMLInputElement>(null);
  const seqRef = useRef(0);
  const runIdRef = useRef(0);
  const mountedRef = useRef(true);
  const urlsRef = useRef<Set<string>>(new Set());

  const revokeUrl = (url?: string) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    urlsRef.current.delete(url);
  };

  const revokeAllUrls = () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current.clear();
  };

  useEffect(() => {
    mountedRef.current = true;
    ensureChopEngine();
    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
      revokeAllUrls();
    };
  }, []);

  const clearPlanOverlay = () => {
    setDryPlan(null);
    setItems((prev) => prev.map((it) => (it.planStatus ? { ...it, planStatus: undefined, planReason: undefined } : it)));
  };

  const addFiles = (fileList: FileList | File[]) => {
    if (running) return;
    const incoming = Array.from(fileList);
    if (!incoming.length) return;
    const accepted: QueueItem[] = [];
    let skipped = 0;
    for (const file of incoming) {
      if (!isSupportedImage(file.name)) {
        skipped += 1;
        continue;
      }
      accepted.push({
        id: `f-${++seqRef.current}`,
        file,
        status: 'queued',
        outputName: outputWebpName(file.name),
        inputBytes: file.size,
      });
    }
    setSkippedCount(skipped);
    if (accepted.length) {
      setDryPlan(null);
      setItems((prev) => [...prev.map((it) => ({ ...it, planStatus: undefined, planReason: undefined })), ...accepted]);
      setElapsedMs(null);
    }
  };

  const clearQueue = () => {
    if (running) return;
    revokeAllUrls();
    setItems([]);
    setSkippedCount(0);
    setDoneCount(0);
    setPlannedTotal(0);
    setElapsedMs(null);
    setDryPlan(null);
  };

  const removeItem = (id: string) => {
    if (running) return;
    setDryPlan(null);
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target?.previewUrl) revokeUrl(target.previewUrl);
      return prev
        .filter((it) => it.id !== id)
        .map((it) => ({ ...it, planStatus: undefined, planReason: undefined }));
    });
    setElapsedMs(null);
  };

  const setWidth = (raw: number) => {
    const next = clampWidth(raw);
    setWidthText(String(next));
    setOpts((o) => ({ ...o, maxWidth: next }));
  };

  const setQuality = (raw: number) => setOpts((o) => ({ ...o, quality: clampQuality(raw) }));
  const setOpacity = (raw: number) => setOpts((o) => ({ ...o, opacity: clampOpacity(raw) }));
  const setWatermarkMode = (mode: WatermarkMode) => {
    setWmReadError(null);
    setOpts((o) => ({ ...o, watermarkMode: mode }));
  };
  const setExistingPolicy = (existingPolicy: ExistingPolicy) => {
    clearPlanOverlay();
    setOpts((o) => ({ ...o, existingPolicy }));
  };

  const pickWatermarkPng = async (file: File | undefined) => {
    if (!file) return;
    setWmReadError(null);
    if (!file.name.toLowerCase().endsWith('.png')) {
      setWmReadError('Watermark file must have a .png extension.');
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      if (!mountedRef.current) return;
      setWmPngBytes(buf);
      setOpts((o) => ({ ...o, watermarkPngName: file.name }));
    } catch {
      if (!mountedRef.current) return;
      setWmReadError('Could not read the selected PNG file.');
    }
  };

  const clearWatermarkPng = () => {
    setWmPngBytes(null);
    setWmReadError(null);
    setOpts((o) => ({ ...o, watermarkPngName: null }));
    if (wmInputRef.current) wmInputRef.current.value = '';
  };

  const optionError = validateChopOptions(opts);
  const canPlan = !running && items.length > 0 && !optionError;
  const canRun = canPlan && status === 'ready';

  const runDryRun = () => {
    if (!canPlan) return;
    const plan = planChopBatch(
      items.map((it) => ({ fileId: it.id, name: it.file.name, hasOutput: !!it.bytes })),
      opts.existingPolicy,
    );
    const byId = new Map(plan.items.map((p) => [p.fileId, p] as const));
    setDryPlan(plan);
    setItems((prev) =>
      prev.map((it) => {
        const entry = byId.get(it.id);
        return entry ? { ...it, planStatus: entry.status, planReason: entry.reason } : it;
      }),
    );
  };

  const runBatch = async () => {
    if (!canRun) return;
    const myRun = ++runIdRef.current;
    const snapshot = items;
    const plan = planChopBatch(
      snapshot.map((it) => ({ fileId: it.id, name: it.file.name, hasOutput: !!it.bytes })),
      opts.existingPolicy,
    );
    const planById = new Map(plan.items.map((p) => [p.fileId, p] as const));

    // hanya lepas pratinjau milik item yang benar-benar akan diproses ulang
    for (const item of snapshot) {
      if (planById.get(item.id)?.status === 'planned' && item.previewUrl) {
        revokeUrl(item.previewUrl);
      }
    }

    setDryPlan(null);
    setRunning(true);
    setDoneCount(0);
    setPlannedTotal(plan.planned);
    setElapsedMs(null);
    setItems((prev) =>
      prev.map((it) => {
        const entry = planById.get(it.id);
        if (!entry) return it;
        if (entry.status === 'skipped') {
          return { ...it, status: 'skipped', error: undefined, planStatus: undefined, planReason: entry.reason };
        }
        if (entry.status === 'conflict') {
          return { ...it, status: 'error', error: entry.reason ?? 'Target conflict', planStatus: undefined, planReason: undefined };
        }
        return {
          ...it,
          status: 'processing',
          outputBytes: undefined,
          width: undefined,
          height: undefined,
          bytes: undefined,
          previewUrl: undefined,
          error: undefined,
          planStatus: undefined,
          planReason: undefined,
        };
      }),
    );

    const startedAt = performance.now();
    const workerFiles: { fileId: string; name: string; bytes: ArrayBuffer }[] = [];
    const readFailures = new Map<string, string>();

    for (const item of snapshot) {
      if (planById.get(item.id)?.status !== 'planned') continue;
      try {
        const bytes = await item.file.arrayBuffer();
        workerFiles.push({ fileId: item.id, name: item.file.name, bytes });
      } catch {
        readFailures.set(item.id, 'Could not read source file.');
      }
    }

    if (!mountedRef.current || myRun !== runIdRef.current) return;

    if (readFailures.size > 0) {
      setDoneCount((c) => c + readFailures.size);
      setItems((prev) =>
        prev.map((it) => {
          const msg = readFailures.get(it.id);
          return msg ? { ...it, status: 'error', error: msg } : it;
        }),
      );
    }

    if (workerFiles.length > 0) {
      const completed = await processChopBatch(
        workerFiles,
        {
          maxWidth: opts.maxWidth,
          quality: opts.quality,
          watermarkMode: opts.watermarkMode,
          watermarkText: opts.watermarkText,
          watermarkPngBytes: opts.watermarkMode === 'png' ? wmPngBytes : null,
          opacity: opts.opacity,
        },
        (ev) => {
          if (!mountedRef.current || myRun !== runIdRef.current) return;
          setDoneCount((c) => c + 1);
          if (ev.kind === 'done') {
            const copy = new Uint8Array(ev.bytes.byteLength);
            copy.set(ev.bytes);
            const url = URL.createObjectURL(new Blob([copy], { type: 'image/webp' }));
            urlsRef.current.add(url);
            setItems((prev) =>
              prev.map((it) =>
                it.id === ev.fileId
                  ? {
                      ...it,
                      status: 'done',
                      outputName: ev.outputName,
                      inputBytes: ev.inputBytes,
                      outputBytes: ev.outputBytes,
                      width: ev.width,
                      height: ev.height,
                      bytes: ev.bytes,
                      previewUrl: url,
                      error: undefined,
                    }
                  : it,
              ),
            );
          } else {
            setItems((prev) =>
              prev.map((it) =>
                it.id === ev.fileId
                  ? {
                      ...it,
                      status: 'error',
                      error: ev.message,
                    }
                  : it,
              ),
            );
          }
        },
      );
      if (!mountedRef.current || myRun !== runIdRef.current) return;
      if (!completed) {
        setItems((prev) =>
          prev.map((it) => (it.status === 'processing' ? { ...it, status: 'error', error: 'Worker stopped before finishing.' } : it)),
        );
      }
    }

    if (!mountedRef.current || myRun !== runIdRef.current) return;
    setElapsedMs(Math.round(performance.now() - startedAt));
    setRunning(false);
  };

  const downloadOne = (item: QueueItem) => {
    if (!item.bytes) return;
    const copy = new Uint8Array(item.bytes.byteLength);
    copy.set(item.bytes);
    triggerDownload(new Blob([copy], { type: 'image/webp' }), item.outputName);
  };

  const readyOutputs = items.filter((it) => (it.status === 'done' || it.status === 'skipped') && it.bytes);
  const finishedItems = items.filter((it) => it.status === 'done' || it.status === 'skipped' || it.status === 'error');
  const summary =
    elapsedMs !== null && finishedItems.length > 0
      ? summarizeResults(
          finishedItems.map((it) => ({
            ok: it.status === 'done',
            skipped: it.status === 'skipped',
            inputBytes: it.inputBytes,
            outputBytes: it.outputBytes ?? 0,
          })),
          elapsedMs,
        )
      : null;

  const downloadZip = () => {
    if (readyOutputs.length < 2) return;
    const archive = buildStoredZip(readyOutputs.map((it) => ({ name: it.outputName, data: it.bytes! })));
    const copy = new Uint8Array(archive.byteLength);
    copy.set(archive);
    triggerDownload(new Blob([copy], { type: 'application/zip' }), 'chop-webp.zip');
  };

  const qualityFill = `${((opts.quality - QUALITY_MIN) / (QUALITY_MAX - QUALITY_MIN)) * 100}%`;
  const opacityPct = Math.round(opts.opacity * 100);
  const opacityFill = `${((opts.opacity - OPACITY_MIN) / (OPACITY_MAX - OPACITY_MIN)) * 100}%`;

  const actionLabel = running
    ? plannedTotal > 0
      ? `Processing ${Math.min(doneCount + 1, plannedTotal)}/${plannedTotal}…`
      : 'Checking plan…'
    : items.length === 0
      ? 'Chop images'
      : items.length === 1
        ? 'Chop 1 image'
        : `Chop ${items.length} images`;

  return (
    <div className="chop-scroll" lang="en">
      <div className="chop">
        <header className="chop-head">
          <span className="chop-badge">{CHOP_VERSION}</span>
          <div className={`chop-runtime is-${status}`} aria-live="polite">
            <span className="chop-dot" aria-hidden />
            {status === 'loading' ? (
              <span>Loading Python and Pillow…</span>
            ) : status === 'ready' ? (
              <span>Pillow is ready</span>
            ) : (
              <>
                <span>Could not load Pillow.</span>
                <button type="button" className="chop-retry" onClick={retryChopEngine}>
                  Try again
                </button>
              </>
            )}
          </div>
        </header>

        <section
          className={`chop-drop${dragOver ? ' is-dragover' : ''}${running ? ' is-busy' : ''}`}
          aria-label="Area unggah gambar untuk Chop"
          onDragOver={(e) => {
            e.preventDefault();
            if (!running) setDragOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (!running && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT_ATTR}
            multiple
            className="sr-only"
            aria-label="Pilih berkas gambar"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="chop-drop-copy">
            <strong>Drop images here</strong>
            <span>JPG, PNG, or BMP. Files stay on your device.</span>
          </div>
          <div className="chop-drop-actions">
            <button type="button" className="chop-btn" disabled={running} onClick={() => fileInputRef.current?.click()}>
              Choose files
            </button>
            {items.length > 0 && (
              <button type="button" className="chop-btn is-ghost" disabled={running} onClick={clearQueue} aria-label="Kosongkan antrean gambar">
                Clear ({items.length})
              </button>
            )}
          </div>
          {skippedCount > 0 && (
            <p className="chop-note" role="status">
              Skipped {skippedCount} unsupported {skippedCount === 1 ? 'file' : 'files'}. Only JPG, PNG, and BMP work here.
            </p>
          )}
        </section>

        <section className="chop-panel" aria-label="Pengaturan konversi WebP">
          <div className="chop-field">
            <div className="chop-row">
              <label className="chop-label" htmlFor={`${uid}-width`}>
                Max width (px)
              </label>
              <input
                id={`${uid}-width`}
                className="chop-num"
                type="number"
                inputMode="numeric"
                min={WIDTH_MIN}
                max={WIDTH_MAX}
                value={widthText}
                disabled={running}
                aria-label="Lebar maksimum piksel"
                onChange={(e) => {
                  const val = e.target.value;
                  setWidthText(val);
                  const parsed = Number.parseInt(val, 10);
                  if (Number.isInteger(parsed)) setOpts((o) => ({ ...o, maxWidth: parsed }));
                }}
                onBlur={() => setWidth(Number.parseInt(widthText, 10))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setWidth(Number.parseInt(widthText, 10));
                  }
                }}
              />
            </div>
            <div className="chop-presets" role="group" aria-label="Pilihan cepat lebar maksimum">
              {WIDTH_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="chop-pill"
                  disabled={running}
                  aria-pressed={opts.maxWidth === preset}
                  onClick={() => setWidth(preset)}
                >
                  {preset}px
                </button>
              ))}
            </div>
          </div>

          <div className="chop-field">
            <div className="chop-row">
              <label className="chop-label" htmlFor={`${uid}-quality`}>
                WebP quality
              </label>
              <span className="chop-val">{opts.quality}</span>
            </div>
            <input
              id={`${uid}-quality`}
              className="chop-range"
              type="range"
              min={QUALITY_MIN}
              max={QUALITY_MAX}
              value={opts.quality}
              disabled={running}
              onChange={(e) => setQuality(Number(e.target.value))}
              style={{ '--fill': qualityFill } as React.CSSProperties}
            />
          </div>

          <div className="chop-field">
            <div className="chop-row">
              <span className="chop-label" id={`${uid}-wm-label`}>
                Watermark
              </span>
              <div className="chop-seg" role="group" aria-labelledby={`${uid}-wm-label`}>
                {WATERMARK_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={running}
                    aria-pressed={opts.watermarkMode === m.id}
                    onClick={() => setWatermarkMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {opts.watermarkMode === 'text' && (
              <textarea
                className="chop-text"
                rows={2}
                value={opts.watermarkText}
                disabled={running}
                placeholder="Editorial Seal text (e.g. Cassandra)"
                aria-label="Teks watermark Editorial Seal"
                onChange={(e) => setOpts((o) => ({ ...o, watermarkText: e.target.value }))}
              />
            )}

            {opts.watermarkMode === 'png' && (
              <div className="chop-wm-png">
                <input
                  ref={wmInputRef}
                  type="file"
                  accept=".png,image/png"
                  className="sr-only"
                  aria-label="Pilih berkas PNG watermark transparan"
                  onChange={(e) => {
                    void pickWatermarkPng(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button type="button" className="chop-btn" disabled={running} onClick={() => wmInputRef.current?.click()}>
                  {opts.watermarkPngName ? 'Change PNG' : 'Choose transparent PNG'}
                </button>
                <span className="chop-wm-name" title={opts.watermarkPngName ?? undefined}>
                  {opts.watermarkPngName ?? 'No PNG chosen'}
                </span>
                {opts.watermarkPngName && (
                  <button type="button" className="chop-icon-btn" disabled={running} onClick={clearWatermarkPng} aria-label="Hapus PNG watermark" title="Hapus watermark">
                    ×
                  </button>
                )}
              </div>
            )}

            {wmReadError && (
              <p className="chop-err" role="alert">
                {wmReadError}
              </p>
            )}

            {opts.watermarkMode !== 'none' && (
              <div className="chop-sub-field">
                <div className="chop-row">
                  <label className="chop-label" htmlFor={`${uid}-opacity`}>
                    Opacity
                  </label>
                  <span className="chop-val">{opacityPct}%</span>
                </div>
                <input
                  id={`${uid}-opacity`}
                  className="chop-range"
                  type="range"
                  min={0}
                  max={100}
                  value={opacityPct}
                  disabled={running}
                  onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                  style={{ '--fill': opacityFill } as React.CSSProperties}
                />
              </div>
            )}
          </div>

          <div className="chop-field">
            <div className="chop-row">
              <span className="chop-label" id={`${uid}-existing-label`}>
                Existing output
              </span>
              <div className="chop-seg" role="group" aria-labelledby={`${uid}-existing-label`}>
                {EXISTING_POLICIES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={running}
                    aria-pressed={opts.existingPolicy === p.id}
                    onClick={() => setExistingPolicy(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {optionError && (
          <p className="chop-err" role="alert">
            {OPTION_ERROR_MESSAGES[optionError]}
          </p>
        )}

        <div className="chop-actions">
          <button type="button" className="chop-go" disabled={!canRun} onClick={() => void runBatch()}>
            {actionLabel}
          </button>
          <button
            type="button"
            className="chop-dry"
            disabled={!canPlan}
            onClick={runDryRun}
            aria-label="Pratinjau rencana batch tanpa menjalankan konversi"
          >
            Dry run
          </button>
        </div>

        {running && plannedTotal > 0 && (
          <div className="chop-progress" role="progressbar" aria-label="Progres konversi gambar" aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={plannedTotal}>
            <span style={{ width: `${Math.round((doneCount / plannedTotal) * 100)}%` }} />
          </div>
        )}

        {dryPlan && (
          <section className="chop-summary" aria-label="Ringkasan rencana dry run" role="status">
            <div className="chop-summary-meta">
              <strong>Dry run</strong>
              <span>{dryPlan.planned} planned</span>
              {dryPlan.skipped > 0 && <span>· {dryPlan.skipped} skipped</span>}
              {dryPlan.conflicts > 0 && <span className="chop-savings is-saved">{dryPlan.conflicts} conflict</span>}
            </div>
          </section>
        )}

        {summary && !dryPlan && (
          <section className="chop-summary" aria-label="Ringkasan hasil batch">
            <div className="chop-summary-meta">
              <strong>
                {summary.succeeded} done{summary.skipped > 0 ? ` · ${summary.skipped} skipped` : ''}{summary.failed > 0 ? ` · ${summary.failed} failed` : ''}
              </strong>
              <span>{(summary.elapsedMs / 1000).toFixed(2)}s</span>
              {summary.succeeded > 0 && (
                <span className={`chop-savings${summary.savedBytes >= 0 ? ' is-saved' : ''}`}>
                  {summary.savedBytes >= 0
                    ? `Saved ${formatBytes(summary.savedBytes)} (${Math.round(summary.savingsPercent)}%)`
                    : `${formatBytes(-summary.savedBytes)} larger`}
                </span>
              )}
            </div>
            {readyOutputs.length > 1 && (
              <button type="button" className="chop-btn is-accent" onClick={downloadZip} aria-label="Unduh semua hasil sebagai arsip ZIP">
                Download ZIP ({readyOutputs.length})
              </button>
            )}
          </section>
        )}

        {items.length > 0 && (
          <ul className="chop-list" aria-label="Daftar berkas gambar">
            {items.map((item) => {
              const delta =
                (item.status === 'done' || item.status === 'skipped') && item.outputBytes !== undefined
                  ? savingsPercent(item.inputBytes, item.outputBytes)
                  : null;
              return (
                <li key={item.id} className={`chop-item is-${item.status}${item.planStatus === 'conflict' ? ' is-error' : ''}`}>
                  <div className="chop-thumb" aria-hidden={!item.previewUrl}>
                    {item.previewUrl ? (
                      <img src={item.previewUrl} alt={`Pratinjau ${item.outputName}`} />
                    ) : (
                      <span className="chop-thumb-ext">{item.file.name.split('.').pop()?.toUpperCase() || 'IMG'}</span>
                    )}
                  </div>
                  <div className="chop-item-body">
                    <span className="chop-item-name" title={item.bytes ? item.outputName : item.file.name}>
                      {item.bytes ? item.outputName : item.file.name}
                    </span>
                    {item.planStatus ? (
                      <span className={item.planStatus === 'conflict' ? 'chop-item-err' : 'chop-item-meta'}>
                        {item.planStatus === 'planned'
                          ? `Planned → ${item.outputName}`
                          : item.planStatus === 'skipped'
                            ? `Skipped · ${item.planReason ?? 'Output already exists'}`
                            : `Conflict · ${item.planReason ?? 'Target conflict'}`}
                      </span>
                    ) : (item.status === 'done' || item.status === 'skipped') && item.outputBytes !== undefined ? (
                      <span className="chop-item-meta">
                        {item.status === 'skipped' ? 'Skipped · ' : ''}
                        {item.width}×{item.height} · {formatBytes(item.inputBytes)} → {formatBytes(item.outputBytes)}
                        {delta !== null && (
                          <em className={`chop-delta${delta >= 0 ? ' is-saved' : ''}`}>
                            {delta >= 0 ? `${Math.round(delta)}% smaller` : `${Math.round(-delta)}% larger`}
                          </em>
                        )}
                      </span>
                    ) : item.status === 'error' ? (
                      <span className="chop-item-err">{item.error ?? 'Could not convert this file.'}</span>
                    ) : (
                      <span className="chop-item-meta">
                        {formatBytes(item.inputBytes)} · {item.status === 'processing' ? 'Working…' : 'Queued'}
                      </span>
                    )}
                  </div>
                  <div className="chop-item-actions">
                    {item.bytes ? (
                      <button
                        type="button"
                        className="chop-save"
                        onClick={() => downloadOne(item)}
                        aria-label={`Unduh ${item.outputName}`}
                        title="Unduh WebP"
                      >
                        Save
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="chop-icon-btn"
                        disabled={running}
                        onClick={() => removeItem(item.id)}
                        aria-label={`Hapus ${item.file.name} dari antrean`}
                        title="Hapus dari antrean"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
