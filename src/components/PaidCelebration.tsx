// The demo shot: full-screen accent flood, a check that springs in and draws
// itself, ripples, amount rising in, and a success + heavy haptic.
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
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { colors } from "./ui";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK_LENGTH = 90;
const CIRCLE = 168;

type Props = {
  title?: string;
  amount: string;
  subtitle?: string;
  /** Rendered under the subtitle (e.g. explorer link). */
  children?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
};

export function PaidCelebration({ title = "Paid", amount, subtitle, children, actionLabel, onAction }: Props) {
  const insets = useSafeAreaInsets();
  const flood = useSharedValue(0);
  const circle = useSharedValue(0);
  const draw = useSharedValue(0);
  const text = useSharedValue(0);
  const ripple = useSharedValue(0);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const heavy = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 520);

    flood.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
    circle.value = withDelay(80, withSpring(1, { damping: 11, stiffness: 160, mass: 0.8 }));
    draw.value = withDelay(260, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
    text.value = withDelay(420, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
    ripple.value = withDelay(
      300,
      withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 })), 3),
    );
    return () => clearTimeout(heavy);
  }, []);

  const floodStyle = useAnimatedStyle(() => ({ opacity: flood.value }));
  const circleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.3 + circle.value * 0.7 }],
    opacity: Math.min(1, circle.value * 2),
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + ripple.value * 1.4 }],
    opacity: (1 - ripple.value) * 0.35,
  }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: text.value,
    transform: [{ translateY: (1 - text.value) * 24 }],
  }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LENGTH * (1 - draw.value) }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, floodStyle]}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <StatusBar style="dark" />
      <View style={styles.center}>
        <View style={styles.circleWrap}>
          <Animated.View style={[styles.ripple, rippleStyle]} />
          <Animated.View style={[styles.circle, circleStyle]}>
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <AnimatedPath
              d="M22 50 L40 68 L76 30"
              stroke={colors.accent}
              strokeWidth={10}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={CHECK_LENGTH}
              animatedProps={checkProps}
            />
          </Svg>
          </Animated.View>
        </View>
        <Animated.View style={[{ alignItems: "center", gap: 8, marginTop: 40 }, textStyle]}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.amount} adjustsFontSizeToFit numberOfLines={1}>
            {amount}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {children}
        </Animated.View>
      </View>
      {actionLabel && onAction ? (
        <Animated.View style={[{ paddingHorizontal: 20, paddingBottom: insets.bottom + 20 }, textStyle]}>
          <Pressable
            onPress={onAction}
            style={({ pressed }) => [styles.action, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
          >
            <Text style={styles.actionText}>{actionLabel}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.accent, zIndex: 100, elevation: 100 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  circleWrap: { width: CIRCLE, height: CIRCLE, alignItems: "center", justifyContent: "center" },
  ripple: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: CIRCLE / 2,
    borderWidth: 3,
    borderColor: colors.onAccent,
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    backgroundColor: colors.onAccent,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: colors.onAccent, fontSize: 34, fontWeight: "800", letterSpacing: -0.5 },
  amount: {
    color: colors.onAccent,
    fontSize: 72,
    fontWeight: "800",
    letterSpacing: -2,
    fontVariant: ["tabular-nums"],
  },
  subtitle: { color: colors.onAccent, opacity: 0.7, fontSize: 17, textAlign: "center" },
  action: {
    minHeight: 64,
    borderRadius: 16,
    backgroundColor: colors.onAccent,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { color: colors.accent, fontSize: 18, fontWeight: "700" },
});
