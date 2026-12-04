import type { Box } from './flip';

/**
 * Layar sambut Home (murni): sapaan + wordmark tampil sekali per sesi browser, lalu wordmark
 * menyusut ke tanda ◆ di pulau sistem.
 */

/** Kunci sessionStorage: '1' = layar sambut sudah dilihat di sesi ini. */
export const WELCOME_KEY = 'suite.welcome.v1';
/** Layar sambut menutup sendiri setelah ini (wordmark + ombak selesai tergambar ±1,7 dtk). */
export const WELCOME_AUTO_MS = 2400;
/** Terbang wordmark ke tanda pulau. */
export const WELCOME_FLY_MS = 420;

/** Nilai tersimpan → layar sambut perlu tampil. */
export const shouldWelcome = (raw: string | null): boolean => raw !== '1';

/**
 * Kotak tujuan wordmark: rasio wordmark dipertahankan, tinggi sama dengan tanda, dan pusatnya
 * di pusat tanda (skala seragam, jadi huruf tidak gepeng saat menyusut).
 */
export function landingBox(word: Box, mark: Box): Box {
  if (word.height <= 0) return mark;
  const height = mark.height;
  const width = (word.width * height) / word.height;
  return {
    left: mark.left + mark.width / 2 - width / 2,
    top: mark.top + mark.height / 2 - height / 2,
    width,
    height,
  };
}
