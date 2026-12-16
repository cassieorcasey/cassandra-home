/*
 * Logika murni untuk tool Chop di /tools/: validasi opsi, format nama/ukuran WebP,
 * ringkasan batch, serta pembungkus arsip ZIP metode STORE (tanpa dependensi eksternal).
 * Pemrosesan gambar sebenarnya tetap dijalankan oleh processor.py asli lewat Pyodide + Pillow di worker.
 */

export type WatermarkMode = 'none' | 'text' | 'png';
export type ExistingPolicy = 'replace' | 'skip' | 'error';
export type PlanStatus = 'planned' | 'skipped' | 'conflict';

export const CHOP_VERSION = 'Slice 0.2.5';
export const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.bmp'] as const;
export const ACCEPT_ATTR = '.jpg,.jpeg,.png,.bmp,image/jpeg,image/png,image/bmp';
export const WIDTH_PRESETS = [1280, 1920, 2560] as const;

export const WIDTH_MIN = 1;
export const WIDTH_MAX = 16000;
export const QUALITY_MIN = 1;
export const QUALITY_MAX = 100;
export const OPACITY_MIN = 0;
export const OPACITY_MAX = 1;

export interface ChopOptions {
  maxWidth: number;
  quality: number;
  watermarkMode: WatermarkMode;
  watermarkText: string;
  watermarkPngName: string | null;
  opacity: number;
  existingPolicy: ExistingPolicy;
}

export const DEFAULTS: ChopOptions = {
  maxWidth: 1920,
  quality: 82,
  watermarkMode: 'none',
  watermarkText: '',
  watermarkPngName: null,
  opacity: 0.35,
  existingPolicy: 'replace',
};

export type ChopOptionError =
  | 'widthInvalid'
  | 'qualityInvalid'
  | 'opacityInvalid'
  | 'watermarkTextEmpty'
  | 'watermarkPngMissing';

export const OPTION_ERROR_MESSAGES: Record<ChopOptionError, string> = {
  widthInvalid: `Max width must be between ${WIDTH_MIN} and ${WIDTH_MAX} px.`,
  qualityInvalid: `Quality must be between ${QUALITY_MIN} and ${QUALITY_MAX}.`,
  opacityInvalid: 'Opacity must be between 0% and 100%.',
  watermarkTextEmpty: 'Type watermark text or switch watermark off.',
  watermarkPngMissing: 'Pick a transparent PNG or switch watermark off.',
};

export interface ChopOutcome {
  ok: boolean;
  skipped?: boolean;
  inputBytes: number;
  outputBytes: number;
}

export interface ChopSummary {
  succeeded: number;
  failed: number;
  skipped: number;
  inputBytes: number;
  outputBytes: number;
  savedBytes: number;
  savingsPercent: number;
  elapsedMs: number;
}

export interface PlanInput {
  fileId: string;
  name: string;
  hasOutput: boolean;
}

export interface PlannedFile {
  fileId: string;
  sourceName: string;
  outputName: string;
  status: PlanStatus;
  reason?: string;
}

export interface ChopPlan {
  items: readonly PlannedFile[];
  planned: number;
  skipped: number;
  conflicts: number;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

/** Ambil nama berkas terakhir tanpa awalan path direktori (POSIX maupun Windows). */
function baseNameOf(raw: string): string {
  const parts = raw.trim().split(/[/\\]/);
  return parts[parts.length - 1] ?? '';
}

/** Periksa apakah nama berkas berakhiran ekstensi gambar yang didukung Chop (tidak peka huruf besar/kecil). */
export function isSupportedImage(filename: string): boolean {
  const base = baseNameOf(filename).toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => base.length > ext.length && base.endsWith(ext));
}

export const clampWidth = (n: number): number =>
  Number.isFinite(n) ? Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, Math.trunc(n))) : DEFAULTS.maxWidth;

export const clampQuality = (n: number): number =>
  Number.isFinite(n) ? Math.min(QUALITY_MAX, Math.max(QUALITY_MIN, Math.trunc(n))) : DEFAULTS.quality;

export const clampOpacity = (n: number): number =>
  Number.isFinite(n) ? Math.round(Math.min(OPACITY_MAX, Math.max(OPACITY_MIN, n)) * 100) / 100 : DEFAULTS.opacity;

/** Validasi opsi sebelum dikirim ke worker Python. */
export function validateChopOptions(opts: ChopOptions): ChopOptionError | null {
  if (!Number.isInteger(opts.maxWidth) || opts.maxWidth < WIDTH_MIN || opts.maxWidth > WIDTH_MAX) return 'widthInvalid';
  if (!Number.isInteger(opts.quality) || opts.quality < QUALITY_MIN || opts.quality > QUALITY_MAX) return 'qualityInvalid';
  if (!Number.isFinite(opts.opacity) || opts.opacity < OPACITY_MIN || opts.opacity > OPACITY_MAX) return 'opacityInvalid';
  if (opts.watermarkMode === 'text' && !opts.watermarkText.trim()) return 'watermarkTextEmpty';
  if (opts.watermarkMode === 'png' && !opts.watermarkPngName) return 'watermarkPngMissing';
  return null;
}

/** Ubah nama berkas sumber menjadi nama keluaran `.webp` tanpa path direktori. */
export function outputWebpName(inputName: string): string {
  const base = baseNameOf(inputName);
  if (!base) return 'image.webp';
  const dot = base.lastIndexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : base;
  return `${stem || 'image'}.webp`;
}

/**
 * Rencana batch Slice 0.2.1 (meniru `plan_batch` di `batch.py`):
 * 1. Benturan nama target `.webp` (tidak peka kapitalisasi) selalu menjadi `conflict` pada semua kebijakan.
 * 2. Jika target sudah punya hasil sebelumnya (`hasOutput`): `replace` memproses ulang, `skip` melewati, `error` menandai konflik.
 */
export function planChopBatch(files: readonly PlanInput[], existing: ExistingPolicy = 'replace'): ChopPlan {
  const counts = new Map<string, number>();
  const outputs = files.map((f) => outputWebpName(f.name));
  for (const out of outputs) {
    const key = out.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  let planned = 0;
  let skipped = 0;
  let conflicts = 0;

  const items: PlannedFile[] = files.map((file, i) => {
    const outputName = outputs[i];
    if ((counts.get(outputName.toLowerCase()) ?? 0) > 1) {
      conflicts += 1;
      return {
        fileId: file.fileId,
        sourceName: file.name,
        outputName,
        status: 'conflict',
        reason: `Name collision on ${outputName}`,
      };
    }
    if (file.hasOutput) {
      if (existing === 'skip') {
        skipped += 1;
        return {
          fileId: file.fileId,
          sourceName: file.name,
          outputName,
          status: 'skipped',
          reason: 'Output already exists',
        };
      }
      if (existing === 'error') {
        conflicts += 1;
        return {
          fileId: file.fileId,
          sourceName: file.name,
          outputName,
          status: 'conflict',
          reason: 'Output already exists',
        };
      }
    }
    planned += 1;
    return {
      fileId: file.fileId,
      sourceName: file.name,
      outputName,
      status: 'planned',
    };
  });

  return { items, planned, skipped, conflicts };
}

/** Format ukuran byte memakai satuan SI (1 MB = 1.000.000 byte, mengikuti README Chop). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes)) return '0 B';
  const neg = bytes < 0;
  const abs = Math.abs(bytes);
  const prefix = neg ? '-' : '';
  if (abs < 1000) return `${prefix}${Math.round(abs)} B`;
  if (abs < 1_000_000) return `${prefix}${(abs / 1000).toFixed(1)} KB`;
  if (abs < 1_000_000_000) return `${prefix}${(abs / 1_000_000).toFixed(2)} MB`;
  return `${prefix}${(abs / 1_000_000_000).toFixed(2)} GB`;
}

/** Persentase penghematan ukuran; nilai negatif berarti hasil WebP lebih besar dari sumber. */
export function savingsPercent(inBytes: number, outBytes: number): number {
  if (!Number.isFinite(inBytes) || !Number.isFinite(outBytes) || inBytes <= 0) return 0;
  return ((inBytes - outBytes) / inBytes) * 100;
}

/** Ringkasan batch: penghematan hanya dihitung dari pasangan input/output yang berhasil (item skipped dikecualikan). */
export function summarizeResults(results: readonly ChopOutcome[], elapsedMs: number): ChopSummary {
  let succeeded = 0;
  let failed = 0;
  let skipped = 0;
  let inputBytes = 0;
  let outputBytes = 0;
  for (const r of results) {
    if (r.skipped) {
      skipped += 1;
    } else if (r.ok) {
      succeeded += 1;
      inputBytes += Math.max(0, r.inputBytes);
      outputBytes += Math.max(0, r.outputBytes);
    } else {
      failed += 1;
    }
  }
  const savedBytes = inputBytes - outputBytes;
  return {
    succeeded,
    failed,
    skipped,
    inputBytes,
    outputBytes,
    savedBytes,
    savingsPercent: savingsPercent(inputBytes, outputBytes),
    elapsedMs: Math.max(0, elapsedMs),
  };
}

// ---- CRC32 & ZIP metode STORE (0) murni ----

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

/** Hitung CRC-32 IEEE 802.3 (unsigned 32-bit) untuk header ZIP. */
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function uniqueZipName(rawName: string, usedLower: Set<string>): string {
  const clean = baseNameOf(rawName) || 'image.webp';
  if (!usedLower.has(clean.toLowerCase())) {
    usedLower.add(clean.toLowerCase());
    return clean;
  }
  const dot = clean.lastIndexOf('.');
  const stem = dot > 0 ? clean.slice(0, dot) : clean;
  const ext = dot > 0 ? clean.slice(dot) : '';
  let n = 1;
  while (usedLower.has(`${stem} (${n})${ext}`.toLowerCase())) n += 1;
  const next = `${stem} (${n})${ext}`;
  usedLower.add(next.toLowerCase());
  return next;
}

const UTF8_FLAG = 0x0800;
const DOS_DATE_1980 = 0x0021; // 1980-01-01

/**
 * Bangun arsip ZIP valid metode STORE (tanpa kompresi ulang karena WebP sudah terkompresi).
 * Nama berkas yang bentrok (tidak peka huruf besar/kecil) dideduplikasi otomatis menjadi `nama (1).webp`.
 */
export function buildStoredZip(entries: readonly ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const usedNames = new Set<string>();
  const prepared = entries.map((entry) => {
    const name = uniqueZipName(entry.name, usedNames);
    const nameBytes = encoder.encode(name);
    const crc = crc32(entry.data);
    return { nameBytes, data: entry.data, crc };
  });

  let localTotal = 0;
  let centralTotal = 0;
  for (const p of prepared) {
    localTotal += 30 + p.nameBytes.length + p.data.length;
    centralTotal += 46 + p.nameBytes.length;
  }

  const out = new Uint8Array(localTotal + centralTotal + 22);
  const view = new DataView(out.buffer);
  const offsets: number[] = [];

  let pos = 0;
  for (const p of prepared) {
    offsets.push(pos);
    // Local file header
    view.setUint32(pos, 0x04034b50, true);
    view.setUint16(pos + 4, 20, true); // version needed 2.0
    view.setUint16(pos + 6, UTF8_FLAG, true);
    view.setUint16(pos + 8, 0, true); // method 0 = STORE
    view.setUint16(pos + 10, 0, true); // mod time
    view.setUint16(pos + 12, DOS_DATE_1980, true); // mod date
    view.setUint32(pos + 14, p.crc, true);
    view.setUint32(pos + 18, p.data.length, true);
    view.setUint32(pos + 22, p.data.length, true);
    view.setUint16(pos + 26, p.nameBytes.length, true);
    view.setUint16(pos + 28, 0, true); // extra length
    pos += 30;
    out.set(p.nameBytes, pos);
    pos += p.nameBytes.length;
    out.set(p.data, pos);
    pos += p.data.length;
  }

  const centralOffset = pos;
  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i];
    // Central directory header
    view.setUint32(pos, 0x02014b50, true);
    view.setUint16(pos + 4, 20, true); // version made by
    view.setUint16(pos + 6, 20, true); // version needed
    view.setUint16(pos + 8, UTF8_FLAG, true);
    view.setUint16(pos + 10, 0, true); // method 0 = STORE
    view.setUint16(pos + 12, 0, true); // mod time
    view.setUint16(pos + 14, DOS_DATE_1980, true); // mod date
    view.setUint32(pos + 16, p.crc, true);
    view.setUint32(pos + 20, p.data.length, true);
    view.setUint32(pos + 24, p.data.length, true);
    view.setUint16(pos + 28, p.nameBytes.length, true);
    view.setUint16(pos + 30, 0, true); // extra length
    view.setUint16(pos + 32, 0, true); // comment length
    view.setUint16(pos + 34, 0, true); // disk number start
    view.setUint16(pos + 36, 0, true); // internal file attributes
    view.setUint32(pos + 38, 0, true); // external file attributes
    view.setUint32(pos + 42, offsets[i], true);
    pos += 46;
    out.set(p.nameBytes, pos);
    pos += p.nameBytes.length;
  }

  // End of central directory record
  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true);
  view.setUint16(pos + 6, 0, true);
  view.setUint16(pos + 8, prepared.length, true);
  view.setUint16(pos + 10, prepared.length, true);
  view.setUint32(pos + 12, centralTotal, true);
  view.setUint32(pos + 16, centralOffset, true);
  view.setUint16(pos + 20, 0, true);

  return out;
}
