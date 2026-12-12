const FRAME_RECOVERY_MS = 8000;

// Kompleksitas: Waktu O(1), Ruang O(1)
export function scheduleFrameRecovery(onSlow: () => void): () => void {
  const timeout = setTimeout(onSlow, FRAME_RECOVERY_MS);
  return () => clearTimeout(timeout);
}
