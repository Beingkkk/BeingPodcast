const ORBIT_COORDS: Record<number, string> = {
  1: '35°N · FOOTHOLD',
  2: '58°E · THRESHOLD',
  3: '14:30 · OPEN SKY',
  4: '06:40 · HORIZON',
  5: 'AFTER RAIN · AIR',
  6: '19:20 · WINDOW',
};

export function getOrbitCoord(episodeNumber: number): string {
  const safeNum = Math.max(1, Math.floor(episodeNumber || 1));
  return ORBIT_COORDS[safeNum] || `ORBIT ${String(safeNum).padStart(2, '0')} · SMALL WORLD`;
}
