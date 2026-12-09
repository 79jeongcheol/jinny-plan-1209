import { useState } from 'react';
import { CRAYON_COLORS, REPEAT_LABELS } from '../constants';
import { AlarmSettings, ProjectedBlock, ScheduleBlock } from '../types';
import { formatMinutes } from '../utils/timeUtils';
import { Bell, BellOff, Music, Play, Volume2, X } from 'lucide-react';

interface AlarmSettingsModalProps {
  settings: AlarmSettings;
  projectedBlocks: ProjectedBlock[];
  allBlocks: ScheduleBlock[];
  onUpdateSettings: (patch: Partial<AlarmSettings>) => void;
  onToggleBlockAlarm: (blockId: string) => void;
  onSetAllAlarms: (blockIds: string[], enabled: boolean) => void;
  onPreviewAlarm: () => void;
  onClose: () => void;
}

export function AlarmSettingsModal({
  settings,
  projectedBlocks,
  allBlocks,
  onUpdateSettings,
  onToggleBlockAlarm,
  onSetAllAlarms,
  onPreviewAlarm,
  onClose,
}: AlarmSettingsModalProps) {
  const [scope, setScope] = useState<'today' | 'all'>('today');

  // Deduplicate today's blocks by block.id (a cross-midnight daily block appears twice on a single day)
  const todayUniqueBlocks: ScheduleBlock[] = [];
  const seen = new Set<string>();
  for (const p of projectedBlocks) {
    if (!seen.has(p.block.id)) {
      seen.add(p.block.id);
      todayUniqueBlocks.push(p.block);
    }
  }

  const displayedBlocks =
    scope === 'today'
      ? todayUniqueBlocks
      : [...allBlocks].sort((a, b) => a.startMinutes - b.startMinutes);

  const enabledCount = displayedBlocks.filter((b) => b.alarmEnabled).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] flex flex-col bg-white rounded-3xl border border-[#E7E5E4] shadow-xl overflow-hidden animate-pop"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="alarm-settings-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F5F5F4]">
          <div>
            <h2 id="alarm-settings-title" className="font-display text-2xl text-[#1C1917]">
              알람 설정
            </h2>
            <p className="text-xs text-[#57534E]">
              전체 알람 방식과 개별 일정별 알람 켜기·끄기를 관리해요
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F5F5F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Section 1: Global Alarm Controls */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] px-4 py-3">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-[#E85D4A]" />
                <div>
                  <div className="text-sm font-semibold text-[#1C1917]">전체 일정 전환 알람</div>
                  <div className="text-xs text-[#57534E]">
                    다음 일정이 시작될 때 토끼·고양이 팝업으로 알려줘요
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.enabled}
                onClick={() => onUpdateSettings({ enabled: !settings.enabled })}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.enabled
                    ? 'bg-[#E85D4A] text-white'
                    : 'bg-white text-[#57534E] border border-[#D6D3D1]'
                }`}
              >
                {settings.enabled ? '켜짐' : '꺼짐'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={settings.melodyEnabled}
                disabled={!settings.enabled}
                onClick={() => onUpdateSettings({ melodyEnabled: !settings.melodyEnabled })}
                className={`min-h-[52px] px-4 py-3 rounded-2xl border flex items-center justify-between text-left transition-colors cursor-pointer disabled:opacity-45 ${
                  settings.melodyEnabled && settings.enabled
                    ? 'bg-[#FEF3C7]/60 border-[#FCD34D] text-[#1C1917]'
                    : 'bg-white border-[#E7E5E4] text-[#57534E]'
                }`}
              >
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <Music className="w-4 h-4 text-[#D97706]" />
                  <span>멜로디 알림음</span>
                </span>
                <span className="text-xs font-semibold">
                  {settings.melodyEnabled ? '켜짐' : '꺼짐'}
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={settings.voiceEnabled}
                disabled={!settings.enabled}
                onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
                className={`min-h-[52px] px-4 py-3 rounded-2xl border flex items-center justify-between text-left transition-colors cursor-pointer disabled:opacity-45 ${
                  settings.voiceEnabled && settings.enabled
                    ? 'bg-[#E0F2FE]/70 border-[#7DD3FC] text-[#1C1917]'
                    : 'bg-white border-[#E7E5E4] text-[#57534E]'
                }`}
              >
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <Volume2 className="w-4 h-4 text-[#0284C7]" />
                  <span>한국어 음성 안내</span>
                </span>
                <span className="text-xs font-semibold">
                  {settings.voiceEnabled ? '켜짐' : '꺼짐'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onPreviewAlarm}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] text-sm font-semibold text-[#1C1917] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 text-[#E85D4A]" />
              <span>알람 소리·음성·팝업 미리 듣기</span>
            </button>
          </div>

          {/* Section 2: Per-Schedule Individual Alarm On/Off List */}
          <div className="space-y-3 pt-2 border-t border-[#F5F5F4]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1C1917]">개별 일정별 알람 켜기·끄기</h3>
                <p className="text-xs text-[#57534E] font-num">
                  {displayedBlocks.length}개 중 {enabledCount}개 알람 켜짐
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#FAF9F6] rounded-xl border border-[#E7E5E4]">
                <button
                  type="button"
                  onClick={() => setScope('today')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    scope === 'today'
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  오늘 일정
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    scope === 'all'
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  전체 일정
                </button>
              </div>
            </div>

            {displayedBlocks.length > 0 && (
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSetAllAlarms(
                      displayedBlocks.map((b) => b.id),
                      true
                    )
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#1C1917] bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] cursor-pointer"
                >
                  모두 켜기
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSetAllAlarms(
                      displayedBlocks.map((b) => b.id),
                      false
                    )
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#57534E] bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] cursor-pointer"
                >
                  모두 끄기
                </button>
              </div>
            )}

            <div className="divide-y divide-[#F5F5F4] rounded-2xl border border-[#E7E5E4] bg-[#FAF9F6]/50 px-3">
              {displayedBlocks.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#78716C]">
                  표시할 일정이 없습니다.
                </p>
              ) : (
                displayedBlocks.map((block) => {
                  const c = CRAYON_COLORS[block.color] || CRAYON_COLORS.sky;
                  return (
                    <div
                      key={block.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.fill }}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-semibold text-[#1C1917] truncate">
                            {block.title}
                          </span>
                        </div>
                        <div className="text-xs text-[#57534E] font-num mt-0.5">
                          {formatMinutes(block.startMinutes)} ~{' '}
                          {block.crossesMidnight
                            ? `다음날 ${formatMinutes(block.endMinutes)}`
                            : formatMinutes(block.endMinutes)}{' '}
                          · {REPEAT_LABELS[block.repeat]}
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={block.alarmEnabled}
                        onClick={() => onToggleBlockAlarm(block.id)}
                        className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          block.alarmEnabled
                            ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'
                            : 'bg-white text-[#78716C] border border-[#E7E5E4]'
                        }`}
                      >
                        {block.alarmEnabled ? (
                          <>
                            <Bell className="w-3.5 h-3.5" />
                            <span>켜짐</span>
                          </>
                        ) : (
                          <>
                            <BellOff className="w-3.5 h-3.5" />
                            <span>꺼짐</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#F5F5F4] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1C1917] text-white text-sm font-semibold hover:bg-[#292524] cursor-pointer"
          >
            설정 완료
          </button>
        </div>
      </div>
    </div>
  );
}
