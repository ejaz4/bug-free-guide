import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { CardArt } from "./CardArt";
import { colors, fonts } from "./ui";
import { formatUsdc, shortAddress } from "@/lib/format";
import type { Balances } from "@/lib/solana";
import type { CardMeta } from "@/lib/store";

export const CARD_RADIUS = 18;
export const CARD_RATIO = 1.586; // ID-1 card

type Props = {
  card: CardMeta;
  index: number;
  width: number;
  snap: number;
  scrollX: SharedValue<number>;
  balance?: Balances;
  onPress: () => void;
  onLongPress?: () => void;
};

function distance(v: number, index: number, snap: number) {
  "worklet";
  return Math.min(1, Math.abs(v - index * snap) / snap);
}

/** A wallet card. The centred card is the one that pays; neighbours sit slightly back. */
export function WallCard({ card, index, width, snap, scrollX, balance, onPress, onLongPress }: Props) {
  const height = Math.round(width / CARD_RATIO);
  const style = useAnimatedStyle(() => {
    const d = distance(scrollX.value, index, snap);
    return { transform: [{ scale: interpolate(d, [0, 1], [1, 0.94]) }], opacity: interpolate(d, [0, 1], [1, 0.55]) };
  });

  return (
    <Animated.View style={[{ width, height }, style]}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityRole="button"
        accessibilityLabel={`${card.name} card`}
        style={{
          flex: 1,
          borderRadius: CARD_RADIUS,
          overflow: "hidden",
          backgroundColor: colors.card,
          elevation: 6,
          shadowColor: "#000",
          shadowOpacity: 0.35,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
        }}
      >
        <CardArt seed={card.address} />
        <View style={{ position: "absolute", top: 18, left: 20, right: 18, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: "#fff", fontFamily: fonts.semibold, fontSize: 18 }} numberOfLines={1}>
            {card.name}
          </Text>
          <View style={{ transform: [{ rotate: "90deg" }] }}>
            <Ionicons name="wifi" size={22} color="rgba(255,255,255,0.85)" />
          </View>
        </View>
        <View style={{ position: "absolute", left: 20, right: 20, bottom: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
          <Text style={{ color: "#fff", fontFamily: fonts.bold, fontSize: 30, letterSpacing: -0.6 }}>
            {balance ? `£${formatUsdc(balance.usdc)}` : "£—"}
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.8)", fontFamily: fonts.medium, fontSize: 13, marginBottom: 5 }}>
            •• {card.address.slice(-4)}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function NewCardTile({ width, onPress }: { width: number; onPress: () => void }) {
  const height = Math.round(width / CARD_RATIO);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Add a new card"
      android_ripple={{ color: "rgba(255,255,255,0.08)" }}
      style={{
        width,
        height,
        borderRadius: CARD_RADIUS,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.card,
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        overflow: "hidden",
      }}
    >
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.tonal, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="add" size={28} color={colors.onTonal} />
      </View>
      <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 17 }}>Add a card</Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14 }}>A new wallet, ready to pay</Text>
    </Pressable>
  );
}
