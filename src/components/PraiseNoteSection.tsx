import React, { useState } from 'react';
import { PraiseNote } from '../types';
import { formatKoreanDate } from '../utils/timeUtils';
import { Check, Copy, Heart, MessageSquareHeart, Send, Trash2 } from 'lucide-react';
import { StickerIcon } from './StickerIcon';

interface PraiseNoteSectionProps {
  selectedDate: string;
  childName: string;
  notes: PraiseNote[];
  isParentMode: boolean;
  completedCount: number;
  totalCount: number;
  onAddNote: (targetDate: string, author: string, message: string, bonusStickers: number) => void;
  onThankNote: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onRequestParentMode: () => void;
}

export function PraiseNoteSection({
  selectedDate,
  childName,
  notes,
  isParentMode,
  completedCount,
  totalCount,
  onAddNote,
  onThankNote,
  onDeleteNote,
  onRequestParentMode,
}: PraiseNoteSectionProps) {
  const [author, setAuthor] = useState('엄마');
  const [message, setMessage] = useState('');
  const [bonusStickers, setBonusStickers] = useState(1);
  const [copied, setCopied] = useState(false);

  const dateNotes = notes.filter((n) => n.targetDate === selectedDate);
  const recentNotes = dateNotes.length > 0 ? dateNotes : notes.slice(0, 2);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    onAddNote(selectedDate, author, message, bonusStickers);
    setMessage('');
  };

  const handleCopyShareCard = async () => {
    const rate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const latestPraise = dateNotes[0] ? `\n칭찬 쪽지(${dateNotes[0].author}): "${dateNotes[0].message}"` : '';
    const summary = `[진서의 하루] ${formatKoreanDate(selectedDate)}\n${childName}의 오늘 달성률: ${rate}% (${completedCount}/${totalCount}개 완료)${latestPraise}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#E7E5E4] p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl text-[#1C1917] flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 text-[#E85D4A]" />
            <span>부모님 칭찬 쪽지</span>
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            {dateNotes.length > 0
              ? `${formatKoreanDate(selectedDate)}에 도착한 칭찬 ${dateNotes.length}개`
              : '최근 도착한 가족 응원 쪽지예요'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyShareCard}
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] text-xs font-semibold text-[#1C1917] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#059669]" />
              <span className="text-[#059669]">복사 완료</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[#57534E]" />
              <span>가족 공유 복사</span>
            </>
          )}
        </button>
      </div>

      {/* Parent Mode Composer */}
      {isParentMode ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {['엄마', '아빠', '할머니', '할아버지'].map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setAuthor(role)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    author === role
                      ? 'bg-[#1C1917] text-white'
                      : 'bg-white text-[#57534E] border border-[#E7E5E4]'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-[#78350F]">
              <span className="font-medium">보너스 스티커</span>
              {[0, 1, 2, 3].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setBonusStickers(cnt)}
                  className={`w-7 h-7 rounded-lg font-num font-bold text-xs cursor-pointer ${
                    bonusStickers === cnt
                      ? 'bg-[#D97706] text-white'
                      : 'bg-white text-[#78350F] border border-[#FCD34D]'
                  }`}
                >
                  +{cnt}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={`${childName}에게 따뜻한 칭찬 메시지를 남겨주세요!`}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#FDE68A] text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#D97706] resize-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!message.trim()}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E85D4A] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#D94A38] disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>칭찬 쪽지 붙이기</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-center justify-between rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] px-4 py-2.5 text-xs text-[#57534E]">
          <span>부모님이 칭찬 쪽지와 보너스 스티커를 남기시려면?</span>
          <button
            type="button"
            onClick={onRequestParentMode}
            className="font-semibold text-[#E85D4A] hover:underline whitespace-nowrap shrink-0 ml-2 cursor-pointer"
          >
            부모님 모드 열기
          </button>
        </div>
      )}

      {/* Praise Note Cards (Stationery Memo Style) */}
      <div className="space-y-3">
        {recentNotes.length === 0 ? (
          <p className="text-center text-xs text-[#78716C] py-4">
            아직 남겨진 칭찬 쪽지가 없어요.
          </p>
        ) : (
          recentNotes.map((note) => (
            <div
              key={note.id}
              className="rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#57534E]">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#1C1917]">{note.author}의 쪽지</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatKoreanDate(note.targetDate)}</span>
                  {note.bonusStickers > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#D97706]">
                        <StickerIcon sticker="heart" size={14} />
                        <span>+{note.bonusStickers}</span>
                      </span>
                    </>
                  )}
                </div>

                {isParentMode && (
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label="쪽지 삭제"
                    className="p-1.5 rounded-lg text-[#78716C] hover:text-[#DC2626] hover:bg-white cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <p className="text-sm text-[#1C1917] leading-relaxed">{note.message}</p>

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onThankNote(note.id)}
                  disabled={note.childThanked}
                  className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    note.childThanked
                      ? 'bg-[#FFE4E6] text-[#BE123C]'
                      : 'bg-white border border-[#E7E5E4] text-[#57534E] hover:text-[#BE123C] hover:border-[#FDA4AF]'
                  }`}
                >
                  <Heart
                    className="w-3.5 h-3.5"
                    fill={note.childThanked ? '#E11D48' : 'none'}
                  />
                  <span>{note.childThanked ? '고마워요! 하트 보냄' : '고마워요! 누르기'}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
