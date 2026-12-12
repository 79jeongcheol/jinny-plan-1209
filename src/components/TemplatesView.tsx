import { useMemo, useState } from 'react';
import { CRAYON_COLORS, REPEAT_LABELS } from '../constants';
import { ScheduleBlock } from '../types';
import {
  describeDonutWedgePath,
  formatDuration,
  formatMinutes,
  minutesToClockAngleDeg,
  polarToCartesian,
} from '../utils/timeUtils';
import { StickerIcon } from './StickerIcon';
import { Bell, BellOff, Edit3, Plus, RotateCcw, Trash2 } from 'lucide-react';

interface TemplatesViewProps {
  blocks: ScheduleBlock[];
  onEditBlock: (block: ScheduleBlock) => void;
  onAddTemplateBlock: (targetType: 'weekday' | 'weekend') => void;
  onDeleteBlock: (blockId: string) => void;
  onToggleBlockAlarm: (blockId: string) => void;
  onResetDefaults: () => void;
}

function MiniClockPreview({ blocks }: { blocks: ScheduleBlock[] }) {
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 88;
  const innerR = 28;

  const segments = useMemo(() => {
    const out: Array<{ start: number; end: number; fill: string; key: string }> = [];
    blocks.forEach((b) => {
      const c = CRAYON_COLORS[b.color] || CRAYON_COLORS.sky;
      if (b.crossesMidnight) {
        out.push({ start: b.startMinutes, end: 1440, fill: c.wedgeFill, key: `${b.id}-a` });
        if (b.endMinutes > 0) {
          out.push({ start: 0, end: b.endMinutes, fill: c.wedgeFill, key: `${b.id}-b` });
        }
      } else {
        out.push({ start: b.startMinutes, end: b.endMinutes, fill: c.wedgeFill, key: b.id });
      }
    });
    return out;
  }, [blocks]);

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-48 h-48 mx-auto" aria-hidden="true">
      <circle cx={cx} cy={cy} r={outerR + 12} fill="#FFFFFF" stroke="#E7E5E4" strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={outerR} fill="#FAF9F6" stroke="#D6D3D1" strokeWidth="1.5" />
      {segments.map((seg) => (
        <path
          key={seg.key}
          d={describeDonutWedgePath(cx, cy, innerR, outerR, seg.start, seg.end)}
          fill={seg.fill}
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
      ))}
      {[0, 6, 12, 18].map((h) => {
        const pos = polarToCartesian(cx, cy, outerR + 6, minutesToClockAngleDeg(h * 60));
        return (
          <text
            key={h}
            x={pos.x}
            y={pos.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#57534E"
            fontSize="10"
            fontWeight="700"
            className="font-num"
          >
            {h === 0 ? '24' : h}
          </text>
        );
      })}
      <circle cx={cx} cy={cy} r={innerR} fill="#FFFFFF" stroke="#E7E5E4" strokeWidth="1.5" />
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#1C1917"
        fontSize="11"
        fontWeight="700"
        className="font-num"
      >
        24H
      </text>
    </svg>
  );
}

export function TemplatesView({
  blocks,
  onEditBlock,
  onAddTemplateBlock,
  onDeleteBlock,
  onToggleBlockAlarm,
  onResetDefaults,
}: TemplatesViewProps) {
  const [routineTab, setRoutineTab] = useState<'weekday' | 'weekend'>('weekday');
  const [confirmReset, setConfirmReset] = useState(false);

  const filteredBlocks = useMemo(() => {
    return blocks
      .filter((b) =>
        routineTab === 'weekend'
          ? b.repeat === 'daily' ||
            b.repeat === 'weekend' ||
            b.repeat === 'saturday' ||
            b.repeat === 'sunday'
          : b.repeat === 'daily' || b.repeat === 'weekday'
      )
      .sort((a, b) => a.startMinutes - b.startMinutes);
  }, [blocks, routineTab]);

  const totalScheduledMinutes = useMemo(() => {
    return filteredBlocks.reduce((sum, b) => {
      const dur = b.crossesMidnight
        ? 1440 - b.startMinutes + b.endMinutes
        : Math.max(0, b.endMinutes - b.startMinutes);
      return sum + dur;
    }, 0);
  }, [filteredBlocks]);

  const totalHours = Math.round((totalScheduledMinutes / 60) * 10) / 10;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[#1C1917]">평일 · 주말 시간표 틀</h1>
          <p className="text-sm text-[#57534E] mt-1">
            평일(월~금)과 주말(토~일)의 반복 시간표를 구분해 설정하면 매일 자동으로 채워져요
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-[#E7E5E4]">
            <button
              type="button"
              onClick={() => setRoutineTab('weekday')}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                routineTab === 'weekday'
                  ? 'bg-[#1C1917] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              평일 (월~금)
            </button>
            <button
              type="button"
              onClick={() => setRoutineTab('weekend')}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                routineTab === 'weekend'
                  ? 'bg-[#1C1917] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              주말 (토~일)
            </button>
          </div>
        </div>
      </div>

      {/* Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Summary + Mini Clock Preview */}
        <aside className="lg:col-span-4 bg-white rounded-3xl border border-[#E7E5E4] p-6 text-center space-y-4">
          <h2 className="font-display text-xl text-[#1C1917]">
            {routineTab === 'weekday' ? '평일 24시간 미리보기' : '주말 24시간 미리보기'}
          </h2>
          <MiniClockPreview blocks={filteredBlocks} />
          <div className="text-sm text-[#57534E] font-num">
            등록된 일정 <strong className="text-[#1C1917]">{filteredBlocks.length}개</strong> · 총{' '}
            <strong className="text-[#1C1917]">{totalHours}시간</strong> 계획됨
          </div>

          <button
            type="button"
            onClick={() => onAddTemplateBlock(routineTab)}
            className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#E85D4A] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#D94A38] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {routineTab === 'weekday' ? '평일 반복 일정 추가' : '주말 반복 일정 추가'}
            </span>
          </button>

          <div className="pt-2 border-t border-[#F5F5F4]">
            {confirmReset ? (
              <div className="space-y-2">
                <p className="text-xs text-[#DC2626] font-medium">
                  초2 기본 평일/주말 시간표로 되돌릴까요?
                </p>
                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[38px] px-3 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] text-xs font-semibold text-[#57534E] cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetDefaults();
                      setConfirmReset(false);
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                  >
                    되돌리기 확인
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[#78716C] hover:text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>기본 추천 시간표로 되돌리기</span>
              </button>
            )}
          </div>
        </aside>

        {/* Right List of Routine Blocks */}
        <section className="lg:col-span-8 bg-white rounded-3xl border border-[#E7E5E4] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl text-[#1C1917]">
                {routineTab === 'weekday' ? '평일에 반복되는 일정' : '주말에 반복되는 일정'}
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                &apos;매일&apos;로 설정된 일정(예: 취침~기상)은 평일과 주말 모두에 자동으로 포함돼요
              </p>
            </div>
          </div>

          {filteredBlocks.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#78716C]">
              아직 등록된 반복 일정이 없어요. 왼쪽 버튼으로 추가해 보세요.
            </div>
          ) : (
            <div className="divide-y divide-[#F5F5F4]">
              {filteredBlocks.map((block) => {
                const c = CRAYON_COLORS[block.color] || CRAYON_COLORS.sky;
                return (
                  <div
                    key={block.id}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <StickerIcon sticker={block.sticker} size={22} withPaperBadge />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: c.fill }}
                            aria-hidden="true"
                          />
                          <span className="text-base font-bold text-[#1C1917] truncate">
                            {block.title}
                          </span>
                        </div>
                        <div className="text-xs text-[#57534E] font-num mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span>
                            {formatMinutes(block.startMinutes)} ~{' '}
                            {block.crossesMidnight
                              ? `다음날 ${formatMinutes(block.endMinutes)}`
                              : formatMinutes(block.endMinutes)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {formatDuration(
                              block.startMinutes,
                              block.endMinutes,
                              block.crossesMidnight
                            )}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{REPEAT_LABELS[block.repeat]}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Per-schedule Alarm Toggle */}
                      <button
                        type="button"
                        onClick={() => onToggleBlockAlarm(block.id)}
                        aria-label={`${block.title} 알람 ${block.alarmEnabled ? '끄기' : '켜기'}`}
                        className={`min-h-[40px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          block.alarmEnabled
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#FAF9F6] text-[#78716C] border border-[#E7E5E4]'
                        }`}
                      >
                        {block.alarmEnabled ? (
                          <>
                            <Bell className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">알람 켜짐</span>
                          </>
                        ) : (
                          <>
                            <BellOff className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">알람 꺼짐</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditBlock(block)}
                        aria-label={`${block.title} 수정`}
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] flex items-center justify-center text-[#1C1917] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteBlock(block.id)}
                        aria-label={`${block.title} 삭제`}
                        className="min-h-[40px] min-w-[40px] rounded-xl text-[#78716C] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
