// Solana Swipe mark ("the card that taps"), no tile. Same geometry as docs/brand/symbol.svg
// and the app's src/components/BrandMark.tsx.
import { useId } from "react";

export function BrandMark({ size = 28, className }) {
  const gradient = `ss-mark-${useId().replace(/:/g, "")}`;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Solana Swipe">
      <defs>
        <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#7B3FE4" />
          <stop offset="1" stopColor="#14C98A" />
        </linearGradient>
      </defs>
      <g transform="rotate(-14 40 52)">
        <rect x="12" y="34" width="52" height="33" rx="6" fill={`url(#${gradient})`} />
        <rect x="18" y="55.5" width="16" height="5" rx="2.5" fill="#fff" fillOpacity=".85" />
      </g>
      <g transform="translate(56 30) scale(1.9)" fill="none" stroke="#14F195" strokeWidth="2.8" strokeLinecap="round">
        <path d="M7.2 8.6c1.1 2.1 1.1 4.7 0 6.8" />
        <path d="M11 6.2c1.9 3.6 1.9 8 0 11.6" strokeOpacity=".8" />
        <path d="M14.8 3.8c2.7 5.1 2.7 11.3 0 16.4" strokeOpacity=".6" />
      </g>
    </svg>
  );
}
