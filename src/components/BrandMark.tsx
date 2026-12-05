import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { colors } from "./ui";

/** App mark ("the card that taps"): a tilted card face sending green contactless waves from its edge, on a Night Ink tile. Same geometry as docs/brand/mark.svg. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="brandmark-card" x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor="#7B3FE4" />
          <Stop offset="1" stopColor="#14C98A" />
        </LinearGradient>
      </Defs>
      <Rect width={100} height={100} rx={30} fill={colors.bg} />
      <G transform="rotate(-14 40 52)">
        <Rect x={12} y={34} width={52} height={33} rx={6} fill="url(#brandmark-card)" />
        <Rect x={18} y={55.5} width={16} height={5} rx={2.5} fill="#FFFFFF" fillOpacity={0.85} />
      </G>
      <G transform="translate(56 30) scale(1.9)" fill="none" stroke={colors.accent} strokeWidth={2.8} strokeLinecap="round">
        <Path d="M7.2 8.6c1.1 2.1 1.1 4.7 0 6.8" />
        <Path d="M11 6.2c1.9 3.6 1.9 8 0 11.6" strokeOpacity={0.8} />
        <Path d="M14.8 3.8c2.7 5.1 2.7 11.3 0 16.4" strokeOpacity={0.6} />
      </G>
    </Svg>
  );
}
