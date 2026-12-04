import type { AppId } from '../types/os';

/**
 * Posisi ikon desktop Vault (murni). Posisi = titik tengah ikon sebagai pecahan 0..1 dari area desk,
 * sehingga tetap bermakna saat ukuran layar berubah atau layar diputar.
 */
export type DeskPos = { x: number; y: number };
export type DeskLayout = Record<AppId, DeskPos>;

/** Kunci localStorage susunan ikon (Home). */
export const DESK_KEY = 'suite.desk.v1';
/** Geser lebih dekat dari ini = klik (buka app), bukan seret. */
export const DRAG_THRESHOLD_PX = 6;

/** Susunan bawaan: tersebar organik di bawah teks hero. */
export function defaultLayout(): DeskLayout {
  return {
    lemma: { x: 0.26, y: 0.32 },
    synthesis: { x: 0.4, y: 0.56 },
    conway: { x: 0.54, y: 0.26 },
    subset: { x: 0.68, y: 0.6 },
    wishy: { x: 0.8, y: 0.34 },
  };
}

/** Satu sumbu: tengah ikon dijaga setengah ikon dari tepi; area lebih kecil dari ikon → tengah. */
function clampAxis(v: number, span: number, icon: number) {
  const half = icon / 2;
  if (span <= icon) return 0.5;
  return Math.min(Math.max(v, half / span), 1 - half / span);
}

/** Tarik posisi kembali ke dalam area sehingga seluruh ikon (`icon` px) terlihat. */
export function clampPos(p: DeskPos, area: { w: number; h: number }, icon: number): DeskPos {
  return { x: clampAxis(p.x, area.w, icon), y: clampAxis(p.y, area.h, icon) };
}

const isFrac = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;

/**
 * Baca susunan tersimpan. Rusak, bukan objek, nilai bukan pecahan 0..1, atau ada id yang kurang
 * → null (pemanggil memakai defaultLayout). Id yang sudah tidak ada dibuang.
 */
export function parseLayout(raw: string | null, ids: readonly AppId[]): DeskLayout | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const src = data as Record<string, unknown>;
  const out = {} as DeskLayout;
  for (const id of ids) {
    const p = src[id];
    if (typeof p !== 'object' || p === null) return null;
    const { x, y } = p as Record<string, unknown>;
    if (!isFrac(x) || !isFrac(y)) return null;
    out[id] = { x, y };
  }
  return out;
}

export const serializeLayout = (l: DeskLayout): string => JSON.stringify(l);

/** Pergeseran pointer sudah cukup jauh untuk dianggap seret. */
export const isDrag = (dx: number, dy: number): boolean => Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;
