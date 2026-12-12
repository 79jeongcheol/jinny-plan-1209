import React, { useMemo, useRef, useState } from 'react';
import { CRAYON_COLORS } from '../constants';
import { ActiveTrackingOverlay, CompletionEntry, ProjectedBlock } from '../types';
import {
  ClockPeriod,
  describe12HourDonutWedgePath,
  formatKorean12HourParts,
  formatMinutes,
  minutesTo12HourAngleDeg,
  pointTo12HourLocalMinutes,
  polarToCartesian,
} from '../utils/timeUtils';
import { BellOff, Pencil } from 'lucide-react';

interface Clock24CanvasProps {
  projectedBlocks: ProjectedBlock[];
  completions: Record<string, CompletionEntry>;
  selectedBlockId: string | null;
  isToday: boolean;
  currentMinutes: number;
  drawMode: boolean;
  activeTracking?: ActiveTrackingOverlay | null;
  hideDrawToolbar?: boolean;
  topSlot?: React.ReactNode;
  onToggleDrawMode: () => void;
  onSelectBlock: (projected: ProjectedBlock) => void;
  onDrawComplete: (startMinutes: number, endMinutes: number, crossesMidnight: boolean) => void;
}

// Responsive SVG coordinate system (frameless 560x560 circle)
const SIZE = 560;
const CX = SIZE / 2;
const CY = SIZE / 2;
const DIAL_R = 280;

// Concentric 3-tier educational wall clock radii
const MIN_NUM_R = 256; // Outermost: 00, 05, 10, ..., 55
const TICK_OUTER_R = 236; // Middle: 60 radial minute ticks
const MAJOR_TICK_INNER_R = 220; // 5-minute colored ticks (16px)
const MINOR_TICK_INNER_R = 227; // 1-minute light gray ticks (9px)
const HOUR_NUM_R = 185; // Inner: Large light geometric 1..12 numerals

// Interactive schedule wedge zone (cleanly inside tick ring, numerals render crisp above)
const WEDGE_OUTER_R = 216;
const WEDGE_INNER_R = 24;
const LABEL_R = 122;

// Exact 12-hour educational color palette (indexed 1..12)
const HOUR_COLORS: Record<number, string> = {
  12: '#D95338', // 테라코타 오렌지 (00)
  1: '#5A5A5A', // 짙은 슬레이트 그레이 (05)
  2: '#78A24A', // 올리브 그린 (10)
  3: '#6B5B8C', // 차분한 퍼플 (15)
  4: '#D4A34F', // 머스타드 옐로우 (20)
  5: '#57B894', // 민트 그린 (25)
  6: '#E05A6D', // 코랄 핑크 (30)
  7: '#7A7470', // 웜 그레이 (35)
  8: '#95C148', // 라임 그린 (40)
  9: '#6476A8', // 슬레이트 블루 (45)
  10: '#9C7A70', // 웜 브라운 그레이 (50)
  11: '#6C8E9B', // 블루 그레이 (55)
};

function getColorForHour(hour1to12: number): string {
  return HOUR_COLORS[hour1to12] || '#5A5A5A';
}

interface PeriodTheme {
  cardClass: string;
  titleColor: string;
  subtitleColor: string;
  legendTextClass: string;
}

const PERIOD_THEMES: Record<ClockPeriod, PeriodTheme> = {
  am: {
    cardClass:
      'bg-gradient-to-br from-[#F0F9FF] via-[#E8F6FF] to-[#E0F2FE] border-2 border-[#38BDF8]/70 shadow-md',
    titleColor: 'text-[#0284C7]',
    subtitleColor: 'text-[#0369A1]/80',
    legendTextClass: 'text-[#0369A1]',
  },
  pm: {
    cardClass:
      'bg-gradient-to-br from-[#FFF7ED] via-[#FDF2F8] to-[#F3E8FF] border-2 border-[#FB923C]/70 shadow-md',
    titleColor: 'text-[#EA580C]',
    subtitleColor: 'text-[#6366F1]',
    legendTextClass: 'text-[#4338CA]',
  },
};

export function Clock24Canvas({
  projectedBlocks,
  completions,
  selectedBlockId,
  isToday,
  currentMinutes,
  drawMode,
  activeTracking = null,
  hideDrawToolbar = false,
  topSlot,
  onToggleDrawMode,
  onSelectBlock,
  onDrawComplete,
}: Clock24CanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [period, setPeriod] = useState<ClockPeriod>(() => (currentMinutes < 720 ? 'am' : 'pm'));
  const [dragState, setDragState] = useState<{
    active: boolean;
    startLocal: number;
    currentLocal: number;
    moved: boolean;
  } | null>(null);

  const periodOffset = period === 'am' ? 0 : 720;
  const periodStart = periodOffset;
  const periodEnd = periodOffset + 720;
  const theme = PERIOD_THEMES[period];

  const getSvgCoords = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: CX, y: CY, dist: 0 };
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * SIZE;
    const dist = Math.hypot(x - CX, y - CY);
    return { x, y, dist };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as Element;
    const clickedWedge = target.closest('[data-wedge-id]');
    if (clickedWedge && !drawMode) {
      return;
    }

    const { x, y, dist } = getSvgCoords(e);
    if (dist < WEDGE_INNER_R || dist > DIAL_R) {
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const startLocal = pointTo12HourLocalMinutes(CX, CY, x, y, 15);
    setDragState({
      active: true,
      startLocal,
      currentLocal: (startLocal + 60) % 720,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState?.active) return;
    const { x, y } = getSvgCoords(e);
    const curLocal = pointTo12HourLocalMinutes(CX, CY, x, y, 15);
    setDragState((prev) =>
      prev
        ? {
            ...prev,
            currentLocal: curLocal,
            moved: true,
          }
        : null
    );
  };

  const resolveDragged24hRange = (
    startLocal: number,
    endLocalRaw: number,
    moved: boolean
  ): { startMin: number; endMin: number; crossesMidnight: boolean } => {
    const startMin = periodOffset + startLocal;
    if (!moved || endLocalRaw === startLocal) {
      const next = startMin + 60;
      if (next === 1440) {
        return { startMin, endMin: 1440, crossesMidnight: false };
      }
      if (next > 1440) {
        return { startMin, endMin: next % 1440, crossesMidnight: true };
      }
      return { startMin, endMin: next, crossesMidnight: false };
    }

    if (endLocalRaw > startLocal) {
      return {
        startMin,
        endMin: periodOffset + endLocalRaw,
        crossesMidnight: false,
      };
    }

    if (endLocalRaw === 0) {
      return {
        startMin,
        endMin: periodOffset + 720,
        crossesMidnight: false,
      };
    }

    if (period === 'am') {
      return {
        startMin,
        endMin: 720 + endLocalRaw,
        crossesMidnight: false,
      };
    }
    return {
      startMin,
      endMin: endLocalRaw,
      crossesMidnight: true,
    };
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState?.active) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const { startMin, endMin, crossesMidnight } = resolveDragged24hRange(
      dragState.startLocal,
      dragState.currentLocal,
      dragState.moved
    );
    setDragState(null);
    onDrawComplete(startMin, endMin, crossesMidnight);
  };

  const dragPreview = useMemo(() => {
    if (!dragState?.active) return null;
    const { startLocal, currentLocal, moved } = dragState;
    const diff = ((currentLocal - startLocal) + 720) % 720;
    const effectiveEndLocal = !moved || diff < 15 ? (startLocal + 30) % 720 : currentLocal;
    const { startMin, endMin, crossesMidnight } = resolveDragged24hRange(
      startLocal,
      effectiveEndLocal,
      true
    );

    const paths: string[] = [];
    if (effectiveEndLocal === 0) {
      paths.push(describe12HourDonutWedgePath(CX, CY, WEDGE_INNER_R, WEDGE_OUTER_R, startLocal, 720));
    } else if (effectiveEndLocal < startLocal) {
      paths.push(describe12HourDonutWedgePath(CX, CY, WEDGE_INNER_R, WEDGE_OUTER_R, startLocal, 720));
      paths.push(
        describe12HourDonutWedgePath(CX, CY, WEDGE_INNER_R, WEDGE_OUTER_R, 0, effectiveEndLocal)
      );
    } else {
      paths.push(
        describe12HourDonutWedgePath(
          CX,
          CY,
          WEDGE_INNER_R,
          WEDGE_OUTER_R,
          startLocal,
          effectiveEndLocal
        )
      );
    }

    return {
      startMin,
      endMin,
      crossesMidnight,
      crossesNoon: period === 'am' && endMin > 720,
      paths,
      startLineEnd: polarToCartesian(CX, CY, WEDGE_OUTER_R + 4, minutesTo12HourAngleDeg(startLocal)),
      endLineEnd: polarToCartesian(
        CX,
        CY,
        WEDGE_OUTER_R + 4,
        minutesTo12HourAngleDeg(effectiveEndLocal)
      ),
    };
  }, [dragState, period, periodOffset]);

  const visibleWedges = useMemo(() => {
    const result: Array<{
      item: ProjectedBlock;
      localStart: number;
      localEnd: number;
    }> = [];

    for (const item of projectedBlocks) {
      const clippedStart = Math.max(item.displayStart, periodStart);
      const clippedEnd = Math.min(item.displayEnd, periodEnd);
      if (clippedEnd <= clippedStart) continue;
      result.push({
        item,
        localStart: clippedStart - periodStart,
        localEnd: clippedEnd - periodStart,
      });
    }

    return result;
  }, [projectedBlocks, periodStart, periodEnd]);

  const amBlockCount = useMemo(
    () => projectedBlocks.filter((b) => b.displayStart < 720 && b.displayEnd > 0).length,
    [projectedBlocks]
  );
  const pmBlockCount = useMemo(
    () => projectedBlocks.filter((b) => b.displayStart < 1440 && b.displayEnd > 720).length,
    [projectedBlocks]
  );

  const activeCurrentBlock = useMemo(() => {
    if (!isToday) return null;
    return (
      projectedBlocks.find(
        (p) => currentMinutes >= p.displayStart && currentMinutes < p.displayEnd
      ) || null
    );
  }, [isToday, projectedBlocks, currentMinutes]);

  const trackingOverlay = useMemo(() => {
    if (!isToday || !activeTracking) return null;
    const startMin = activeTracking.startMinutes;
    const rawDiff = ((activeTracking.currentMinutes - startMin) + 1440) % 1440;
    const displaySpan = Math.max(10, rawDiff);

    const rawSegments: Array<[number, number]> = [];
    if (startMin + displaySpan > 1440) {
      rawSegments.push([startMin, 1440]);
      const rem = (startMin + displaySpan) % 1440;
      if (rem > 0) rawSegments.push([0, rem]);
    } else {
      rawSegments.push([startMin, startMin + displaySpan]);
    }

    const paths: string[] = [];
    for (const [segStart, segEnd] of rawSegments) {
      const cStart = Math.max(segStart, periodStart);
      const cEnd = Math.min(segEnd, periodEnd);
      if (cEnd > cStart) {
        paths.push(
          describe12HourDonutWedgePath(
            CX,
            CY,
            WEDGE_INNER_R,
            WEDGE_OUTER_R,
            cStart - periodStart,
            cEnd - periodStart
          )
        );
      }
    }

    const startInCurrentPeriod = startMin >= periodStart && startMin < periodEnd;
    const startLineEnd = startInCurrentPeriod
      ? polarToCartesian(CX, CY, WEDGE_OUTER_R + 2, minutesTo12HourAngleDeg(startMin - periodStart))
      : null;

    return {
      title: activeTracking.title,
      startMin,
      paths,
      startLineEnd,
    };
  }, [isToday, activeTracking, periodStart, periodEnd]);

  // Analog Hour & Minute hand rotation angles (0 deg = 12 o'clock straight up, clockwise)
  const currentIsAm = currentMinutes < 720;
  const isViewingCurrentPeriod =
    isToday && ((period === 'am' && currentIsAm) || (period === 'pm' && !currentIsAm));
  const hourRotationDeg = ((currentMinutes % 720) / 720) * 360;
  const minuteRotationDeg = ((currentMinutes % 60) / 60) * 360;

  // Keep "HOUR" and "MINUTE" text always upright (never upside-down)
  const hourTextLocalRotate = hourRotationDeg < 180 ? -90 : 90;
  const minuteTextLocalRotate = minuteRotationDeg < 180 ? -90 : 90;

  const digitalNow = formatKorean12HourParts(currentMinutes);
  const currentHour1to12 = (() => {
    const h = Math.floor((currentMinutes % 720) / 60);
    return h === 0 ? 12 : h;
  })();
  const currentHourColor = getColorForHour(currentHour1to12);

  // 60 radial minute ticks (0..59) and 12 hours (1..12)
  const sixtyMinutes = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);
  const twelveHours = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);

  return (
    <section
      className={`rounded-3xl p-4 sm:p-6 transition-all duration-300 ${theme.cardClass}`}
    >
      {/* Optional injected slot (e.g. TodayTodosView running timer bar) */}
      {topSlot && <div className="mb-4">{topSlot}</div>}

      {/* Header Row: Themed Title + Large Kid-Friendly Digital Time + [☀️ 오전] / [🌙 오후] Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="text-2xl sm:text-3xl leading-none select-none shrink-0"
            role="img"
            aria-label={period === 'am' ? '해 아이콘' : '달 아이콘'}
          >
            {period === 'am' ? '☀️' : '🌙'}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className={`font-display text-xl sm:text-2xl leading-tight ${theme.titleColor}`}>
                {period === 'am' ? '오전 시계' : '오후 시계'}
              </h2>
              {/* Big crisp AM/PM digital clock readout so kids immediately connect analog & digital */}
              <div className="inline-flex items-baseline gap-1.5 rounded-xl bg-white/95 border border-white px-2.5 py-1 shadow-xs">
                <span
                  className="text-xs font-bold"
                  style={{ color: currentHourColor }}
                >
                  {digitalNow.period}
                </span>
                <span className="font-clock text-lg sm:text-xl font-bold text-[#1C1917] leading-none">
                  {digitalNow.timeText}
                </span>
              </div>
            </div>
            <p className={`text-xs font-medium mt-0.5 truncate ${theme.subtitleColor}`}>
              {dragPreview
                ? `선 그리는 중 · ${formatMinutes(dragPreview.startMin)} ~ ${formatMinutes(dragPreview.endMin)}${
                    dragPreview.crossesMidnight
                      ? ' (다음날 연결)'
                      : dragPreview.crossesNoon
                        ? ' (오후로 연결)'
                        : ''
                  }`
                : trackingOverlay
                  ? `진행 중 · ${trackingOverlay.title}`
                  : activeCurrentBlock
                    ? `지금 일정 · ${activeCurrentBlock.block.title}`
                    : period === 'am'
                      ? '오전 12시 ~ 낮 12시'
                      : '오후 12시 ~ 밤 12시'}
            </p>
          </div>
        </div>

        {/* Big Kid-Friendly AM / PM Switcher */}
        <div
          role="tablist"
          aria-label="오전 오후 시계 전환"
          className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white/85 backdrop-blur-xs border border-white shadow-xs shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={period === 'am'}
            onClick={() => setPeriod('am')}
            className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
              period === 'am'
                ? 'bg-[#0EA5E9] text-white shadow-sm'
                : 'text-[#0369A1] hover:bg-[#F0F9FF]'
            }`}
          >
            <span aria-hidden="true">☀️</span>
            <span>오전</span>
            {amBlockCount > 0 && (
              <span
                className={`ml-0.5 text-xs font-num px-1.5 py-0.5 rounded-md ${
                  period === 'am' ? 'bg-white/25 text-white' : 'bg-[#E0F2FE] text-[#0284C7]'
                }`}
              >
                {amBlockCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={period === 'pm'}
            onClick={() => setPeriod('pm')}
            className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
              period === 'pm'
                ? 'bg-gradient-to-r from-[#FB923C] to-[#6366F1] text-white shadow-sm'
                : 'text-[#4338CA] hover:bg-[#FFF7ED]'
            }`}
          >
            <span aria-hidden="true">🌙</span>
            <span>오후</span>
            {pmBlockCount > 0 && (
              <span
                className={`ml-0.5 text-xs font-num px-1.5 py-0.5 rounded-md ${
                  period === 'pm' ? 'bg-white/25 text-white' : 'bg-[#FFEDD5] text-[#EA580C]'
                }`}
              >
                {pmBlockCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center">
        {/* Interactive draw-mode helper toolbar */}
        {!hideDrawToolbar && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-4">
            <p className="text-xs sm:text-sm text-[#44403C]">
              {drawMode
                ? '시계 위를 꾹 누르고 돌려 새 시간 선을 그려보세요.'
                : '빈 곳을 드래그해 선을 긋거나, 색칠된 조각을 눌러 수정하세요.'}
            </p>
            <button
              type="button"
              onClick={onToggleDrawMode}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                drawMode
                  ? 'bg-[#FF6B1A] text-white shadow-sm'
                  : 'bg-white/95 text-[#1C1917] border border-[#E7E5E4] hover:bg-white shadow-xs'
              }`}
            >
              <Pencil className="w-4 h-4" />
              <span>{drawMode ? '선 그리기 켜짐 (종료)' : '직접 선 그리기'}</span>
            </button>
          </div>
        )}

        {/* Frameless Pure Matte White Educational Wall Clock with Soft 3D Shadow */}
        <div className="relative w-full max-w-[520px] aspect-square rounded-full bg-white wall-clock-shadow select-none overflow-hidden">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`w-full h-full touch-none block ${
              drawMode ? 'cursor-crosshair' : 'cursor-pointer'
            }`}
            role="application"
            aria-label={
              period === 'am'
                ? '오전 12시간 모던 컬러 교육용 벽시계'
                : '오후 12시간 모던 컬러 교육용 벽시계'
            }
          >
            <defs>
              {/* Subtle soft drop shadow beneath HOUR & MINUTE hands */}
              <filter id="clock-hand-shadow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow
                  dx="0"
                  dy="3"
                  stdDeviation="3.5"
                  floodColor="#0F172A"
                  floodOpacity="0.22"
                />
              </filter>
              <filter id="center-pin-shadow" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow
                  dx="0"
                  dy="2"
                  stdDeviation="2.2"
                  floodColor="#0F172A"
                  floodOpacity="0.28"
                />
              </filter>
            </defs>

            {/* Frameless pure matte white dial surface (#FFFFFF) */}
            <circle cx={CX} cy={CY} r={DIAL_R} fill="#FFFFFF" />

            {/* Scheduled time wedges (soft translucent pastel washes so 1..12 numerals shine above) */}
            {visibleWedges.map(({ item, localStart, localEnd }) => {
              const colorSpec = CRAYON_COLORS[item.block.color] || CRAYON_COLORS.sky;
              const pathD = describe12HourDonutWedgePath(
                CX,
                CY,
                WEDGE_INNER_R,
                WEDGE_OUTER_R,
                localStart,
                localEnd
              );
              const isSelected = selectedBlockId === item.block.id;
              const isDone = Boolean(completions[item.instanceKey]);
              const span = localEnd - localStart;
              const midLocal = (localStart + localEnd) / 2;
              const midAngle = minutesTo12HourAngleDeg(midLocal);
              const labelPos = polarToCartesian(CX, CY, LABEL_R, midAngle);
              const checkPos = polarToCartesian(CX, CY, LABEL_R + 24, midAngle);
              const showLabel = span >= 25;
              const shortTitle =
                item.block.title.length > 7
                  ? `${item.block.title.slice(0, 7)}…`
                  : item.block.title;

              return (
                <g
                  key={`${item.instanceKey}-${item.segmentType}-${period}`}
                  data-wedge-id={item.block.id}
                  onClick={(e) => {
                    if (drawMode) return;
                    e.stopPropagation();
                    onSelectBlock(item);
                  }}
                  className="transition-opacity duration-150 hover:opacity-95"
                >
                  <path
                    d={pathD}
                    fill={colorSpec.wedgeFill}
                    fillOpacity={isSelected ? 0.56 : isDone ? 0.48 : 0.36}
                    stroke={isSelected ? '#222222' : '#FFFFFF'}
                    strokeWidth={isSelected ? 2.8 : 2}
                    strokeLinejoin="round"
                  />

                  {/* Task label positioned in inner zone so it never collides with 1..12 numerals */}
                  {showLabel && (
                    <text
                      x={labelPos.x}
                      y={item.segmentType !== 'full' && span >= 35 ? labelPos.y - 4 : labelPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#1C1917"
                      fontSize={span >= 55 ? '13.5' : '11.5'}
                      fontWeight="700"
                      className="pointer-events-none select-none"
                    >
                      {shortTitle}
                    </text>
                  )}

                  {item.segmentType !== 'full' && span >= 35 && (
                    <text
                      x={labelPos.x}
                      y={labelPos.y + 13}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={colorSpec.text}
                      fontSize="10"
                      fontWeight="700"
                      className="pointer-events-none select-none"
                    >
                      {item.segmentType === 'starts-today-continues'
                        ? `→ 내일 ${formatMinutes(item.block.endMinutes)}`
                        : `← 어제 ${formatMinutes(item.block.startMinutes)}`}
                    </text>
                  )}

                  {/* Completed sticker checkmark */}
                  {isDone && span >= 25 && (
                    <g className="pointer-events-none">
                      <circle
                        cx={checkPos.x}
                        cy={checkPos.y}
                        r="10"
                        fill="#FFFFFF"
                        stroke={colorSpec.fill}
                        strokeWidth="2"
                      />
                      <path
                        d={`M ${checkPos.x - 4} ${checkPos.y} L ${checkPos.x - 1} ${checkPos.y + 3} L ${checkPos.x + 4.5} ${checkPos.y - 3}`}
                        fill="none"
                        stroke={colorSpec.fill}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  )}

                  {/* Subtle muted alarm icon */}
                  {!item.block.alarmEnabled && !isDone && span >= 45 && (
                    <g
                      transform={`translate(${checkPos.x - 8}, ${checkPos.y - 8})`}
                      className="pointer-events-none opacity-70"
                    >
                      <circle cx="8" cy="8" r="8.5" fill="#FFFFFF" fillOpacity="0.92" />
                      <BellOff x="3.2" y="3.2" width="9.6" height="9.6" color="#57534E" />
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live in-progress tracking wedge overlay (from '오늘 해야할 일') */}
            {trackingOverlay && trackingOverlay.paths.length > 0 && (
              <g className="pointer-events-none">
                {trackingOverlay.paths.map((p, idx) => (
                  <path
                    key={`tracking-${idx}`}
                    d={p}
                    fill="#FF6B1A"
                    fillOpacity="0.28"
                    stroke="#FF6B1A"
                    strokeWidth="2.6"
                    strokeDasharray="6 4"
                  />
                ))}
                {trackingOverlay.startLineEnd && (
                  <>
                    <line
                      x1={CX}
                      y1={CY}
                      x2={trackingOverlay.startLineEnd.x}
                      y2={trackingOverlay.startLineEnd.y}
                      stroke="#FF6B1A"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={trackingOverlay.startLineEnd.x}
                      cy={trackingOverlay.startLineEnd.y}
                      r="4.5"
                      fill="#FF6B1A"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </>
                )}
              </g>
            )}

            {/* Active line-drawing preview wedge & radial lines */}
            {dragPreview && (
              <g className="pointer-events-none">
                {dragPreview.paths.map((p, idx) => (
                  <path
                    key={`preview-${idx}`}
                    d={p}
                    fill="#FF6B1A"
                    fillOpacity="0.24"
                    stroke="#FF6B1A"
                    strokeWidth="2.4"
                    strokeDasharray="6 4"
                  />
                ))}
                <line
                  x1={CX}
                  y1={CY}
                  x2={dragPreview.startLineEnd.x}
                  y2={dragPreview.startLineEnd.y}
                  stroke="#FF6B1A"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <line
                  x1={CX}
                  y1={CY}
                  x2={dragPreview.endLineEnd.x}
                  y2={dragPreview.endLineEnd.y}
                  stroke="#FF6B1A"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <circle
                  cx={dragPreview.startLineEnd.x}
                  cy={dragPreview.startLineEnd.y}
                  r="5"
                  fill="#FF6B1A"
                />
                <circle
                  cx={dragPreview.endLineEnd.x}
                  cy={dragPreview.endLineEnd.y}
                  r="5"
                  fill="#FF6B1A"
                />
              </g>
            )}

            {/* TIER 2 (Middle): 60 Radial Minute Ticks */}
            {sixtyMinutes.map((min) => {
              const angle = (min / 60) * 360 - 90;
              const isFiveMin = min % 5 === 0;
              const hourForTick = min === 0 ? 12 : min / 5;
              const outer = polarToCartesian(CX, CY, TICK_OUTER_R, angle);
              const inner = polarToCartesian(
                CX,
                CY,
                isFiveMin ? MAJOR_TICK_INNER_R : MINOR_TICK_INNER_R,
                angle
              );

              return (
                <line
                  key={`tick-${min}`}
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={isFiveMin ? getColorForHour(hourForTick) : '#CCCCCC'}
                  strokeWidth={isFiveMin ? '2.8' : '1.4'}
                  strokeLinecap="round"
                  className="pointer-events-none"
                />
              );
            })}

            {/* TIER 1 (Outermost): 5-Minute Numerals (00, 05, 10, ..., 55) */}
            {twelveHours.map((h) => {
              const fiveMin = h === 12 ? 0 : h * 5;
              const label = String(fiveMin).padStart(2, '0');
              const angle = (fiveMin / 60) * 360 - 90;
              const pos = polarToCartesian(CX, CY, MIN_NUM_R, angle);
              const color = getColorForHour(h);

              return (
                <text
                  key={`outer-min-${label}`}
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={color}
                  fontSize="14.5"
                  fontWeight="500"
                  className="font-clock pointer-events-none select-none"
                >
                  {label}
                </text>
              );
            })}

            {/* TIER 3 (Inner): Large Airy Geometric 1..12 Hour Numerals */}
            {twelveHours.map((h) => {
              const angle = ((h % 12) / 12) * 360 - 90;
              const pos = polarToCartesian(CX, CY, HOUR_NUM_R, angle);
              const color = getColorForHour(h);

              return (
                <text
                  key={`inner-hour-${h}`}
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={color}
                  fontSize="38"
                  fontWeight="400"
                  letterSpacing="-0.02em"
                  className="font-clock pointer-events-none select-none"
                >
                  {h}
                </text>
              );
            })}

            {/* EDUCATIONAL CLOCK HANDS (HOUR #FF6B1A & MINUTE #222222) + CENTER PIN */}
            <g
              className="pointer-events-none"
              opacity={isToday ? (isViewingCurrentPeriod ? 1 : 0.45) : 0.3}
            >
              {/* Hour Hand: Thick rounded vivid orange bar with white uppercase "HOUR" */}
              <g
                transform={`rotate(${hourRotationDeg.toFixed(2)} ${CX} ${CY})`}
                filter="url(#clock-hand-shadow)"
              >
                <rect
                  x={CX - 9.5}
                  y={CY - 134}
                  width="19"
                  height="156"
                  rx="9.5"
                  ry="9.5"
                  fill="#FF6B1A"
                />
                <text
                  x={CX}
                  y={CY - 70}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  fontSize="9.5"
                  fontWeight="700"
                  letterSpacing="0.16em"
                  transform={`rotate(${hourTextLocalRotate} ${CX} ${CY - 70})`}
                  className="font-clock select-none"
                >
                  HOUR
                </text>
              </g>

              {/* Minute Hand: Longer slim rounded matte black bar with white uppercase "MINUTE" */}
              <g
                transform={`rotate(${minuteRotationDeg.toFixed(2)} ${CX} ${CY})`}
                filter="url(#clock-hand-shadow)"
              >
                <rect
                  x={CX - 6.75}
                  y={CY - 208}
                  width="13.5"
                  height="234"
                  rx="6.75"
                  ry="6.75"
                  fill="#222222"
                />
                <text
                  x={CX}
                  y={CY - 114}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  fontSize="8.5"
                  fontWeight="700"
                  letterSpacing="0.18em"
                  transform={`rotate(${minuteTextLocalRotate} ${CX} ${CY - 114})`}
                  className="font-clock select-none"
                >
                  MINUTE
                </text>
              </g>

              {/* Dark Gray Center Pin Cap */}
              <g filter="url(#center-pin-shadow)">
                <circle cx={CX} cy={CY} r="12.5" fill="#3A3A3A" stroke="#222222" strokeWidth="1.5" />
                <circle cx={CX} cy={CY} r="4.5" fill="#5A5A5A" />
              </g>
            </g>
          </svg>
        </div>

        {/* Clean Educational Legend Below Clock */}
        <div
          className={`mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium ${theme.legendTextClass}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-[#FF6B1A] inline-block" />
            <span>주황색 짧은 바늘 = 시(HOUR)</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-[#222222] inline-block" />
            <span>검은색 긴 바늘 = 분(MINUTE)</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>바깥 작은 숫자 = 분(00~55)</span>
        </div>
      </div>
    </section>
  );
}
