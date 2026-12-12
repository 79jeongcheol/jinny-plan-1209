import React, { useEffect, useState } from 'react';
import {
  COLOR_ORDER,
  CRAYON_COLORS,
  EDITOR_REPEAT_OPTIONS,
  QUICK_TASK_PRESETS,
  REPEAT_LABELS,
  STICKER_ORDER,
  STICKER_SPECS,
} from '../constants';
import {
  ColorKey,
  ProjectedBlock,
  RepeatRule,
  ScheduleBlock,
  StickerKey,
} from '../types';
import {
  addDays,
  formatDuration,
  formatKorean12HourTime,
  formatKoreanDate,
  isWeekendDate,
} from '../utils/timeUtils';
import { StickerIcon } from './StickerIcon';
import {
  Bell,
  BellOff,
  Check,
  Minus,
  MoonStar,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface BlockEditorPanelProps {
  selectedDate: string;
  draft: {
    isNew: boolean;
    block: ScheduleBlock;
    projected?: ProjectedBlock;
  };
  isCompleted: boolean;
  onSave: (block: ScheduleBlock) => void;
  onDelete: (blockId: string, onlyForDate?: string) => void;
  onToggleComplete?: () => void;
  onClose: () => void;
}

type TimePeriod = 'am' | 'pm';

interface Time12Parts {
  period: TimePeriod;
  hour12: number;
  minute: number;
}

const HOUR_12_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const BASE_MINUTE_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function toTime12Parts(totalMinutes: number): Time12Parts {
  const safe = totalMinutes === 1440 ? 0 : ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(safe / 60);
  const minute = safe % 60;
  const period: TimePeriod = h24 < 12 ? 'am' : 'pm';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { period, hour12, minute };
}

function fromTime12Parts(period: TimePeriod, hour12: number, minute: number): number {
  const clampedHour = Math.max(1, Math.min(12, isNaN(hour12) ? 12 : hour12));
  const clampedMinute = Math.max(0, Math.min(59, isNaN(minute) ? 0 : minute));
  const baseHour = clampedHour === 12 ? 0 : clampedHour;
  const h24 = period === 'pm' ? baseHour + 12 : baseHour;
  return h24 * 60 + clampedMinute;
}

function getMinuteOptions(currentMinute: number): number[] {
  if (BASE_MINUTE_OPTIONS.includes(currentMinute)) {
    return BASE_MINUTE_OPTIONS;
  }
  return [...BASE_MINUTE_OPTIONS, currentMinute].sort((a, b) => a - b);
}

export function BlockEditorPanel({
  selectedDate,
  draft,
  isCompleted,
  onSave,
  onDelete,
  onToggleComplete,
  onClose,
}: BlockEditorPanelProps) {
  const [title, setTitle] = useState(draft.block.title);
  const [startMin, setStartMin] = useState(draft.block.startMinutes);
  const [endMin, setEndMin] = useState(draft.block.endMinutes);
  const [color, setColor] = useState<ColorKey>(draft.block.color);
  const [sticker, setSticker] = useState<StickerKey>(draft.block.sticker);
  const [repeat, setRepeat] = useState<RepeatRule>(draft.block.repeat);
  const [memo, setMemo] = useState(draft.block.memo || '');
  const [alarmEnabled, setAlarmEnabled] = useState<boolean>(draft.block.alarmEnabled);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setTitle(draft.block.title);
    setStartMin(draft.block.startMinutes);
    setEndMin(draft.block.endMinutes);
    setColor(draft.block.color);
    setSticker(draft.block.sticker);
    setRepeat(draft.block.repeat);
    setMemo(draft.block.memo || '');
    setAlarmEnabled(draft.block.alarmEnabled);
    setErrorMsg(null);
  }, [draft]);

  const startParts = toTime12Parts(startMin);
  const endParts = toTime12Parts(endMin);
  const startMinuteOptions = getMinuteOptions(startParts.minute);
  const endMinuteOptions = getMinuteOptions(endParts.minute);
  const crossesMidnight = endMin < startMin && endMin !== 1440;
  const nextDateLabel = formatKoreanDate(addDays(selectedDate, 1));
  const startLabel12 = formatKorean12HourTime(startMin);
  const endLabel12 =
    endMin === 1440
      ? `다음날 ${formatKorean12HourTime(0)}`
      : crossesMidnight
        ? `다음날 ${formatKorean12HourTime(endMin)}`
        : formatKorean12HourTime(endMin);

  const updateStart12 = (period: TimePeriod, hour12: number, minute: number) => {
    setStartMin(fromTime12Parts(period, hour12, minute));
    setErrorMsg(null);
  };

  const updateEnd12 = (period: TimePeriod, hour12: number, minute: number) => {
    const raw = fromTime12Parts(period, hour12, minute);
    setEndMin(raw === 0 && startMin > 0 ? 1440 : raw);
    setErrorMsg(null);
  };

  const stepStart = (delta: number) => {
    setStartMin((prev) => (((prev + delta) % 1440) + 1440) % 1440);
    setErrorMsg(null);
  };

  const stepEnd = (delta: number) => {
    setEndMin((prev) => {
      const base = prev === 1440 ? 0 : prev;
      const next = (((base + delta) % 1440) + 1440) % 1440;
      return next === 0 && startMin > 0 ? 1440 : next;
    });
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setErrorMsg('이 시간에 할 일을 적어주세요!');
      return;
    }
    const normalizedEnd = endMin === 1440 ? 1440 : endMin;
    if (startMin === normalizedEnd || (startMin === 0 && normalizedEnd === 1440)) {
      setErrorMsg('시작 시간과 끝나는 시간을 다르게 맞춰주세요.');
      return;
    }

    const updated: ScheduleBlock = {
      ...draft.block,
      title: trimmed,
      startMinutes: startMin,
      endMinutes: normalizedEnd,
      crossesMidnight,
      color,
      sticker,
      repeat,
      date: repeat === 'once' ? draft.block.date || selectedDate : undefined,
      memo: memo.trim(),
      alarmEnabled,
    };
    onSave(updated);
  };

  const defaultDayTypeHint = isWeekendDate(selectedDate) ? '주말' : '평일';

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-3xl border border-[#E7E5E4] p-5 sm:p-6 space-y-5 animate-pop"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl text-[#1C1917]">
            {draft.isNew ? '새 시간표 조각 만들기' : '시간표 확인 및 수정'}
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            {formatKoreanDate(selectedDate)} · {defaultDayTypeHint} · 총{' '}
            <span className="font-num font-semibold text-[#1C1917]">
              {formatDuration(startMin, endMin, crossesMidnight)}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F5F5F4] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Big Complete Action for existing schedule */}
      {!draft.isNew && onToggleComplete && (
        <button
          type="button"
          onClick={onToggleComplete}
          className={`w-full min-h-[52px] px-4 py-3 rounded-2xl font-semibold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
            isCompleted
              ? 'bg-[#ECFDF5] text-[#065F46] border border-[#6EE7B7] hover:bg-[#D1FAE5]'
              : 'bg-[#E85D4A] text-white hover:bg-[#D94A38] shadow-sm active:scale-[0.99]'
          }`}
        >
          {isCompleted ? (
            <>
              <Check className="w-5 h-5" />
              <span>완료 스티커 받았어요! (누르면 취소)</span>
            </>
          ) : (
            <>
              <StickerIcon sticker={sticker} size={22} />
              <span>다 했어요! 보상 스티커 받기</span>
            </>
          )}
        </button>
      )}

      {/* 12-Hour AM/PM Start & End Time Check / Edit */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-semibold text-[#1C1917]">
            시작 · 끝 시간 확인/수정
          </label>
          <span className="font-num text-xs font-semibold text-[#1C1917] bg-[#F5F5F4] px-2.5 py-1 rounded-lg">
            {startLabel12} ~ {endLabel12}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Start time box (12-hour AM/PM) */}
          <div className="rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[#57534E]">시작 시간</span>
                <span className="text-xs font-bold text-[#1C1917] truncate">
                  {startLabel12}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => stepStart(-15)}
                  aria-label="시작 시간 15분 앞당기기"
                  className="w-7 h-7 rounded-lg bg-white border border-[#E7E5E4] flex items-center justify-center text-[#57534E] hover:bg-[#F5F5F4] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepStart(15)}
                  aria-label="시작 시간 15분 늦추기"
                  className="w-7 h-7 rounded-lg bg-white border border-[#E7E5E4] flex items-center justify-center text-[#57534E] hover:bg-[#F5F5F4] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* AM / PM toggle */}
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-white border border-[#E7E5E4]">
              <button
                type="button"
                onClick={() => updateStart12('am', startParts.hour12, startParts.minute)}
                aria-pressed={startParts.period === 'am'}
                className={`h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  startParts.period === 'am'
                    ? 'bg-[#0EA5E9] text-white shadow-xs'
                    : 'text-[#57534E] hover:bg-[#F0F9FF]'
                }`}
              >
                ☀️ 오전
              </button>
              <button
                type="button"
                onClick={() => updateStart12('pm', startParts.hour12, startParts.minute)}
                aria-pressed={startParts.period === 'pm'}
                className={`h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  startParts.period === 'pm'
                    ? 'bg-[#FB923C] text-white shadow-xs'
                    : 'text-[#57534E] hover:bg-[#FFF7ED]'
                }`}
              >
                🌙 오후
              </button>
            </div>

            {/* 12-hour & minute selects */}
            <div className="grid grid-cols-2 gap-1.5 font-num">
              <select
                value={startParts.hour12}
                onChange={(e) =>
                  updateStart12(startParts.period, parseInt(e.target.value, 10), startParts.minute)
                }
                aria-label="시작 시"
                className="w-full h-11 rounded-xl bg-white border border-[#D6D3D1] px-2 text-center text-base font-bold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#E85D4A] cursor-pointer"
              >
                {HOUR_12_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h}시
                  </option>
                ))}
              </select>
              <select
                value={startParts.minute}
                onChange={(e) =>
                  updateStart12(startParts.period, startParts.hour12, parseInt(e.target.value, 10))
                }
                aria-label="시작 분"
                className="w-full h-11 rounded-xl bg-white border border-[#D6D3D1] px-2 text-center text-base font-bold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#E85D4A] cursor-pointer"
              >
                {startMinuteOptions.map((m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, '0')}분
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* End time box (12-hour AM/PM) */}
          <div className="rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[#57534E]">끝나는 시간</span>
                <span className="text-xs font-bold text-[#1C1917] truncate">
                  {formatKorean12HourTime(endMin)}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => stepEnd(-15)}
                  aria-label="끝나는 시간 15분 앞당기기"
                  className="w-7 h-7 rounded-lg bg-white border border-[#E7E5E4] flex items-center justify-center text-[#57534E] hover:bg-[#F5F5F4] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepEnd(15)}
                  aria-label="끝나는 시간 15분 늦추기"
                  className="w-7 h-7 rounded-lg bg-white border border-[#E7E5E4] flex items-center justify-center text-[#57534E] hover:bg-[#F5F5F4] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* AM / PM toggle */}
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-white border border-[#E7E5E4]">
              <button
                type="button"
                onClick={() => updateEnd12('am', endParts.hour12, endParts.minute)}
                aria-pressed={endParts.period === 'am'}
                className={`h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  endParts.period === 'am'
                    ? 'bg-[#0EA5E9] text-white shadow-xs'
                    : 'text-[#57534E] hover:bg-[#F0F9FF]'
                }`}
              >
                ☀️ 오전
              </button>
              <button
                type="button"
                onClick={() => updateEnd12('pm', endParts.hour12, endParts.minute)}
                aria-pressed={endParts.period === 'pm'}
                className={`h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  endParts.period === 'pm'
                    ? 'bg-[#FB923C] text-white shadow-xs'
                    : 'text-[#57534E] hover:bg-[#FFF7ED]'
                }`}
              >
                🌙 오후
              </button>
            </div>

            {/* 12-hour & minute selects */}
            <div className="grid grid-cols-2 gap-1.5 font-num">
              <select
                value={endParts.hour12}
                onChange={(e) =>
                  updateEnd12(endParts.period, parseInt(e.target.value, 10), endParts.minute)
                }
                aria-label="종료 시"
                className="w-full h-11 rounded-xl bg-white border border-[#D6D3D1] px-2 text-center text-base font-bold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#E85D4A] cursor-pointer"
              >
                {HOUR_12_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h}시
                  </option>
                ))}
              </select>
              <select
                value={endParts.minute}
                onChange={(e) =>
                  updateEnd12(endParts.period, endParts.hour12, parseInt(e.target.value, 10))
                }
                aria-label="종료 분"
                className="w-full h-11 rounded-xl bg-white border border-[#D6D3D1] px-2 text-center text-base font-bold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#E85D4A] cursor-pointer"
              >
                {endMinuteOptions.map((m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, '0')}분
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Cross-midnight continuity indicator */}
        {crossesMidnight && (
          <div className="flex items-center gap-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2.5 text-xs text-[#1E40AF]">
            <MoonStar className="w-4 h-4 shrink-0" />
            <span>
              자정을 넘어 <strong className="font-semibold">{nextDateLabel} {formatKorean12HourTime(endMin)}</strong>까지 자동으로 이어집니다.
            </span>
          </div>
        )}
      </div>

      {/* Task Title + Quick 2nd-grade Presets */}
      <div className="space-y-2">
        <label htmlFor="block-title-input" className="block text-sm font-semibold text-[#1C1917]">
          이 시간에 할 일
        </label>
        <input
          id="block-title-input"
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setErrorMsg(null);
          }}
          placeholder="예: 수학 익힘책 풀기, 줄넘기 연습"
          maxLength={28}
          className="w-full h-12 px-4 rounded-xl bg-[#FAF9F6] border border-[#D6D3D1] text-base text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#E85D4A] focus:bg-white"
        />
        <div className="flex flex-wrap gap-1.5 pt-1">
          {QUICK_TASK_PRESETS.map((preset) => (
            <button
              key={preset.title}
              type="button"
              onClick={() => {
                setTitle(preset.title);
                setColor(preset.color);
                setSticker(preset.sticker);
                setErrorMsg(null);
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#FAF9F6] border border-[#E7E5E4] text-[#44403C] hover:bg-[#F5F5F4] transition-colors cursor-pointer whitespace-nowrap"
            >
              {preset.title}
            </button>
          ))}
        </div>
      </div>

      {/* Crayon Color Palette */}
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-[#1C1917]">크레파스 색깔 고르기</span>
        <div className="grid grid-cols-8 gap-2">
          {COLOR_ORDER.map((cKey) => {
            const spec = CRAYON_COLORS[cKey];
            const active = color === cKey;
            return (
              <button
                key={cKey}
                type="button"
                onClick={() => setColor(cKey)}
                title={spec.label}
                aria-label={spec.label}
                aria-pressed={active}
                className={`h-10 rounded-xl flex items-center justify-center transition-transform cursor-pointer ${
                  active ? 'ring-2 ring-offset-2 ring-[#1C1917] scale-105' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: spec.wedgeFill, border: `2px solid ${spec.fill}` }}
              >
                {active && <Check className="w-4 h-4 text-[#1C1917]" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Reward Sticker Selector */}
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-[#1C1917]">완료하면 받을 스티커</span>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {STICKER_ORDER.map((sKey) => {
            const active = sticker === sKey;
            return (
              <button
                key={sKey}
                type="button"
                onClick={() => setSticker(sKey)}
                title={STICKER_SPECS[sKey].label}
                aria-label={STICKER_SPECS[sKey].label}
                aria-pressed={active}
                className={`min-h-[44px] rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FEF3C7] border-[#D97706] ring-1 ring-[#D97706]'
                    : 'bg-[#FAF9F6] border-[#E7E5E4] hover:bg-[#F5F5F4]'
                }`}
              >
                <StickerIcon sticker={sKey} size={22} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Repeat Rule (Once / Weekday / Saturday only / Sunday only) */}
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-[#1C1917]">반복 설정</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#FAF9F6] rounded-xl border border-[#E7E5E4]">
          {EDITOR_REPEAT_OPTIONS.map((rule) => {
            const active = repeat === rule;
            return (
              <button
                key={rule}
                type="button"
                onClick={() => setRepeat(rule)}
                aria-pressed={active}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-[#1C1917] shadow-sm border border-[#E7E5E4]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {REPEAT_LABELS[rule]}
              </button>
            );
          })}
        </div>
        {!EDITOR_REPEAT_OPTIONS.includes(repeat) && (
          <p className="text-[11px] text-[#78716C]">
            현재 기존 설정({REPEAT_LABELS[repeat]})이 유지되고 있어요. 위 버튼에서 새 반복 조건을 고를 수 있어요.
          </p>
        )}
      </div>

      {/* Per-Schedule Individual Alarm Toggle */}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              alarmEnabled ? 'bg-[#FEF3C7] text-[#B45309]' : 'bg-[#F5F5F4] text-[#78716C]'
            }`}
          >
            {alarmEnabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#1C1917]">이 일정 시작 알람</div>
            <div className="text-xs text-[#57534E]">
              {alarmEnabled
                ? '시작 시각에 멜로디와 음성으로 알려줘요'
                : '이 일정은 조용히 넘어가요 (알람 꺼짐)'}
            </div>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={alarmEnabled}
          onClick={() => setAlarmEnabled((prev) => !prev)}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            alarmEnabled
              ? 'bg-[#1C1917] text-white'
              : 'bg-white text-[#57534E] border border-[#D6D3D1]'
          }`}
        >
          {alarmEnabled ? '알람 켜짐' : '알람 꺼짐'}
        </button>
      </div>

      {/* Short optional memo */}
      <div className="space-y-1.5">
        <label htmlFor="block-memo-input" className="block text-xs font-semibold text-[#57534E]">
          작은 메모 (선택)
        </label>
        <input
          id="block-memo-input"
          type="text"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="예: 알림장 확인하고 연필 깎아두기"
          maxLength={60}
          className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#E85D4A] focus:bg-white"
        />
      </div>

      {errorMsg && (
        <p className="text-sm font-medium text-[#DC2626]" role="alert">
          {errorMsg}
        </p>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F5F5F4]">
        {!draft.isNew ? (
          <div className="flex items-center gap-1.5">
            {draft.block.repeat !== 'once' && (
              <button
                type="button"
                onClick={() => onDelete(draft.block.id, selectedDate)}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[#57534E] hover:bg-[#F5F5F4] transition-colors whitespace-nowrap cursor-pointer"
              >
                오늘만 빼기
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(draft.block.id)}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>삭제</span>
            </button>
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#57534E] hover:bg-[#F5F5F4] transition-colors whitespace-nowrap cursor-pointer"
          >
            취소
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[#1C1917] text-white hover:bg-[#292524] transition-colors whitespace-nowrap cursor-pointer"
          >
            {draft.isNew ? '시간표에 추가' : '수정 저장'}
          </button>
        </div>
      </div>
    </form>
  );
}
