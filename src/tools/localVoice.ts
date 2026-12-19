import type { Language, Phase } from './voice';
import type { WhisperReply } from './whisper.worker';

export const LOCAL_RECORD_MS = 30000;
const REQUEST_MS = 30000;
const PROCESS_MS = 240000;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

export function localVoiceSupported() {
  return globalThis.isSecureContext && typeof MediaRecorder !== 'undefined' && typeof OfflineAudioContext !== 'undefined'
    && typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

// OfflineAudioContext mendekode dan menyeragamkan frekuensi ke 16 kHz; campur kanal secara eksplisit.
async function decodeAudio(blob: Blob) {
  const decoder = new OfflineAudioContext(1, 1, 16000);
  const decoded = await decoder.decodeAudioData(await blob.arrayBuffer());
  const length = Math.min(decoded.length, 16000 * LOCAL_RECORD_MS / 1000);
  const mono = new Float32Array(length);
  for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
    const samples = decoded.getChannelData(channel);
    for (let i = 0; i < length; i++) mono[i] += samples[i] / decoded.numberOfChannels;
  }
  return mono;
}

// Audio hanya berada dalam memori. Setiap sesi punya worker sendiri agar pembatalan juga menghentikan inferensi.
export function dictateLocal(lang: Language, update: (phase: Phase, preview: string) => void, finish: (final: string, error: string) => void) {
  let phase: Phase = 'request';
  let done = false;
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let chunks: Blob[] = [];
  let size = 0;

  function releaseTracks() {
    stream?.getTracks().forEach((track) => { track.onended = null; track.stop(); });
    stream = undefined;
  }

  function end(final = '', error = '', cancel = false) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (recorder) {
      recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
      try { if (recorder.state !== 'inactive') recorder.stop(); } catch {}
    }
    releaseTracks();
    worker?.terminate();
    chunks = [];
    if (!cancel) finish(final, error || (final ? '' : 'Suara tidak terdeteksi. Coba lagi.'));
  }

  function stop() {
    if (done || phase !== 'listening' || !recorder) return;
    phase = 'processing';
    clearTimeout(timer);
    timer = setTimeout(() => end('', 'Transkripsi lokal melewati batas waktu. Coba rekaman lebih pendek.'), PROCESS_MS);
    update(phase, 'Menyiapkan audio lokal…');
    try { recorder.stop(); releaseTracks(); } catch { end('', 'Rekaman tidak dapat diselesaikan.'); }
  }

  async function processAudio() {
    if (done || phase !== 'processing') return;
    try {
      const blob = new Blob(chunks, { type: recorder?.mimeType });
      chunks = [];
      if (!blob.size) { end(); return; }
      const audio = await decodeAudio(blob);
      if (done) return;
      if (!audio.length) { end(); return; }
      worker = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<WhisperReply>) => {
        if (done) return;
        if (data.kind === 'status') update('processing', data.text);
        else if (data.kind === 'result') end(data.text.trim());
        else end('', 'Whisper lokal gagal. Periksa koneksi untuk unduhan model atau pilih dikte peramban.');
      };
      worker.onerror = () => end('', 'Mesin Whisper lokal tidak dapat dimuat.');
      worker.onmessageerror = () => end('', 'Hasil transkripsi lokal tidak dapat dibaca.');
      worker.postMessage({ audio, lang }, [audio.buffer]);
    } catch {
      end('', 'Audio lokal tidak dapat diproses pada perangkat ini.');
    }
  }

  timer = setTimeout(() => end('', 'Permintaan mikrofon melewati batas waktu.'), REQUEST_MS);
  void (async () => {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (done) { media.getTracks().forEach((track) => track.stop()); return; }
      stream = media;
      stream.getTracks().forEach((track) => { track.onended = () => end('', 'Mikrofon terputus.'); });
      recorder = new MediaRecorder(media);
      recorder.ondataavailable = ({ data }) => {
        if (done || !data.size) return;
        size += data.size;
        if (size > MAX_AUDIO_BYTES) { end('', 'Rekaman lokal terlalu besar.'); return; }
        chunks.push(data);
      };
      recorder.onerror = () => end('', 'Perekam mikrofon gagal.');
      recorder.onstop = () => { void processAudio(); };
      recorder.start(1000);
      clearTimeout(timer);
      phase = 'listening';
      timer = setTimeout(stop, LOCAL_RECORD_MS);
      update(phase, '');
    } catch {
      end('', 'Mikrofon tidak tersedia atau izin ditolak.');
    }
  })();

  return { get active() { return !done; }, stop, cancel: () => end('', '', true), interrupt: () => end('', 'Dikte lokal terhenti.') };
}
