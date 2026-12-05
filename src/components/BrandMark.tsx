import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { colors, solanaGradient } from "./ui";

/** App mark: a Solana-gradient tile carrying the contactless symbol. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="brandmark" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={solanaGradient[0]} />
            <Stop offset="1" stopColor={solanaGradient[1]} />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={size} rx={size * 0.3} fill="url(#brandmark)" />
      </Svg>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", transform: [{ rotate: "90deg" }] }}>
        <Ionicons name="wifi" size={size * 0.62} color={colors.onAccent} />
      </View>
    </View>
  );
}
