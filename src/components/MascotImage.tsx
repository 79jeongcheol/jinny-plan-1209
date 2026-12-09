import { useState } from 'react';
import { MASCOT_STAGES } from '../constants';
import { Sparkles } from 'lucide-react';

interface MascotImageProps {
  level: number;
  className?: string;
  alt?: string;
}

export function MascotImage({ level, className = 'w-24 h-24', alt }: MascotImageProps) {
  const [failed, setFailed] = useState(false);
  const stage = MASCOT_STAGES[Math.min(MASCOT_STAGES.length - 1, Math.max(0, level - 1))];

  if (failed) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] p-2 text-center`}
      >
        <Sparkles className="w-7 h-7 mb-1" />
        <span className="font-display text-xs leading-tight">{stage.name}</span>
      </div>
    );
  }

  return (
    <img
      src={stage.image}
      alt={alt || `레벨 ${stage.level} ${stage.name} 토끼와 고양이`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover rounded-2xl bg-[#FAF9F6]`}
    />
  );
}
