import type { HomeLang } from '../lib/homeCopy';
import type { Runnable, SubfolderId, WorkspaceFolder } from './tools';

export interface LabCopy {
  folders: Record<WorkspaceFolder, string>;
  subfolders: Record<SubfolderId, { name: string; tagline: string }>;
  runnableTaglines: Record<Runnable['id'], string>;
  clock: {
    ariaLabel: string;
    eyebrow: string;
    switchZone: string;
    switchZoneSr: (zone: string) => string;
  };
  dock: {
    ariaLabel: string;
    restore: (label: string) => string;
  };
  zoneNav: {
    left: string;
    right: string;
  };
  folderModal: {
    backAria: string;
    backTitle: string;
    closeAria: (title: string) => string;
    closeTitle: string;
  };
  window: {
    loading: (name: string) => string;
    reset: string;
    minimize: (title: string) => string;
    minimizeTitle: string;
    close: (title: string) => string;
    closeTitle: string;
  };
  projects: {
    windowTitle: string;
    searchLabel: string;
    searchPlaceholder: string;
    filterLabel: string;
    allCount: (count: number) => string;
    allHeading: string;
    pillarHeading: (label: string) => string;
    emptyQuery: (q: string) => string;
    emptyPillar: string;
    back: string;
    backAria: string;
    architecture: string;
    version: string;
    language: string;
    format: string;
    runHere: string;
    openNewTab: string;
    noWebDemo: string;
    copy: string;
    copied: string;
    copyAria: string;
    downloadZip: string;
    viewOnGithub: string;
  };
}

export const LAB_COPY: Record<HomeLang, LabCopy> = {
  en: {
    folders: {
      projects: 'Projects',
      tools: 'Python Tools',
      models: 'Model Tools',
    },
    subfolders: {
      media: {
        name: 'Media Tools',
        tagline: 'Resize, stamp, and turn images into WebP.',
      },
    },
    runnableTaglines: {
      localkey: 'Generate a strong password right here.',
      calculator: 'A scientific calculator, worked out in Python.',
      ideavault: 'Catch an idea, keep it as markdown.',
      chop: 'Shrink images, add a mark, save as WebP.',
      vertex: 'Explore ticket prices and overbooking risk.',
    },
    clock: {
      ariaLabel: 'Clock',
      eyebrow: 'My time right now:',
      switchZone: 'Switch time zone',
      switchZoneSr: (zone) => `. Switch time zone, currently ${zone}`,
    },
    dock: {
      ariaLabel: 'App dock',
      restore: (label) => `Restore ${label}`,
    },
    zoneNav: {
      left: 'Slide left',
      right: 'Slide right',
    },
    folderModal: {
      backAria: 'Back to previous folder',
      backTitle: 'Back',
      closeAria: (title) => `Close ${title} folder`,
      closeTitle: 'Close',
    },
    window: {
      loading: (name) => `Loading ${name}…`,
      reset: 'Reset',
      minimize: (title) => `Minimize ${title}`,
      minimizeTitle: 'Minimize (Esc)',
      close: (title) => `Close ${title}`,
      closeTitle: 'Close',
    },
    projects: {
      windowTitle: 'Projects',
      searchLabel: 'Search projects',
      searchPlaceholder: 'Search projects, domains, or tech…',
      filterLabel: 'Filter projects by pillar',
      allCount: (count) => `All (${count})`,
      allHeading: 'All Projects',
      pillarHeading: (label) => `${label} Pillar`,
      emptyQuery: (q) => `No project matches “${q}”.`,
      emptyPillar: 'No projects in this pillar yet.',
      back: 'Back',
      backAria: 'Back to project list',
      architecture: 'Architecture:',
      version: 'Version',
      language: 'Language',
      format: 'Format',
      runHere: 'Run it here',
      openNewTab: 'Open in a new tab',
      noWebDemo: 'No web demo yet.',
      copy: 'Copy',
      copied: 'Copied',
      copyAria: 'Copy command',
      downloadZip: 'Download ZIP',
      viewOnGithub: 'View on GitHub',
    },
  },
  id: {
    folders: {
      projects: 'Proyek',
      tools: 'Alat Python',
      models: 'Alat Model',
    },
    subfolders: {
      media: {
        name: 'Alat Media',
        tagline: 'Ubah ukuran, beri stempel, dan simpan gambar ke WebP.',
      },
    },
    runnableTaglines: {
      localkey: 'Buat kata sandi kuat langsung di sini.',
      calculator: 'Kalkulator ilmiah yang dihitung dengan Python.',
      ideavault: 'Tangkap ide cepat, simpan sebagai markdown.',
      chop: 'Kecilkan gambar, beri tanda air, simpan sebagai WebP.',
      vertex: 'Jelajahi harga tiket dan risiko overbooking.',
    },
    clock: {
      ariaLabel: 'Jam',
      eyebrow: 'Waktuku sekarang:',
      switchZone: 'Ganti zona waktu',
      switchZoneSr: (zone) => `. Ganti zona waktu, sekarang ${zone}`,
    },
    dock: {
      ariaLabel: 'Dok aplikasi',
      restore: (label) => `Pulihkan ${label}`,
    },
    zoneNav: {
      left: 'Geser ke kiri',
      right: 'Geser ke kanan',
    },
    folderModal: {
      backAria: 'Kembali ke folder sebelumnya',
      backTitle: 'Kembali',
      closeAria: (title) => `Tutup folder ${title}`,
      closeTitle: 'Tutup',
    },
    window: {
      loading: (name) => `Memuat ${name}…`,
      reset: 'Atur ulang',
      minimize: (title) => `Kecilkan ${title}`,
      minimizeTitle: 'Kecilkan (Esc)',
      close: (title) => `Tutup ${title}`,
      closeTitle: 'Tutup',
    },
    projects: {
      windowTitle: 'Proyek',
      searchLabel: 'Cari proyek',
      searchPlaceholder: 'Cari proyek, domain, atau teknologi…',
      filterLabel: 'Saring proyek berdasarkan pilar',
      allCount: (count) => `Semua (${count})`,
      allHeading: 'Semua Proyek',
      pillarHeading: (label) => `Pilar ${label}`,
      emptyQuery: (q) => `Tidak ada proyek yang cocok dengan “${q}”.`,
      emptyPillar: 'Belum ada proyek di pilar ini.',
      back: 'Kembali',
      backAria: 'Kembali ke daftar proyek',
      architecture: 'Arsitektur:',
      version: 'Versi',
      language: 'Bahasa',
      format: 'Format',
      runHere: 'Jalankan di sini',
      openNewTab: 'Buka di tab baru',
      noWebDemo: 'Belum ada demo web.',
      copy: 'Salin',
      copied: 'Tersalin',
      copyAria: 'Salin perintah',
      downloadZip: 'Unduh ZIP',
      viewOnGithub: 'Lihat di GitHub',
    },
  },
};

export function getLabCopy(lang: HomeLang): LabCopy {
  return LAB_COPY[lang];
}
