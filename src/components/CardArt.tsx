// Card face: a smooth two-tone gradient in the Solana family with one soft
// light bloom and a faint sheen, picked deterministically from the address.
import { useMemo } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

const PALETTES: [string, string][] = [
  ["#7B3FE4", "#14C98A"], // purple → green
  ["#5B2BD9", "#9945FF"], // indigo → purple
  ["#0F8F6A", "#14F195"], // deep green → green
  ["#2A3BD6", "#00B8E6"], // blue → cyan
  ["#A01FD6", "#E04FBF"], // magenta
  ["#2E2A3A", "#6B5A8E"], // graphite violet
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function paletteFor(seed: string) {
  return PALETTES[hash(seed) % PALETTES.length];
}

/** `grain` is accepted for API compatibility; the face is intentionally clean. */
export function CardArt({ seed, style }: { seed: string; style?: StyleProp<ViewStyle>; grain?: boolean }) {
  const { a, b, cx, cy, id } = useMemo(() => {
    const h = hash(seed);
    const [a, b] = PALETTES[h % PALETTES.length];
    return { a, b, cx: 230 + ((h >>> 4) % 80), cy: 20 + ((h >>> 12) % 60), id: `c${h.toString(36)}` };
  }, [seed]);

  return (
    <Svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" style={[{ width: "100%", height: "100%" }, style]}>
      <Defs>
        <LinearGradient id={`${id}base`} x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor={a} />
          <Stop offset="1" stopColor={b} />
        </LinearGradient>
        <RadialGradient id={`${id}bloom`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.32" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={`${id}sheen`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.10" />
          <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0" />
          <Stop offset="1" stopColor="#000000" stopOpacity="0.18" />
        </LinearGradient>
      </Defs>
      <Rect width="320" height="200" fill={`url(#${id}base)`} />
      <Circle cx={cx} cy={cy} r={170} fill={`url(#${id}bloom)`} />
      <Rect width="320" height="200" fill={`url(#${id}sheen)`} />
    </Svg>
  );
}
