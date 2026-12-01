const HALVES = 8; // empat gelombang penuh, seperti cutefish

/**
 * Garis bergelombang di bawah "cassandra" (Squiggle), dalam piksel asli `w`×`h` supaya tidak melar:
 * dari x = 0 sampai w, titik kendali 0.42·h dari garis tengah (sama dengan squiggle cutefish).
 */
export function squigglePath(w: number, h: number): string {
  const half = w / HALVES;
  const mid = h / 2;
  const ctrl = 0.42 * h;
  let d = `M 0 ${mid.toFixed(2)}`;
  for (let k = 0; k < HALVES; k++) {
    const cy = k % 2 === 0 ? mid - ctrl : mid + ctrl;
    d += ` Q ${(half * k + half / 2).toFixed(2)} ${cy.toFixed(2)} ${(half * (k + 1)).toFixed(2)} ${mid.toFixed(2)}`;
  }
  return d;
}

/** Panjang gelombang dan simpangan gelombang progres dialog Tools (drawWave di landing.js cutefish). */
const LIVE_WAVELENGTH = 32;
const LIVE_AMP = 2.5;

/**
 * Gelombang progres yang "hidup": sinus digambar dari kiri sampai `ratio` lebar, fasenya bergeser
 * satu putaran per detik (`nowMs`). Lurus di 2% awal dan akhir, seperti cutefish.
 */
export function liveWave(w: number, h: number, ratio: number, nowMs: number): string {
  const mid = h / 2;
  const amp = ratio <= 0.02 || ratio >= 0.98 ? 0 : LIVE_AMP;
  const end = Math.max(2, w * ratio);
  const phase = (nowMs / 1000) * Math.PI * 2;
  const step = LIVE_WAVELENGTH / 8;
  const pts: [number, number][] = [];
  for (let x = 0; x <= end; x += step) pts.push([x, mid + amp * Math.sin((x / LIVE_WAVELENGTH) * Math.PI * 2 + phase)]);
  if (pts.length < 2) pts.push([end, mid]);
  let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 1; i < pts.length; i++) {
    const cx = (pts[i - 1][0] + pts[i][0]) / 2;
    const cy = (pts[i - 1][1] + pts[i][1]) / 2;
    d += ` Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`;
  }
  return d;
}
