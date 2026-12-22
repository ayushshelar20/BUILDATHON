import type { TimeWindow } from '../types.js';

export const DAY_START = '10:00';
export const DAY_END = '17:00';
export const DEFAULT_SLOTS: TimeWindow[] = [
  { start: '10:00', end: '11:00' },
  { start: '11:00', end: '12:00' },
  { start: '12:00', end: '13:00' },
  { start: '13:00', end: '14:00' },
  { start: '14:00', end: '15:00' },
  { start: '15:00', end: '16:00' },
  { start: '16:00', end: '17:00' },
];

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function overlaps(startA: string, endA: string, startB: string, endB: string): boolean {
  return toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA);
}

export function containsWindow(outer: TimeWindow, innerStart: string, innerEnd: string): boolean {
  return toMinutes(outer.start) <= toMinutes(innerStart) && toMinutes(outer.end) >= toMinutes(innerEnd);
}

export function isCoveredByWindows(windows: TimeWindow[], start: string, end: string): boolean {
  return windows.some((w) => containsWindow(w, start, end));
}

export function findOverlappingWindow(
  windows: TimeWindow[],
  start: string,
  end: string
): TimeWindow | null {
  return windows.find((w) => overlaps(w.start, w.end, start, end)) || null;
}

export function formatTime12h(hhmm: string): string {
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = hRaw ?? 0;
  const m = mRaw ?? 0;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${period}` : `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime12h(start)}–${formatTime12h(end)}`;
}

export function formatTimeRangeWords(start: string, end: string): string {
  return `${formatTime12h(start)} to ${formatTime12h(end)}`;
}

export function normalizeHourToken(hourNum: number, meridiem?: string, minuteNum = 0): string {
  let h = hourNum;
  const mer = meridiem?.toLowerCase();
  if (mer === 'pm' && h < 12) {
    h += 12;
  } else if (mer === 'am' && h === 12) {
    h = 0;
  } else if (!mer) {
    // College academic day heuristic: 1..7 without AM/PM refers to afternoon (13:00..19:00), 8..12 refers to morning/noon.
    if (h >= 1 && h <= 7) {
      h += 12;
    }
  }
  return `${String(h).padStart(2, '0')}:${String(minuteNum).padStart(2, '0')}`;
}
