import type { ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const colors = {
  bg: "#0B0B0F",
  card: "#16161D",
  raised: "#1E1E27",
  text: "#F5F5F7",
  muted: "#8A8A99",
  faint: "#5A5A68",
  border: "#2A2A35",
  accent: "#14F195",
  accentDim: "rgba(20,241,149,0.14)",
  onAccent: "#04110B",
  danger: "#FF5C5C",
};

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

export const type = {
  hero: { fontSize: 64, fontWeight: "700", letterSpacing: -2, fontVariant: ["tabular-nums"] },
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  heading: { fontSize: 20, fontWeight: "600" },
  body: { fontSize: 16 },
  label: { fontSize: 13, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  mono: { fontFamily: "monospace", fontSize: 13 },
} satisfies Record<string, TextStyle>;

type ScreenProps = {
  children: ReactNode;
  /** Scrollable content (default) or a fixed full-height layout. */
  scroll?: boolean;
  /** Add top safe-area padding (for screens without a header). */
  topInset?: boolean;
  footer?: ReactNode;
};

export function Screen({ children, scroll = true, topInset, footer }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: topInset ? insets.top + 12 : 8 };
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.screen, pad]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screen, pad, { flex: 1 }]}>{children}</View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  loading?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  loading,
  icon,
  style,
}: ButtonProps) {
  const bg = {
    primary: colors.accent,
    secondary: colors.raised,
    ghost: "transparent",
    danger: colors.danger,
  }[variant];
  const fg = variant === "primary" ? colors.onAccent : variant === "danger" ? "#fff" : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        variant === "ghost" && { borderWidth: 1, borderColor: colors.border },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.buttonText, { color: fg }]}>
          {icon ? `${icon}  ` : ""}
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.label, { color: colors.muted }, style]}>{children}</Text>;
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={colors.faint}
        selectionColor={colors.accent}
        style={styles.input}
        {...props}
      />
      {hint ? <Text style={{ color: colors.faint, fontSize: 13 }}>{hint}</Text> : null}
    </View>
  );
}

export function Status({ text, busy, tone = "neutral" }: { text: string; busy?: boolean; tone?: "neutral" | "error" }) {
  return (
    <View style={[styles.status, tone === "error" && { borderColor: colors.danger }]}>
      {busy && <ActivityIndicator color={colors.accent} />}
      <Text style={[styles.statusText, tone === "error" && { color: colors.danger }]}>{text}</Text>
    </View>
  );
}

export function Badge({ text, tone = "accent" }: { text: string; tone?: "accent" | "muted" }) {
  const accent = tone === "accent";
  return (
    <View
      style={{
        alignSelf: "flex-start",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radius.pill,
        backgroundColor: accent ? colors.accentDim : colors.raised,
      }}
    >
      <Text style={{ color: accent ? colors.accent : colors.muted, fontSize: 12, fontWeight: "700" }}>
        {text}
      </Text>
    </View>
  );
}

/** Raw payload view — handy while wiring things up. */
export function Raw({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <Text selectable style={[type.mono, styles.raw]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 20, paddingBottom: 24, gap: 16, flexGrow: 1 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 12, backgroundColor: colors.bg },
  button: {
    minHeight: 60,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontSize: 17, fontWeight: "700" },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 12 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 18,
    color: colors.text,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 16,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusText: { fontSize: 16, color: colors.text, textAlign: "center", flexShrink: 1 },
  raw: { color: colors.muted, backgroundColor: colors.card, padding: 12, borderRadius: radius.sm },
});
