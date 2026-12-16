import { afterEach, expect, test, vi } from 'vitest';
import { dictate, insertSpeech, language, speechEngine, type SpeechEngine } from './voice';

function mock() {
  const engine: SpeechEngine = {
    lang: '', continuous: false, interimResults: false,
    onstart: null, onend: null, onresult: null, onerror: null,
    start: vi.fn(), stop: vi.fn(), abort: vi.fn(),
  };
  const finish = vi.fn();
  const update = vi.fn();
  const start = () => dictate(engine, 'id-ID', update, finish);
  return { engine, start, finish, update };
}
const row = (transcript: string, isFinal = true) => ({ 0: { transcript }, isFinal });
afterEach(() => { vi.useRealTimers(); });

test('language defaults safely and unsupported clients can keep typing', () => {
  expect(language(null)).toBe('id-ID');
  expect(language('xx')).toBe('id-ID');
  expect(language('en-US')).toBe('en-US');
  expect(speechEngine({})).toBeUndefined();
  const Constructor = vi.fn();
  expect(speechEngine({ webkitSpeechRecognition: Constructor })).toBe(Constructor);
});

test('inserts at the current caret without replacing markdown or punctuation', () => {
  expect(insertSpeech('## Ide\n- satu.', 13, 'dua', 18)).toEqual({ value: '## Ide\n- satu dua.', cursor: 17 });
  expect(insertSpeech('awalakhir', 4, 'isi', 14)).toEqual({ value: 'awal isi akhir', cursor: 9 });
  expect(insertSpeech('awalakhir', 4, 'isi', 13)).toBeNull();
});

test('replaces interim words and accepts late finals only once after stop', () => {
  const { engine, update, finish, start } = mock();
  const session = start();
  expect(engine.lang).toBe('id-ID');
  expect(engine.interimResults && engine.continuous).toBe(true);
  engine.onstart!();
  engine.onresult!({ results: [row('ide'), row('ka', false)] });
  expect(update).toHaveBeenLastCalledWith('listening', 'ide ka');
  session.stop();
  session.stop();
  expect(engine.stop).toHaveBeenCalledTimes(1);
  expect(finish).not.toHaveBeenCalled();
  const results = [row('ide'), row(' kedua'), row('se', false)];
  engine.onresult!({ results });
  engine.onresult!({ results });
  const end = engine.onend!;
  end();
  end();
  expect(finish).toHaveBeenCalledExactlyOnceWith('ide kedua', '');
});

test('cancel detaches callbacks and ignores stale events', () => {
  const { engine, finish, start } = mock();
  const session = start();
  const late = engine.onend!;
  session.cancel();
  late();
  expect(engine.abort).toHaveBeenCalledOnce();
  expect(finish).not.toHaveBeenCalled();
  expect(engine.onresult).toBeNull();
});

test.each(['not-allowed', 'audio-capture', 'no-speech', 'network', 'language-not-supported', 'unknown'])('reports %s and keeps confirmed words', (error) => {
  const { engine, finish, start } = mock();
  start();
  engine.onresult!({ results: [row('final'), row('sementara', false)] });
  engine.onerror!({ error });
  expect(finish).toHaveBeenCalledExactlyOnceWith('final', expect.stringMatching(/.+/));
});

test('handles silence, interruption and synchronous failure', () => {
  const { engine, start, finish } = mock();
  start();
  engine.onend!();
  expect(finish).toHaveBeenCalledWith('', expect.stringContaining('Suara'));
  start().interrupt();
  engine.start = () => { throw Error(); };
  start();
  expect(finish).toHaveBeenCalledTimes(3);
});

test('recovers when permission or stop never completes', () => {
  vi.useFakeTimers();
  const { start, engine, finish } = mock();
  start();
  vi.advanceTimersByTime(30000);
  const session = start();
  engine.onstart!();
  session.stop();
  vi.advanceTimersByTime(5000);
  expect(finish).toHaveBeenCalledTimes(2);
  expect(engine.abort).toHaveBeenCalledTimes(2);
});
