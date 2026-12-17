import { useEffect, useSyncExternalStore } from 'react';
import type { WorkerState } from '../components/ui/WorkerStatusPill';

interface Entry {
  status: WorkerState;
  retry?: () => void;
}

const DEFAULT_ENTRY: Entry = { status: 'idle' };
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export function reportWorkerStatus(id: string, status: WorkerState, retry?: () => void) {
  const prev = entries.get(id);
  if (prev && prev.status === status && prev.retry === retry) return;
  entries.set(id, { status, retry });
  notify();
}

export function useReportWorkerStatus(id: string, status: 'loading' | 'ready' | 'failed', retry?: () => void) {
  const mapped: WorkerState = status === 'failed' ? 'error' : status;
  useEffect(() => {
    reportWorkerStatus(id, mapped, retry);
  }, [id, mapped, retry]);
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useWorkerStatus(id: string): Entry {
  return useSyncExternalStore(
    subscribe,
    () => entries.get(id) ?? DEFAULT_ENTRY,
  );
}
