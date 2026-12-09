import { useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';

interface ParentPinModalProps {
  expectedPin: string;
  onSuccess: () => void;
  onClose: () => void;
}

export function ParentPinModal({ expectedPin, onSuccess, onClose }: ParentPinModalProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (d: string) => {
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      if (next === expectedPin) {
        onSuccess();
      } else {
        setError(true);
        setTimeout(() => {
          setDigits('');
          setError(false);
        }, 420);
      }
    }
  };

  const handleBackspace = () => {
    setDigits((prev) => prev.slice(0, -1));
    setError(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-xs bg-white rounded-3xl border border-[#E7E5E4] shadow-2xl p-6 space-y-5 ${
          error ? 'animate-shake' : 'animate-pop'
        }`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-modal-title"
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] flex items-center justify-center text-[#1C1917]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 id="pin-modal-title" className="font-display text-xl text-[#1C1917]">
                부모님 모드
              </h2>
              <p className="text-xs text-[#57534E]">비밀번호 4자리를 입력하세요</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F5F5F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 PIN dots */}
        <div className="flex items-center justify-center gap-4 py-2">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full transition-colors ${
                error
                  ? 'bg-[#EF4444]'
                  : idx < digits.length
                    ? 'bg-[#1C1917]'
                    : 'bg-[#E7E5E4]'
              }`}
            />
          ))}
        </div>

        {error ? (
          <p className="text-center text-xs font-semibold text-[#DC2626]">
            비밀번호가 맞지 않아요. 다시 입력해 주세요.
          </p>
        ) : (
          <p className="text-center text-xs text-[#78716C]">
            처음 비밀번호는 <span className="font-num font-bold text-[#1C1917]">1234</span>예요
          </p>
        )}

        {/* Touch Keypad */}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              className="h-12 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] active:scale-95 font-num text-lg font-bold text-[#1C1917] transition-all cursor-pointer"
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-2xl text-xs font-semibold text-[#57534E] hover:bg-[#F5F5F4] cursor-pointer"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] active:scale-95 font-num text-lg font-bold text-[#1C1917] transition-all cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="지우기"
            className="h-12 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] flex items-center justify-center text-[#57534E] cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
