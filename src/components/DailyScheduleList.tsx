import { CRAYON_COLORS, REPEAT_LABELS } from '../constants';
import { CompletionEntry, ProjectedBlock } from '../types';
import { formatMinutes } from '../utils/timeUtils';
import { StickerIcon } from './StickerIcon';
import { Bell, BellOff, Check, Plus } from 'lucide-react';

interface DailyScheduleListProps {
  projectedBlocks: ProjectedBlock[];
  completions: Record<string, CompletionEntry>;
  selectedBlockId: string | null;
  isToday: boolean;
  currentMinutes: number;
  masterAlarmEnabled: boolean;
  onSelectBlock: (projected: ProjectedBlock) => void;
  onToggleComplete: (projected: ProjectedBlock) => void;
  onToggleBlockAlarm: (blockId: string) => void;
  onAddNewClick: () => void;
}

export function DailyScheduleList({
  projectedBlocks,
  completions,
  selectedBlockId,
  isToday,
  currentMinutes,
  masterAlarmEnabled,
  onSelectBlock,
  onToggleComplete,
  onToggleBlockAlarm,
  onAddNewClick,
}: DailyScheduleListProps) {
  const completedCount = projectedBlocks.filter((p) => Boolean(completions[p.instanceKey])).length;

  return (
    <div className="bg-white rounded-3xl border border-[#E7E5E4] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-xl text-[#1C1917]">오늘 할 일 목록</h3>
          <p className="text-xs text-[#57534E] mt-0.5 font-num">
            {completedCount}/{projectedBlocks.length}개 완료 · 일정별 종 버튼으로 알람을 켜고 끌 수 있어요
          </p>
        </div>
        <button
          type="button"
          onClick={onAddNewClick}
          className="min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold bg-[#FAF9F6] border border-[#E7E5E4] text-[#1C1917] hover:bg-[#F5F5F4] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>일정 추가</span>
        </button>
      </div>

      {projectedBlocks.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#57534E]">아직 그려진 시간표가 없어요.</p>
          <p className="text-xs text-[#78716C]">
            왼쪽 24시간 시계에 직접 선을 긋거나 위 &apos;일정 추가&apos; 버튼을 눌러보세요.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#F5F5F4]">
          {projectedBlocks.map((item) => {
            const colorSpec = CRAYON_COLORS[item.block.color] || CRAYON_COLORS.sky;
            const isDone = Boolean(completions[item.instanceKey]);
            const isSelected = selectedBlockId === item.block.id;
            const isNow =
              isToday &&
              currentMinutes >= item.displayStart &&
              currentMinutes < item.displayEnd;

            const timeLabel =
              item.segmentType === 'starts-today-continues'
                ? `${formatMinutes(item.block.startMinutes)} ~ 다음날 ${formatMinutes(item.block.endMinutes)}`
                : item.segmentType === 'carried-from-yesterday'
                  ? `어제 ${formatMinutes(item.block.startMinutes)} ~ ${formatMinutes(item.block.endMinutes)}`
                  : `${formatMinutes(item.displayStart)} ~ ${formatMinutes(item.displayEnd)}`;

            return (
              <div
                key={`${item.instanceKey}-${item.segmentType}`}
                className={`py-3 flex items-center gap-3 transition-colors rounded-xl px-2 -mx-2 ${
                  isSelected
                    ? 'bg-[#FAF9F6]'
                    : isNow
                      ? 'bg-[#FFF7ED]'
                      : 'hover:bg-[#FAF9F6]/70'
                }`}
              >
                {/* Completion Checkbox / Sticker Button */}
                <button
                  type="button"
                  onClick={() => onToggleComplete(item)}
                  aria-label={`${item.block.title} ${isDone ? '완료 취소' : '완료하고 스티커 받기'}`}
                  className={`min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer ${
                    isDone
                      ? 'bg-[#FEF3C7] border-2 border-[#F59E0B]'
                      : 'bg-white border-2 border-[#D6D3D1] hover:border-[#1C1917]'
                  }`}
                >
                  {isDone ? (
                    <StickerIcon sticker={item.block.sticker} size={24} />
                  ) : (
                    <Check className="w-5 h-5 text-[#D6D3D1]" />
                  )}
                </button>

                {/* Main Schedule Info (click to edit) */}
                <button
                  type="button"
                  onClick={() => onSelectBlock(item)}
                  className="flex-1 min-w-0 text-left py-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: colorSpec.fill }}
                      aria-hidden="true"
                    />
                    <span
                      className={`text-base font-semibold truncate ${
                        isDone ? 'line-through text-[#78716C]' : 'text-[#1C1917]'
                      }`}
                    >
                      {item.block.title}
                    </span>
                    {isNow && (
                      <span className="text-xs font-bold text-[#E85D4A] whitespace-nowrap shrink-0">
                        지금 시간
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#57534E]">
                    <span className="font-num font-medium">{timeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{REPEAT_LABELS[item.block.repeat]}</span>
                    {isDone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#059669]">스티커 획득</span>
                      </>
                    )}
                    {!item.block.alarmEnabled && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#78716C]">알람 꺼짐</span>
                      </>
                    )}
                  </div>
                </button>

                {/* Individual Per-Schedule Alarm Toggle Button */}
                <button
                  type="button"
                  onClick={() => onToggleBlockAlarm(item.block.id)}
                  aria-label={`${item.block.title} 알람 ${item.block.alarmEnabled ? '끄기' : '켜기'}`}
                  aria-pressed={item.block.alarmEnabled}
                  title={
                    !masterAlarmEnabled
                      ? '전체 알람이 꺼져 있어요 (클릭해 개별 설정 변경)'
                      : item.block.alarmEnabled
                        ? '이 일정 알람 켜짐 (클릭해 끄기)'
                        : '이 일정 알람 꺼짐 (클릭해 켜기)'
                  }
                  className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    item.block.alarmEnabled && masterAlarmEnabled
                      ? 'text-[#B45309] bg-[#FEF3C7]/70 hover:bg-[#FEF3C7]'
                      : item.block.alarmEnabled && !masterAlarmEnabled
                        ? 'text-[#A8A29E] bg-[#F5F5F4] hover:bg-[#E7E5E4]'
                        : 'text-[#A8A29E] hover:bg-[#F5F5F4]'
                  }`}
                >
                  {item.block.alarmEnabled ? (
                    <Bell className="w-4 h-4" />
                  ) : (
                    <BellOff className="w-4 h-4" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
