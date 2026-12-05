import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { CardArt } from "@/components/CardArt";
import { Button, Field, Label, RowHeading, Screen, Status, colors, fonts, radius } from "@/components/ui";
import * as Clipboard from "expo-clipboard";
import { ENV, SOL_FAUCET_URL } from "@/config";
import { formatUsdc } from "@/lib/format";
import { MOCK_CHAIN, requestAirdrop } from "@/lib/solana";
import { defaultCard, refreshBalances, resetSettings, updateSettings, useCards, useSettings } from "@/lib/store";

export default function Settings() {
  const router = useRouter();
  const settings = useSettings();
  const { cards, defaultId, balances } = useCards();
  const [draft, setDraft] = useState(settings);
  const [airdrop, setAirdrop] = useState<{ busy: boolean; msg?: string; error?: boolean }>({ busy: false });

  const dirty = draft.displayName !== settings.displayName || draft.apiUrl !== settings.apiUrl || draft.terminalId !== settings.terminalId;

  const save = () => {
    updateSettings({
      displayName: draft.displayName.trim() || "Solana Swipe",
      apiUrl: draft.apiUrl.trim().replace(/\/+$/, "") || ENV.apiUrl,
      terminalId: draft.terminalId.trim() || ENV.terminalId,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const doAirdrop = async () => {
    const card = defaultCard();
    if (!card) return;
    setAirdrop({ busy: true });
    try {
      await requestAirdrop(card.address, 1);
      await refreshBalances();
      setAirdrop({ busy: false, msg: `1 devnet SOL added to ${card.name}.` });
    } catch (e: any) {
      // Public devnet no longer airdrops over RPC: hand off to the web faucet.
      await Clipboard.setStringAsync(card.address);
      setAirdrop({ busy: false, error: true, msg: `${e?.message ?? "Airdrop failed"}. ${card.name}'s address is copied: paste it into the faucet.` });
      Linking.openURL(SOL_FAUCET_URL);
    }
  };

  return (
    <Screen footer={dirty ? <Button title="Save changes" icon="checkmark" onPress={save} /> : undefined}>
      <RowHeading>Cards</RowHeading>
      <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, overflow: "hidden" }}>
        {cards.map((c, i) => (
          <Pressable
            key={c.id}
            onPress={() => router.push({ pathname: "/card/[id]", params: { id: c.id } })}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              padding: 14,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: colors.line,
              backgroundColor: pressed ? colors.raised : "transparent",
            })}
          >
            <View style={{ width: 64, height: 40, borderRadius: 8, overflow: "hidden" }}>
              <CardArt seed={c.address} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 16 }}>{c.name}</Text>
              <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 13 }}>
                {balances[c.address] ? `£${formatUsdc(balances[c.address].usdc)}` : "…"}
                {c.id === defaultId ? " · Default card" : ""}
              </Text>
            </View>
            {c.id === defaultId ? <Ionicons name="star" size={18} color={colors.accent} /> : null}
            <Ionicons name="chevron-forward" size={20} color={colors.faint} />
          </Pressable>
        ))}
        <Pressable
          onPress={() => router.push("/card/new")}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: pressed ? colors.raised : "transparent" })}
        >
          <View style={{ width: 64, height: 40, borderRadius: 8, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.line, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="add" size={22} color={colors.accent} />
          </View>
          <Text style={{ color: colors.accent, fontFamily: fonts.bold, fontSize: 16 }}>New card</Text>
        </Pressable>
      </View>

      <RowHeading style={{ marginTop: 8 }}>You</RowHeading>
      <Field
        label="Display name"
        value={draft.displayName}
        onChangeText={(displayName) => setDraft((d) => ({ ...d, displayName }))}
        hint="Payers see this name on your requests."
      />

      <RowHeading style={{ marginTop: 8 }}>Merchant terminal</RowHeading>
      <Field
        label="Merchant API URL"
        value={draft.apiUrl}
        onChangeText={(apiUrl) => setDraft((d) => ({ ...d, apiUrl }))}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        hint="USB: http://localhost:3000 with adb reverse. Wi-Fi: the laptop's address."
      />
      <Field
        label="Terminal ID"
        value={draft.terminalId}
        onChangeText={(terminalId) => setDraft((d) => ({ ...d, terminalId }))}
        autoCapitalize="characters"
        autoCorrect={false}
      />

      <RowHeading style={{ marginTop: 8 }}>Devnet</RowHeading>
      <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 12 }}>
        <Label>Test funds</Label>
        <Button title="Add 1 devnet SOL" icon="water-outline" onPress={doAirdrop} loading={airdrop.busy} variant="secondary" />
        {airdrop.msg && <Status text={airdrop.msg} tone={airdrop.error ? "error" : "neutral"} />}
        <Text style={{ color: colors.faint, fontSize: 13, fontFamily: fonts.body, lineHeight: 19 }}>
          Goes to your default card. Devnet USDC: faucet.circle.com, Solana Devnet.{MOCK_CHAIN ? " Balances are demo money for now." : ""}
        </Text>
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Button title="Self-test" icon="pulse-outline" variant="ghost" onPress={() => router.push("/dev")} style={{ flex: 1 }} />
        <Button
          title="Reset"
          icon="refresh-outline"
          variant="ghost"
          onPress={() => {
            resetSettings();
            router.back();
          }}
          style={{ flex: 1 }}
        />
      </View>
    </Screen>
  );
}
