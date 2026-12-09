import { ActiveAlarmPayload } from '../types';
import { formatMinutes } from '../utils/timeUtils';
import { MascotImage } from './MascotImage';
import { StickerIcon } from './StickerIcon';
import { Bell, Check, Volume2 } from 'lucide-react';
import { speakKorean } from '../utils/audioAlarm';

interface AlarmPopupModalProps {
  payload: ActiveAlarmPayload;
  childName: string;
  level: number;
  previousAlreadyCompleted: boolean;
  onCompletePrevious: () => void;
  onDismiss: () => void;
}

export function AlarmPopupModal({
  payload,
  childName,
  level,
  previousAlreadyCompleted,
  onCompletePrevious,
  onDismiss,
}: AlarmPopupModalProps) {
  const { previousBlock, nextBlock, isPreview } = payload;

  const speechMessage = previousBlock
    ? `${childName}야! ${previousBlock.block.title} 시간이 끝났어요. 이제 ${nextBlock.block.title} 할 시간이에요!`
    : `${childName}야! 이제 ${nextBlock.block.title} 할 시간이에요!`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-[#E7E5E4] shadow-2xl p-6 text-center space-y-5 animate-pop"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alarm-popup-title"
      >
        <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#D97706]">
          <Bell className="w-4 h-4" />
          <span>{isPreview ? '알람 미리듣기' : '다음 시간 알림'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-num">{formatMinutes(nextBlock.block.startMinutes)}</span>
        </div>

        <div className="flex justify-center">
          <MascotImage
            level={level}
            className="w-36 h-36 rounded-3xl border border-[#F5F5F4]"
          />
        </div>

        <div className="space-y-1.5">
          {previousBlock && (
            <p className="text-sm text-[#57534E]">
              <strong className="text-[#1C1917]">{previousBlock.block.title}</strong> 시간이 끝났어요!
            </p>
          )}
          <h2 id="alarm-popup-title" className="font-display text-3xl text-[#1C1917]">
            이제 &apos;{nextBlock.block.title}&apos; 시간!
          </h2>
          {nextBlock.block.memo && (
            <p className="text-sm text-[#57534E] pt-1">{nextBlock.block.memo}</p>
          )}
        </div>

        <div className="space-y-2.5 pt-2">
          {previousBlock && !previousAlreadyCompleted && !isPreview && (
            <button
              type="button"
              onClick={() => {
                onCompletePrevious();
                onDismiss();
              }}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#FDE68A] transition-colors cursor-pointer"
            >
              <StickerIcon sticker={previousBlock.block.sticker} size={20} />
              <span>방금 끝난 &apos;{previousBlock.block.title}&apos; 스티커 받기</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDismiss}
            className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#E85D4A] text-white font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#D94A38] transition-colors cursor-pointer"
          >
            <Check className="w-5 h-5" />
            <span>네! 지금 시작할게요</span>
          </button>

          <button
            type="button"
            onClick={() => speakKorean(speechMessage)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>음성 다시 듣기</span>
          </button>
        </div>
      </div>
    </div>
  );
}
