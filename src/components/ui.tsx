import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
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

/** Wallet-style dark surfaces (Material 3 tonal steps) with Solana green as the one action colour. */
export const colors = {
  bg: "#121116",
  card: "#1C1B21",
  raised: "#27262D",
  line: "#36343D",
  border: "#36343D",
  text: "#ECE9F1",
  muted: "#ADA9B8",
  faint: "#8A8694",
  accent: "#14F195",
  accentDim: "rgba(20,241,149,0.12)",
  purple: "#9945FF",
  tonal: "#2A2338",
  onTonal: "#E6DAFF",
  onAccent: "#04140C",
  positive: "#14F195",
  danger: "#FF6B81",
};

/** The Solana gradient: focus, live states and the brand mark. */
export const solanaGradient = ["#9945FF", "#14F195"] as const;

/** Android resolves embedded fonts by file name; never combine with fontWeight. */
export const fonts = {
  display: "MomoTrustSans_700Bold",
  displayBold: "MomoTrustSans_600SemiBold",
  body: "MomoTrustSans_400Regular",
  medium: "MomoTrustSans_500Medium",
  semibold: "MomoTrustSans_600SemiBold",
  bold: "MomoTrustSans_700Bold",
  heavy: "MomoTrustSans_700Bold",
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 52, letterSpacing: -1.2, lineHeight: 60 },
  title: { fontFamily: fonts.displayBold, fontSize: 26, letterSpacing: -0.4, lineHeight: 32 },
  row: { fontFamily: fonts.displayBold, fontSize: 17, letterSpacing: -0.1, lineHeight: 24 },
  heading: { fontFamily: fonts.semibold, fontSize: 20 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 13, letterSpacing: 0.2 },
  mono: { fontFamily: "monospace", fontSize: 13 },
} satisfies Record<string, TextStyle>;

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  topInset?: boolean;
  footer?: ReactNode;
};

/** IME height. With edge-to-edge on Android the window doesn't resize, so we pad by hand. */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      // Measure from the keyboard's top edge so suggestion strips are included.
      const overlap = Dimensions.get("screen").height - e.endCoordinates.screenY;
      setHeight(Math.max(e.endCoordinates.height, overlap));
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

export function Screen({ children, scroll = true, topInset, footer }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const kb = useKeyboardHeight();
  const pad = { paddingTop: topInset ? insets.top + 12 : 8 };
  const bottom = kb > 0 ? kb + 12 : insets.bottom + 16;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.screen, pad, !footer && { paddingBottom: bottom }]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screen, pad, { flex: 1 }]}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: bottom }]}>{footer}</View> : null}
    </View>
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
  const bg = { primary: colors.accent, secondary: colors.tonal, ghost: "transparent", danger: colors.danger }[variant];
  const fg = variant === "primary" || variant === "danger" ? colors.onAccent : variant === "secondary" ? colors.onTonal : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      android_ripple={{ color: variant === "primary" ? "rgba(26,20,8,0.18)" : "rgba(255,255,255,0.12)" }}
      style={[
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : 1 },
        variant === "ghost" && { borderWidth: 1, borderColor: colors.line },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Section heading on the wall. */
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
        backgroundColor: accent ? colors.accentDim : colors.raised,
      }}
    >
      <Text style={{ color: accent ? colors.accent : colors.muted, fontSize: 12, fontFamily: fonts.medium }}>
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
  button: { minHeight: 56, paddingHorizontal: 24, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  buttonText: { fontSize: 16, fontFamily: fonts.semibold, letterSpacing: 0.1 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 12 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 17,
    fontFamily: fonts.medium,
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
