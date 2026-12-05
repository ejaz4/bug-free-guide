import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

export const colors = {
  bg: "#0B0B0F",
  card: "#16161D",
  text: "#F5F5F7",
  muted: "#8A8A99",
  border: "#2A2A35",
  accent: "#14F195",
  danger: "#FF5C5C",
  onAccent: "#04110B",
};

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
};

export function Button({ title, onPress, variant = "primary", disabled }: ButtonProps) {
  const bg =
    variant === "primary" ? colors.accent : variant === "danger" ? colors.danger : colors.card;
  const fg = variant === "primary" ? colors.onAccent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        variant === "secondary" && { borderWidth: 1, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={styles.input} {...props} />
    </View>
  );
}

export function Status({ text, busy }: { text: string; busy?: boolean }) {
  return (
    <View style={styles.status}>
      {busy && <ActivityIndicator color={colors.accent} />}
      <Text style={styles.statusText}>{text}</Text>
    </View>
  );
}

export function Amount({ amount, currency }: { amount: string; currency: string }) {
  return (
    <Text style={styles.amount}>
      {amount} <Text style={styles.currency}>{currency}</Text>
    </Text>
  );
}

/** Raw payload view — handy while wiring up the protocol. */
export function Raw({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.raw}>
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={styles.rawText}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16, flexGrow: 1 },
  button: { paddingVertical: 16, borderRadius: 12, alignItems: "center" },
  buttonText: { fontSize: 16, fontWeight: "600" },
  label: { fontSize: 13, fontWeight: "600", color: colors.muted },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusText: { fontSize: 15, color: colors.text, textAlign: "center", flexShrink: 1 },
  amount: {
    fontSize: 44,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  currency: { fontSize: 22, fontWeight: "600", color: colors.muted },
  raw: { gap: 6 },
  rawText: {
    fontFamily: "monospace",
    fontSize: 12,
    color: colors.text,
    backgroundColor: "#1E1E27",
    padding: 10,
    borderRadius: 8,
  },
});
