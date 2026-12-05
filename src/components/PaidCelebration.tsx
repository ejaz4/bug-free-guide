// Paid, wallet-style: a green check springs in and draws itself, the amount
// rises in, and the card that paid slides up underneath. Success + heavy haptic.
import * as Haptics from "expo-haptics";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { CardArt } from "./CardArt";
import { colors, fonts } from "./ui";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK_LENGTH = 90;
const CIRCLE = 112;
const easeOut = Easing.out(Easing.exp);

type Props = {
  title?: string;
  amount: string;
  subtitle?: string;
  /** Address of the card that paid / got paid; shown as a mini card. */
  artSeed?: string;
  /** Name shown on the mini card. */
  cardName?: string;
  children?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
};

export function PaidCelebration({ title = "Paid", amount, subtitle, artSeed, cardName, children, actionLabel, onAction }: Props) {
  const insets = useSafeAreaInsets();
  const circle = useSharedValue(0);
  const draw = useSharedValue(0);
  const ring = useSharedValue(0);
  const text = useSharedValue(0);
  const card = useSharedValue(0);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const heavy = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 480);
    circle.value = withSpring(1, { damping: 13, stiffness: 180, mass: 0.7 });
    draw.value = withDelay(180, withTiming(1, { duration: 380, easing: easeOut }));
    ring.value = withDelay(220, withSequence(withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 0 })));
    text.value = withDelay(320, withTiming(1, { duration: 420, easing: easeOut }));
    card.value = withDelay(480, withTiming(1, { duration: 520, easing: easeOut }));
    return () => clearTimeout(heavy);
  }, []);

  const circleStyle = useAnimatedStyle(() => ({ transform: [{ scale: 0.5 + circle.value * 0.5 }], opacity: Math.min(1, circle.value * 2) }));
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + ring.value * 0.8 }], opacity: (1 - ring.value) * 0.5 }));
  const textStyle = useAnimatedStyle(() => ({ opacity: text.value, transform: [{ translateY: (1 - text.value) * 16 }] }));
  const cardStyle = useAnimatedStyle(() => ({ opacity: card.value, transform: [{ translateY: (1 - card.value) * 40 }] }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LENGTH * (1 - draw.value) }));

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <StatusBar style="light" />

      <View style={styles.center}>
        <View style={styles.circleWrap}>
          <Animated.View style={[styles.ring, ringStyle]} />
          <Animated.View style={[styles.circle, circleStyle]}>
            <Svg width={64} height={64} viewBox="0 0 96 96">
              <AnimatedPath
                d="M24 50 L41 66 L74 32"
                stroke={colors.onAccent}
                strokeWidth={11}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                strokeDasharray={CHECK_LENGTH}
                animatedProps={checkProps}
              />
            </Svg>
          </Animated.View>
        </View>

        <Animated.View style={[{ alignItems: "center", marginTop: 28, gap: 4 }, textStyle]}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.amount} adjustsFontSizeToFit numberOfLines={1}>
            {amount}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {children}
        </Animated.View>

        {artSeed ? (
          <Animated.View style={[styles.mini, cardStyle]}>
            <CardArt seed={artSeed} />
            {cardName ? <Text style={styles.miniName}>{cardName}</Text> : null}
          </Animated.View>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <Animated.View style={[{ paddingHorizontal: 20, paddingBottom: insets.bottom + 20 }, textStyle]}>
          <Pressable onPress={onAction} accessibilityRole="button" android_ripple={{ color: "rgba(0,0,0,0.12)" }} style={styles.action}>
            <Text style={styles.actionText}>{actionLabel}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.bg, zIndex: 100, elevation: 100 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  circleWrap: { width: CIRCLE, height: CIRCLE, alignItems: "center", justifyContent: "center" },
  ring: { ...StyleSheet.absoluteFillObject, borderRadius: CIRCLE / 2, backgroundColor: colors.accent },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: 24 },
  amount: { color: colors.text, fontFamily: fonts.bold, fontSize: 52, lineHeight: 60, letterSpacing: -1.2 },
  subtitle: { color: colors.muted, fontFamily: fonts.body, fontSize: 16, textAlign: "center" },
  mini: { marginTop: 36, width: 168, aspectRatio: 1.586, borderRadius: 12, overflow: "hidden", backgroundColor: colors.card },
  miniName: { position: "absolute", top: 10, left: 12, color: "#fff", fontFamily: fonts.semibold, fontSize: 13 },
  action: { minHeight: 56, borderRadius: 999, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  actionText: { color: colors.onAccent, fontSize: 16, fontFamily: fonts.semibold },
});
