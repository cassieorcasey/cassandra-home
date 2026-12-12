import { afterEach, expect, it, vi } from 'vitest';
import { scheduleFrameRecovery } from './frameRecovery';

afterEach(() => vi.useRealTimers());

it('offers recovery after eight seconds of pending navigation', () => {
  vi.useFakeTimers();
  const onSlow = vi.fn();
  scheduleFrameRecovery(onSlow);
  vi.advanceTimersByTime(7999);
  expect(onSlow).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onSlow).toHaveBeenCalledTimes(1);
});

it('restarts the budget on retry and cancels recovery when navigation loads', () => {
  vi.useFakeTimers();
  const onSlow = vi.fn();
  const cancelFirst = scheduleFrameRecovery(onSlow);
  vi.advanceTimersByTime(5000);
  cancelFirst();
  const cancelRetry = scheduleFrameRecovery(onSlow);
  vi.advanceTimersByTime(7999);
  expect(onSlow).not.toHaveBeenCalled();
  cancelRetry();
  vi.advanceTimersByTime(1);
  expect(onSlow).not.toHaveBeenCalled();
});
