// The contactless symbol: three widening arcs, drawn (Ionicons has no true glyph).
import Svg, { Path } from "react-native-svg";

export function ContactlessMark({ size = 24, color = "#fff", strokeWidth }: { size?: number; color?: string; strokeWidth?: number }) {
  // stroke is in viewBox units (24), so it scales with the icon
  const sw = strokeWidth ?? (size < 20 ? 2.2 : 2);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M7.2 8.6c1.1 2.1 1.1 4.7 0 6.8" stroke={color} strokeWidth={sw} strokeLinecap="round" />
      <Path d="M11 6.2c1.9 3.6 1.9 8 0 11.6" stroke={color} strokeWidth={sw} strokeLinecap="round" />
      <Path d="M14.8 3.8c2.7 5.1 2.7 11.3 0 16.4" stroke={color} strokeWidth={sw} strokeLinecap="round" />
    </Svg>
  );
}
