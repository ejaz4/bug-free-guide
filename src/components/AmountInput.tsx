import { useRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { colors, fonts, radius } from "./ui";

/** Big centred amount entry: optional prefix ("$") or suffix ("SOL") and a caption line. */
export function AmountInput({
  value,
  onChangeText,
  prefix,
  suffix,
  caption,
  autoFocus,
}: {
  value: string;
  onChangeText: (v: string) => void;
  prefix?: string;
  suffix?: string;
  caption?: string;
  autoFocus?: boolean;
}) {
  const ref = useRef<TextInput>(null);
  const tone = { color: value ? colors.text : colors.faint };
  const big = { fontFamily: fonts.bold, fontSize: 60, letterSpacing: -1.5, includeFontPadding: false, padding: 0 } as const;
  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ alignItems: "center", paddingVertical: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", height: 84 }}>
        {prefix ? <Text style={[big, tone, { marginRight: 2 }]}>{prefix}</Text> : null}
        <TextInput
          ref={ref}
          value={value}
          onChangeText={(t) => onChangeText(t.replace(/[^0-9.,]/g, ""))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.faint}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          autoFocus={autoFocus}
          maxLength={12}
          textAlignVertical="center"
          style={[big, { color: colors.text, minWidth: 40, height: 84, textAlign: "left" }]}
        />
        {suffix ? <Text style={[big, tone, { fontSize: 30, marginLeft: 8 }]}>{suffix}</Text> : null}
      </View>
      {caption ? <Text style={{ color: colors.muted, fontSize: 15, fontFamily: fonts.medium }}>{caption}</Text> : null}
    </Pressable>
  );
}

/** Small token chooser. */
export function TokenChips<T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (t: T) => void }) {
  return (
    <View style={{ flexDirection: "row", alignSelf: "center", gap: 8 }}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            onPress={() => onChange(o)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={{
              minHeight: 40,
              paddingHorizontal: 18,
              borderRadius: radius.pill,
              justifyContent: "center",
              backgroundColor: on ? colors.tonal : "transparent",
              borderWidth: 1,
              borderColor: on ? colors.tonal : colors.line,
            }}
          >
            <Text style={{ color: on ? colors.onTonal : colors.muted, fontFamily: fonts.semibold, fontSize: 15 }}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
