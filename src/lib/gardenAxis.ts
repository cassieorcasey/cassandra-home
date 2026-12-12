// Kompleksitas: Waktu O(1), Ruang O(1)
export function gardenAxis(pointer: number, start: number, size: number) {
  return size > 0 ? Math.max(-1, Math.min(1, 2 * (pointer - start) / size - 1)) : 0;
}
