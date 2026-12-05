// Broadcasting indicator: staggered rings radiating from an NFC glyph.
// Adapted from zap-payments-cannes merchant checkout.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { colors } from "./ui";

function Ring({ progress, size, color }: { progress: SharedValue<number>; size: number; color: string }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + progress.value * 0.9 }],
    opacity: (1 - progress.value) * 0.45,
  }));
  return (
    <Animated.View
      style={[
        { position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color },
        style,
      ]}
    />
  );
}

export function NfcPulse({ active = true, tapped = false, size = 120 }: { active?: boolean; tapped?: boolean; size?: number }) {
  const r1 = useSharedValue(0);
  const r2 = useSharedValue(0);
  const r3 = useSharedValue(0);

  useEffect(() => {
    const rings = [r1, r2, r3];
    if (!active) {
      rings.forEach((r) => {
        cancelAnimation(r);
        r.value = withTiming(0, { duration: 200 });
      });
      return;
    }
    const duration = tapped ? 900 : 1800;
    rings.forEach((r, i) => {
      r.value = 0;
      r.value = withDelay(
        (i * duration) / 3,
        withRepeat(withTiming(1, { duration, easing: Easing.out(Easing.quad) }), -1, false),
      );
    });
  }, [active, tapped]);

  const color = colors.faint;
  return (
    <View style={{ width: size * 2, height: size * 2, alignItems: "center", justifyContent: "center" }}>
      <Ring progress={r1} size={size} color={color} />
      <Ring progress={r2} size={size} color={color} />
      <Ring progress={r3} size={size} color={color} />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: tapped ? colors.accent : colors.raised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View style={{ transform: [{ rotate: tapped ? "0deg" : "90deg" }] }}>
          <Ionicons name={tapped ? "checkmark" : "wifi"} size={size * 0.45} color={tapped ? colors.onAccent : colors.accent} />
        </View>
      </View>
    </View>
  );
}
