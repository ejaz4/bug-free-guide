import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { CardArt } from "@/components/CardArt";
import { Button, Field, Screen, Status, colors, fonts, radius } from "@/components/ui";
import { prepareWallet, type PreparedWallet } from "@/lib/solana";
import { createCard, useCards } from "@/lib/store";

const SUGGESTIONS = ["Savings", "Bills", "Market stall", "Travel", "Treats"];

export default function NewCard() {
  const router = useRouter();
  const { cards } = useCards();
  const [name, setName] = useState("");
  const [wallet, setWallet] = useState<PreparedWallet | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Generate the wallet up front so the preview is the card's real artwork.
  useEffect(() => {
    prepareWallet().then(setWallet).catch((e) => setError(e?.message ?? "Couldn't make a wallet."));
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
      <View style={{ aspectRatio: 1.6, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.card }}>
        {wallet ? <CardArt seed={wallet.address} /> : null}
        <Svg style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "70%" }} width="100%" height="100%">
          <Defs>
            <LinearGradient id="newScrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.bg} stopOpacity="0" />
              <Stop offset="1" stopColor={colors.bg} stopOpacity="0.85" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#newScrim)" />
        </Svg>
        <View style={{ position: "absolute", left: 18, right: 18, bottom: 14 }}>
          <Text style={{ color: "#fff", fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 }} numberOfLines={1}>
            {name.trim() || "Name your card"}
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.78)", fontFamily: fonts.semibold, fontSize: 13 }}>
            Its own wallet. This artwork is made from its address.
          </Text>
        </View>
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
