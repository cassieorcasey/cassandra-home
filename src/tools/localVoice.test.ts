import { afterEach, expect, test, vi } from 'vitest';
import { dictateLocal, LOCAL_RECORD_MS } from './localVoice';
import type { WhisperReply } from './whisper.worker';

function fixture() {
  const track = { stop: vi.fn(), onended: null as null | (() => void) };
  const media = { getTracks: () => [track] };
  const getUserMedia = vi.fn(async () => media);
  const recorder = {
    state: 'inactive', mimeType: 'audio/webm',
    ondataavailable: null as null | ((event: { data: Blob }) => void),
    onstop: null as null | (() => void), onerror: null as null | (() => void),
    start: vi.fn(() => { recorder.state = 'recording'; }),
    stop: vi.fn(() => {
      recorder.state = 'inactive';
      recorder.ondataavailable?.({ data: new Blob(['audio']) });
      recorder.onstop?.();
    }),
  };
  const worker = {
    postMessage: vi.fn(), terminate: vi.fn(),
    onmessage: null as null | ((event: { data: WhisperReply }) => void),
    onerror: null, onmessageerror: null,
  };
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('MediaRecorder', function () { return recorder; });
  vi.stubGlobal('Worker', function () { return worker; });
  vi.stubGlobal('OfflineAudioContext', function () {
    return { decodeAudioData: async () => ({ length: 2, numberOfChannels: 2, getChannelData: (i: number) => new Float32Array(i === 0 ? [0, 1] : [1, 0]) }) };
  });
  const update = vi.fn();
  const finish = vi.fn();
  const start = () => dictateLocal('id-ID', update, finish);
  return { track, media, getUserMedia, recorder, worker, update, finish, start };
}

async function flush() { for (let i = 0; i < 8; i++) await Promise.resolve(); }
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

test('releases microphone before local inference and forwards one result', async () => {
  const { start, track, worker, update, finish } = fixture();
  const session = start();
  await flush();
  expect(update).toHaveBeenLastCalledWith('listening', '');
  session.stop();
  await flush();
  expect(track.stop).toHaveBeenCalledOnce();
  expect(worker.postMessage).toHaveBeenCalledWith({ audio: new Float32Array([0.5, 0.5]), lang: 'id-ID' }, [expect.any(ArrayBuffer)]);
  const late = worker.onmessage!;
  late({ data: { kind: 'status', text: 'loading' } });
  expect(update).toHaveBeenLastCalledWith('processing', 'loading');
  late({ data: { kind: 'result', text: ' hasil ' } });
  late({ data: { kind: 'result', text: 'late' } });
  expect(finish).toHaveBeenCalledExactlyOnceWith('hasil', '');
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(session.active).toBe(false);
});

test('cancellation while permission is pending releases a late microphone grant', async () => {
  const { start, getUserMedia, track, media, worker, finish } = fixture();
  let grant!: (value: typeof media) => void;
  getUserMedia.mockReturnValueOnce(new Promise((resolve) => { grant = resolve; }));
  const session = start();
  session.cancel();
  grant(media);
  await flush();
  expect(track.stop).toHaveBeenCalledOnce();
  expect(worker.postMessage).not.toHaveBeenCalled();
  expect(finish).not.toHaveBeenCalled();
});

test('caps recording at thirty seconds and terminates a cancelled inference', async () => {
  vi.useFakeTimers();
  const { start, recorder, worker, track, finish } = fixture();
  const session = start();
  await flush();
  vi.advanceTimersByTime(LOCAL_RECORD_MS);
  await flush();
  expect(recorder.stop).toHaveBeenCalledOnce();
  expect(track.stop).toHaveBeenCalledOnce();
  const late = worker.onmessage!;
  session.cancel();
  late({ data: { kind: 'result', text: 'late' } });
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(finish).not.toHaveBeenCalled();
});

test('reports denied permission without starting a worker or cloud fallback', async () => {
  const { start, getUserMedia, worker, finish } = fixture();
  getUserMedia.mockRejectedValueOnce(new Error('denied'));
  start();
  await flush();
  expect(finish).toHaveBeenCalledExactlyOnceWith('', expect.stringContaining('izin ditolak'));
  expect(worker.postMessage).not.toHaveBeenCalled();
});

test('handles an inference timeout without changing the draft', async () => {
  vi.useFakeTimers();
  const { start, worker, finish } = fixture();
  const session = start();
  await flush();
  session.stop();
  await flush();
  vi.advanceTimersByTime(240000);
  expect(finish).toHaveBeenCalledExactlyOnceWith('', expect.stringContaining('batas waktu'));
  expect(worker.terminate).toHaveBeenCalledOnce();
});
