import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Alert, Linking, Pressable, Switch, Text, View } from "react-native";
import { CardFace } from "@/components/WallCard";
import { Button, Field, Screen, Status, colors, fonts, radius } from "@/components/ui";
import { ENV, SOL_FAUCET_URL } from "@/config";
import { formatUsd } from "@/lib/format";
import { getRecoveryPhrase, requestAirdrop } from "@/lib/solana";
import { defaultCard, eraseAllWallets, refreshBalances, resetSettings, totalUsd, updateSettings, useCards, usePrices, useSettings } from "@/lib/store";

type IconName = ComponentProps<typeof Ionicons>["name"];

export default function Settings() {
  const router = useRouter();
  const settings = useSettings();
  const { cards, defaultId, balances } = useCards();
  const { solUsd } = usePrices();
  const [draft, setDraft] = useState(settings);
  const [hasPhrase, setHasPhrase] = useState(false);
  const [showMerchant, setShowMerchant] = useState(false);
  const [test, setTest] = useState<{ busy: boolean; ok?: boolean; result?: string }>({ busy: false });

  /** Check the typed server: merchant API (terminal endpoint) and stock desk (/api/invest/stocks). */
  const runTest = async () => {
    const base = draft.apiUrl.trim().replace(/\/+$/, "");
    setTest({ busy: true });
    const probe = async (path: string) => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      try {
        const r = await fetch(base + path, { signal: ctrl.signal });
        return r.ok;
      } catch {
        return false;
      } finally {
        clearTimeout(t);
      }
    };
    // The endpoint the terminal really polls (200 = a bill waiting, 204 = none); not every deploy has /healthz.
    const terminal = encodeURIComponent(draft.terminalId.trim() || "T1");
    const [merchant, desk] = await Promise.all([probe(`/api/terminal/${terminal}/next`), probe("/api/invest/stocks")]);
    setTest({
      busy: false,
      ok: merchant && desk,
      result: `Merchant API ${merchant ? "connected" : "unreachable"} · Round-up desk ${desk ? "connected" : "unreachable"}`,
    });
    if (merchant && draft.apiUrl !== settings.apiUrl) save();
  };
  const [airdrop, setAirdrop] = useState<{ busy: boolean; msg?: string; error?: boolean }>({ busy: false });

  useEffect(() => {
    getRecoveryPhrase().then((p) => setHasPhrase(!!p));
  }, []);

  const dirty = draft.displayName !== settings.displayName || draft.apiUrl !== settings.apiUrl || draft.terminalId !== settings.terminalId;

  const save = () => {
    updateSettings({
      displayName: draft.displayName.trim() || "Solana Swipe",
      apiUrl: draft.apiUrl.trim().replace(/\/+$/, "") || ENV.apiUrl,
      terminalId: draft.terminalId.trim() || ENV.terminalId,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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

  const erase = () =>
    Alert.alert(
      "Remove wallets from this phone?",
      hasPhrase
        ? "Your cards and recovery phrase will be deleted from this phone. You can only get them back with your 12 words."
        : "Your cards will be deleted from this phone. You can only get them back with their private keys.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            await eraseAllWallets();
            router.replace("/onboarding");
          },
        },
      ],
    );

  return (
    <Screen footer={dirty ? <Button title="Save changes" icon="checkmark" onPress={save} /> : undefined}>
      <Section title="Cards">
        {cards.map((c) => (
          <Row
            key={c.id}
            leading={<CardFace seed={c.address} width={56} variant="thumb" />}
            label={c.name}
            sub={`${balances[c.address] ? formatUsd(totalUsd(balances[c.address], solUsd) ?? 0) : "…"}${c.id === defaultId ? " · Default" : ""}${c.source === "imported" ? " · Imported" : ""}`}
            onPress={() => router.push({ pathname: "/card/[id]", params: { id: c.id } })}
          />
        ))}
        <Row icon="add" label="Add a card" onPress={() => router.push("/card/new")} />
        <Row icon="download-outline" label="Import a wallet" sub="From Phantom, Solflare and others" onPress={() => router.push("/card/import")} />
      </Section>

      <Section title="Server">
        <Field
          label="Server address"
          value={draft.apiUrl}
          onChangeText={(apiUrl) => setDraft((d) => ({ ...d, apiUrl }))}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://merchant.ceccun.cloud"
          hint="Merchant bills and round-up investing. For a laptop over Tailscale use its name or 100.x address with :4000."
        />
        <Button title={test.busy ? "Testing…" : "Test connection"} icon="pulse-outline" variant="secondary" onPress={runTest} loading={test.busy} />
        {test.result ? <Status text={test.result} tone={test.ok ? "neutral" : "error"} /> : null}
      </Section>

      <Section title="You">
        <Field
          label="Display name"
          value={draft.displayName}
          onChangeText={(displayName) => setDraft((d) => ({ ...d, displayName }))}
          hint="People see this name when you ask them to pay you."
        />
      </Section>

      <Section title="Payments">
        <Pressable
          onPress={() => updateSettings({ expressMode: !settings.expressMode })}
          accessibilityRole="switch"
          accessibilityState={{ checked: settings.expressMode }}
          style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 64, paddingVertical: 8 }}
        >
          <View style={{ width: 56, alignItems: "center" }}>
            <Ionicons name="flash-outline" size={22} color={colors.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.medium, fontSize: 16 }}>Express mode</Text>
            <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 13, lineHeight: 18 }}>
              Pay the moment you hold near a reader, even with the app closed. No confirm, no swipe.
            </Text>
          </View>
          <Switch
            value={settings.expressMode}
            onValueChange={(v) => updateSettings({ expressMode: v })}
            trackColor={{ true: colors.accent, false: colors.line }}
            thumbColor={settings.expressMode ? colors.onAccent : colors.muted}
          />
        </Pressable>
      </Section>

      <Section title="Security">
        {hasPhrase ? <Row icon="key-outline" label="Show recovery phrase" onPress={() => router.push("/recovery")} /> : null}
        <Row icon="trash-outline" label="Remove wallets from this phone" danger onPress={erase} />
      </Section>

      <Section title="Merchant">
        <Row icon="storefront-outline" label="Open merchant terminal" sub="Take payments at your till" onPress={() => router.push("/terminal")} />
        <Row icon={showMerchant ? "chevron-up" : "options-outline"} label="Terminal setup" onPress={() => setShowMerchant((v) => !v)} />
        {showMerchant ? (
          <View style={{ gap: 14, paddingTop: 4 }}>
            <Field label="Terminal ID" value={draft.terminalId} onChangeText={(terminalId) => setDraft((d) => ({ ...d, terminalId }))} autoCapitalize="characters" autoCorrect={false} />
          </View>
        ) : null}
      </Section>

      <Section title="Devnet">
        <Row icon="water-outline" label="Get devnet SOL" sub={`For fees, to ${defaultCard()?.name ?? "your default card"}`} onPress={doAirdrop} />
        {airdrop.busy ? <Status busy text="Asking the faucet…" /> : null}
        {airdrop.msg ? <Status text={airdrop.msg} tone={airdrop.error ? "error" : "neutral"} /> : null}
      </Section>

      <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
        <Button title="Self-test" icon="pulse-outline" variant="ghost" onPress={() => router.push("/dev")} style={{ flex: 1 }} />
        <Button
          title="Reset settings"
          icon="refresh-outline"
          variant="ghost"
          onPress={() => {
            resetSettings();
            setDraft({ ...settings, displayName: "Solana Swipe", apiUrl: ENV.apiUrl, terminalId: ENV.terminalId });
          }}
          style={{ flex: 1 }}
        />
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4, marginTop: 8 }}>
      <Text style={{ color: colors.muted, fontFamily: fonts.medium, fontSize: 14, marginBottom: 4 }}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ icon, leading, label, sub, onPress, danger }: { icon?: IconName; leading?: ReactNode; label: string; sub?: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={{ color: "rgba(255,255,255,0.06)" }}
      style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 56, paddingVertical: 8, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: radius.sm }}
    >
      <View style={{ width: 56, alignItems: "center" }}>
        {leading ?? <Ionicons name={icon!} size={22} color={danger ? colors.danger : colors.muted} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: danger ? colors.danger : colors.text, fontFamily: fonts.medium, fontSize: 16 }}>{label}</Text>
        {sub ? <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 13 }}>{sub}</Text> : null}
      </View>
      {!danger ? <Ionicons name="chevron-forward" size={18} color={colors.faint} /> : null}
    </Pressable>
  );
}
