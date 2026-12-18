import type { CatalogProjectId, CatalogTag } from '../config/catalog';

export type HomeLang = 'en' | 'id';
export type IntroPromptId = 'story' | 'local' | 'building';
export type StageToolId = 'vertex' | 'localkey' | 'ideavault';
export type StageViewTab = 'model' | 'code' | 'notes';

export interface IntroPromptItem {
  id: IntroPromptId;
  tabLabel: string;
  question: string;
  answer: string;
}

export interface CurrentlyTinkeringItem {
  id: string;
  title: string;
  note: string;
  projectId: CatalogProjectId;
  presetId?: string;
}

export interface HomeCopyBundle {
  langToggleLabel: string;
  nav: {
    read: string;
    play: string;
  };
  hero: {
    greetingPrefix: string;
    name: string;
    role: string;
    headline: string;
    lead: string;
    primaryCta: string;
    secondaryCta: string;
    aboutCta: string;
    introCardKicker: string;
    introCardHint: string;
    introPrompts: readonly IntroPromptItem[];
    tinkeringLabel: string;
    tinkeringItems: readonly CurrentlyTinkeringItem[];
    moreAboutCta: string;
  };
  stage: {
    eyebrow: string;
    inviteLead: string;
    tablistLabel: string;
    viewTabs: Record<StageViewTab, string>;
    presetLabel: string;
    openInLab: string;
    copy: string;
    copied: string;
    readFullNote: string;
    runtimeLabel: string;
    architectureLabel: string;
    tools: Record<
      StageToolId,
      {
        chapter: string;
        label: string;
        hook: string;
        marginalia: string;
      }
    >;
  };
  vertex: {
    sellUpTo: string;
    seatsAt: string;
    expectedProfitIs: string;
    withA: string;
    bumpRisk: string;
    showUpRate: string;
    baseLabel: string;
    stressLabel: string;
    ticketPrice: string;
    salesQuota: string;
    seatsUnit: string;
    profitAndRisk: string;
    withinLimit: string;
    aboveLimit: string;
    profitKpi: string;
    expectedFillKpi: string;
    bumpRiskKpi: string;
    priceAxis: string;
  };
  localkey: {
    generateA: string;
    charPassword: string;
    estimatedStrength: string;
    refresh: string;
    length: string;
    charsUnit: string;
    characterSets: string;
    auditTitle: string;
    strengthLabels: readonly [string, string, string, string];
    checks: {
      len: string;
      mix: string;
      seq: string;
      loc: string;
    };
  };
  ideavault: {
    quickCapture: string;
    pickHint: string;
    placeholder: string;
    add: string;
    connectedNotes: string;
    linkedSuffix: string;
    presets: readonly {
      id: string;
      label: string;
      root: string;
      nodes: readonly string[];
    }[];
  };
  contents: {
    heading: string;
    filterLabel: string;
    tags: Record<CatalogTag, string>;
    dossierCta: string;
    projectTaglines: Record<CatalogProjectId, string>;
  };
  about: {
    subtitle: string;
    greeting: string;
    story: string;
    interestsTitle: string;
    interests: readonly string[];
    craftTitle: string;
    craftRows: readonly { label: string; value: string }[];
    stageToolsTitle: string;
    openLab: string;
    copyEmail: string;
    copiedEmail: string;
    github: string;
  };
  projectDossier: {
    architectureTitle: string;
    runtimeLabel: string;
    designLabel: string;
    presetsTitle: string;
    openInLab: string;
    readNote: string;
    source: string;
  };
  noteArticle: {
    backToIndex: string;
    companionKicker: string;
    presetPrefix: string;
    openInLab: string;
  };
  footer: {
    lead: string;
    note: string;
    quickJump: string;
    copyEmail: string;
    copiedEmail: string;
    github: string;
    openLab: string;
  };
}

export const HOME_COPY: Record<HomeLang, HomeCopyBundle> = {
  en: {
    langToggleLabel: 'Switch Home language',
    nav: {
      read: 'Read',
      play: 'Play',
    },
    hero: {
      greetingPrefix: 'Hi, I’m',
      name: 'Cassandra Su Karpathy',
      role: 'Applied science student',
      headline: 'I turn study notes into small, playable tools.',
      lead: 'Whenever a formula or messy workflow from my applied science classes feels too fun to leave on paper, I build a tiny app around it. Drag the numbers below, test an idea, or open the Lab—everything runs offline right in your browser.',
      primaryCta: 'Try a live tool',
      secondaryCta: 'Open Lab',
      aboutCta: 'Meet Cassandra',
      introCardKicker: 'Quick hello',
      introCardHint: 'Tap a prompt',
      introPrompts: [
        {
          id: 'story',
          tabLabel: 'Why notes?',
          question: 'How do class notes turn into web apps?',
          answer:
            'Reading probability or linear algebra on paper only clicks halfway for me. I like poking the parameters and watching a system react—so I turn each topic into a small zero-backend tool.',
        },
        {
          id: 'local',
          tabLabel: 'Why offline?',
          question: 'Why run everything inside this tab?',
          answer:
            'No logins, no tracking, and no server waiting to go down. TypeScript drives the live math models while Python runs locally in Pyodide Web Workers—your notes and passwords stay yours.',
        },
        {
          id: 'building',
          tabLabel: 'Now tinkering',
          question: 'What’s on my desk right now?',
          answer:
            'Tuning Vertex’s 5% overbooking risk frontier and IdeaVault’s voice-to-Markdown mind maps. Jump straight into either one below.',
        },
      ],
      tinkeringLabel: 'On the bench',
      tinkeringItems: [
        {
          id: 'build-vertex',
          title: 'Vertex',
          note: 'Testing how far airline overbooking math can bend before bump risk spikes.',
          projectId: 'vertex',
          presetId: 'base-optimal',
        },
        {
          id: 'build-ideavault',
          title: 'IdeaVault',
          note: 'Turning messy voice & text fragments into clean Markdown mind maps.',
          projectId: 'ideavault',
          presetId: 'research',
        },
      ],
      moreAboutCta: 'More about me',
    },
    stage: {
      eyebrow: 'Interactive Notebook',
      inviteLead: 'Pick a chapter below—drag any dashed number or flip the switches to watch the math respond live.',
      tablistLabel: 'Choose a tool to test',
      viewTabs: {
        model: 'Model',
        code: 'Code',
        notes: 'Notes',
      },
      presetLabel: 'Preset',
      openInLab: 'Open in Lab',
      copy: 'Copy',
      copied: 'Copied',
      readFullNote: 'Read full note →',
      runtimeLabel: 'Runtime',
      architectureLabel: 'Architecture',
      tools: {
        vertex: {
          chapter: 'Ch. 01',
          label: 'Vertex',
          hook: 'Move price and sales quota to see where profit bends and bump risk crosses 5%.',
          marginalia: 'Fig. 1. Profit drops sharply once expected overflow hits quadratic bump penalties past 100 seats.',
        },
        localkey: {
          chapter: 'Ch. 02',
          label: 'LocalKey',
          hook: 'Adjust length and character classes. Entropy and pattern checks update immediately.',
          marginalia: 'Checks run strictly inside this browser tab with zero external API calls.',
        },
        ideavault: {
          chapter: 'Ch. 03',
          label: 'IdeaVault',
          hook: 'Pick a topic preset or capture a line to see how rough fragments connect.',
          marginalia: 'Built for low-friction drafts before promoting them into structured Markdown.',
        },
      },
    },
    vertex: {
      sellUpTo: 'Sell up to',
      seatsAt: 'seats at',
      expectedProfitIs: 'Expected profit is',
      withA: 'with a',
      bumpRisk: 'bump risk.',
      showUpRate: 'Show-up rate',
      baseLabel: 'Base 88%',
      stressLabel: 'Stress 93%',
      ticketPrice: 'Ticket price',
      salesQuota: 'Sales quota',
      seatsUnit: 'seats',
      profitAndRisk: 'Profit & bump risk',
      withinLimit: 'Within 5% limit',
      aboveLimit: 'Above 5% limit',
      profitKpi: 'Profit',
      expectedFillKpi: 'Expected fill',
      bumpRiskKpi: 'Bump risk',
      priceAxis: 'Price',
    },
    localkey: {
      generateA: 'Generate a',
      charPassword: '-character password using the sets below. Estimated strength:',
      estimatedStrength: 'Estimated strength:',
      refresh: 'Refresh',
      length: 'Length',
      charsUnit: 'chars',
      characterSets: 'Character sets',
      auditTitle: 'Pattern & entropy check',
      strengthLabels: ['Weak', 'Fair', 'Good', 'Strong'],
      checks: {
        len: 'Length at least 16 characters',
        mix: '3+ character classes enabled',
        seq: 'No adjacent duplicate characters',
        loc: 'Validated strictly on this device',
      },
    },
    ideavault: {
      quickCapture: 'Quick capture',
      pickHint: 'Pick a topic or add a line',
      placeholder: 'Write a quick note and press Enter…',
      add: 'Add',
      connectedNotes: 'Connected notes',
      linkedSuffix: 'linked',
      presets: [
        {
          id: 'research',
          label: 'Research Notes',
          root: 'Applied Math Notes',
          nodes: ['Define core assumptions', 'Run local check', 'Export clean Markdown'],
        },
        {
          id: 'study',
          label: 'Study Outline',
          root: 'Linear Algebra Review',
          nodes: ['Eigenvalues intuition', 'Matrix decomposition', 'Practice sheet'],
        },
        {
          id: 'decision',
          label: 'Decision Log',
          root: 'Tooling Trade-offs',
          nodes: ['Keep zero backend', 'Run Python in Worker', 'Store drafts offline'],
        },
      ],
    },
    contents: {
      heading: 'Contents',
      filterLabel: 'Filter projects by tag',
      tags: {
        All: 'All',
        Models: 'Models',
        Math: 'Math',
        Systems: 'Systems',
        Security: 'Security',
      },
      dossierCta: 'Dossier',
      projectTaglines: {
        vertex: 'Dynamic pricing and stochastic overbooking capacity simulator.',
        localkey: 'Offline password generator and entropy auditor that rejects weak patterns.',
        ideavault: 'Local-first thought capture that turns raw fragments into Markdown and mind maps.',
        calculator: 'Scientific expression evaluator with its own Python parser and zero eval().',
        chop: 'Batch-resize images, stamp editorial marks, and export WebP inside the browser.',
      },
    },
    about: {
      subtitle: 'Applied science student · Local-first builder',
      greeting: 'Hey! Glad you stopped by my corner of the web.',
      story:
        'I study applied science and learn best by building things I can poke at. Whenever a class note in probability, optimization, or parsing feels too good to stay static, I turn it into a small offline app—no accounts, no tracking, just clean tools running in your browser.',
      interestsTitle: 'What I love exploring',
      interests: ['Statistical Modeling', 'Decision Intelligence', 'Pricing & Risk', 'Optimization', 'Local-First Tools'],
      craftTitle: 'How I build',
      craftRows: [
        { label: 'Habit', value: 'Turn study notes into working apps' },
        { label: 'Runtime', value: 'Python in Web Workers + React' },
        { label: 'Promise', value: 'Offline in this tab, zero backend' },
      ],
      stageToolsTitle: 'Jump straight into a tool',
      openLab: 'Open Lab',
      copyEmail: 'Copy email',
      copiedEmail: 'Copied email',
      github: 'GitHub',
    },
    projectDossier: {
      architectureTitle: 'Architecture & Runtime',
      runtimeLabel: 'Runtime',
      designLabel: 'Design',
      presetsTitle: 'Launch Presets in Lab',
      openInLab: 'Open in Lab',
      readNote: 'Read Note',
      source: 'Source',
    },
    noteArticle: {
      backToIndex: 'Back to Index',
      companionKicker: 'Interactive Companion',
      presetPrefix: 'Preset',
      openInLab: 'Open in Lab',
    },
    footer: {
      lead: 'Cassandra Su Karpathy. Study notes turned into small, local browser tools.',
      note: 'Set in Literata, Public Sans, and IBM Plex Mono. Everything runs locally on your device.',
      quickJump: 'Quick Jump',
      copyEmail: 'Copy email',
      copiedEmail: 'Email copied',
      github: 'GitHub',
      openLab: 'Open Lab',
    },
  },
  id: {
    langToggleLabel: 'Ubah bahasa Home',
    nav: {
      read: 'Baca',
      play: 'Lab',
    },
    hero: {
      greetingPrefix: 'Hai, aku',
      name: 'Cassandra Su Karpathy',
      role: 'Mahasiswa applied science',
      headline: 'Catatan kuliah yang kusulap jadi alat kecil yang bisa dicoba.',
      lead: 'Setiap kali rumus atau alur kerja dari catatan applied science terasa sayang kalau cuma diam di kertas, aku buatkan aplikasi kecilnya. Geser angkanya di bawah, utak-atik, atau buka Lab—semuanya jalan offline langsung di browser kamu.',
      primaryCta: 'Coba alatnya',
      secondaryCta: 'Buka Lab',
      aboutCta: 'Kenalan yuk',
      introCardKicker: 'Sapaan singkat',
      introCardHint: 'Pilih pertanyaan',
      introPrompts: [
        {
          id: 'story',
          tabLabel: 'Kok catatan?',
          question: 'Kok catatan kuliah bisa jadi web app?',
          answer:
            'Buatku, baca rumus probabilitas atau aljabar linear di kertas saja baru setengah paham. Aku suka menggeser parameternya dan melihat sistemnya bereaksi—jadi tiap topik kubuatkan alat kecil tanpa backend.',
        },
        {
          id: 'local',
          tabLabel: 'Kenapa offline?',
          question: 'Kenapa semuanya jalan di tab ini saja?',
          answer:
            'Tanpa login, tanpa tracking, dan tanpa server. TypeScript menggerakkan model matematikanya, sementara Python jalan lokal lewat Pyodide Web Worker—catatan dan password kamu tetap milikmu.',
        },
        {
          id: 'building',
          tabLabel: 'Lagi ngulik',
          question: 'Apa yang lagi ada di mejaku sekarang?',
          answer:
            'Lagi nyetel batas risiko overbooking 5% di Vertex dan mind map suara-ke-Markdown di IdeaVault. Klik salah satu di bawah buat langsung mencobanya.',
        },
      ],
      tinkeringLabel: 'Sedang diracik',
      tinkeringItems: [
        {
          id: 'build-vertex',
          title: 'Vertex',
          note: 'Menguji sejauh mana matematika overbooking bisa ditarik sebelum risiko bump melonjak.',
          projectId: 'vertex',
          presetId: 'base-optimal',
        },
        {
          id: 'build-ideavault',
          title: 'IdeaVault',
          note: 'Mengubah potongan ide suara & teks jadi catatan Markdown dan mind map rapi.',
          projectId: 'ideavault',
          presetId: 'research',
        },
      ],
      moreAboutCta: 'Cerita lengkap',
    },
    stage: {
      eyebrow: 'Buku Catatan Interaktif',
      inviteLead: 'Pilih satu bab di bawah—seret angka bergaris putus atau ubah tombolnya untuk melihat modelnya bereaksi.',
      tablistLabel: 'Pilih alat untuk dicoba',
      viewTabs: {
        model: 'Model',
        code: 'Kode',
        notes: 'Catatan',
      },
      presetLabel: 'Preset',
      openInLab: 'Buka di Lab',
      copy: 'Salin',
      copied: 'Tersalin',
      readFullNote: 'Baca catatan lengkap →',
      runtimeLabel: 'Runtime',
      architectureLabel: 'Arsitektur',
      tools: {
        vertex: {
          chapter: 'Bab 01',
          label: 'Vertex',
          hook: 'Geser harga dan kuota penjualan untuk melihat di mana profit melengkung dan risiko bump melewati 5%.',
          marginalia: 'Gbr. 1. Profit turun tajam begitu kelebihan penumpang memicu penalti kuadratik di atas 100 kursi.',
        },
        localkey: {
          chapter: 'Bab 02',
          label: 'LocalKey',
          hook: 'Ubah panjang dan kelas karakter. Entropi dan pemeriksaan pola langsung diperbarui.',
          marginalia: 'Pemeriksaan berjalan sepenuhnya di dalam tab browser ini tanpa panggilan API luar.',
        },
        ideavault: {
          chapter: 'Bab 03',
          label: 'IdeaVault',
          hook: 'Pilih topik preset atau ketik satu baris catatan untuk melihat bagaimana potongan ide saling terhubung.',
          marginalia: 'Dirancang untuk draf cepat sebelum dirapikan menjadi dokumen Markdown.',
        },
      },
    },
    vertex: {
      sellUpTo: 'Jual hingga',
      seatsAt: 'kursi seharga',
      expectedProfitIs: 'Perkiraan profit adalah',
      withA: 'dengan risiko bump',
      bumpRisk: '',
      showUpRate: 'Tingkat hadir',
      baseLabel: 'Normal 88%',
      stressLabel: 'Padat 93%',
      ticketPrice: 'Harga tiket',
      salesQuota: 'Kuota jual',
      seatsUnit: 'kursi',
      profitAndRisk: 'Profit & risiko bump',
      withinLimit: 'Di bawah batas 5%',
      aboveLimit: 'Melewati batas 5%',
      profitKpi: 'Profit',
      expectedFillKpi: 'Terisi',
      bumpRiskKpi: 'Risiko bump',
      priceAxis: 'Harga',
    },
    localkey: {
      generateA: 'Buat password',
      charPassword: 'karakter dengan himpunan di bawah. Perkiraan kekuatan:',
      estimatedStrength: 'Perkiraan kekuatan:',
      refresh: 'Acak lagi',
      length: 'Panjang',
      charsUnit: 'karakter',
      characterSets: 'Himpunan karakter',
      auditTitle: 'Cek pola & entropi',
      strengthLabels: ['Lemah', 'Cukup', 'Baik', 'Kuat'],
      checks: {
        len: 'Panjang minimal 16 karakter',
        mix: '3+ kelas karakter aktif',
        seq: 'Tidak ada huruf berurutan yang sama',
        loc: 'Divalidasi penuh di perangkat ini',
      },
    },
    ideavault: {
      quickCapture: 'Tangkap cepat',
      pickHint: 'Pilih topik atau tambah baris',
      placeholder: 'Tulis ide singkat lalu tekan Enter…',
      add: 'Tambah',
      connectedNotes: 'Catatan terhubung',
      linkedSuffix: 'terkait',
      presets: [
        {
          id: 'research',
          label: 'Catatan Riset',
          root: 'Catatan Matematika Terapan',
          nodes: ['Tetapkan asumsi inti', 'Jalankan cek lokal', 'Ekspor Markdown rapi'],
        },
        {
          id: 'study',
          label: 'Ringkasan Kuliah',
          root: 'Review Aljabar Linear',
          nodes: ['Intuisi nilai eigen', 'Dekomposisi matriks', 'Lembar latihan'],
        },
        {
          id: 'decision',
          label: 'Log Keputusan',
          root: 'Pertimbangan Alat',
          nodes: ['Tanpa backend', 'Python di Web Worker', 'Simpan draf offline'],
        },
      ],
    },
    contents: {
      heading: 'Daftar Isi',
      filterLabel: 'Saring proyek menurut tag',
      tags: {
        All: 'Semua',
        Models: 'Model',
        Math: 'Matematika',
        Systems: 'Sistem',
        Security: 'Keamanan',
      },
      dossierCta: 'Detail',
      projectTaglines: {
        vertex: 'Simulator dynamic pricing dan kapasitas overbooking stokastik.',
        localkey: 'Pembuat password offline dan auditor entropi yang menolak pola lemah.',
        ideavault: 'Catatan cepat local-first yang mengubah potongan ide jadi Markdown & mind map.',
        calculator: 'Kalkulator ilmiah dengan parser Python sendiri tanpa eval().',
        chop: 'Ubah ukuran banyak gambar sekaligus, beri watermark, dan ekspor WebP di browser.',
      },
    },
    about: {
      subtitle: 'Mahasiswa applied science · Peracik alat lokal',
      greeting: 'Hai! Senang kamu mampir ke sudut kecilku di web.',
      story:
        'Aku belajar applied science dan paling cepat paham saat langsung bikin alat yang bisa dicoba-coba. Tiap kali ada catatan probabilitas, optimasi, atau parser yang terlalu asyik buat dibiarkan statis, kubuatkan versi web offline-nya—tanpa akun, tanpa tracking, jalan langsung di browsermu.',
      interestsTitle: 'Topik yang kusuka',
      interests: ['Pemodelan Statistik', 'Decision Intelligence', 'Pricing & Risiko', 'Optimasi', 'Aplikasi Local-First'],
      craftTitle: 'Cara kerjanya',
      craftRows: [
        { label: 'Kebiasaan', value: 'Ubah catatan kuliah jadi aplikasi kecil' },
        { label: 'Mesin', value: 'Python di Web Worker + React' },
        { label: 'Janji', value: 'Offline di tab ini, tanpa backend' },
      ],
      stageToolsTitle: 'Langsung coba salah satu alat',
      openLab: 'Buka Lab',
      copyEmail: 'Salin email',
      copiedEmail: 'Email tersalin',
      github: 'GitHub',
    },
    projectDossier: {
      architectureTitle: 'Arsitektur & Runtime',
      runtimeLabel: 'Runtime',
      designLabel: 'Desain',
      presetsTitle: 'Buka Preset di Lab',
      openInLab: 'Buka di Lab',
      readNote: 'Baca Catatan',
      source: 'Kode Sumber',
    },
    noteArticle: {
      backToIndex: 'Kembali ke Daftar Isi',
      companionKicker: 'Alat Pendamping Interaktif',
      presetPrefix: 'Preset',
      openInLab: 'Buka di Lab',
    },
    footer: {
      lead: 'Cassandra Su Karpathy. Catatan kuliah yang diubah menjadi alat kecil di browser.',
      note: 'Ditata dengan Literata, Public Sans, dan IBM Plex Mono. Semua berjalan lokal di perangkatmu.',
      quickJump: 'Lompat Cepat',
      copyEmail: 'Salin email',
      copiedEmail: 'Email tersalin',
      github: 'GitHub',
      openLab: 'Buka Lab',
    },
  },
};

export function getHomeCopy(lang: HomeLang): HomeCopyBundle {
  return HOME_COPY[lang];
}

export function detectInitialHomeLang(navigatorLanguage?: string): HomeLang {
  if (!navigatorLanguage) return 'en';
  return navigatorLanguage.toLowerCase().startsWith('id') ? 'id' : 'en';
}
