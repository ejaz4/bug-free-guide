import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { CardFace } from "@/components/WallCard";
import { Button, Field, Screen, Status, colors, fonts, radius } from "@/components/ui";
import type { PreparedWallet } from "@/lib/solana";
import { createCard, prepareNextCard, useCards } from "@/lib/store";

const SUGGESTIONS = ["Savings", "Bills", "Market stall", "Travel", "Treats"];

export default function NewCard() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { cards } = useCards();
  const [name, setName] = useState("");
  const [wallet, setWallet] = useState<PreparedWallet | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Generate the wallet up front so the preview is the card's real artwork.
  useEffect(() => {
    prepareNextCard().then(setWallet).catch((e) => setError(e?.message ?? "Couldn't make a wallet."));
  }, []);

  const create = async () => {
    if (!wallet) return;
    setBusy(true);
    setError(null);
    try {
      await createCard(name, wallet);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e: any) {
      setError(e?.message ?? "Couldn't create the card.");
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Button title="Create card" icon="add-circle-outline" onPress={create} loading={busy} disabled={!name.trim() || !wallet} />}>
      <View style={{ alignItems: "center", paddingTop: 8 }}>
        {wallet ? (
          <CardFace seed={wallet.address} name={name.trim() || "New card"} balance={{ sol: 0, usdc: 0 }} width={Math.min(340, width - 40)} />
        ) : (
          <View style={{ width: Math.min(340, width - 40), aspectRatio: 1.586, borderRadius: 18, backgroundColor: colors.card }} />
        )}
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14, marginTop: 14, textAlign: "center" }}>
          Each card is its own wallet, backed up by your recovery phrase.
        </Text>
      </View>

      <Field label="Name" value={name} onChangeText={setName} placeholder="Savings" autoFocus maxLength={24} returnKeyType="done" onSubmitEditing={() => name.trim() && create()} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {SUGGESTIONS.filter((s) => !cards.some((c) => c.name === s)).map((s) => (
          <Pressable
            key={s}
            onPress={() => setName(s)}
            accessibilityRole="button"
            style={({ pressed }) => ({
              paddingHorizontal: 16,
              minHeight: 44,
              justifyContent: "center",
              borderRadius: radius.pill,
              backgroundColor: name === s ? colors.accentDim : colors.card,
              borderWidth: 1.5,
              borderColor: name === s ? colors.accent : colors.line,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ color: name === s ? colors.accent : colors.text, fontFamily: fonts.bold, fontSize: 15 }}>{s}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Status tone="error" text={error} /> : null}
    </Screen>
  );
}
