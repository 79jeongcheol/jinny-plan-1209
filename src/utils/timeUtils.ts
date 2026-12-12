import { ProjectedBlock, RepeatRule, ScheduleBlock } from '../types';

const KOREAN_DAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

export function getDayOfWeek(dateKey: string): number {
  return parseDateKey(dateKey).getDay();
}

export function isWeekendDate(dateKey: string): boolean {
  const dow = getDayOfWeek(dateKey);
  return dow === 0 || dow === 6;
}

export function formatKoreanDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const dow = KOREAN_DAYS[dt.getDay()];
  return `${m}월 ${d}일 (${dow})`;
}

export function formatKoreanFullDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  const y = dt.getFullYear();
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const dow = KOREAN_DAYS[dt.getDay()];
  return `${y}년 ${m}월 ${d}일 (${dow})`;
}

export function getKoreanDayChar(dateKey: string): string {
  return KOREAN_DAYS[getDayOfWeek(dateKey)];
}

export function getSurroundingDates(centerDateKey: string, before = 3, after = 3): string[] {
  const list: string[] = [];
  for (let i = -before; i <= after; i++) {
    list.push(addDays(centerDateKey, i));
  }
  return list;
}

export function getLastNDates(endDateKey: string, count: number): string[] {
  const list: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    list.push(addDays(endDateKey, -i));
  }
  return list;
}

export function getMonthCalendarCells(year: number, monthIndex: number): Array<string | null> {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  const startPad = first.getDay();
  const cells: Array<string | null> = [];
  for (let i = 0; i < startPad; i++) cells.push(null);
  for (let d = 1; d <= last.getDate(); d++) {
    cells.push(formatDateKey(new Date(year, monthIndex, d)));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function formatMinutes(minutes: number): string {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  if (minutes === 1440) return '24:00';
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatKorean12HourParts(minutes: number): {
  period: '오전' | '오후';
  timeText: string;
} {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const period: '오전' | '오후' = h24 < 12 ? '오전' : '오후';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    period,
    timeText: `${h12}:${String(m).padStart(2, '0')}`,
  };
}

export function formatKorean12HourTime(minutes: number): string {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const period = h24 < 12 ? '오전' : '오후';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${period} ${h12}시` : `${period} ${h12}시 ${m}분`;
}

export function getDefaultRepeatForDate(dateKey: string): RepeatRule {
  const dow = getDayOfWeek(dateKey);
  if (dow === 6) return 'saturday';
  if (dow === 0) return 'sunday';
  return 'weekday';
}

export function formatDuration(startMinutes: number, endMinutes: number, crossesMidnight: boolean): string {
  const total = crossesMidnight
    ? 1440 - startMinutes + endMinutes
    : Math.max(0, endMinutes - startMinutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}

export function getBlockDurationMinutes(block: ScheduleBlock): number {
  if (block.crossesMidnight) {
    return 1440 - block.startMinutes + block.endMinutes;
  }
  return Math.max(0, block.endMinutes - block.startMinutes);
}

export function blockAppliesOnDate(block: ScheduleBlock, dateKey: string): boolean {
  if (block.excludedDates && block.excludedDates.includes(dateKey)) {
    return false;
  }
  if (block.repeat === 'once') {
    return block.date === dateKey;
  }
  if (block.repeat === 'daily') {
    return true;
  }
  const dow = getDayOfWeek(dateKey);
  if (block.repeat === 'saturday') return dow === 6;
  if (block.repeat === 'sunday') return dow === 0;
  const weekend = dow === 0 || dow === 6;
  if (block.repeat === 'weekend') return weekend;
  if (block.repeat === 'weekday') return !weekend;
  return false;
}

/**
 * Projects all blocks onto `targetDateKey`, including cross-midnight carryovers from `targetDateKey - 1`.
 */
export function projectBlocksForDate(
  blocks: ScheduleBlock[],
  targetDateKey: string
): ProjectedBlock[] {
  const prevDateKey = addDays(targetDateKey, -1);
  const projected: ProjectedBlock[] = [];

  for (const block of blocks) {
    // 1. Carried over from yesterday (prevDateKey) if it crosses midnight
    if (block.crossesMidnight && block.endMinutes > 0 && blockAppliesOnDate(block, prevDateKey)) {
      projected.push({
        block,
        originDate: prevDateKey,
        displayStart: 0,
        displayEnd: block.endMinutes,
        segmentType: 'carried-from-yesterday',
        instanceKey: `${block.id}::${prevDateKey}`,
      });
    }

    // 2. Starting on targetDateKey
    if (blockAppliesOnDate(block, targetDateKey)) {
      if (block.crossesMidnight) {
        projected.push({
          block,
          originDate: targetDateKey,
          displayStart: block.startMinutes,
          displayEnd: 1440,
          segmentType: 'starts-today-continues',
          instanceKey: `${block.id}::${targetDateKey}`,
        });
      } else {
        projected.push({
          block,
          originDate: targetDateKey,
          displayStart: block.startMinutes,
          displayEnd: block.endMinutes,
          segmentType: 'full',
          instanceKey: `${block.id}::${targetDateKey}`,
        });
      }
    }
  }

  return projected.sort((a, b) => a.displayStart - b.displayStart);
}

// --- 24-hour SVG Clock Geometry Helpers ---
// 00:00 is at 12 o'clock (-90 deg in standard SVG polar coordinates)
// 06:00 is at 3 o'clock (0 deg)
// 12:00 is at 6 o'clock (90 deg)
// 18:00 is at 9 o'clock (180 deg)

export function minutesToClockAngleDeg(minutes: number): number {
  return (minutes / 1440) * 360 - 90;
}

export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

export function pointToMinutes(
  cx: number,
  cy: number,
  x: number,
  y: number,
  snapMinutes = 15
): number {
  const dx = x - cx;
  const dy = y - cy;
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;
  const rawMinutes = (deg / 360) * 1440;
  const snapped = Math.round(rawMinutes / snapMinutes) * snapMinutes;
  return snapped % 1440;
}

export function describeDonutWedgePath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startMinutes: number,
  endMinutes: number
): string {
  const span = endMinutes - startMinutes;
  if (span <= 0) return '';
  // Guard against exact 360-degree full circle degenerate arc
  const safeEnd = span >= 1440 ? startMinutes + 1439.5 : endMinutes;
  const startAngle = minutesToClockAngleDeg(startMinutes);
  const endAngle = minutesToClockAngleDeg(safeEnd);
  const largeArc = safeEnd - startMinutes > 720 ? 1 : 0;

  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

// --- 12-Hour (AM/PM) SVG Clock Geometry Helpers ---
// localMinutes is 0..720 within the chosen period ('am' = 0..720, 'pm' = 720..1440)
// 0 localMinutes (12 o'clock) -> -90 deg
// 180 localMinutes (3 o'clock) -> 0 deg
// 360 localMinutes (6 o'clock) -> 90 deg
// 540 localMinutes (9 o'clock) -> 180 deg

export type ClockPeriod = 'am' | 'pm';

export function minutesTo12HourAngleDeg(localMinutes: number): number {
  return (localMinutes / 720) * 360 - 90;
}

export function pointTo12HourLocalMinutes(
  cx: number,
  cy: number,
  x: number,
  y: number,
  snapMinutes = 15
): number {
  const dx = x - cx;
  const dy = y - cy;
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;
  const rawMinutes = (deg / 360) * 720;
  const snapped = Math.round(rawMinutes / snapMinutes) * snapMinutes;
  return snapped % 720;
}

export function describe12HourDonutWedgePath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  localStart: number,
  localEnd: number
): string {
  const clampedStart = Math.max(0, Math.min(720, localStart));
  const clampedEnd = Math.max(0, Math.min(720, localEnd));
  const span = clampedEnd - clampedStart;
  if (span <= 0) return '';
  // Guard against exact 360-degree full circle degenerate arc
  const safeEnd = span >= 720 ? clampedStart + 719.5 : clampedEnd;
  const startAngle = minutesTo12HourAngleDeg(clampedStart);
  const endAngle = minutesTo12HourAngleDeg(safeEnd);
  const largeArc = safeEnd - clampedStart > 360 ? 1 : 0;

  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

