import React, { useEffect, useState } from 'react';
import {
  COLOR_ORDER,
  CRAYON_COLORS,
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
  formatKoreanDate,
  formatMinutes,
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

function splitTime(totalMinutes: number): { hour: number; minute: number } {
  if (totalMinutes === 1440) return { hour: 24, minute: 0 };
  const safe = ((totalMinutes % 1440) + 1440) % 1440;
  return { hour: Math.floor(safe / 60), minute: safe % 60 };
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

  const startParts = splitTime(startMin);
  const endParts = splitTime(endMin);
  const crossesMidnight = endMin < startMin && endMin !== 1440;
  const nextDateLabel = formatKoreanDate(addDays(selectedDate, 1));

  const updateStart = (hour: number, minute: number) => {
    const h = Math.max(0, Math.min(23, isNaN(hour) ? 0 : hour));
    const m = Math.max(0, Math.min(59, isNaN(minute) ? 0 : minute));
    setStartMin(h * 60 + m);
    setErrorMsg(null);
  };

  const updateEnd = (hour: number, minute: number) => {
    const h = Math.max(0, Math.min(24, isNaN(hour) ? 0 : hour));
    const m = h === 24 ? 0 : Math.max(0, Math.min(59, isNaN(minute) ? 0 : minute));
    setEndMin(h === 24 ? 1440 : h * 60 + m);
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
      return next === 0 && !crossesMidnight ? 1440 : next;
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

      {/* Numeric Start & End Time Check / Edit */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-[#1C1917]">
            시작 · 끝 시간 숫자로 확인/수정
          </label>
          <span className="font-num text-xs font-semibold text-[#57534E]">
            {formatMinutes(startMin)} ~ {crossesMidnight ? `다음날 ${formatMinutes(endMin)}` : formatMinutes(endMin)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Start time box */}
          <div className="rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#57534E]">시작 시간</span>
              <div className="flex items-center gap-1">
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
            <div className="flex items-center gap-1.5 font-num">
              <input
                type="number"
                min={0}
                max={23}
                value={startParts.hour}
                onChange={(e) => updateStart(parseInt(e.target.value, 10), startParts.minute)}
                aria-label="시작 시"
                className="w-full h-11 rounded-xl bg-white border border-[#D6D3D1] text-center text-lg font-bold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#E85D4A]"
              />
              <span className="text-base font-bold text-[#78716C]">:</span>
              <input
                type="number"
                min={0}
                max={59}
                step={5}
                value={startParts.minute}
                onChange={(e) => updateStart(startParts.hour, parseInt(e.target.value, 10))}
                aria-label="시작 분"
                className="w-full h-11 rounded-xl bg-white border border-[#D6D3D1] text-center text-lg font-bold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#E85D4A]"
              />
            </div>
          </div>

          {/* End time box */}
          <div className="rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#57534E]">끝나는 시간</span>
              <div className="flex items-center gap-1">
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
            <div className="flex items-center gap-1.5 font-num">
              <input
                type="number"
                min={0}
                max={24}
                value={endParts.hour}
                onChange={(e) => updateEnd(parseInt(e.target.value, 10), endParts.minute)}
                aria-label="종료 시"
                className="w-full h-11 rounded-xl bg-white border border-[#D6D3D1] text-center text-lg font-bold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#E85D4A]"
              />
              <span className="text-base font-bold text-[#78716C]">:</span>
              <input
                type="number"
                min={0}
                max={59}
                step={5}
                disabled={endParts.hour === 24}
                value={endParts.minute}
                onChange={(e) => updateEnd(endParts.hour, parseInt(e.target.value, 10))}
                aria-label="종료 분"
                className="w-full h-11 rounded-xl bg-white border border-[#D6D3D1] text-center text-lg font-bold text-[#1C1917] disabled:bg-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#E85D4A]"
              />
            </div>
          </div>
        </div>

        {/* Cross-midnight continuity indicator */}
        {crossesMidnight && (
          <div className="flex items-center gap-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2.5 text-xs text-[#1E40AF]">
            <MoonStar className="w-4 h-4 shrink-0" />
            <span>
              자정을 넘어 <strong className="font-semibold">{nextDateLabel} {formatMinutes(endMin)}</strong>까지 자동으로 이어집니다.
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

      {/* Repeat Rule (Weekday / Weekend / Daily / Once) */}
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-[#1C1917]">반복 설정</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#FAF9F6] rounded-xl border border-[#E7E5E4]">
          {(['once', 'daily', 'weekday', 'weekend'] as RepeatRule[]).map((rule) => {
            const active = repeat === rule;
            return (
              <button
                key={rule}
                type="button"
                onClick={() => setRepeat(rule)}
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
