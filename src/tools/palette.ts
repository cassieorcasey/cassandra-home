/**
 * Palet "Mist segar" desktop Projects (/tools/), disetujui pemilik. Nilai yang sama ditulis di
 * tools.css (`--tw-*`, `--glyph-*`) dan globals.css (tint ubin project): ubah kedua sisi bersamaan.
 * Tes kontras di palette.test.ts menjaga glyph duotone tetap terbaca.
 */
export const MIST = {
  skyTop: '#f7fbff',
  skyBottom: '#d6e4f2',
  sun: '#ffffff',
  /** bukit belakang → depan */
  hills: ['#b9cde4', '#a3bcda', '#8ea9cc'],
  /** ubin project (warna terpekat dari gradasinya) */
  tileTint: '#d6e4f2',
  /** bentuk utama & aksen glyph di atas ubin terang (ubin tetap terang di tema gelap) */
  glyphInk: '#4f6386',
  glyphAccent: '#8fa5c6',
  /** glyph folder Projects di kartu gelap */
  glyphInkDark: '#d6e0ee',
  glyphAccentDark: '#7f95ba',
  cardDark: '#1e1a21',
  /** nada isi tool (LocalKey, Calculator): pucat → pekat; teks di atasnya tetap --ink */
  mist1: '#eef4fa',
  mist2: '#d6e4f2',
  mist3: '#b9cde4',
  mist1Dark: '#1a2333',
  mist2Dark: '#243450',
  mist3Dark: '#2f4566',
  /** --ink globals.css (terang / gelap), untuk tes kontras */
  ink: '#2b252c',
  inkDark: '#efe6ec',
} as const;
