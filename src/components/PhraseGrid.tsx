import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { colors, fonts, radius } from "./ui";

/** Numbered recovery words in two columns, hidden until the person taps to reveal. */
export function PhraseGrid({ phrase, startHidden = true }: { phrase: string; startHidden?: boolean }) {
  const [hidden, setHidden] = useState(startHidden);
  const words = phrase.split(" ");
  const half = Math.ceil(words.length / 2);
  const col = (from: number, to: number) => (
    <View style={{ flex: 1, gap: 8 }}>
      {words.slice(from, to).map((w, i) => (
        <View key={from + i} style={{ flexDirection: "row", alignItems: "center", gap: 10, height: 44, paddingHorizontal: 14, borderRadius: radius.sm, backgroundColor: colors.raised }}>
          <Text style={{ color: colors.faint, fontFamily: fonts.medium, fontSize: 13, width: 18, textAlign: "right" }}>{from + i + 1}</Text>
          <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 16 }}>{hidden ? "••••••" : w}</Text>
        </View>
      ))}
    </View>
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {col(0, half)}
        {col(half, words.length)}
      </View>
      <Pressable
        onPress={() => setHidden((h) => !h)}
        accessibilityRole="button"
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44 }}
      >
        <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={18} color={colors.muted} />
        <Text style={{ color: colors.muted, fontFamily: fonts.medium, fontSize: 15 }}>{hidden ? "Tap to reveal" : "Hide words"}</Text>
      </Pressable>
    </View>
  );
}
