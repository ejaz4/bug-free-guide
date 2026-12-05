// Every card's "poster": abstract art generated deterministically from its
// wallet address, so each card is recognisable and stays the same forever.
import { useMemo } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

const PALETTES: [string, string, string, string][] = [
  // glow, mid, deep, highlight
  ["#FF5E7E", "#FF9A5B", "#2A0D1C", "#FFD3B8"], // sunset
  ["#4DD4FF", "#2E5BFF", "#081338", "#BFF2FF"], // ocean
  ["#B27BFF", "#E86BFF", "#170B33", "#F1D6FF"], // violet
  ["#7EE2A8", "#1FA67A", "#04241D", "#D6FFE9"], // mint
  ["#FF7A45", "#C2185B", "#23060F", "#FFD0B0"], // ember
  ["#C9D2E3", "#5D6B8A", "#0E1320", "#FFFFFF"], // silver
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic PRNG seeded from the address. */
function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

export function paletteFor(seed: string) {
  return PALETTES[hash(seed) % PALETTES.length];
}

export function CardArt({ seed, style }: { seed: string; style?: StyleProp<ViewStyle> }) {
  const art = useMemo(() => {
    const r = rng(hash(seed));
    const [glow, mid, deep, hi] = paletteFor(seed);
    const sunX = 60 + r() * 200;
    const sunY = 40 + r() * 80;
    const sunR = 38 + r() * 46;
    const horizon = 120 + r() * 50;
    const tilt = -20 + r() * 40;
    const ridges = Array.from({ length: 3 }, (_, i) => {
      const y = horizon + i * 18;
      const a = y - 10 - r() * 26;
      const b = y - 4 - r() * 30;
      return `M0 ${y} C 80 ${a}, 160 ${b}, 240 ${y - r() * 14} S 340 ${y - 8}, 340 ${y} L340 220 L0 220 Z`;
    });
    const rings = Math.floor(r() * 3) + 1;
    return { glow, mid, deep, hi, sunX, sunY, sunR, horizon, tilt, ridges, rings };
  }, [seed]);

  const id = `a${hash(seed).toString(36)}`;
  return (
    <Svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" style={[{ width: "100%", height: "100%" }, style]}>
      <Defs>
        <LinearGradient id={`${id}sky`} x1="0" y1="0" x2="0.3" y2="1">
          <Stop offset="0" stopColor={art.deep} />
          <Stop offset="0.65" stopColor={art.mid} stopOpacity="0.55" />
          <Stop offset="1" stopColor={art.glow} stopOpacity="0.9" />
        </LinearGradient>
        <RadialGradient id={`${id}sun`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={art.hi} />
          <Stop offset="0.55" stopColor={art.glow} />
          <Stop offset="1" stopColor={art.glow} stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={`${id}land`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.deep} stopOpacity="0.55" />
          <Stop offset="1" stopColor={art.deep} />
        </LinearGradient>
      </Defs>
      <Rect width="320" height="200" fill={art.deep} />
      <Rect width="320" height="200" fill={`url(#${id}sky)`} />
      <Circle cx={art.sunX} cy={art.sunY} r={art.sunR * 1.9} fill={`url(#${id}sun)`} opacity={0.55} />
      <Circle cx={art.sunX} cy={art.sunY} r={art.sunR} fill={art.hi} opacity={0.9} />
      {Array.from({ length: art.rings }, (_, i) => (
        <Circle
          key={i}
          cx={art.sunX}
          cy={art.sunY}
          r={art.sunR + 14 + i * 12}
          stroke={art.hi}
          strokeOpacity={0.35 - i * 0.08}
          strokeWidth={1.5}
          fill="none"
        />
      ))}
      {art.ridges.map((d, i) => (
        <Path key={i} d={d} fill={`url(#${id}land)`} opacity={0.55 + i * 0.2} transform={`rotate(${art.tilt / 10} 160 ${art.horizon})`} />
      ))}
    </Svg>
  );
}
