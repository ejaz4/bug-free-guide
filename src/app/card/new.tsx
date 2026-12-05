import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button, Field, Screen, Status, colors, fonts, radius } from "@/components/ui";
import { createCard, useCards } from "@/lib/store";

const SUGGESTIONS = ["Savings", "Bills", "Market stall", "Travel", "Treats"];

export default function NewCard() {
  const router = useRouter();
  const { cards } = useCards();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      await createCard(name);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e: any) {
      setError(e?.message ?? "Couldn't create the card.");
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Button title="Create card" icon="add-circle-outline" onPress={create} loading={busy} disabled={!name.trim()} />}>
      <View style={{ aspectRatio: 1.6, borderRadius: radius.lg, borderWidth: 2, borderStyle: "dashed", borderColor: colors.line, alignItems: "center", justifyContent: "center", gap: 10 }}>
        <Ionicons name="sparkles-outline" size={32} color={colors.accent} />
        <Text style={{ color: colors.text, fontFamily: fonts.display, fontSize: 40, letterSpacing: 1 }} numberOfLines={1}>
          {name.trim() || "New card"}
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.semibold, fontSize: 14, textAlign: "center", paddingHorizontal: 24 }}>
          Each card is its own wallet with its own artwork, made from its address.
        </Text>
      </View>

      <Field label="Name it" value={name} onChangeText={setName} placeholder="Savings" autoFocus maxLength={24} returnKeyType="done" onSubmitEditing={() => name.trim() && create()} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {SUGGESTIONS.filter((s) => !cards.some((c) => c.name === s)).map((s) => (
          <Pressable
            key={s}
            onPress={() => setName(s)}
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
