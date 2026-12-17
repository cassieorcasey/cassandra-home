export type WorkerState = 'idle' | 'loading' | 'ready' | 'error';

interface Props {
  status: WorkerState;
  label?: string;
  onRetry?: () => void;
}

const DEFAULT_LABELS: Record<WorkerState, string> = {
  idle: 'Idle',
  loading: 'Loading',
  ready: 'Ready',
  error: 'Error',
};

export function WorkerStatusPill({ status, label, onRetry }: Props) {
  const text = label ?? DEFAULT_LABELS[status];
  if (status === 'error' && onRetry) {
    return (
      <button
        type="button"
        className="worker-pill worker-pill--btn"
        data-status={status}
        onClick={onRetry}
        title="Worker failed — click to retry"
      >
        <span className="worker-pill-dot" aria-hidden />
        <span>{text} · Retry</span>
      </button>
    );
  }
  return (
    <span className="worker-pill" data-status={status} role="status" aria-live="polite">
      <span className="worker-pill-dot" aria-hidden />
      <span>{text}</span>
    </span>
  );
}
