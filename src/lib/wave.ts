/** Garis bergelombang di bawah "cassandra" (Squiggle) dan di dialog Tools: viewBox 300×18. */
const HALVES = 8; // empat gelombang penuh, seperti referensi
const HALF = 294 / HALVES;

/** Gelombang dari x = 3 sampai tepat 297, diam setelah tergambar. */
function wavePath() {
  let d = `M 3 9 Q ${3 + HALF / 2} 3 ${3 + HALF} 9`;
  for (let k = 2; k <= HALVES; k++) d += ` T ${+(3 + k * HALF).toFixed(2)} 9`;
  return d;
}
export const WAVE_D = wavePath();
