import type { Language } from './voice';

// Versi runtime dan bobot dikunci. Model diunduh hanya saat dikte lokal dipilih.
const RUNTIME = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2';
const MODEL = 'Xenova/whisper-tiny';
const REVISION = '886cdcc0ac3be42c545d24403ccb116ff9387d97';

export type WhisperReply = { kind: 'status'; text: string } | { kind: 'result'; text: string } | { kind: 'error' };
type WhisperRequest = { audio: Float32Array; lang: Language };
type Transcriber = (audio: Float32Array, options: { language: string; task: 'transcribe' }) => Promise<{ text: string }>;
type Runtime = {
  env: { allowLocalModels: boolean; backends: { onnx: { wasm: { numThreads: number } } } };
  pipeline: (task: 'automatic-speech-recognition', model: string, options: { device: 'wasm'; dtype: 'q8'; revision: string }) => Promise<Transcriber>;
};

function send(reply: WhisperReply) { self.postMessage(reply); }

self.onmessage = async ({ data }: MessageEvent<WhisperRequest>) => {
  try {
    send({ kind: 'status', text: 'Memuat Whisper lokal…' });
    const { env, pipeline } = await import(/* @vite-ignore */ RUNTIME) as Runtime;
    env.allowLocalModels = false;
    // GitHub Pages tidak mensyaratkan isolasi lintas origin.
    env.backends.onnx.wasm.numThreads = 1;
    const transcribe = await pipeline('automatic-speech-recognition', MODEL, { device: 'wasm', dtype: 'q8', revision: REVISION });
    send({ kind: 'status', text: 'Mentranskripsikan di perangkat…' });
    const result = await transcribe(data.audio, { language: data.lang === 'id-ID' ? 'indonesian' : 'english', task: 'transcribe' });
    send({ kind: 'result', text: result.text.trim() });
  } catch {
    send({ kind: 'error' });
  }
};
