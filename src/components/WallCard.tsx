import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { CardArt } from "./CardArt";
import { colors, fonts, radius } from "./ui";
import { formatSol, formatUsdc, shortAddress } from "@/lib/format";
import type { Balances } from "@/lib/solana";
import type { CardMeta } from "@/lib/store";

type Props = {
  card: CardMeta;
  index: number;
  width: number;
  snap: number;
  scrollX: SharedValue<number>;
  balance?: Balances;
  isDefault: boolean;
  onPress: () => void;
  onLongPress?: () => void;
};

/** Distance of a tile from the focus position, 0 (focused) … 1 (a full step away). */
function focusDistance(v: number, index: number, snap: number) {
  "worklet";
  return Math.min(1, Math.abs(v - index * snap) / snap);
}

export function WallCard({ card, index, width, snap, scrollX, balance, isDefault, onPress, onLongPress }: Props) {
  const height = Math.round(width * 0.625);
  const focus = (v: number) => {
    "worklet";
    return focusDistance(v, index, snap);
  };

  const lift = useAnimatedStyle(() => {
    const d = focus(scrollX.value);
    return {
      transform: [{ scale: interpolate(d, [0, 1], [1, 0.88]) }],
      opacity: interpolate(d, [0, 1], [1, 0.45]),
    };
  });
  const ring = useAnimatedStyle(() => ({ opacity: interpolate(focus(scrollX.value), [0, 0.6], [1, 0], "clamp") }));
  const meta = useAnimatedStyle(() => {
    const d = focus(scrollX.value);
    return { opacity: interpolate(d, [0, 0.5], [1, 0], "clamp"), transform: [{ translateY: interpolate(d, [0, 1], [0, 10]) }] };
  });

  return (
    <Animated.View style={[{ width, height }, lift]}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityRole="button"
        accessibilityLabel={`${card.name} card${isDefault ? ", default" : ""}`}
        style={{ flex: 1, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.card }}
      >
        <CardArt seed={card.address} />
        <Svg style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.7 }} width="100%" height="100%">
          <Defs>
            <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.bg} stopOpacity="0" />
              <Stop offset="1" stopColor={colors.bg} stopOpacity="0.88" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#scrim)" />
        </Svg>
        <View style={{ position: "absolute", top: 14, left: 16, right: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: "#fff", fontFamily: fonts.heavy, fontSize: 18, textShadowColor: "rgba(0,0,0,.4)", textShadowRadius: 6 }} numberOfLines={1}>
            {card.name}
          </Text>
          {isDefault ? (
            <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: "rgba(11,14,19,.55)", borderWidth: 1.5, borderColor: colors.accent }}>
              <Text style={{ color: colors.accent, fontFamily: fonts.heavy, fontSize: 10, letterSpacing: 0.8 }}>DEFAULT</Text>
            </View>
          ) : null}
        </View>
        <Animated.View style={[{ position: "absolute", left: 16, right: 16, bottom: 12 }, meta]}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
            <Text style={{ color: "#fff", fontFamily: fonts.display, fontSize: 52, lineHeight: 54, letterSpacing: 0.5 }}>
              {balance ? `£${formatUsdc(balance.usdc)}` : "£—"}
            </Text>
            <Text style={{ color: colors.muted, fontFamily: fonts.bold, fontSize: 13 }}>USDC</Text>
          </View>
          <Text style={{ color: colors.muted, fontFamily: fonts.semibold, fontSize: 13 }}>
            {balance ? `${formatSol(balance.sol)} SOL` : "…"} · {shortAddress(card.address)}
          </Text>
        </Animated.View>
      </Pressable>
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", top: -5, left: -5, right: -5, bottom: -5, borderRadius: radius.lg + 5, borderWidth: 3, borderColor: colors.accent }, ring]}
      />
    </Animated.View>
  );
}

export function NewCardTile({ width, onPress }: { width: number; onPress: () => void }) {
  const height = Math.round(width * 0.625);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Add a new card"
      style={({ pressed }) => ({
        width,
        height,
        borderRadius: radius.lg,
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: colors.line,
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        opacity: pressed ? 0.7 : 1,
        transform: [{ scale: 0.88 }],
      })}
    >
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="add" size={30} color={colors.accent} />
      </View>
      <Text style={{ color: colors.text, fontFamily: fonts.display, fontSize: 26, letterSpacing: 1.2 }}>New card</Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.semibold, fontSize: 13 }}>A fresh wallet, ready to pay</Text>
    </Pressable>
  );
}
