import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors, fonts } from "./ui";

const KNOB = 64;
const PAD = 6;

type Props = {
  label: string;
  onComplete: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** Change to snap the knob back to the start (e.g. after an error). */
  resetKey?: unknown;
};

export function SwipeToPay({ label, onComplete, loading, disabled, resetKey }: Props) {
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const max = Math.max(0, width - KNOB - PAD * 2);

  useEffect(() => {
    x.value = withSpring(0, { damping: 18 });
  }, [resetKey]);

  const complete = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    onComplete();
  };

  const pan = Gesture.Pan()
    .enabled(!disabled && !loading && max > 0)
    .activeOffsetX([-5, 5])
    .onUpdate((e) => {
      x.value = Math.min(max, Math.max(0, e.translationX));
    })
    .onEnd(() => {
      if (x.value > max * 0.85) {
        x.value = withTiming(max, { duration: 120 });
        runOnJS(complete)();
      } else {
        x.value = withSpring(0, { damping: 18 });
      }
    });

  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: max ? interpolate(x.value, [0, max * 0.6], [1, 0], "clamp") : 1,
  }));
  const fillStyle = useAnimatedStyle(() => ({ width: x.value + KNOB + PAD }));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        height: KNOB + PAD * 2,
        borderRadius: (KNOB + PAD * 2) / 2,
        backgroundColor: colors.raised,
        justifyContent: "center",
        opacity: disabled ? 0.4 : 1,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={[
          { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: colors.accentDim, borderRadius: 999 },
          fillStyle,
        ]}
      />
      <Animated.Text
        style={[
          { position: "absolute", alignSelf: "center", color: colors.text, fontSize: 17, fontFamily: fonts.heavy, paddingLeft: KNOB / 2 },
          labelStyle,
        ]}
      >
        {label}
      </Animated.Text>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            {
              width: KNOB,
              height: KNOB,
              marginLeft: PAD,
              borderRadius: KNOB / 2,
              backgroundColor: colors.accent,
              alignItems: "center",
              justifyContent: "center",
            },
            knobStyle,
          ]}
        >
          {loading ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Ionicons name="arrow-forward" size={28} color={colors.onAccent} />
          )}
        </Animated.View>
      </GestureDetector>
      {loading ? (
        <Text style={{ position: "absolute", alignSelf: "center", color: colors.text, fontFamily: fonts.heavy, fontSize: 17 }}>
          Paying…
        </Text>
      ) : null}
    </View>
  );
}
