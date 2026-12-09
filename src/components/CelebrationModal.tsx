import { CelebrationPayload } from '../types';
import { MascotImage } from './MascotImage';
import { StickerIcon } from './StickerIcon';
import { Gift, Sparkles } from 'lucide-react';

interface CelebrationModalProps {
  payload: CelebrationPayload;
  currentLevel: number;
  onClose: () => void;
}

export function CelebrationModal({ payload, currentLevel, onClose }: CelebrationModalProps) {
  const displayLevel = payload.newLevel || currentLevel;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-3xl border border-[#E7E5E4] shadow-2xl p-6 text-center space-y-5 animate-pop"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D97706]">
          {payload.type === 'coupon' ? (
            <Gift className="w-4 h-4" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>
            {payload.type === 'levelup'
              ? '축하해요! 캐릭터가 진화했어요'
              : payload.type === 'coupon'
                ? '목표 달성! 보상 쿠폰 도착'
                : '참 잘했어요! 스티커 도착'}
          </span>
        </div>

        <div className="relative flex justify-center">
          <MascotImage
            level={displayLevel}
            className="w-40 h-40 rounded-3xl border border-[#F5F5F4]"
          />
          {payload.sticker && (
            <div className="absolute -bottom-3 right-[calc(50%-86px)]">
              <StickerIcon sticker={payload.sticker} size={34} withPaperBadge />
            </div>
          )}
        </div>

        <div className="space-y-1.5 pt-1">
          <h2 className="font-display text-2xl text-[#1C1917]">{payload.title}</h2>
          <p className="text-sm text-[#57534E] leading-relaxed">{payload.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#1C1917] text-white font-semibold text-base hover:bg-[#292524] transition-colors cursor-pointer"
        >
          신난다! 계속하기
        </button>
      </div>
    </div>
  );
}
