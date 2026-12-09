import React, { useMemo, useState } from 'react';
import { MASCOT_STAGES, STICKER_ORDER, STICKER_SPECS } from '../constants';
import { CompletionEntry, RewardCoupon, StickerKey } from '../types';
import { MascotImage } from './MascotImage';
import { StickerIcon } from './StickerIcon';
import { Check, Gift, KeyRound, Lock, Plus, Stamp, Trash2, Trophy } from 'lucide-react';

interface RewardsViewProps {
  childName: string;
  totalStickers: number;
  currentLevel: number;
  stickersPerLevel: number;
  stickersIntoLevel: number;
  stickersToNextLevel: number;
  isMaxLevel: boolean;
  completions: Record<string, CompletionEntry>;
  coupons: RewardCoupon[];
  isParentMode: boolean;
  onAddCoupon: (title: string, description: string, requiredStickers: number) => void;
  onDeleteCoupon: (couponId: string) => void;
  onToggleCouponUsed: (couponId: string) => void;
  onUpdateStickersPerLevel: (count: number) => void;
  onUpdateChildName: (name: string) => void;
  onUpdateParentPin: (pin: string) => void;
  onRequestParentMode: () => void;
}

export function RewardsView({
  childName,
  totalStickers,
  currentLevel,
  stickersPerLevel,
  stickersIntoLevel,
  stickersToNextLevel,
  isMaxLevel,
  completions,
  coupons,
  isParentMode,
  onAddCoupon,
  onDeleteCoupon,
  onToggleCouponUsed,
  onUpdateStickersPerLevel,
  onUpdateChildName,
  onUpdateParentPin,
  onRequestParentMode,
}: RewardsViewProps) {
  const [couponTitle, setCouponTitle] = useState('');
  const [couponDesc, setCouponDesc] = useState('');
  const [couponGoal, setCouponGoal] = useState(totalStickers + 10);
  const [newName, setNewName] = useState(childName);
  const [newPin, setNewPin] = useState('');
  const [pinSaved, setPinSaved] = useState(false);

  const stage = MASCOT_STAGES[currentLevel - 1] || MASCOT_STAGES[0];
  const progressPercent = isMaxLevel
    ? 100
    : Math.min(100, Math.round((stickersIntoLevel / Math.max(1, stickersPerLevel)) * 100));

  const stickerCounts = useMemo(() => {
    const counts: Record<StickerKey, number> = {
      star: 0,
      crown: 0,
      carrot: 0,
      rainbow: 0,
      heart: 0,
      rocket: 0,
      clover: 0,
      music: 0,
    };
    Object.values(completions).forEach((entry) => {
      if (counts[entry.sticker] !== undefined) {
        counts[entry.sticker]++;
      }
    });
    return counts;
  }, [completions]);

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponTitle.trim()) return;
    onAddCoupon(couponTitle, couponDesc, couponGoal);
    setCouponTitle('');
    setCouponDesc('');
    setCouponGoal((prev) => prev + 10);
  };

  const handlePinSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{4}$/.test(newPin)) {
      onUpdateParentPin(newPin);
      setNewPin('');
      setPinSaved(true);
      setTimeout(() => setPinSaved(false), 2000);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Evolution Banner */}
      <section className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 flex justify-center">
            <MascotImage
              level={currentLevel}
              className="w-60 h-60 sm:w-72 sm:h-72 rounded-3xl border border-[#F5F5F4]"
            />
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-[#D97706] font-num">
                레벨 {currentLevel} / {MASCOT_STAGES.length} · 누적 스티커 {totalStickers}개
              </div>
              <h1 className="font-display text-3xl sm:text-4xl text-[#1C1917]">
                {childName}의 친구, {stage.name}
              </h1>
              <p className="text-base text-[#57534E]">{stage.cheer}</p>
            </div>

            {/* XP Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-[#1C1917]">
                  {isMaxLevel ? '최고 레벨 달성!' : `다음 진화까지 스티커 ${stickersToNextLevel}개 남았어요`}
                </span>
                <span className="font-num font-bold text-[#E85D4A]">
                  {stickersIntoLevel} / {stickersPerLevel}
                </span>
              </div>
              <div className="h-4 w-full rounded-full bg-[#F5F5F4] overflow-hidden border border-[#E7E5E4]">
                <div
                  className="h-full rounded-full bg-[#E85D4A] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* 4-Stage Evolution Roadmap */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {MASCOT_STAGES.map((st) => {
                const unlocked = currentLevel >= st.level;
                const reqStickers = (st.level - 1) * stickersPerLevel;
                return (
                  <div
                    key={st.level}
                    className={`rounded-2xl p-3 border text-center space-y-2 ${
                      currentLevel === st.level
                        ? 'bg-[#FFFBEB] border-[#F59E0B]'
                        : unlocked
                          ? 'bg-[#FAF9F6] border-[#E7E5E4]'
                          : 'bg-[#FAF9F6]/60 border-[#E7E5E4] opacity-60'
                    }`}
                  >
                    <div className="relative flex justify-center">
                      <MascotImage
                        level={st.level}
                        className={`w-16 h-16 rounded-xl ${unlocked ? '' : 'grayscale opacity-50'}`}
                      />
                      {!unlocked && (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <Lock className="w-5 h-5 text-[#57534E]" />
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="font-num text-xs font-bold text-[#78716C]">Lv.{st.level}</div>
                      <div className="text-xs font-bold text-[#1C1917] truncate">{st.name}</div>
                      <div className="font-num text-[11px] text-[#78716C]">
                        {reqStickers === 0 ? '시작' : `스티커 ${reqStickers}개`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Lower Section: Reward Coupons & Sticker Album */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Real-Life Reward Coupons Wallet */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-[#E7E5E4] p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[#1C1917] flex items-center gap-2">
                <Gift className="w-6 h-6 text-[#E85D4A]" />
                <span>우리 가족 보상 쿠폰함</span>
              </h2>
              <p className="text-sm text-[#57534E] mt-0.5">
                목표 스티커를 모으면 실제 보상 쿠폰이 열려요
              </p>
            </div>
            {!isParentMode && (
              <button
                type="button"
                onClick={onRequestParentMode}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] text-xs font-semibold text-[#1C1917] hover:bg-[#F5F5F4] whitespace-nowrap shrink-0 cursor-pointer"
              >
                부모님 설정
              </button>
            )}
          </div>

          <div className="space-y-3">
            {coupons.map((coupon) => {
              const unlocked = totalStickers >= coupon.requiredStickers;
              const pct = Math.min(100, Math.round((totalStickers / coupon.requiredStickers) * 100));
              const remaining = Math.max(0, coupon.requiredStickers - totalStickers);

              return (
                <div
                  key={coupon.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    coupon.used
                      ? 'bg-[#FAF9F6] border-[#E7E5E4] opacity-75'
                      : unlocked
                        ? 'bg-[#FFFBEB] border-[#F59E0B]'
                        : 'bg-white border-[#E7E5E4]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <Trophy
                          className={`w-4 h-4 shrink-0 ${
                            unlocked ? 'text-[#D97706]' : 'text-[#A8A29E]'
                          }`}
                        />
                        <h3 className="text-base font-bold text-[#1C1917] truncate">
                          {coupon.title}
                        </h3>
                      </div>
                      {coupon.description && (
                        <p className="text-xs text-[#57534E]">{coupon.description}</p>
                      )}
                      <div className="text-xs font-num text-[#57534E] pt-0.5">
                        목표 스티커 <strong className="text-[#1C1917]">{coupon.requiredStickers}개</strong>
                        <span className="mx-1.5">·</span>
                        {coupon.used ? (
                          <span className="font-semibold text-[#059669]">사용 완료 도장 찍힘</span>
                        ) : unlocked ? (
                          <span className="font-semibold text-[#D97706]">지금 사용할 수 있어요!</span>
                        ) : (
                          <span>앞으로 {remaining}개 더 모으기</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isParentMode && unlocked && (
                        <button
                          type="button"
                          onClick={() => onToggleCouponUsed(coupon.id)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                            coupon.used
                              ? 'bg-white border border-[#D6D3D1] text-[#57534E]'
                              : 'bg-[#1C1917] text-white hover:bg-[#292524]'
                          }`}
                        >
                          <Stamp className="w-3.5 h-3.5" />
                          <span>{coupon.used ? '사용 취소' : '사용 완료 도장'}</span>
                        </button>
                      )}
                      {isParentMode && (
                        <button
                          type="button"
                          onClick={() => onDeleteCoupon(coupon.id)}
                          aria-label="쿠폰 삭제"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#78716C] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {!unlocked && (
                    <div className="mt-3 h-2 w-full rounded-full bg-[#F5F5F4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Parent Mode: Add new coupon */}
          {isParentMode && (
            <form
              onSubmit={handleAddCoupon}
              className="rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] p-4 space-y-3 pt-4"
            >
              <h3 className="text-sm font-bold text-[#1C1917]">새 보상 쿠폰 추가하기</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={couponTitle}
                  onChange={(e) => setCouponTitle(e.target.value)}
                  placeholder="쿠폰 이름 (예: 주말 영화 보기)"
                  className="sm:col-span-2 h-11 px-3.5 rounded-xl bg-white border border-[#D6D3D1] text-sm focus:outline-none focus:ring-2 focus:ring-[#E85D4A]"
                />
                <div className="flex items-center gap-1.5 bg-white border border-[#D6D3D1] rounded-xl px-3">
                  <span className="text-xs text-[#57534E] whitespace-nowrap">스티커</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={couponGoal}
                    onChange={(e) => setCouponGoal(parseInt(e.target.value, 10) || 1)}
                    className="w-full h-11 text-right font-num font-bold text-sm focus:outline-none"
                  />
                  <span className="text-xs text-[#57534E]">개</span>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={couponDesc}
                  onChange={(e) => setCouponDesc(e.target.value)}
                  placeholder="보상 설명 (선택)"
                  className="flex-1 h-11 px-3.5 rounded-xl bg-white border border-[#D6D3D1] text-sm focus:outline-none focus:ring-2 focus:ring-[#E85D4A]"
                />
                <button
                  type="submit"
                  disabled={!couponTitle.trim()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E85D4A] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#D94A38] disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>쿠폰 등록</span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Right Column: Sticker Album + Parent Gamification Settings */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white rounded-3xl border border-[#E7E5E4] p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl text-[#1C1917]">내 스티커북 도감</h2>
              <p className="text-sm text-[#57534E] mt-0.5">
                완료한 할 일에서 모은 문구점 스티커들이에요
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
              {STICKER_ORDER.map((sKey) => {
                const spec = STICKER_SPECS[sKey];
                const cnt = stickerCounts[sKey] || 0;
                return (
                  <div
                    key={sKey}
                    className="rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] p-3 flex items-center gap-3"
                  >
                    <StickerIcon sticker={sKey} size={24} withPaperBadge />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1C1917] truncate">
                        {spec.label}
                      </div>
                      <div className="font-num text-sm font-bold text-[#57534E]">{cnt}개</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Parent Settings Card (Level Goal, Child Name, PIN Change) */}
          {isParentMode && (
            <section className="bg-white rounded-3xl border border-[#E7E5E4] p-6 space-y-5">
              <h2 className="font-display text-xl text-[#1C1917] flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#57534E]" />
                <span>보호자 기본 설정</span>
              </h2>

              {/* Child Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#57534E]">아이 이름 (음성 알람에 사용)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={12}
                    className="flex-1 h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#D6D3D1] text-sm focus:outline-none focus:ring-2 focus:ring-[#E85D4A]"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateChildName(newName)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#1C1917] text-white text-xs font-semibold cursor-pointer"
                  >
                    저장
                  </button>
                </div>
              </div>

              {/* Stickers per Level */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#57534E]">레벨업 기준 (1단계당 스티커 수)</span>
                  <span className="font-num font-bold text-[#1C1917]">{stickersPerLevel}개</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={20}
                  value={stickersPerLevel}
                  onChange={(e) => onUpdateStickersPerLevel(parseInt(e.target.value, 10))}
                  className="w-full accent-[#E85D4A]"
                />
                <div className="flex justify-between text-[11px] font-num text-[#78716C]">
                  <span>4개 (빠른 진화)</span>
                  <span>20개 (장기 목표)</span>
                </div>
              </div>

              {/* PIN Change */}
              <form onSubmit={handlePinSave} className="space-y-1.5 pt-2 border-t border-[#F5F5F4]">
                <label className="text-xs font-semibold text-[#57534E]">부모님 PIN 번호 변경 (숫자 4자리)</label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="새 숫자 4자리"
                    className="flex-1 h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#D6D3D1] font-num text-sm focus:outline-none focus:ring-2 focus:ring-[#E85D4A]"
                  />
                  <button
                    type="submit"
                    disabled={newPin.length !== 4}
                    className="min-h-[44px] px-4 rounded-xl bg-[#1C1917] text-white text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {pinSaved ? <Check className="w-4 h-4" /> : null}
                    <span>{pinSaved ? '변경됨' : '변경'}</span>
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
