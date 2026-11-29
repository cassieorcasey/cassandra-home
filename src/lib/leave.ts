/** Seperti landing.js cutefish: halaman memudar dulu (body.page-is-exiting, 240 ms), pindah setelah 220 ms. */
const EXIT_MS = 220;

/** Pindah halaman dengan fade-out ala cutefish (reduced motion: langsung). Dipakai Home → Tools dan sebaliknya. */
export function leaveTo(url: string, reduced: boolean) {
  if (reduced) return window.location.assign(url);
  document.body.classList.add('page-is-exiting');
  window.setTimeout(() => window.location.assign(url), EXIT_MS);
}

/** Kembali lewat tombol Back dari bfcache: buang sisa fade-out supaya halaman tidak tampil kosong. */
export function clearExitOnRestore() {
  const on = (e: PageTransitionEvent) => {
    if (e.persisted) document.body.classList.remove('page-is-exiting');
  };
  window.addEventListener('pageshow', on);
  return () => window.removeEventListener('pageshow', on);
}

