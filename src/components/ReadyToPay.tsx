// Under the card, like a wallet app: a small contactless mark and one quiet line.
// No button: the NFC reader is armed while Home is on screen.
import { useEffect } from "react";
import { Pressable, Text } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { ContactlessMark } from "./ContactlessMark";
import { colors, fonts } from "./ui";
import type { NfcState } from "@/lib/reader";

type Props = { nfc: NfcState | null; onPress: () => void; onEnableNfc: () => void };

export function ReadyToPay({ nfc, onPress, onEnableNfc }: Props) {
  const live = nfc === "ready";
  const breathe = useSharedValue(1);

  useEffect(() => {
    breathe.value = live
      ? withRepeat(withSequence(withTiming(0.4, { duration: 1200, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) })), -1)
      : withTiming(1);
  }, [live]);
  const markStyle = useAnimatedStyle(() => ({ opacity: breathe.value }));

  const label = live ? "Hold near reader to pay" : nfc === "disabled" ? "Turn on NFC to pay" : nfc === null ? " " : "Tap to pay with a QR code";

  return (
    <Pressable
      onPress={nfc === "disabled" ? onEnableNfc : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={12}
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 32, alignSelf: "center", paddingHorizontal: 10 }}
    >
      <Animated.View style={markStyle}>
        <ContactlessMark size={16} color={live ? colors.accent : colors.faint} />
      </Animated.View>
      <Text style={{ color: colors.muted, fontFamily: fonts.medium, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
