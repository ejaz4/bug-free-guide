import { useRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { DISPLAY_CURRENCY } from "@/config";
import type { Asset } from "@/lib/solana";
import { colors, fonts, radius, type } from "./ui";

/** Huge centred amount entry. USDC shows a currency prefix, SOL a suffix. */
export function AmountInput({
  value,
  onChangeText,
  asset = "USDC",
  autoFocus,
}: {
  value: string;
  onChangeText: (v: string) => void;
  asset?: Asset;
  autoFocus?: boolean;
}) {
  const ref = useRef<TextInput>(null);
  const dim = { color: value ? colors.text : colors.faint };
  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ paddingVertical: 20, alignItems: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "center" }}>
        {asset === "USDC" && <Text style={[type.hero, dim, { fontSize: 48, lineHeight: 80 }]}>{DISPLAY_CURRENCY}</Text>}
        <TextInput
          ref={ref}
          value={value}
          onChangeText={(t) => onChangeText(t.replace(/[^0-9.,]/g, ""))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.faint}
          selectionColor={colors.accent}
          autoFocus={autoFocus}
          maxLength={12}
          style={[type.hero, { color: colors.text, minWidth: 60, padding: 0, textAlign: "left", fontSize: 72, lineHeight: 80, letterSpacing: -2 }]}
        />
        {asset === "SOL" && <Text style={[type.hero, dim, { fontSize: 30, marginLeft: 8 }]}>SOL</Text>}
      </View>
      <Text style={{ color: colors.muted, fontSize: 15, marginTop: 4, fontFamily: fonts.semibold }}>paid in {asset}</Text>
    </Pressable>
  );
}

/** Two-way USDC / SOL switch. */
export function AssetToggle({ value, onChange }: { value: Asset; onChange: (a: Asset) => void }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignSelf: "center",
        backgroundColor: colors.card,
        borderRadius: radius.pill,
        padding: 4,
      }}
    >
      {(["USDC", "SOL"] as const).map((a) => {
        const on = a === value;
        return (
          <Pressable
            key={a}
            onPress={() => onChange(a)}
            style={{
              paddingHorizontal: 28,
              paddingVertical: 12,
              borderRadius: radius.pill,
              backgroundColor: on ? colors.accent : "transparent",
            }}
          >
            <Text style={{ color: on ? colors.onAccent : colors.muted, fontSize: 16, fontFamily: fonts.heavy }}>{a}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
