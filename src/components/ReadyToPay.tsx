// Under the card, wallet-style: a contactless mark and "Hold near reader to pay".
// No button: the NFC reader is armed while Home is on screen.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { colors, fonts } from "./ui";
import type { NfcState } from "@/lib/reader";

type Props = {
  cardName?: string;
  isDefault?: boolean;
  nfc: NfcState | null;
  onPress: () => void;
  onEnableNfc: () => void;
};

export function ReadyToPay({ cardName, isDefault, nfc, onPress, onEnableNfc }: Props) {
  const live = nfc === "ready";
  const breathe = useSharedValue(1);

  useEffect(() => {
    breathe.value = live
      ? withRepeat(withSequence(withTiming(0.45, { duration: 1100, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) })), -1)
      : withTiming(1);
  }, [live]);
  const iconStyle = useAnimatedStyle(() => ({ opacity: breathe.value }));

  const title = live ? "Hold near reader to pay" : nfc === "disabled" ? "Turn on NFC to pay" : nfc === null ? "Getting ready…" : "Tap to pay isn't available";
  const sub = live
    ? `${cardName ?? "Your card"}${isDefault ? " · Default card" : ""}`
    : nfc === "disabled"
      ? "Tap to open NFC settings"
      : nfc === null
        ? ""
        : "Tap to scan a QR code instead";

  return (
    <Pressable
      onPress={nfc === "disabled" ? onEnableNfc : onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      style={{ alignItems: "center", paddingVertical: 8, gap: 6 }}
    >
      <Animated.View style={[{ transform: [{ rotate: "90deg" }], marginBottom: 2 }, iconStyle]}>
        <Ionicons name="wifi" size={34} color={live ? colors.accent : colors.faint} />
      </Animated.View>
      <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 18 }}>{title}</Text>
      {sub ? <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14 }}>{sub}</Text> : <View style={{ height: 18 }} />}
    </Pressable>
  );
}
