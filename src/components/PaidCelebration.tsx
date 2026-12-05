// Paid, wallet-style: a green check springs in and draws itself, the amount
// rises in, and the card that paid slides up underneath. Success + heavy haptic.
//
// Express pay shows this screen straight away: `status="pending"` while the payment
// is in flight (circle with a spinner and a pulse), then "paid" (circle turns green,
// check draws) or "failed" (circle turns red, a cross draws, the error sits below).
// The same instance moves between states, so nothing restarts.
import * as Haptics from "expo-haptics";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { CardFace } from "./WallCard";
import { colors, fonts } from "./ui";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK_LENGTH = 90;
const CROSS_LENGTH = 46; // each of the two strokes
const CIRCLE = 112;
const easeOut = Easing.out(Easing.exp);
/** The check / cross waits this long after mount so the circle has sprung in first. */
const DRAW_AFTER_MOUNT_MS = 180;

export type CelebrationStatus = "pending" | "paid" | "failed";

type Props = {
  title?: string;
  amount: string;
  subtitle?: string;
  /** Address of the card that paid / got paid; shown as a mini card. */
  artSeed?: string;
  /** Name shown on the mini card. */
  cardName?: string;
  /** Defaults to "paid". */
  status?: CelebrationStatus;
  children?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  /** A quieter text button under the main action (e.g. Cancel after a failure). */
  secondaryLabel?: string;
  onSecondary?: () => void;
};

export function PaidCelebration({
  title = "Paid",
  amount,
  subtitle,
  artSeed,
  cardName,
  status = "paid",
  children,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: Props) {
  const insets = useSafeAreaInsets();
  const mountedAt = useRef(Date.now());
  const circle = useSharedValue(0);
  const fill = useSharedValue(0); // 0: neutral (pending), 1: green or red
  const bad = useSharedValue(0); // 1 when failed: fill goes red, not green
  const draw = useSharedValue(0);
  const ring = useSharedValue(0);
  const text = useSharedValue(0);
  const card = useSharedValue(0);

  // Entrance: same for every state.
  useEffect(() => {
    circle.value = withSpring(1, { damping: 13, stiffness: 180, mass: 0.7 });
    text.value = withDelay(320, withTiming(1, { duration: 420, easing: easeOut }));
    card.value = withDelay(480, withTiming(1, { duration: 520, easing: easeOut }));
  }, []);

  // Outcome.
  useEffect(() => {
    cancelAnimation(ring);
    if (status === "pending") {
      fill.value = 0;
      draw.value = 0;
      ring.value = 0;
      ring.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1, false);
      return;
    }
    const delay = Math.max(0, DRAW_AFTER_MOUNT_MS - (Date.now() - mountedAt.current));
    bad.value = status === "failed" ? 1 : 0;
    fill.value = withTiming(1, { duration: 220 });
    draw.value = 0;
    draw.value = withDelay(delay, withTiming(1, { duration: 380, easing: easeOut }));
    if (status === "paid") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const heavy = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), delay + 300);
      ring.value = 0;
      ring.value = withDelay(delay + 40, withSequence(withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 0 })));
      return () => clearTimeout(heavy);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    ring.value = 1; // no pulse for a failure
  }, [status]);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.5 + circle.value * 0.5 }],
    opacity: Math.min(1, circle.value * 2),
    backgroundColor: interpolateColor(fill.value, [0, 1], [colors.raised, bad.value ? colors.danger : colors.accent]),
  }));
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + ring.value * 0.8 }], opacity: (1 - ring.value) * 0.5 }));
  const textStyle = useAnimatedStyle(() => ({ opacity: text.value, transform: [{ translateY: (1 - text.value) * 16 }] }));
  const cardStyle = useAnimatedStyle(() => ({ opacity: card.value, transform: [{ translateY: (1 - card.value) * 40 }] }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LENGTH * (1 - draw.value) }));
  // The cross draws its two strokes one after the other.
  const crossAProps = useAnimatedProps(() => ({ strokeDashoffset: CROSS_LENGTH * (1 - Math.min(1, draw.value * 2)) }));
  const crossBProps = useAnimatedProps(() => ({ strokeDashoffset: CROSS_LENGTH * (1 - Math.max(0, draw.value * 2 - 1)) }));

  const stroke = { stroke: colors.onAccent, strokeWidth: 11, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <StatusBar style="light" />

      <View style={styles.center}>
        <View style={styles.circleWrap}>
          <Animated.View style={[styles.ring, ringStyle]} />
          <Animated.View style={[styles.circle, circleStyle]}>
            {status === "pending" ? (
              <ActivityIndicator size="large" color={colors.accent} accessibilityLabel="Paying" />
            ) : (
              <Svg width={64} height={64} viewBox="0 0 96 96">
                {status === "paid" ? (
                  <AnimatedPath d="M24 50 L41 66 L74 32" {...stroke} strokeDasharray={CHECK_LENGTH} animatedProps={checkProps} />
                ) : (
                  <>
                    <AnimatedPath d="M32 32 L64 64" {...stroke} strokeDasharray={CROSS_LENGTH} animatedProps={crossAProps} />
                    <AnimatedPath d="M64 32 L32 64" {...stroke} strokeDasharray={CROSS_LENGTH} animatedProps={crossBProps} />
                  </>
                )}
              </Svg>
            )}
          </Animated.View>
        </View>

        <Animated.View style={[{ alignItems: "center", marginTop: 28, gap: 4 }, textStyle]}>
          <Text style={styles.title} accessibilityLiveRegion="polite">
            {title}
          </Text>
          <Text style={styles.amount} adjustsFontSizeToFit numberOfLines={1}>
            {amount}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {children}
        </Animated.View>

        {artSeed ? (
          <Animated.View style={[{ marginTop: 36 }, cardStyle]}>
            <CardFace seed={artSeed} name={cardName} width={240} />
          </Animated.View>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <Animated.View style={[{ paddingHorizontal: 20, paddingBottom: insets.bottom + 20, gap: 4 }, textStyle]}>
          <Pressable onPress={onAction} accessibilityRole="button" android_ripple={{ color: "rgba(0,0,0,0.12)" }} style={styles.action}>
            <Text style={styles.actionText}>{actionLabel}</Text>
          </Pressable>
          {secondaryLabel && onSecondary ? (
            <Pressable onPress={onSecondary} accessibilityRole="button" hitSlop={8} style={styles.secondary}>
              <Text style={styles.secondaryText}>{secondaryLabel}</Text>
            </Pressable>
          ) : null}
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
  action: { minHeight: 56, borderRadius: 999, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  actionText: { color: colors.onAccent, fontSize: 16, fontFamily: fonts.semibold },
  secondary: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.muted, fontSize: 16, fontFamily: fonts.bold },
});
