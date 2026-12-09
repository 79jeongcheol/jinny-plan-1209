import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COLOR_ORDER, STICKER_ORDER, TODO_COMPLETION_VOICE_MESSAGES } from './constants';
import {
  ActiveAlarmPayload,
  ActiveTrackingOverlay,
  AppTab,
  CelebrationPayload,
  ProjectedBlock,
  RepeatRule,
  ScheduleBlock,
} from './types';
import { usePlannerStore } from './store/usePlannerStore';
import {
  addDays,
  formatDateKey,
  formatKoreanFullDate,
  getKoreanDayChar,
  getSurroundingDates,
  isWeekendDate,
  parseDateKey,
  projectBlocksForDate,
} from './utils/timeUtils';
import {
  playAlarmMelody,
  playLevelUpFanfare,
  playStickerChime,
  speakKorean,
  stopSpeech,
} from './utils/audioAlarm';
import { Clock24Canvas } from './components/Clock24Canvas';
import { BlockEditorPanel } from './components/BlockEditorPanel';
import { DailyScheduleList } from './components/DailyScheduleList';
import { PraiseNoteSection } from './components/PraiseNoteSection';
import { AlarmSettingsModal } from './components/AlarmSettingsModal';
import { AlarmPopupModal } from './components/AlarmPopupModal';
import { CelebrationModal } from './components/CelebrationModal';
import { ParentPinModal } from './components/ParentPinModal';
import { RewardsView } from './components/RewardsView';
import { ReportsView } from './components/ReportsView';
import { TodayTodosView } from './components/TodayTodosView';
import { MascotImage } from './components/MascotImage';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { FamilySyncPanel } from './components/FamilySyncPanel';
import {
  BarChart3,
  Bell,
  BellOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListTodo,
  Lock,
  ShieldCheck,
  Trophy,
} from 'lucide-react';

export default function App() {
  const store = usePlannerStore();
  const [activeTab, setActiveTab] = useState<AppTab>('clock');
  const [now, setNow] = useState<Date>(() => new Date());
  const todayKey = formatDateKey(now);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const prevTodayKeyRef = useRef<string>(todayKey);

  const [isParentMode, setIsParentMode] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showAlarmSettings, setShowAlarmSettings] = useState(false);
  const [drawMode, setDrawMode] = useState(false);

  const [editorDraft, setEditorDraft] = useState<{
    isNew: boolean;
    block: ScheduleBlock;
    projected?: ProjectedBlock;
  } | null>(null);

  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarmPayload | null>(null);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);
  const lastFiredAlarmKeyRef = useRef<string>('');

  // 1-second real-time clock & automatic midnight rollover
  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextNow = new Date();
      setNow(nextNow);
      const nextTodayKey = formatDateKey(nextNow);
      if (nextTodayKey !== prevTodayKeyRef.current) {
        // Automatically follow into the new day if the user was viewing today
        setSelectedDate((prevSel) =>
          prevSel === prevTodayKeyRef.current ? nextTodayKey : prevSel
        );
        prevTodayKeyRef.current = nextTodayKey;
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const isViewingToday = selectedDate === todayKey;

  const projectedForSelectedDate = useMemo(
    () => projectBlocksForDate(store.state.blocks, selectedDate),
    [store.state.blocks, selectedDate]
  );

  const projectedForToday = useMemo(
    () => projectBlocksForDate(store.state.blocks, todayKey),
    [store.state.blocks, todayKey]
  );

  const triggerAlarmExperience = useCallback(
    (payload: ActiveAlarmPayload) => {
      setActiveAlarm(payload);
      if (store.state.alarmSettings.melodyEnabled) {
        playAlarmMelody();
      }
      if (store.state.alarmSettings.voiceEnabled) {
        const msg = payload.previousBlock
          ? `${store.state.childName}야! ${payload.previousBlock.block.title} 시간이 끝났어요. 이제 ${payload.nextBlock.block.title} 할 시간이에요!`
          : `${store.state.childName}야! 이제 ${payload.nextBlock.block.title} 할 시간이에요!`;
        window.setTimeout(() => speakKorean(msg), 550);
      }
    },
    [store.state.alarmSettings.melodyEnabled, store.state.alarmSettings.voiceEnabled, store.state.childName]
  );

  // Schedule transition alarm check (respects BOTH global alarm & individual block.alarmEnabled!)
  useEffect(() => {
    if (!store.state.alarmSettings.enabled) return;
    if (now.getSeconds() > 2) return;

    const startingBlock = projectedForToday.find(
      (p) =>
        p.segmentType !== 'carried-from-yesterday' &&
        p.displayStart === currentMinutes &&
        p.block.alarmEnabled
    );

    if (!startingBlock) return;

    const fireKey = `${todayKey}::${startingBlock.block.id}::${currentMinutes}`;
    if (lastFiredAlarmKeyRef.current === fireKey) return;
    lastFiredAlarmKeyRef.current = fireKey;

    const previousBlock =
      projectedForToday.find(
        (p) => p.displayEnd === currentMinutes && p.block.id !== startingBlock.block.id
      ) || null;

    triggerAlarmExperience({
      previousBlock,
      nextBlock: startingBlock,
      triggeredAt: now.toISOString(),
    });
  }, [
    currentMinutes,
    now,
    projectedForToday,
    store.state.alarmSettings.enabled,
    todayKey,
    triggerAlarmExperience,
  ]);

  const handleToggleComplete = useCallback(
    (projected: ProjectedBlock) => {
      const result = store.toggleCompletion(projected);
      if (result) {
        if (result.type === 'levelup' || result.type === 'coupon') {
          playLevelUpFanfare();
        } else {
          playStickerChime();
        }
        setCelebration(result);
      }
    },
    [store]
  );

  const handleDrawComplete = (startMinutes: number, endMinutes: number, crossesMidnight: boolean) => {
    const colorIdx = store.state.blocks.length % COLOR_ORDER.length;
    const stickerIdx = store.state.blocks.length % STICKER_ORDER.length;
    const defaultRepeat: RepeatRule = isWeekendDate(selectedDate) ? 'weekend' : 'weekday';

    const draftBlock: ScheduleBlock = {
      id: `blk-${Date.now()}`,
      title: '',
      startMinutes,
      endMinutes,
      crossesMidnight,
      color: COLOR_ORDER[colorIdx],
      sticker: STICKER_ORDER[stickerIdx],
      repeat: defaultRepeat,
      date: selectedDate,
      memo: '',
      alarmEnabled: true,
    };

    setEditorDraft({ isNew: true, block: draftBlock });
    setDrawMode(false);
  };

  const handleAddBlankSchedule = (presetRepeat?: RepeatRule) => {
    const startMin = Math.floor(currentMinutes / 30) * 30;
    const endMin = (startMin + 60) % 1440;
    const crosses = endMin < startMin;
    const colorIdx = store.state.blocks.length % COLOR_ORDER.length;
    const stickerIdx = store.state.blocks.length % STICKER_ORDER.length;

    const draftBlock: ScheduleBlock = {
      id: `blk-${Date.now()}`,
      title: '',
      startMinutes: startMin,
      endMinutes: endMin === 0 && !crosses ? 1440 : endMin,
      crossesMidnight: crosses,
      color: COLOR_ORDER[colorIdx],
      sticker: STICKER_ORDER[stickerIdx],
      repeat: presetRepeat || (isWeekendDate(selectedDate) ? 'weekend' : 'weekday'),
      date: selectedDate,
      memo: '',
      alarmEnabled: true,
    };

    setEditorDraft({ isNew: true, block: draftBlock });
    setActiveTab('clock');
  };

  const handleSelectProjectedBlock = (projected: ProjectedBlock) => {
    setEditorDraft({
      isNew: false,
      block: projected.block,
      projected,
    });
  };

  const handleSaveBlock = (block: ScheduleBlock) => {
    store.upsertBlock(block);
    setEditorDraft(null);
  };

  const handleDeleteBlock = (blockId: string, onlyForDate?: string) => {
    store.deleteBlock(blockId, onlyForDate);
    setEditorDraft(null);
  };

  const handlePreviewAlarm = () => {
    const sampleNext =
      projectedForSelectedDate.find((p) => p.block.alarmEnabled) ||
      projectedForSelectedDate[0] || {
        block: {
          id: 'preview-next',
          title: '숙제·수학 익힘책',
          startMinutes: 15 * 60,
          endMinutes: 16 * 60,
          crossesMidnight: false,
          color: 'coral' as const,
          sticker: 'rocket' as const,
          repeat: 'weekday' as const,
          memo: '오늘 숙제를 스스로 끝내보자!',
          alarmEnabled: true,
        },
        originDate: selectedDate,
        displayStart: 15 * 60,
        displayEnd: 16 * 60,
        segmentType: 'full' as const,
        instanceKey: `preview-next::${selectedDate}`,
      };

    const samplePrev =
      projectedForSelectedDate.find((p) => p.block.id !== sampleNext.block.id) || null;

    setShowAlarmSettings(false);
    triggerAlarmExperience({
      previousBlock: samplePrev,
      nextBlock: sampleNext,
      triggeredAt: new Date().toISOString(),
      isPreview: true,
    });
  };

  const activeTracking = useMemo<ActiveTrackingOverlay | null>(() => {
    const running = store.state.dailyTodos.find((t) => t.status === 'running');
    if (!running || typeof running.startMinutes !== 'number' || !running.startedAt) {
      return null;
    }
    return {
      title: running.title,
      startMinutes: running.startMinutes,
      currentMinutes,
      startedAt: running.startedAt,
    };
  }, [store.state.dailyTodos, currentMinutes]);

  const handleFinishDailyTodo = useCallback(
    (todoId: string) => {
      // Pick the rotating Korean praise message (1 -> 2 -> 3 -> 1 ...) and speak synchronously inside click gesture
      const voiceIdx =
        (store.state.todoVoiceCount || 0) % TODO_COMPLETION_VOICE_MESSAGES.length;
      const praiseLine = TODO_COMPLETION_VOICE_MESSAGES[voiceIdx];
      speakKorean(praiseLine);

      const { celebration: todoCelebration } = store.finishDailyTodo(todoId);
      if (todoCelebration) {
        if (todoCelebration.type === 'levelup' || todoCelebration.type === 'coupon') {
          playLevelUpFanfare();
        } else {
          playStickerChime();
        }
        setCelebration(todoCelebration);
      }
    },
    [store]
  );

  const surroundingDates = useMemo(() => getSurroundingDates(selectedDate, 3, 3), [selectedDate]);
  const completedTodayCount = projectedForSelectedDate.filter((p) =>
    Boolean(store.state.completions[p.instanceKey])
  ).length;
  const activeAlarmCountToday = useMemo(() => {
    const ids = new Set<string>();
    projectedForSelectedDate.forEach((p) => {
      if (p.block.alarmEnabled) ids.add(p.block.id);
    });
    return ids.size;
  }, [projectedForSelectedDate]);

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Clock }> = [
    { id: 'clock', label: '오늘 시계', icon: Clock },
    { id: 'rewards', label: '보상·레벨', icon: Trophy },
    { id: 'reports', label: '성장 리포트', icon: BarChart3 },
    { id: 'todos', label: '오늘 해야할 일', icon: ListTodo },
  ];

  return (
    <div className="min-h-screen paper-grid flex flex-col pb-20 md:pb-8">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E7E5E4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('clock')}
            className="font-display text-xl sm:text-2xl tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
          >
            진서의 하루
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#1C1917] border-[#E85D4A]'
                      : 'text-[#57534E] border-transparent hover:text-[#1C1917]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="shrink-0">
            {isParentMode ? (
              <button
                type="button"
                onClick={() => setIsParentMode(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1C1917] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#FDE047]" />
                <span>아이 모드로</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowPinModal(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E85D4A] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#D94A38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>부모님 모드</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {/* In-App PWA Install Prompt Banner (auto-hides when installed) */}
        <PWAInstallBanner />

        {/* Login-free Family Cloud Sync Status & Parent Code Management */}
        <FamilySyncPanel
          familyCode={store.familyCode}
          cloudSyncStatus={store.cloudSyncStatus}
          isParentMode={isParentMode}
          onUpdateFamilyCode={store.updateFamilyCode}
          onRetrySync={store.retryCloudSync}
        />

        {/* Parent Mode Active Info Strip */}
        {isParentMode && (
          <div className="mb-5 rounded-2xl bg-[#1C1917] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span>
              <strong>부모님 모드</strong>가 켜져 있어요. 칭찬 쪽지 작성, 보상 쿠폰 등록·사용 도장, 비밀번호 변경을 할 수 있습니다.
            </span>
            <button
              type="button"
              onClick={() => setIsParentMode(false)}
              className="underline font-semibold text-[#FDE047] whitespace-nowrap cursor-pointer"
            >
              잠그고 아이 모드로 돌아가기
            </button>
          </div>
        )}

        {/* TAB 1: 24-HOUR CLOCK PLANNER */}
        {activeTab === 'clock' && (
          <div className="space-y-6">
            {/* Workspace Date Navigator & Alarm Toolbar */}
            <section className="bg-white rounded-3xl border border-[#E7E5E4] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => addDays(d, -1))}
                    aria-label="어제 날짜"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] flex items-center justify-center text-[#1C1917] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => addDays(d, 1))}
                    aria-label="내일 날짜"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] flex items-center justify-center text-[#1C1917] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="font-display text-2xl text-[#1C1917]">
                      {formatKoreanFullDate(selectedDate)}
                    </h1>
                    {!isViewingToday && (
                      <button
                        type="button"
                        onClick={() => setSelectedDate(todayKey)}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] text-xs font-semibold text-[#E85D4A] hover:bg-[#F5F5F4] cursor-pointer whitespace-nowrap"
                      >
                        오늘로
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#57534E] font-num">
                    {isWeekendDate(selectedDate) ? '주말 시간표 적용 중' : '평일 시간표 적용 중'} ·{' '}
                    {completedTodayCount}/{projectedForSelectedDate.length}개 완료 · 24시간 연속 연결
                  </p>
                </div>
              </div>

              {/* Surrounding 7-Day Quick Scroller + Alarm Settings Trigger */}
              <div className="flex items-center justify-between lg:justify-end gap-3 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1.5">
                  {surroundingDates.map((dKey) => {
                    const active = dKey === selectedDate;
                    const isTd = dKey === todayKey;
                    const dayNum = parseDateKey(dKey).getDate();
                    const dayChar = getKoreanDayChar(dKey);
                    return (
                      <button
                        key={dKey}
                        type="button"
                        onClick={() => setSelectedDate(dKey)}
                        className={`min-h-[48px] min-w-[44px] px-2.5 py-1.5 rounded-2xl flex flex-col items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#1C1917] text-white'
                            : isTd
                              ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'
                              : 'bg-[#FAF9F6] text-[#57534E] hover:bg-[#F5F5F4]'
                        }`}
                      >
                        <span className="text-[11px] font-medium">{dayChar}</span>
                        <span className="font-num text-sm font-bold">{dayNum}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowAlarmSettings(true)}
                  className={`min-h-[48px] px-3.5 py-2 rounded-2xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    store.state.alarmSettings.enabled
                      ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E] hover:bg-[#FEF3C7]'
                      : 'bg-[#FAF9F6] border-[#E7E5E4] text-[#78716C] hover:bg-[#F5F5F4]'
                  }`}
                >
                  {store.state.alarmSettings.enabled ? (
                    <Bell className="w-4 h-4 text-[#D97706]" />
                  ) : (
                    <BellOff className="w-4 h-4" />
                  )}
                  <span className="font-num">
                    {store.state.alarmSettings.enabled
                      ? `알람 ${activeAlarmCountToday}개`
                      : '알람 꺼짐'}
                  </span>
                </button>
              </div>
            </section>

            {/* Primary 2-Column Interactive Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 Columns: Giant 24-Hour Clock + Companion Status Bar */}
              <div className="lg:col-span-7 space-y-5">
                <section className="bg-white rounded-3xl border border-[#E7E5E4] p-5 sm:p-7">
                  <Clock24Canvas
                    projectedBlocks={projectedForSelectedDate}
                    completions={store.state.completions}
                    selectedBlockId={editorDraft?.block.id || null}
                    isToday={isViewingToday}
                    currentMinutes={currentMinutes}
                    drawMode={drawMode}
                    activeTracking={isViewingToday ? activeTracking : null}
                    onToggleDrawMode={() => setDrawMode((prev) => !prev)}
                    onSelectBlock={handleSelectProjectedBlock}
                    onDrawComplete={handleDrawComplete}
                  />
                </section>

                {/* Mascot Companion Strip */}
                <section className="bg-white rounded-3xl border border-[#E7E5E4] p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <MascotImage
                      level={store.currentLevel}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shrink-0 border border-[#F5F5F4]"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-[#D97706] font-num">
                        Lv.{store.currentLevel} {store.currentStage.name} · 스티커 {store.totalStickers}개
                      </div>
                      <p className="text-sm font-medium text-[#1C1917] leading-snug">
                        {store.currentStage.cheer}
                      </p>
                      <p className="text-xs text-[#57534E] font-num">
                        {store.isMaxLevel
                          ? '최고 단계까지 모두 진화했어요!'
                          : `다음 진화까지 스티커 ${store.stickersToNextLevel}개 남았어요`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('rewards')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] text-xs font-semibold text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    보상 쿠폰 보기
                  </button>
                </section>
              </div>

              {/* Right 5 Columns: Contextual Editor OR Today's List + Praise Notes */}
              <div className="lg:col-span-5 space-y-6">
                {editorDraft ? (
                  <BlockEditorPanel
                    selectedDate={selectedDate}
                    draft={editorDraft}
                    isCompleted={
                      editorDraft.projected
                        ? Boolean(store.state.completions[editorDraft.projected.instanceKey])
                        : false
                    }
                    onSave={handleSaveBlock}
                    onDelete={handleDeleteBlock}
                    onToggleComplete={
                      editorDraft.projected
                        ? () => handleToggleComplete(editorDraft.projected!)
                        : undefined
                    }
                    onClose={() => setEditorDraft(null)}
                  />
                ) : (
                  <>
                    <DailyScheduleList
                      projectedBlocks={projectedForSelectedDate}
                      completions={store.state.completions}
                      selectedBlockId={null}
                      isToday={isViewingToday}
                      currentMinutes={currentMinutes}
                      masterAlarmEnabled={store.state.alarmSettings.enabled}
                      onSelectBlock={handleSelectProjectedBlock}
                      onToggleComplete={handleToggleComplete}
                      onToggleBlockAlarm={(id) => store.toggleBlockAlarm(id)}
                      onAddNewClick={() => handleAddBlankSchedule()}
                    />

                    <PraiseNoteSection
                      selectedDate={selectedDate}
                      childName={store.state.childName}
                      notes={store.state.praiseNotes}
                      isParentMode={isParentMode}
                      completedCount={completedTodayCount}
                      totalCount={projectedForSelectedDate.length}
                      onAddNote={store.addPraiseNote}
                      onThankNote={store.thankPraiseNote}
                      onDeleteNote={store.deletePraiseNote}
                      onRequestParentMode={() => setShowPinModal(true)}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: REWARDS, EVOLUTION & PARENT GAMIFICATION SETTINGS */}
        {activeTab === 'rewards' && (
          <RewardsView
            childName={store.state.childName}
            totalStickers={store.totalStickers}
            currentLevel={store.currentLevel}
            stickersPerLevel={store.state.stickersPerLevel}
            stickersIntoLevel={store.stickersIntoLevel}
            stickersToNextLevel={store.stickersToNextLevel}
            isMaxLevel={store.isMaxLevel}
            completions={store.state.completions}
            coupons={store.state.coupons}
            isParentMode={isParentMode}
            onAddCoupon={store.addCoupon}
            onDeleteCoupon={store.deleteCoupon}
            onToggleCouponUsed={store.toggleCouponUsed}
            onUpdateStickersPerLevel={store.updateStickersPerLevel}
            onUpdateChildName={store.updateChildName}
            onUpdateParentPin={store.updateParentPin}
            onRequestParentMode={() => setShowPinModal(true)}
          />
        )}

        {/* TAB 3: WEEKLY & MONTHLY REPORTS */}
        {activeTab === 'reports' && (
          <ReportsView
            childName={store.state.childName}
            currentLevel={store.currentLevel}
            totalStickers={store.totalStickers}
            streakDays={store.streakDays}
            blocks={store.state.blocks}
            completions={store.state.completions}
            onJumpToDate={(dKey) => {
              setSelectedDate(dKey);
              setActiveTab('clock');
            }}
          />
        )}

        {/* TAB 4: TODAY'S TO-DO LIST WITH LIVE 24H CLOCK TRACKING */}
        {activeTab === 'todos' && (
          <TodayTodosView
            todayKey={todayKey}
            now={now}
            currentMinutes={currentMinutes}
            childName={store.state.childName}
            projectedTodayBlocks={projectedForToday}
            completions={store.state.completions}
            todos={store.state.dailyTodos}
            activeTracking={activeTracking}
            onAddTodo={(title) => store.addDailyTodo(todayKey, title)}
            onStartTodo={(todoId) => store.startDailyTodo(todoId)}
            onFinishTodo={handleFinishDailyTodo}
            onDeleteTodo={(todoId) => store.deleteDailyTodo(todoId)}
            onSelectClockBlock={(projected) => {
              setSelectedDate(todayKey);
              handleSelectProjectedBlock(projected);
              setActiveTab('clock');
            }}
            onDrawClockComplete={(startMin, endMin, crosses) => {
              setSelectedDate(todayKey);
              handleDrawComplete(startMin, endMin, crosses);
              setActiveTab('clock');
            }}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom 4-Tab Bar (compact height within 15% mobile sticky cap) */}
      <nav
        aria-label="하단 메뉴"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E7E5E4]"
      >
        <div className="grid grid-cols-4 h-15 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[#E85D4A]' : 'text-[#78716C]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {showPinModal && (
        <ParentPinModal
          expectedPin={store.state.parentPin}
          onSuccess={() => {
            setIsParentMode(true);
            setShowPinModal(false);
          }}
          onClose={() => setShowPinModal(false)}
        />
      )}

      {showAlarmSettings && (
        <AlarmSettingsModal
          settings={store.state.alarmSettings}
          projectedBlocks={projectedForSelectedDate}
          allBlocks={store.state.blocks}
          onUpdateSettings={store.updateAlarmSettings}
          onToggleBlockAlarm={(id) => store.toggleBlockAlarm(id)}
          onSetAllAlarms={store.setAllBlockAlarmsForIds}
          onPreviewAlarm={handlePreviewAlarm}
          onClose={() => setShowAlarmSettings(false)}
        />
      )}

      {activeAlarm && (
        <AlarmPopupModal
          payload={activeAlarm}
          childName={store.state.childName}
          level={store.currentLevel}
          previousAlreadyCompleted={
            activeAlarm.previousBlock
              ? Boolean(store.state.completions[activeAlarm.previousBlock.instanceKey])
              : true
          }
          onCompletePrevious={() => {
            if (activeAlarm.previousBlock) {
              handleToggleComplete(activeAlarm.previousBlock);
            }
          }}
          onDismiss={() => {
            stopSpeech();
            setActiveAlarm(null);
          }}
        />
      )}

      {celebration && (
        <CelebrationModal
          payload={celebration}
          currentLevel={store.currentLevel}
          onClose={() => setCelebration(null)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
