import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking, Text } from "react-native";
import { Button, Card, Field, Label, Screen, Status, colors, type } from "@/components/ui";
import { ENV, explorerAddressUrl } from "@/config";
import { MOCK_CHAIN, requestAirdrop } from "@/lib/solana";
import { refreshWallet, resetSettings, updateSettings, useSettings, useWallet } from "@/lib/store";

export default function Settings() {
  const router = useRouter();
  const settings = useSettings();
  const { address } = useWallet();
  const [draft, setDraft] = useState(settings);
  const [airdrop, setAirdrop] = useState<{ busy: boolean; msg?: string; error?: boolean }>({ busy: false });

  const dirty =
    draft.displayName !== settings.displayName ||
    draft.apiUrl !== settings.apiUrl ||
    draft.terminalId !== settings.terminalId;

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
    if (!address) return;
    setAirdrop({ busy: true });
    try {
      await requestAirdrop(address, 1);
      await refreshWallet();
      setAirdrop({ busy: false, msg: "1 SOL airdropped." });
    } catch (e: any) {
      setAirdrop({
        busy: false,
        error: true,
        msg: `${e?.message ?? "Airdrop failed"}. Try faucet.solana.com.`,
      });
    }
  };

  return (
    <Screen footer={<Button title="Save" onPress={save} disabled={!dirty} />}>
      <Field
        label="Display name"
        value={draft.displayName}
        onChangeText={(displayName) => setDraft((d) => ({ ...d, displayName }))}
        hint="Shown to payers as the label on your requests."
      />
      <Field
        label="API URL"
        value={draft.apiUrl}
        onChangeText={(apiUrl) => setDraft((d) => ({ ...d, apiUrl }))}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        hint="Use http://localhost:3000 with `adb reverse tcp:3000 tcp:3000`."
      />
      <Field
        label="Terminal ID"
        value={draft.terminalId}
        onChangeText={(terminalId) => setDraft((d) => ({ ...d, terminalId }))}
        autoCapitalize="characters"
        autoCorrect={false}
      />

      <Card>
        <Label>Wallet address</Label>
        <Text selectable style={[type.mono, { color: colors.text, fontSize: 14, lineHeight: 20 }]}>
          {address ?? "…"}
        </Text>
        <Button
          title="Copy address"
          variant="secondary"
          onPress={() => address && Clipboard.setStringAsync(address)}
        />
        <Button
          title="View on explorer"
          variant="ghost"
          onPress={() => address && Linking.openURL(explorerAddressUrl(address))}
        />
      </Card>

      <Card>
        <Label>Devnet funds</Label>
        <Button title="Airdrop 1 devnet SOL" onPress={doAirdrop} loading={airdrop.busy} variant="secondary" />
        {airdrop.msg && <Status text={airdrop.msg} tone={airdrop.error ? "error" : "neutral"} />}
        <Text style={{ color: colors.faint, fontSize: 13 }}>
          Devnet USDC: faucet.circle.com → Solana Devnet.{MOCK_CHAIN ? " (Chain is mocked right now.)" : ""}
        </Text>
      </Card>

      <Button title="Dev self-test" variant="ghost" onPress={() => router.push("/dev")} />
      <Button
        title="Reset settings"
        variant="ghost"
        onPress={() => {
          resetSettings();
          router.back();
        }}
      />
    </Screen>
  );
}
