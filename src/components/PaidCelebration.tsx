// The demo shot: the paying card's art expands to fill the screen, an amber
// check springs in and draws itself, PAID lands in display caps, haptics fire.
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
import { CardArt } from "./CardArt";
import { colors, fonts } from "./ui";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK_LENGTH = 90;
const CIRCLE = 150;
const easeOut = Easing.out(Easing.exp);

type Props = {
  title?: string;
  amount: string;
  subtitle?: string;
  /** Address (or any string) whose card art floods the screen. */
  artSeed?: string;
  children?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
};

export function PaidCelebration({ title = "Paid", amount, subtitle, artSeed, children, actionLabel, onAction }: Props) {
  const insets = useSafeAreaInsets();
  const flood = useSharedValue(0);
  const circle = useSharedValue(0);
  const draw = useSharedValue(0);
  const text = useSharedValue(0);
  const ripple = useSharedValue(0);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const heavy = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 560);
    flood.value = withTiming(1, { duration: 520, easing: easeOut });
    circle.value = withDelay(160, withSpring(1, { damping: 14, stiffness: 170, mass: 0.8 }));
    draw.value = withDelay(320, withTiming(1, { duration: 420, easing: easeOut }));
    text.value = withDelay(440, withTiming(1, { duration: 480, easing: easeOut }));
    ripple.value = withDelay(
      360,
      withRepeat(withSequence(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 })), 3),
    );
    return () => clearTimeout(heavy);
  }, []);

  const artStyle = useAnimatedStyle(() => ({ opacity: flood.value, transform: [{ scale: 1.25 - flood.value * 0.25 }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: flood.value }));
  const circleStyle = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + circle.value * 0.6 }], opacity: Math.min(1, circle.value * 2) }));
  const rippleStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + ripple.value * 1.3 }], opacity: (1 - ripple.value) * 0.5 }));
  const textStyle = useAnimatedStyle(() => ({ opacity: text.value, transform: [{ translateY: (1 - text.value) * 28 }] }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LENGTH * (1 - draw.value) }));

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, artStyle]}>
        {artSeed ? <CardArt seed={artSeed} /> : <View style={{ flex: 1, backgroundColor: colors.raised }} />}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(11,14,19,0.62)" }, scrimStyle]} />

      <View style={styles.center}>
        <View style={styles.circleWrap}>
          <Animated.View style={[styles.ripple, rippleStyle]} />
          <Animated.View style={[styles.circle, circleStyle]}>
            <Svg width={88} height={88} viewBox="0 0 96 96">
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
        <Animated.View style={[{ alignItems: "center", marginTop: 28 }, textStyle]}>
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
          <Pressable onPress={onAction} accessibilityRole="button" style={({ pressed }) => [styles.action, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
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
  ripple: { ...StyleSheet.absoluteFillObject, borderRadius: CIRCLE / 2, borderWidth: 3, borderColor: colors.accent },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    backgroundColor: "rgba(11,14,19,0.78)",
    borderWidth: 3,
    borderColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: "#fff", fontFamily: fonts.display, fontSize: 96, lineHeight: 96, letterSpacing: 3 },
  amount: { color: "#fff", fontFamily: fonts.display, fontSize: 64, lineHeight: 68, letterSpacing: 1 },
  subtitle: { color: "#fff", opacity: 0.85, fontFamily: fonts.semibold, fontSize: 17, textAlign: "center", marginTop: 4 },
  action: { minHeight: 64, borderRadius: 14, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  actionText: { color: colors.onAccent, fontSize: 18, fontFamily: fonts.heavy },
});
