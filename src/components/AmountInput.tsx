import { useRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { DISPLAY_CURRENCY } from "@/config";
import { colors, type } from "./ui";

/** Huge centred amount entry with a currency prefix. */
export function AmountInput({
  value,
  onChangeText,
  autoFocus,
}: {
  value: string;
  onChangeText: (v: string) => void;
  autoFocus?: boolean;
}) {
  const ref = useRef<TextInput>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ paddingVertical: 24, alignItems: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "center" }}>
        <Text style={[type.hero, { color: value ? colors.text : colors.faint, fontSize: 48 }]}>
          {DISPLAY_CURRENCY}
        </Text>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={(t) => onChangeText(t.replace(/[^0-9.,]/g, ""))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.faint}
          selectionColor={colors.accent}
          autoFocus={autoFocus}
          maxLength={10}
          style={[type.hero, { color: colors.text, minWidth: 60, padding: 0, textAlign: "left" }]}
        />
      </View>
      <Text style={{ color: colors.muted, fontSize: 15, marginTop: 4 }}>paid in USDC</Text>
    </Pressable>
  );
}
