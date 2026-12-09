import React, { useMemo, useRef, useState } from 'react';
import { CRAYON_COLORS } from '../constants';
import { ActiveTrackingOverlay, CompletionEntry, ProjectedBlock } from '../types';
import {
  describeDonutWedgePath,
  formatKorean12HourParts,
  formatMinutes,
  minutesToClockAngleDeg,
  pointToMinutes,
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
  onToggleDrawMode: () => void;
  onSelectBlock: (projected: ProjectedBlock) => void;
  onDrawComplete: (startMinutes: number, endMinutes: number, crossesMidnight: boolean) => void;
}

const SIZE = 540;
const CX = SIZE / 2;
const CY = SIZE / 2;
const OUTER_RING_R = 232;
const WEDGE_OUTER_R = 204;
const WEDGE_INNER_R = 74;
const LABEL_R = 146;

export function Clock24Canvas({
  projectedBlocks,
  completions,
  selectedBlockId,
  isToday,
  currentMinutes,
  drawMode,
  activeTracking = null,
  hideDrawToolbar = false,
  onToggleDrawMode,
  onSelectBlock,
  onDrawComplete,
}: Clock24CanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragState, setDragState] = useState<{
    active: boolean;
    startMin: number;
    currentMin: number;
    moved: boolean;
  } | null>(null);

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
    // If not in forced draw mode and user clicked directly on an existing wedge, let click select it
    if (clickedWedge && !drawMode) {
      return;
    }

    const { x, y, dist } = getSvgCoords(e);
    if (dist < WEDGE_INNER_R - 8 || dist > OUTER_RING_R + 14) {
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const startMin = pointToMinutes(CX, CY, x, y, 15);
    setDragState({
      active: true,
      startMin,
      currentMin: (startMin + 60) % 1440,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState?.active) return;
    const { x, y } = getSvgCoords(e);
    const curMin = pointToMinutes(CX, CY, x, y, 15);
    setDragState((prev) =>
      prev
        ? {
            ...prev,
            currentMin: curMin,
            moved: true,
          }
        : null
    );
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState?.active) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const startMin = dragState.startMin;
    let endMin = dragState.currentMin;
    if (!dragState.moved || endMin === startMin) {
      // Single tap on empty area creates a default 1-hour slot starting there
      endMin = (startMin + 60) % 1440;
    }

    const crossesMidnight = endMin < startMin;
    setDragState(null);
    onDrawComplete(startMin, endMin === 0 && !crossesMidnight ? 1440 : endMin, crossesMidnight);
  };

  // Compute drag preview segments (handles dragging across 24:00!)
  const dragPreview = useMemo(() => {
    if (!dragState?.active) return null;
    const { startMin, currentMin } = dragState;
    const diff = ((currentMin - startMin) + 1440) % 1440;
    const effectiveEnd = diff < 15 ? (startMin + 30) % 1440 : currentMin;
    const crosses = effectiveEnd < startMin;
    const paths: string[] = [];
    if (crosses) {
      paths.push(describeDonutWedgePath(CX, CY, WEDGE_INNER_R, WEDGE_OUTER_R, startMin, 1440));
      if (effectiveEnd > 0) {
        paths.push(describeDonutWedgePath(CX, CY, WEDGE_INNER_R, WEDGE_OUTER_R, 0, effectiveEnd));
      }
    } else {
      paths.push(
        describeDonutWedgePath(
          CX,
          CY,
          WEDGE_INNER_R,
          WEDGE_OUTER_R,
          startMin,
          effectiveEnd === 0 ? 1440 : effectiveEnd
        )
      );
    }
    return {
      startMin,
      endMin: effectiveEnd,
      crosses,
      paths,
      startLineEnd: polarToCartesian(CX, CY, WEDGE_OUTER_R + 8, minutesToClockAngleDeg(startMin)),
      endLineEnd: polarToCartesian(CX, CY, WEDGE_OUTER_R + 8, minutesToClockAngleDeg(effectiveEnd)),
    };
  }, [dragState]);

  const activeCurrentBlock = useMemo(() => {
    if (!isToday) return null;
    return (
      projectedBlocks.find(
        (p) => currentMinutes >= p.displayStart && currentMinutes < p.displayEnd
      ) || null
    );
  }, [isToday, projectedBlocks, currentMinutes]);

  // Live in-progress elapsed wedge overlay when a todo in '오늘 해야할 일' is running
  const trackingOverlay = useMemo(() => {
    if (!isToday || !activeTracking) return null;
    const startMin = activeTracking.startMinutes;
    const rawDiff = ((activeTracking.currentMinutes - startMin) + 1440) % 1440;
    // Show at least a 10-minute visual highlight wedge immediately upon clicking [시작]
    const displaySpan = Math.max(10, rawDiff);
    const visualEnd = (startMin + displaySpan) % 1440;
    const crosses = startMin + displaySpan > 1440;

    const paths: string[] = [];
    if (crosses) {
      paths.push(describeDonutWedgePath(CX, CY, WEDGE_INNER_R, WEDGE_OUTER_R, startMin, 1440));
      if (visualEnd > 0) {
        paths.push(describeDonutWedgePath(CX, CY, WEDGE_INNER_R, WEDGE_OUTER_R, 0, visualEnd));
      }
    } else {
      paths.push(
        describeDonutWedgePath(
          CX,
          CY,
          WEDGE_INNER_R,
          WEDGE_OUTER_R,
          startMin,
          startMin + displaySpan === 1440 ? 1440 : visualEnd
        )
      );
    }

    return {
      title: activeTracking.title,
      startMin,
      paths,
      startLineEnd: polarToCartesian(CX, CY, WEDGE_OUTER_R + 6, minutesToClockAngleDeg(startMin)),
    };
  }, [isToday, activeTracking]);

  const currentHandAngle = minutesToClockAngleDeg(currentMinutes);
  const currentHandTip = polarToCartesian(CX, CY, WEDGE_OUTER_R + 4, currentHandAngle);
  const digitalNow = formatKorean12HourParts(currentMinutes);
  const periodColor = digitalNow.period === '오전' ? '#D97706' : '#2563EB';

  const hours = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);

  return (
    <div className="flex flex-col items-center">
      {/* Subtle interactive toolbar directly above the clock stage */}
      {!hideDrawToolbar && (
        <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-3">
          <p className="text-sm text-[#57534E]">
            {drawMode
              ? '시계 위를 꾹 누르고 돌려 새 시간 선을 그려보세요.'
              : '빈 곳을 드래그해 선을 긋거나, 색칠된 조각을 눌러 수정하세요.'}
          </p>
          <button
            type="button"
            onClick={onToggleDrawMode}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              drawMode
                ? 'bg-[#E85D4A] text-white shadow-sm'
                : 'bg-white text-[#1C1917] border border-[#E7E5E4] hover:bg-[#F5F5F4]'
            }`}
          >
            <Pencil className="w-4 h-4" />
            <span>{drawMode ? '선 그리기 켜짐 (종료)' : '직접 선 그리기'}</span>
          </button>
        </div>
      )}

      {/* Main 24-Hour Interactive Circular Timetable SVG */}
      <div className="relative w-full max-w-[540px] aspect-square select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className={`w-full h-full touch-none ${
            drawMode ? 'cursor-crosshair' : 'cursor-pointer'
          }`}
          role="application"
          aria-label="24시간 원형 하루 시간표 시계"
        >
          {/* Outer paper bezel */}
          <circle
            cx={CX}
            cy={CY}
            r={OUTER_RING_R + 26}
            fill="#FFFFFF"
            stroke="#E7E5E4"
            strokeWidth="2"
          />

          {/* Subtle day-period quadrant arcs along outer rim */}
          <path
            d={describeDonutWedgePath(CX, CY, WEDGE_OUTER_R + 2, WEDGE_OUTER_R + 8, 360, 720)}
            fill="#FDE68A"
            opacity="0.7"
          />
          <path
            d={describeDonutWedgePath(CX, CY, WEDGE_OUTER_R + 2, WEDGE_OUTER_R + 8, 720, 1080)}
            fill="#BAE6FD"
            opacity="0.7"
          />
          <path
            d={describeDonutWedgePath(CX, CY, WEDGE_OUTER_R + 2, WEDGE_OUTER_R + 8, 1080, 1320)}
            fill="#FECACA"
            opacity="0.7"
          />
          <path
            d={describeDonutWedgePath(CX, CY, WEDGE_OUTER_R + 2, WEDGE_OUTER_R + 8, 1320, 1440)}
            fill="#C7D2FE"
            opacity="0.75"
          />
          <path
            d={describeDonutWedgePath(CX, CY, WEDGE_OUTER_R + 2, WEDGE_OUTER_R + 8, 0, 360)}
            fill="#C7D2FE"
            opacity="0.75"
          />

          {/* Main clock dial background */}
          <circle
            cx={CX}
            cy={CY}
            r={WEDGE_OUTER_R}
            fill="#FAF9F6"
            stroke="#D6D3D1"
            strokeWidth="2"
          />

          {/* Subtle 24-hour guide lines inside the blank dial */}
          {hours.map((h) => {
            const angle = minutesToClockAngleDeg(h * 60);
            const inner = polarToCartesian(CX, CY, WEDGE_INNER_R, angle);
            const outer = polarToCartesian(CX, CY, WEDGE_OUTER_R, angle);
            const isMajor = h % 6 === 0;
            return (
              <line
                key={`grid-${h}`}
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={isMajor ? '#D6D3D1' : '#E7E5E4'}
                strokeWidth={isMajor ? '1.5' : '1'}
                strokeDasharray={isMajor ? undefined : '3 3'}
              />
            );
          })}

          {/* Scheduled time wedges */}
          {projectedBlocks.map((item) => {
            const colorSpec = CRAYON_COLORS[item.block.color] || CRAYON_COLORS.sky;
            const pathD = describeDonutWedgePath(
              CX,
              CY,
              WEDGE_INNER_R,
              WEDGE_OUTER_R,
              item.displayStart,
              item.displayEnd
            );
            const isSelected = selectedBlockId === item.block.id;
            const isDone = Boolean(completions[item.instanceKey]);
            const span = item.displayEnd - item.displayStart;
            const midMinutes = (item.displayStart + item.displayEnd) / 2;
            const midAngle = minutesToClockAngleDeg(midMinutes);
            const labelPos = polarToCartesian(CX, CY, LABEL_R, midAngle);
            const checkPos = polarToCartesian(CX, CY, WEDGE_OUTER_R - 20, midAngle);
            const showLabel = span >= 45;
            const shortTitle =
              item.block.title.length > 7
                ? `${item.block.title.slice(0, 7)}…`
                : item.block.title;

            return (
              <g
                key={`${item.instanceKey}-${item.segmentType}`}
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
                  fillOpacity={isDone ? 0.92 : 0.78}
                  stroke={isSelected ? '#1C1917' : '#FFFFFF'}
                  strokeWidth={isSelected ? 3.2 : 2.2}
                  strokeLinejoin="round"
                />

                {/* Cross-midnight visual continuity hint */}
                {item.segmentType !== 'full' && span >= 45 && (
                  <text
                    x={labelPos.x}
                    y={labelPos.y + 15}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={colorSpec.text}
                    fontSize="10"
                    fontWeight="600"
                    className="pointer-events-none select-none"
                  >
                    {item.segmentType === 'starts-today-continues'
                      ? `→ 내일 ${formatMinutes(item.block.endMinutes)}`
                      : `← 어제 ${formatMinutes(item.block.startMinutes)}`}
                  </text>
                )}

                {/* Task label inside wedge */}
                {showLabel && (
                  <text
                    x={labelPos.x}
                    y={item.segmentType !== 'full' ? labelPos.y - 3 : labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#1C1917"
                    fontSize={span >= 90 ? '13.5' : '11.5'}
                    fontWeight="700"
                    className="pointer-events-none select-none"
                  >
                    {shortTitle}
                  </text>
                )}

                {/* Completed sticker seal on wedge */}
                {isDone && span >= 30 && (
                  <g className="pointer-events-none">
                    <circle
                      cx={checkPos.x}
                      cy={checkPos.y}
                      r="11"
                      fill="#FFFFFF"
                      stroke={colorSpec.fill}
                      strokeWidth="2"
                    />
                    <path
                      d={`M ${checkPos.x - 4.5} ${checkPos.y} L ${checkPos.x - 1.2} ${checkPos.y + 3.5} L ${checkPos.x + 5} ${checkPos.y - 3.5}`}
                      fill="none"
                      stroke={colorSpec.fill}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                )}

                {/* Small muted alarm dot indicator if alarm is off and slice is wide */}
                {!item.block.alarmEnabled && !isDone && span >= 60 && (
                  <g
                    transform={`translate(${checkPos.x - 8}, ${checkPos.y - 8})`}
                    className="pointer-events-none opacity-65"
                  >
                    <circle cx="8" cy="8" r="9" fill="#FFFFFF" fillOpacity="0.85" />
                    <BellOff x="3" y="3" width="10" height="10" color="#57534E" />
                  </g>
                )}
              </g>
            );
          })}

          {/* Live in-progress tracking wedge overlay (from '오늘 해야할 일') */}
          {trackingOverlay && (
            <g className="pointer-events-none">
              {trackingOverlay.paths.map((p, idx) => (
                <path
                  key={`tracking-${idx}`}
                  d={p}
                  fill="#FB923C"
                  fillOpacity="0.62"
                  stroke="#EA580C"
                  strokeWidth="3"
                  strokeDasharray="6 3"
                />
              ))}
              <line
                x1={CX}
                y1={CY}
                x2={trackingOverlay.startLineEnd.x}
                y2={trackingOverlay.startLineEnd.y}
                stroke="#EA580C"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <circle
                cx={trackingOverlay.startLineEnd.x}
                cy={trackingOverlay.startLineEnd.y}
                r="5"
                fill="#EA580C"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </g>
          )}

          {/* Active line-drawing preview wedge & radial pencil lines */}
          {dragPreview && (
            <g className="pointer-events-none">
              {dragPreview.paths.map((p, idx) => (
                <path
                  key={`preview-${idx}`}
                  d={p}
                  fill="#F97316"
                  fillOpacity="0.34"
                  stroke="#EA580C"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
              ))}
              {/* Drawn dividing lines from center to edge */}
              <line
                x1={CX}
                y1={CY}
                x2={dragPreview.startLineEnd.x}
                y2={dragPreview.startLineEnd.y}
                stroke="#EA580C"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <line
                x1={CX}
                y1={CY}
                x2={dragPreview.endLineEnd.x}
                y2={dragPreview.endLineEnd.y}
                stroke="#EA580C"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx={dragPreview.startLineEnd.x} cy={dragPreview.startLineEnd.y} r="5.5" fill="#EA580C" />
              <circle cx={dragPreview.endLineEnd.x} cy={dragPreview.endLineEnd.y} r="5.5" fill="#EA580C" />
            </g>
          )}

          {/* Outer 24-hour numerals & tick marks */}
          {hours.map((h) => {
            const angle = minutesToClockAngleDeg(h * 60);
            const numPos = polarToCartesian(CX, CY, OUTER_RING_R - 4, angle);
            const tickStart = polarToCartesian(CX, CY, WEDGE_OUTER_R + 2, angle);
            const tickEnd = polarToCartesian(
              CX,
              CY,
              WEDGE_OUTER_R + (h % 6 === 0 ? 11 : 7),
              angle
            );
            const isMajor = h % 6 === 0;
            const displayHour = h === 0 ? '24' : String(h);
            return (
              <g key={`hour-${h}`} className="pointer-events-none select-none">
                <line
                  x1={tickStart.x}
                  y1={tickStart.y}
                  x2={tickEnd.x}
                  y2={tickEnd.y}
                  stroke={isMajor ? '#1C1917' : '#A8A29E'}
                  strokeWidth={isMajor ? '2.2' : '1.2'}
                  strokeLinecap="round"
                />
                <text
                  x={numPos.x}
                  y={numPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isMajor ? '#1C1917' : '#57534E'}
                  fontSize={isMajor ? '16' : '12.5'}
                  fontWeight={isMajor ? '700' : '600'}
                  className="font-num"
                >
                  {displayHour}
                </text>
              </g>
            );
          })}

          {/* Real-time current-time hand when viewing today */}
          {isToday && (
            <g className="pointer-events-none">
              <line
                x1={CX}
                y1={CY}
                x2={currentHandTip.x}
                y2={currentHandTip.y}
                stroke="#E85D4A"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle
                cx={currentHandTip.x}
                cy={currentHandTip.y}
                r="5.5"
                fill="#E85D4A"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Center hub: Live digital time, running todo, or live drawing time readout */}
          <circle
            cx={CX}
            cy={CY}
            r={WEDGE_INNER_R}
            fill="#FFFFFF"
            stroke={dragPreview || trackingOverlay ? '#EA580C' : '#E7E5E4'}
            strokeWidth={dragPreview || trackingOverlay ? '3' : '2.5'}
          />

          {dragPreview ? (
            <g className="pointer-events-none select-none">
              <text
                x={CX}
                y={CY - 16}
                textAnchor="middle"
                fill="#EA580C"
                fontSize="11"
                fontWeight="700"
              >
                선 그리는 중
              </text>
              <text
                x={CX}
                y={CY + 4}
                textAnchor="middle"
                fill="#1C1917"
                fontSize="14.5"
                fontWeight="700"
                className="font-num"
              >
                {formatMinutes(dragPreview.startMin)}~{formatMinutes(dragPreview.endMin)}
              </text>
              {dragPreview.crosses && (
                <text
                  x={CX}
                  y={CY + 22}
                  textAnchor="middle"
                  fill="#2563EB"
                  fontSize="10.5"
                  fontWeight="700"
                >
                  다음날 연결
                </text>
              )}
            </g>
          ) : trackingOverlay ? (
            <g className="pointer-events-none select-none">
              <text
                x={CX}
                y={CY - 30}
                textAnchor="middle"
                fill="#EA580C"
                fontSize="13.5"
                fontWeight="700"
              >
                {digitalNow.period} · 진행 중
              </text>
              <text
                x={CX}
                y={CY + 4}
                textAnchor="middle"
                fill="#1C1917"
                fontSize="30"
                fontWeight="700"
                className="font-num"
              >
                {digitalNow.timeText}
              </text>
              <text
                x={CX}
                y={CY + 31}
                textAnchor="middle"
                fill="#EA580C"
                fontSize="11.5"
                fontWeight="700"
              >
                {trackingOverlay.title.slice(0, 8)}
              </text>
            </g>
          ) : (
            <g className="pointer-events-none select-none">
              <text
                x={CX}
                y={CY - 30}
                textAnchor="middle"
                fill={periodColor}
                fontSize="15"
                fontWeight="700"
              >
                {digitalNow.period}
              </text>
              <text
                x={CX}
                y={CY + 4}
                textAnchor="middle"
                fill="#1C1917"
                fontSize="31"
                fontWeight="700"
                className="font-num"
              >
                {digitalNow.timeText}
              </text>
              <text
                x={CX}
                y={CY + 31}
                textAnchor="middle"
                fill={activeCurrentBlock ? '#E85D4A' : '#78716C'}
                fontSize="11.5"
                fontWeight="600"
              >
                {activeCurrentBlock
                  ? activeCurrentBlock.block.title.slice(0, 8)
                  : isToday
                    ? '지금 시각'
                    : '24시간 시계'}
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Quiet unboxed legend below clock */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
        <span>0~6시 새벽</span>
        <span aria-hidden="true">·</span>
        <span>6~12시 아침</span>
        <span aria-hidden="true">·</span>
        <span>12~18시 오후</span>
        <span aria-hidden="true">·</span>
        <span>18~24시 저녁·밤</span>
      </div>
    </div>
  );
}
