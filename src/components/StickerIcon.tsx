import { StickerKey } from '../types';
import { STICKER_SPECS } from '../constants';

interface StickerIconProps {
  sticker: StickerKey;
  size?: number;
  className?: string;
  withPaperBadge?: boolean;
}

export function StickerIcon({
  sticker,
  size = 24,
  className = '',
  withPaperBadge = false,
}: StickerIconProps) {
  const spec = STICKER_SPECS[sticker] || STICKER_SPECS.star;

  const glyph = (() => {
    switch (sticker) {
      case 'star':
        return (
          <path
            d="M12 2.4l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.2l-5.8 3 1.1-6.4-4.7-4.6 6.5-.9L12 2.4z"
            fill="#FACC15"
            stroke="#92400E"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        );
      case 'crown':
        return (
          <g stroke="#78350F" strokeWidth="1.6" strokeLinejoin="round">
            <path d="M3 18h18l-1.5-10-4.5 4.2L12 5l-3 7.2L4.5 8 3 18z" fill="#FBBF24" />
            <circle cx="12" cy="14" r="1.4" fill="#EF4444" stroke="none" />
          </g>
        );
      case 'carrot':
        return (
          <g stroke="#7C2D12" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15.5 8.5c2 2 1 6-3 10-2.5 2.5-6.5 3.5-7.5 2.5s0-5 2.5-7.5c4-4 6-7 8-5z" fill="#FB923C" />
            <path d="M15 8c0-2.5 1.5-4.5 4-4.5-0.5 2.2-1.8 3.8-4 4.5z" fill="#34D399" stroke="#065F46" />
            <path d="M16 9c2.5 0 4.5-1.5 4.5-4-2.2 0.5-3.8 1.8-4.5 4z" fill="#10B981" stroke="#065F46" />
          </g>
        );
      case 'rainbow':
        return (
          <g fill="none" strokeLinecap="round">
            <path d="M3.5 17a8.5 8.5 0 0 1 17 0" stroke="#EF4444" strokeWidth="2.4" />
            <path d="M6.2 17a5.8 5.8 0 0 1 11.6 0" stroke="#F59E0B" strokeWidth="2.4" />
            <path d="M8.9 17a3.1 3.1 0 0 1 6.2 0" stroke="#0EA5E9" strokeWidth="2.4" />
          </g>
        );
      case 'heart':
        return (
          <path
            d="M12 20.4s-7.4-4.7-8.8-9.2C2 7.5 4.6 4.5 7.8 4.5c1.9 0 3.4 1 4.2 2.4.8-1.4 2.3-2.4 4.2-2.4 3.2 0 5.8 3 4.6 6.7-1.4 4.5-8.8 9.2-8.8 9.2z"
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        );
      case 'rocket':
        return (
          <g stroke="#3B0764" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M12 3c3.5 2.4 5 6 5 10.5l-5 2-5-2C7 9 8.5 5.4 12 3z" fill="#A78BFA" />
            <circle cx="12" cy="10" r="2.2" fill="#FEF08A" />
            <path d="M7 13l-2.5 3.5L8 16.5M17 13l2.5 3.5-3.5 0" fill="#F43F5E" />
            <path d="M10 17.5L12 21l2-3.5" fill="#F97316" />
          </g>
        );
      case 'clover':
        return (
          <g fill="#34D399" stroke="#065F46" strokeWidth="1.5">
            <circle cx="9.2" cy="8.8" r="3.4" />
            <circle cx="14.8" cy="8.8" r="3.4" />
            <circle cx="9.2" cy="14.2" r="3.4" />
            <circle cx="14.8" cy="14.2" r="3.4" />
            <path d="M12 15v6" stroke="#065F46" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      case 'music':
        return (
          <g stroke="#1E3A8A" strokeWidth="1.6" strokeLinejoin="round">
            <path d="M9 17V6.5l10-2V15" fill="none" strokeLinecap="round" />
            <ellipse cx="6.8" cy="17.5" rx="2.6" ry="2" fill="#60A5FA" />
            <ellipse cx="16.8" cy="15.5" rx="2.6" ry="2" fill="#F472B6" />
          </g>
        );
    }
  })();

  if (withPaperBadge) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full border-2 border-white shadow-sm ${className}`}
        style={{
          width: size + 10,
          height: size + 10,
          backgroundColor: spec.bg,
        }}
        title={spec.label}
      >
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          {glyph}
        </svg>
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-label={spec.label}
    >
      {glyph}
    </svg>
  );
}
