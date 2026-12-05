import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { CardArt } from "./CardArt";
import { ContactlessMark } from "./ContactlessMark";
import { colors, fonts } from "./ui";
import { formatSol, formatUsd } from "@/lib/format";
import { totalUsd, usePrices } from "@/lib/store";
import type { Balances } from "@/lib/solana";

export const CARD_RADIUS = 18;
export const CARD_RATIO = 1.586; // ID-1 card

type FaceProps = {
  seed: string;
  name?: string;
  balance?: Balances | null;
  width: number;
  /** "full" shows name, balance and last four; "thumb" is the art alone. */
  variant?: "full" | "thumb";
  style?: StyleProp<ViewStyle>;
};

/** The one card face used everywhere: carousel, details, new card, Paid. */
export function CardFace({ seed, name, balance, width, variant = "full", style }: FaceProps) {
  const { solUsd } = usePrices();
  const height = Math.round(width / CARD_RATIO);
  const usd = totalUsd(balance, solUsd);
  const r = variant === "thumb" ? Math.max(6, width * 0.07) : CARD_RADIUS;
  const k = width / 340; // scale type with the card
  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: r,
          overflow: "hidden",
          backgroundColor: colors.card,
          elevation: variant === "thumb" ? 2 : 6,
          shadowColor: "#000",
          shadowOpacity: 0.35,
          shadowRadius: variant === "thumb" ? 4 : 12,
          shadowOffset: { width: 0, height: variant === "thumb" ? 2 : 6 },
        },
        style,
      ]}
    >
      <CardArt seed={seed} />
      {variant === "full" ? (
        <>
          <View style={{ position: "absolute", top: 18 * k, left: 20 * k, right: 18 * k, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: "#fff", fontFamily: fonts.semibold, fontSize: Math.max(12, 18 * k) }} numberOfLines={1}>
              {name}
            </Text>
            <ContactlessMark size={Math.max(14, 22 * k)} color="rgba(255,255,255,0.85)" />
          </View>
          <View style={{ position: "absolute", left: 20 * k, right: 20 * k, bottom: 16 * k, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
            <Text style={{ color: "#fff", fontFamily: fonts.bold, fontSize: Math.max(16, 30 * k), letterSpacing: -0.6 * k }}>
              {balance === undefined ? "" : usd !== null ? formatUsd(usd) : "$—"}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontFamily: fonts.medium, fontSize: Math.max(10, 13 * k), marginBottom: 5 * k }}>
              {balance ? `${formatSol(balance.sol)} SOL` : `•• ${seed.slice(-4)}`}
            </Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

type Props = {
  seed: string;
  name: string;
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

/** Carousel card: the centred one pays; neighbours sit slightly back. */
export function WallCard({ seed, name, index, width, snap, scrollX, balance, onPress, onLongPress }: Props) {
  const style = useAnimatedStyle(() => {
    const d = distance(scrollX.value, index, snap);
    return { transform: [{ scale: interpolate(d, [0, 1], [1, 0.94]) }], opacity: interpolate(d, [0, 1], [1, 0.55]) };
  });
  return (
    <Animated.View style={style}>
      <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={`${name} card`}>
        <CardFace seed={seed} name={name} balance={balance ?? null} width={width} />
      </Pressable>
    </Animated.View>
  );
}
