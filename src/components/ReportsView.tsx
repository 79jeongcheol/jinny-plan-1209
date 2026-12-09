import { useMemo, useState } from 'react';
import { COLOR_ORDER, CRAYON_COLORS } from '../constants';
import { ColorKey, CompletionEntry, ScheduleBlock } from '../types';
import {
  formatDateKey,
  formatKoreanDate,
  getBlockDurationMinutes,
  getKoreanDayChar,
  getLastNDates,
  getMonthCalendarCells,
  parseDateKey,
  projectBlocksForDate,
} from '../utils/timeUtils';
import { MascotImage } from './MascotImage';
import { StickerIcon } from './StickerIcon';
import { Check, ChevronLeft, ChevronRight, Copy } from 'lucide-react';

interface ReportsViewProps {
  childName: string;
  currentLevel: number;
  totalStickers: number;
  streakDays: number;
  blocks: ScheduleBlock[];
  completions: Record<string, CompletionEntry>;
  onJumpToDate: (dateKey: string) => void;
}

const WEEKDAY_HEADERS = ['일', '월', '화', '수', '목', '금', '토'];

export function ReportsView({
  childName,
  currentLevel,
  totalStickers,
  streakDays,
  blocks,
  completions,
  onJumpToDate,
}: ReportsViewProps) {
  const todayKey = formatDateKey(new Date());
  const todayDate = parseDateKey(todayKey);
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [copied, setCopied] = useState(false);

  // Weekly 7-day data
  const weeklyData = useMemo(() => {
    const dates = getLastNDates(todayKey, 7);
    return dates.map((dKey) => {
      const projected = projectBlocksForDate(blocks, dKey);
      const total = projected.length;
      const done = projected.filter((p) => Boolean(completions[p.instanceKey])).length;
      const rate = total > 0 ? Math.round((done / total) * 100) : 0;
      const dt = parseDateKey(dKey);
      return {
        dateKey: dKey,
        dayNum: dt.getDate(),
        dayChar: getKoreanDayChar(dKey),
        total,
        done,
        rate,
      };
    });
  }, [blocks, completions, todayKey]);

  // Monthly calendar cells & stats
  const monthlyData = useMemo(() => {
    const cells = getMonthCalendarCells(viewYear, viewMonth);
    const days = cells.map((dKey) => {
      if (!dKey) return null;
      const projected = projectBlocksForDate(blocks, dKey);
      const total = projected.length;
      const done = projected.filter((p) => Boolean(completions[p.instanceKey])).length;
      const rate = total > 0 ? Math.round((done / total) * 100) : 0;
      return {
        dateKey: dKey,
        dayNum: parseDateKey(dKey).getDate(),
        total,
        done,
        rate,
      };
    });
    const activeDays = days.filter((d): d is NonNullable<typeof d> => d !== null && d.done > 0);
    const totalDone = activeDays.reduce((s, d) => s + d.done, 0);
    const avgRate =
      activeDays.length > 0
        ? Math.round(activeDays.reduce((s, d) => s + d.rate, 0) / activeDays.length)
        : 0;
    return { cells: days, activeDayCount: activeDays.length, totalDone, avgRate };
  }, [blocks, completions, viewYear, viewMonth]);

  // Activity color/category time distribution for today's routine
  const timeBreakdown = useMemo(() => {
    const todayProjected = projectBlocksForDate(blocks, todayKey);
    const byColor: Record<ColorKey, { minutes: number; titles: string[] }> = {
      coral: { minutes: 0, titles: [] },
      peach: { minutes: 0, titles: [] },
      sunshine: { minutes: 0, titles: [] },
      mint: { minutes: 0, titles: [] },
      sky: { minutes: 0, titles: [] },
      cobalt: { minutes: 0, titles: [] },
      lavender: { minutes: 0, titles: [] },
      rose: { minutes: 0, titles: [] },
    };

    const seen = new Set<string>();
    todayProjected.forEach((p) => {
      if (seen.has(p.block.id)) return;
      seen.add(p.block.id);
      const dur = getBlockDurationMinutes(p.block);
      byColor[p.block.color].minutes += dur;
      byColor[p.block.color].titles.push(p.block.title);
    });

    return COLOR_ORDER.map((cKey) => ({
      colorKey: cKey,
      spec: CRAYON_COLORS[cKey],
      minutes: byColor[cKey].minutes,
      hours: Math.round((byColor[cKey].minutes / 60) * 10) / 10,
      titles: byColor[cKey].titles,
    }))
      .filter((item) => item.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes);
  }, [blocks, todayKey]);

  const weeklyAvgRate = useMemo(() => {
    const withDone = weeklyData.filter((d) => d.total > 0);
    if (withDone.length === 0) return 0;
    return Math.round(withDone.reduce((s, d) => s + d.rate, 0) / withDone.length);
  }, [weeklyData]);

  const weeklyTotalDone = useMemo(
    () => weeklyData.reduce((s, d) => s + d.done, 0),
    [weeklyData]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleCopyReport = async () => {
    const summary =
      period === 'weekly'
        ? `[진서의 하루 주간 리포트]\n${childName}의 최근 7일 평균 달성률: ${weeklyAvgRate}%\n완료한 일정: ${weeklyTotalDone}개 · 연속 실천: ${streakDays}일 · 누적 스티커: ${totalStickers}개`
        : `[진서의 하루 ${viewYear}년 ${viewMonth + 1}월 리포트]\n${childName}의 실천한 날: ${monthlyData.activeDayCount}일 · 완료한 일정: ${monthlyData.totalDone}개 · 활동일 평균 달성률: ${monthlyData.avgRate}%`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const summaryRate = period === 'weekly' ? weeklyAvgRate : monthlyData.avgRate;
  const summaryDone = period === 'weekly' ? weeklyTotalDone : monthlyData.totalDone;

  return (
    <div className="space-y-6">
      {/* Header Row with Period Segmented Control */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[#1C1917]">{childName}의 성장 리포트</h1>
          <p className="text-sm text-[#57534E] mt-1">
            꾸준히 실천한 날짜와 스티커 기록을 주간·월간으로 확인해요
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-[#E7E5E4]">
            <button
              type="button"
              onClick={() => setPeriod('weekly')}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                period === 'weekly'
                  ? 'bg-[#1C1917] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              주간 리포트
            </button>
            <button
              type="button"
              onClick={() => setPeriod('monthly')}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                period === 'monthly'
                  ? 'bg-[#1C1917] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              월간 리포트
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyReport}
            className="min-h-[48px] px-4 py-2 rounded-xl bg-white border border-[#E7E5E4] hover:bg-[#F5F5F4] text-sm font-semibold text-[#1C1917] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#059669]" />
                <span className="text-[#059669]">복사 완료</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#57534E]" />
                <span>리포트 복사</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E7E5E4] p-5">
          <div className="text-xs font-medium text-[#57534E]">
            {period === 'weekly' ? '최근 7일 평균 달성률' : `${viewMonth + 1}월 활동일 달성률`}
          </div>
          <div className="font-num text-3xl font-bold text-[#E85D4A] mt-1">{summaryRate}%</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E7E5E4] p-5">
          <div className="text-xs font-medium text-[#57534E]">
            {period === 'weekly' ? '이번 주 완료한 일정' : `${viewMonth + 1}월 완료한 일정`}
          </div>
          <div className="font-num text-3xl font-bold text-[#1C1917] mt-1">{summaryDone}개</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E7E5E4] p-5">
          <div className="text-xs font-medium text-[#57534E]">연속 실천 기록</div>
          <div className="font-num text-3xl font-bold text-[#059669] mt-1">{streakDays}일째</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E7E5E4] p-5">
          <div className="text-xs font-medium text-[#57534E]">누적 모은 스티커</div>
          <div className="font-num text-3xl font-bold text-[#D97706] mt-1">{totalStickers}개</div>
        </div>
      </div>

      {/* Main Chart Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Weekly Bar Chart OR Monthly Heatmap Calendar */}
        <section className="lg:col-span-8 bg-white rounded-3xl border border-[#E7E5E4] p-6 space-y-5">
          {period === 'weekly' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl text-[#1C1917]">최근 7일 실천 그래프</h2>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    날짜 막대를 누르면 그날의 24시간 시계로 바로 이동해요
                  </p>
                </div>
                <span className="text-xs text-[#57534E] font-num">
                  {formatKoreanDate(weeklyData[0].dateKey)} ~ {formatKoreanDate(weeklyData[6].dateKey)}
                </span>
              </div>

              <div className="grid grid-cols-7 gap-2 sm:gap-4 pt-4 items-end h-64">
                {weeklyData.map((day) => {
                  const isToday = day.dateKey === todayKey;
                  const barHeight = Math.max(8, day.rate);
                  return (
                    <button
                      key={day.dateKey}
                      type="button"
                      onClick={() => onJumpToDate(day.dateKey)}
                      className="h-full flex flex-col items-center justify-end gap-2 group cursor-pointer"
                    >
                      <span className="font-num text-xs font-bold text-[#1C1917]">
                        {day.rate}%
                      </span>
                      <div className="w-full max-w-[44px] h-40 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] flex items-end p-1 overflow-hidden">
                        <div
                          className={`w-full rounded-xl transition-all duration-300 ${
                            day.rate >= 75
                              ? 'bg-[#10B981]'
                              : day.rate >= 40
                                ? 'bg-[#F59E0B]'
                                : day.done > 0
                                  ? 'bg-[#E85D4A]'
                                  : 'bg-[#E7E5E4]'
                          }`}
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                      <div className="text-center">
                        <div
                          className={`text-xs font-bold ${
                            isToday ? 'text-[#E85D4A]' : 'text-[#1C1917]'
                          }`}
                        >
                          {day.dayChar}
                        </div>
                        <div className="font-num text-[11px] text-[#78716C]">
                          {day.dayNum}일 · {day.done}/{day.total}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl text-[#1C1917]">
                    {viewYear}년 {viewMonth + 1}월 스티커 달력
                  </h2>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    날짜를 클릭하면 해당 날짜의 시간표를 볼 수 있어요
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    aria-label="이전 달"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] flex items-center justify-center hover:bg-[#F5F5F4] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    aria-label="다음 달"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] flex items-center justify-center hover:bg-[#F5F5F4] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
                {WEEKDAY_HEADERS.map((h, i) => (
                  <div
                    key={h}
                    className={`py-1.5 text-xs font-bold ${
                      i === 0 ? 'text-[#DC2626]' : i === 6 ? 'text-[#2563EB]' : 'text-[#57534E]'
                    }`}
                  >
                    {h}
                  </div>
                ))}

                {monthlyData.cells.map((cell, idx) => {
                  if (!cell) {
                    return <div key={`empty-${idx}`} className="h-16 sm:h-20" />;
                  }
                  const isToday = cell.dateKey === todayKey;
                  const bgTone =
                    cell.rate >= 75
                      ? 'bg-[#D1FAE5] border-[#6EE7B7]'
                      : cell.rate >= 40
                        ? 'bg-[#FEF3C7] border-[#FCD34D]'
                        : cell.done > 0
                          ? 'bg-[#FFE4E6] border-[#FDA4AF]'
                          : 'bg-[#FAF9F6] border-[#E7E5E4]';

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => onJumpToDate(cell.dateKey)}
                      className={`h-16 sm:h-20 rounded-2xl border p-1.5 flex flex-col items-center justify-between transition-transform hover:scale-[1.03] cursor-pointer ${bgTone} ${
                        isToday ? 'ring-2 ring-[#1C1917]' : ''
                      }`}
                    >
                      <span className="font-num text-xs font-bold text-[#1C1917]">
                        {cell.dayNum}
                      </span>
                      {cell.done > 0 ? (
                        <div className="flex flex-col items-center">
                          <StickerIcon sticker="star" size={16} />
                          <span className="font-num text-[10px] font-bold text-[#1C1917]">
                            {cell.done}개
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-[#A8A29E]">-</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-xs text-[#57534E] pt-1">
                <span>초록 75% 이상</span>
                <span aria-hidden="true">·</span>
                <span>노랑 40~74%</span>
                <span aria-hidden="true">·</span>
                <span>분홍 1개 이상 완료</span>
              </div>
            </>
          )}
        </section>

        {/* Right: Mascot Encouragement + 24-Hour Activity Time Breakdown */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white rounded-3xl border border-[#E7E5E4] p-5 flex items-center gap-4">
            <MascotImage level={currentLevel} className="w-20 h-20 rounded-2xl shrink-0" />
            <div className="min-w-0 space-y-1">
              <div className="font-display text-lg text-[#1C1917]">토끼·고양이 응원 한마디</div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {summaryRate >= 70
                  ? `정말 대단해 ${childName}야! 스스로 정한 시간을 아주 멋지게 지키고 있어!`
                  : summaryDone > 0
                    ? `벌써 ${summaryDone}개나 해냈어! 내일도 즐겁게 스티커를 모아보자!`
                    : '오늘 시계에서 첫 번째 할 일을 완료하고 반짝 스티커를 받아볼까?'}
              </p>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-[#E7E5E4] p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl text-[#1C1917]">하루 24시간 색깔별 배분</h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                오늘 시간표가 어떤 활동으로 채워져 있는지 살펴봐요
              </p>
            </div>

            {timeBreakdown.length === 0 ? (
              <p className="text-xs text-[#78716C] py-4 text-center">등록된 일정이 없습니다.</p>
            ) : (
              <div className="space-y-3">
                {timeBreakdown.map((item) => {
                  const pct = Math.min(100, Math.round((item.minutes / 1440) * 100));
                  return (
                    <div key={item.colorKey} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1C1917] truncate">
                          {item.titles.join(', ')}
                        </span>
                        <span className="font-num font-bold text-[#57534E] whitespace-nowrap shrink-0">
                          {item.hours}시간 ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#FAF9F6] overflow-hidden border border-[#F5F5F4]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: item.spec.fill }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
