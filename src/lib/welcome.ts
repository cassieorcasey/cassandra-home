/**
 * Layar sambut Home (murni): sapaan + wordmark tampil sekali per sesi browser, lalu wordmark
 * mendarat di judul tetap halaman Vault.
 */

/** Kunci sessionStorage: '1' = layar sambut sudah dilihat di sesi ini. */
export const WELCOME_KEY = 'suite.welcome.v1';
/** Layar sambut menutup sendiri setelah ini (wordmark + ombak selesai tergambar ±1,7 dtk). */
export const WELCOME_AUTO_MS = 2400;
/** Terbang wordmark ke judul halaman. */
export const WELCOME_FLY_MS = 420;

/** Nilai tersimpan → layar sambut perlu tampil. */
export const shouldWelcome = (raw: string | null): boolean => raw !== '1';
