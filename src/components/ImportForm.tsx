// Bring a wallet over from another app: a recovery phrase (12 or 24 words) or
// an exported private key (Phantom / Solflare base58, or a Solana CLI JSON keypair).
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Button, Status, colors, fonts, radius } from "./ui";
import { isValidPhrase } from "@/lib/solana";
import { importPhrase, importPrivateKey, type CardMeta } from "@/lib/store";

type Mode = "phrase" | "key";

export function ImportForm({ cardName, onDone }: { cardName: string; onDone: (card: CardMeta) => void }) {
  const [mode, setMode] = useState<Mode>("phrase");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = mode === "phrase" ? isValidPhrase(value) : value.trim().length >= 40;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const card = mode === "phrase" ? await importPhrase(value, cardName) : await importPrivateKey(value, cardName);
      onDone(card);
    } catch (e: any) {
      setError(e?.message ?? "Couldn't import that wallet.");
      setBusy(false);
    }
  };

  const words = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", backgroundColor: colors.card, borderRadius: radius.pill, padding: 4 }}>
        {(["phrase", "key"] as const).map((m) => {
          const on = m === mode;
          return (
            <Pressable
              key={m}
              onPress={() => {
                setMode(m);
                setError(null);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{ flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.tonal : "transparent" }}
            >
              <Text style={{ color: on ? colors.onTonal : colors.muted, fontFamily: fonts.semibold, fontSize: 15 }}>{m === "phrase" ? "Recovery phrase" : "Private key"}</Text>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        value={value}
        onChangeText={setValue}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        importantForAutofill="no"
        textAlignVertical="top"
        placeholder={mode === "phrase" ? "Enter your 12 or 24 words, separated by spaces" : "Paste your private key"}
        placeholderTextColor={colors.faint}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        style={{
          minHeight: 132,
          backgroundColor: colors.card,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.line,
          padding: 16,
          color: colors.text,
          fontFamily: mode === "phrase" ? fonts.medium : "monospace",
          fontSize: mode === "phrase" ? 17 : 14,
          lineHeight: mode === "phrase" ? 26 : 20,
        }}
      />
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }}>
        {mode === "phrase"
          ? `${words ? `${words} words. ` : ""}Works with phrases from Phantom, Solflare, Backpack and other Solana wallets.`
          : "In Phantom: Settings → Manage accounts → your account → Show private key. A Solana CLI keypair file works too."}
      </Text>

      {error ? <Status tone="error" text={error} /> : null}
      <Button title={busy ? "Importing…" : "Import wallet"} onPress={submit} disabled={!ready} loading={busy} />
      <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, textAlign: "center" }}>
        Your words and keys stay on this phone. Never type them into a website.
      </Text>
    </View>
  );
}
