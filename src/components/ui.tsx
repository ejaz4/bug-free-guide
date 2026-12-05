import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps, ReactNode } from "react";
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

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** Title Wall: deep neutral ground, layered surfaces, one warm amber for focus. */
export const colors = {
  bg: "#0B0E13",
  card: "#151922",
  raised: "#1F2430",
  line: "#2A3040",
  border: "#2A3040",
  text: "#E6E6E6",
  muted: "#A4A9B3",
  faint: "#7C8291",
  accent: "#FFC857",
  accentDim: "rgba(255,200,87,0.14)",
  onAccent: "#1A1408",
  positive: "#7EE2A8",
  danger: "#FF6B6B",
};

/** Android resolves embedded fonts by file name; never combine with fontWeight. */
export const fonts = {
  display: "BebasNeue_400Regular",
  body: "Manrope_500Medium",
  semibold: "Manrope_600SemiBold",
  bold: "Manrope_700Bold",
  heavy: "Manrope_800ExtraBold",
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 72, letterSpacing: 0.5, lineHeight: 76 },
  title: { fontFamily: fonts.display, fontSize: 40, letterSpacing: 0.6, lineHeight: 44 },
  row: { fontFamily: fonts.display, fontSize: 26, letterSpacing: 1.2, lineHeight: 30 },
  heading: { fontFamily: fonts.bold, fontSize: 20 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  mono: { fontFamily: "monospace", fontSize: 13 },
} satisfies Record<string, TextStyle>;

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  topInset?: boolean;
  footer?: ReactNode;
};

export function Screen({ children, scroll = true, topInset, footer }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: topInset ? insets.top + 12 : 8 };
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.screen, pad]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screen, pad, { flex: 1 }]}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = "primary", disabled, loading, icon, style }: ButtonProps) {
  const bg = { primary: colors.accent, secondary: colors.raised, ghost: "transparent", danger: colors.danger }[variant];
  const fg = variant === "primary" || variant === "danger" ? colors.onAccent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        variant === "ghost" && { borderWidth: 1.5, borderColor: colors.line },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Row heading in tall condensed caps: the wall's section voice. */
export function RowHeading({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.row, { color: colors.text }, style]}>{children}</Text>;
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.label, { color: colors.muted }, style]}>{children}</Text>;
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <TextInput placeholderTextColor={colors.faint} selectionColor={colors.accent} cursorColor={colors.accent} style={styles.input} {...props} />
      {hint ? <Text style={{ color: colors.faint, fontSize: 13, fontFamily: fonts.body }}>{hint}</Text> : null}
    </View>
  );
}

export function Status({ text, busy, tone = "neutral" }: { text: string; busy?: boolean; tone?: "neutral" | "error" }) {
  return (
    <View style={[styles.status, tone === "error" && { borderColor: colors.danger }]}>
      {busy && <ActivityIndicator color={colors.accent} />}
      {tone === "error" ? <Ionicons name="alert-circle" size={20} color={colors.danger} /> : null}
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
        borderWidth: 1.5,
        borderColor: accent ? colors.accent : colors.line,
      }}
    >
      <Text style={{ color: accent ? colors.accent : colors.muted, fontSize: 11, fontFamily: fonts.heavy, letterSpacing: 0.8 }}>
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
  button: { minHeight: 60, paddingHorizontal: 20, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  buttonText: { fontSize: 17, fontFamily: fonts.heavy, letterSpacing: 0.2 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 12 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 18,
    fontFamily: fonts.semibold,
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
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  statusText: { fontSize: 16, color: colors.text, textAlign: "center", flexShrink: 1, fontFamily: fonts.semibold },
  raw: { color: colors.muted, backgroundColor: colors.card, padding: 12, borderRadius: radius.sm },
});
