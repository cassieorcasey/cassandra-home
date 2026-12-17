import { toolStorageKey } from './storage';

// Gunakan hanya bagian Web Speech API yang diperlukan, termasuk implementasi berawalan webkit.
export type SpeechEngine = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

type Constructor = new () => SpeechEngine;
export function speechEngine(browser: { SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor }) {
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export const LANG_KEY = toolStorageKey('ideavault', 'voiceLang');
export type Language = 'id-ID' | 'en-US';
export function language(value: string | null): Language {
  return value === 'en-US' ? value : 'id-ID';
}

export function insertSpeech(text: string, at: number, speech: string, limit: number) {
  const before = text.slice(0, at);
  const after = text.slice(at);
  const left = /\S$/u.test(before) && !/^[.,!?;:]/u.test(speech) ? ' ' : '';
  const right = /^[^\s.,!?;:]/u.test(after) ? ' ' : '';
  const value = before + left + speech + right + after;
  return value.length > limit ? null : { value, cursor: value.length - after.length };
}

const messages: Record<string, string> = {
  'not-allowed': 'Izin mikrofon ditolak. Periksa izin situs.',
  'service-not-allowed': 'Layanan dikte diblokir oleh peramban.',
  'audio-capture': 'Mikrofon tidak tersedia. Periksa perangkat.',
  'no-speech': 'Suara tidak terdeteksi. Coba lagi.',
  network: 'Koneksi layanan dikte terputus.',
  'language-not-supported': 'Bahasa tidak tersedia. Pilih bahasa lain.',
  aborted: 'Dikte terhenti.',
  timeout: 'Layanan dikte tidak merespons.',
};

export type Phase = 'request' | 'listening' | 'processing';

// Setiap sesi punya mesin sendiri. Daftar hasil bersifat kumulatif dan bagian sementara bisa berubah.
export function dictate(
  engine: SpeechEngine,
  lang: Language,
  update: (phase: Phase, preview: string) => void,
  finish: (final: string, error: string) => void,
) {
  let phase: Phase = 'request';
  let final = '';
  let preview = '';
  let done = false;
  let timer: ReturnType<typeof setTimeout>;
  function end(error = '', cancel = false) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    engine.onstart = engine.onresult = engine.onerror = engine.onend = null;
    if (cancel || error) {
      try { engine.abort(); } catch { /* mesin sudah berhenti */ }
    }
    if (!cancel) finish(final, error ? messages[error] ?? 'Dikte gagal. Coba lagi.' : final ? '' : messages['no-speech']);
  }
  engine.lang = lang;
  engine.continuous = true;
  engine.interimResults = true;
  engine.onstart = () => {
    if (done || phase !== 'request') return;
    clearTimeout(timer);
    phase = 'listening';
    update(phase, preview);
  };
  engine.onresult = ({ results }) => {
    if (done) return;
    const rows = Array.from(results);
    const join = (items: typeof rows) => items.map((row) => row[0].transcript.trim()).filter(Boolean).join(' ');
    final = join(rows.filter((row) => row.isFinal)) || final;
    preview = join(rows);
    update(phase, preview);
  };
  engine.onerror = ({ error }) => end(error);
  engine.onend = () => end();
  timer = setTimeout(() => end('timeout'), 30000);
  try { engine.start(); } catch { end('failed'); }
  return {
    get active() { return !done; },
    stop() {
      if (done || phase !== 'listening') return;
      phase = 'processing';
      update(phase, preview);
      timer = setTimeout(() => end('timeout'), 5000);
      try { engine.stop(); } catch { end('failed'); }
    },
    cancel: () => end('', true),
    interrupt: () => end('aborted'),
  };
}
