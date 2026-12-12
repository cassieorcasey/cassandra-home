/** Seperti landing.js cutefish: halaman memudar dulu (body.page-is-exiting, 240 ms), pindah setelah 220 ms. */
const EXIT_MS = 220;
let leaving = false;

/** Pindah halaman dengan fade-out ala cutefish (reduced motion: langsung). Dipakai Home → Tools dan sebaliknya. */
export function leaveTo(url: string, reduced: boolean) {
  if (leaving) return;
  leaving = true;
  if (reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return window.location.assign(url);
  // tirai lavender di html (globals.css) tampil saat body memudar
  document.documentElement.classList.add('is-leaving');
  document.body.classList.add('page-is-exiting');
  window.setTimeout(() => window.location.assign(url), EXIT_MS);
}

/** Kembali lewat tombol Back dari bfcache: buang sisa fade-out supaya halaman tidak tampil kosong. */
export function clearExitOnRestore() {
  const on = (e: PageTransitionEvent) => {
    if (!e.persisted) return;
    leaving = false;
    document.body.classList.remove('page-is-exiting');
    document.documentElement.classList.remove('is-leaving');
  };
  window.addEventListener('pageshow', on);
  return () => window.removeEventListener('pageshow', on);
}

