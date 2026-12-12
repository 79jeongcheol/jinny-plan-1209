import React, { useMemo, useState } from 'react';
import { CRAYON_COLORS } from '../constants';
import {
  ActiveTrackingOverlay,
  CompletionEntry,
  DailyTodoItem,
  ProjectedBlock,
} from '../types';
import { formatKoreanFullDate, formatMinutes } from '../utils/timeUtils';
import { Clock24Canvas } from './Clock24Canvas';
import { StickerIcon } from './StickerIcon';
import { Check, Play, Plus, Square, Timer, Trash2 } from 'lucide-react';

interface TodayTodosViewProps {
  todayKey: string;
  now: Date;
  currentMinutes: number;
  childName: string;
  projectedTodayBlocks: ProjectedBlock[];
  completions: Record<string, CompletionEntry>;
  todos: DailyTodoItem[];
  activeTracking: ActiveTrackingOverlay | null;
  onAddTodo: (title: string) => void;
  onStartTodo: (todoId: string) => { ok: boolean; runningTitle?: string };
  onFinishTodo: (todoId: string) => void;
  onDeleteTodo: (todoId: string) => void;
  onSelectClockBlock: (projected: ProjectedBlock) => void;
  onDrawClockComplete: (startMinutes: number, endMinutes: number, crossesMidnight: boolean) => void;
}

const SUGGESTED_TODOS = [
  '수학 익힘책 풀기',
  '동화책 20분 읽기',
  '받아쓰기 연습',
  '줄넘기 50번 하기',
  '내 방 정리정돈',
];

function formatElapsedMMSS(startedAtIso: string | undefined, nowMs: number): string {
  if (!startedAtIso) return '00:00';
  const startMs = new Date(startedAtIso).getTime();
  const diffSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TodayTodosView({
  todayKey,
  now,
  currentMinutes,
  childName,
  projectedTodayBlocks,
  completions,
  todos,
  activeTracking,
  onAddTodo,
  onStartTodo,
  onFinishTodo,
  onDeleteTodo,
  onSelectClockBlock,
  onDrawClockComplete,
}: TodayTodosViewProps) {
  const [inputTitle, setInputTitle] = useState('');
  const [drawMode, setDrawMode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Show today's todos plus any currently running todo (even if started just before midnight)
  const visibleTodos = useMemo(
    () => todos.filter((t) => t.date === todayKey || t.status === 'running'),
    [todos, todayKey]
  );

  const runningTodo = useMemo(
    () => visibleTodos.find((t) => t.status === 'running') || null,
    [visibleTodos]
  );

  const completedCount = visibleTodos.filter((t) => t.status === 'completed').length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputTitle.trim();
    if (!trimmed) return;
    onAddTodo(trimmed);
    setInputTitle('');
    setNotice(null);
  };

  const handleStartClick = (todoId: string) => {
    const res = onStartTodo(todoId);
    if (!res.ok) {
      setNotice(`지금 '${res.runningTitle}'을(를) 진행 중이에요. 먼저 종료한 뒤 시작해 주세요!`);
      return;
    }
    setNotice(null);
  };

  const handleFinishClick = (todoId: string) => {
    setNotice(null);
    onFinishTodo(todoId);
  };

  return (
    <div className="space-y-6">
      {/* Section Heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#1C1917]">오늘 해야할 일</h1>
          <p className="text-sm text-[#57534E] mt-1">
            {formatKoreanFullDate(todayKey)} · 할 일을 적고 [시작]과 [종료]를 누르면 왼쪽 오전·오후 시계와 스티커에 자동 반영돼요
          </p>
        </div>
        <div className="text-sm text-[#57534E] font-num">
          오늘 완료 <strong className="text-[#1C1917]">{completedCount}</strong> / {visibleTodos.length}개
        </div>
      </div>

      {/* Main 2-Column Layout: Left = 24h Clock, Right = Todo Input & Start/End List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Live 12-Hour AM/PM Themed Clock View */}
        <div className="lg:col-span-7">
          <Clock24Canvas
            projectedBlocks={projectedTodayBlocks}
            completions={completions}
            selectedBlockId={null}
            isToday={true}
            currentMinutes={currentMinutes}
            drawMode={drawMode}
            activeTracking={activeTracking}
            topSlot={
              runningTodo ? (
                <div className="rounded-2xl bg-white/90 border border-[#FDBA74] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                      <Timer className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#C2410C]">
                        지금 진행 중 · {formatMinutes(runningTodo.startMinutes ?? currentMinutes)} 시작
                      </div>
                      <div className="text-base font-bold text-[#1C1917] truncate">
                        {runningTodo.title}
                      </div>
                    </div>
                  </div>
                  <div className="font-num text-xl font-bold text-[#EA580C] shrink-0">
                    {formatElapsedMMSS(runningTodo.startedAt, now.getTime())}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-white/70 px-3.5 py-2 text-xs font-medium text-[#44403C]">
                  오른쪽에서 [시작]을 누르면 진행 중인 경과 시간이 시계에 주황색으로 표시돼요.
                </div>
              )
            }
            onToggleDrawMode={() => setDrawMode((prev) => !prev)}
            onSelectBlock={onSelectClockBlock}
            onDrawComplete={onDrawClockComplete}
          />
        </div>

        {/* Right 5 Columns: Input + [추가] + Start/End Interactive List */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-[#E7E5E4] p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-2xl text-[#1C1917]">
              {childName}의 할 일 목록
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              종료를 누를 때마다 다정한 칭찬 음성이 바뀌며 시계에 자동 기록돼요
            </p>
          </div>

          {/* Direct Input + [추가] Button */}
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={inputTitle}
              onChange={(e) => setInputTitle(e.target.value)}
              placeholder="할 일을 직접 적어보세요 (예: 책 읽기)"
              maxLength={30}
              aria-label="오늘 해야할 일 입력"
              className="flex-1 min-w-0 h-12 px-4 rounded-xl bg-[#FAF9F6] border border-[#D6D3D1] text-base text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#E85D4A] focus:bg-white"
            />
            <button
              type="submit"
              disabled={!inputTitle.trim()}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1C1917] text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#292524] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>추가</span>
            </button>
          </form>

          {/* Helpful notice when attempting to start a second task simultaneously */}
          {notice && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
            >
              {notice}
            </div>
          )}

          {/* Todo List */}
          {visibleTodos.length === 0 ? (
            <div className="py-8 text-center space-y-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#1C1917]">
                  오늘 해야할 일을 아직 적지 않았어요
                </p>
                <p className="text-xs text-[#78716C]">
                  위에 직접 쓰거나 아래 추천 할 일을 눌러 바로 추가해 보세요.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {SUGGESTED_TODOS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => onAddTodo(sample)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] text-xs font-medium text-[#44403C] transition-colors cursor-pointer"
                  >
                    + {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleTodos.map((todo) => {
                const c = CRAYON_COLORS[todo.color] || CRAYON_COLORS.sky;
                const isRunning = todo.status === 'running';
                const isCompleted = todo.status === 'completed';
                const blockedByOther = Boolean(runningTodo && runningTodo.id !== todo.id);

                const recordedRange =
                  typeof todo.startMinutes === 'number' && typeof todo.endMinutes === 'number'
                    ? `${formatMinutes(todo.startMinutes)} ~ ${
                        todo.crossesMidnight
                          ? `다음날 ${formatMinutes(todo.endMinutes)}`
                          : formatMinutes(todo.endMinutes)
                      }`
                    : null;

                return (
                  <div
                    key={todo.id}
                    className={`rounded-2xl border p-3.5 transition-all flex items-center justify-between gap-3 ${
                      isRunning
                        ? 'bg-[#FFF7ED] border-[#FB923C] shadow-xs'
                        : isCompleted
                          ? 'bg-[#FAF9F6] border-[#E7E5E4]'
                          : 'bg-white border-[#E7E5E4]'
                    }`}
                  >
                    {/* Left: Status Icon + Title + Time Metadata */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {isCompleted ? (
                        <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] flex items-center justify-center shrink-0">
                          <StickerIcon sticker={todo.sticker} size={22} />
                        </div>
                      ) : (
                        <span
                          className="w-4 h-4 rounded-full shrink-0"
                          style={{ backgroundColor: isRunning ? '#EA580C' : c.fill }}
                          aria-hidden="true"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-base font-bold truncate ${
                              isCompleted ? 'line-through text-[#78716C]' : 'text-[#1C1917]'
                            }`}
                          >
                            {todo.title}
                          </span>
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#57534E]">
                          {isRunning && (
                            <>
                              <span className="font-bold text-[#EA580C]">진행 중</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-num font-semibold text-[#1C1917]">
                                {formatMinutes(todo.startMinutes ?? currentMinutes)} 시작
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-num font-bold text-[#EA580C]">
                                {formatElapsedMMSS(todo.startedAt, now.getTime())}
                              </span>
                            </>
                          )}

                          {isCompleted && (
                            <>
                              <span className="font-semibold text-[#059669] inline-flex items-center gap-0.5">
                                <Check className="w-3.5 h-3.5" />
                                완료
                              </span>
                              {recordedRange && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-num font-medium">{recordedRange}</span>
                                </>
                              )}
                              {todo.adjustedToTenMin && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#78716C]">시계 10분 보정</span>
                                </>
                              )}
                            </>
                          )}

                          {!isRunning && !isCompleted && (
                            <span>시작을 누르면 지금부터 기록돼요</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: [시작] / [종료] Button + Delete */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {todo.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleStartClick(todo.id)}
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                            blockedByOther
                              ? 'bg-[#F5F5F4] text-[#A8A29E] border border-[#E7E5E4]'
                              : 'bg-[#1C1917] text-white hover:bg-[#292524]'
                          }`}
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>시작</span>
                        </button>
                      )}

                      {todo.status === 'running' && (
                        <button
                          type="button"
                          onClick={() => handleFinishClick(todo.id)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E85D4A] text-white hover:bg-[#D94A38] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shadow-xs"
                        >
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>종료</span>
                        </button>
                      )}

                      {todo.status !== 'running' && (
                        <button
                          type="button"
                          onClick={() => onDeleteTodo(todo.id)}
                          aria-label={`${todo.title} 삭제`}
                          className="min-h-[44px] min-w-[40px] rounded-xl text-[#A8A29E] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Subtle tip footer */}
          <p className="text-xs text-[#78716C] pt-2 border-t border-[#F5F5F4] leading-relaxed">
            5분 미만으로 짧게 끝난 할 일도 시계에서 잘 보이도록 최소 10분 구간으로 자동 표시되며, 새로고침해도 기록이 유지돼요.
          </p>
        </section>
      </div>
    </div>
  );
}
