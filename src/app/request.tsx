// Receive: enter an amount, broadcast a Solana Pay URL over HCE (+ QR), poll
// findByReference until it lands, then celebrate.
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { AmountInput } from "@/components/AmountInput";
import { CardPicker } from "@/components/CardPicker";
import { NfcPulse } from "@/components/NfcPulse";
import { PaidCelebration } from "@/components/PaidCelebration";
import { Button, Field, Screen, Status, colors, fonts, radius } from "@/components/ui";
import { formatMoney, normaliseAmount, shortAddress } from "@/lib/format";
import { startBroadcast, stopBroadcast } from "@/lib/hce";
import {
  ASSET_DECIMALS,
  buildPaymentUrl,
  findByReference,
  newReference,
  splTokenFor,
  type Asset,
} from "@/lib/solana";
import { addActivity, refreshBalances, selectedCard, useSettings, type CardMeta } from "@/lib/store";
import { usePoll } from "@/lib/usePoll";

type Live = { url: string; amount: string; asset: Asset; reference: string; tapped: boolean; nfcError?: string; card: CardMeta };
type Phase =
  | { name: "form"; error?: string }
  | ({ name: "live" } & Live)
  | { name: "paid"; amount: string; asset: Asset; payer?: string; card: CardMeta };

export default function Request() {
  const router = useRouter();
  const { displayName } = useSettings();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [asset, setAsset] = useState<Asset>("USDC");
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [showQr, setShowQr] = useState(false);
  const liveRef = useRef<Live | null>(null);

  useEffect(() => () => void stopBroadcast(), []);

  const start = async () => {
    const amt = normaliseAmount(amount, ASSET_DECIMALS[asset]);
    if (!amt) return setPhase({ name: "form", error: `Enter an amount, up to ${ASSET_DECIMALS[asset]} decimals.` });

    const card = selectedCard();
    if (!card) return setPhase({ name: "form", error: "Add a card first." });
    const reference = newReference();
    const url = buildPaymentUrl({
      recipient: card.address,
      amount: amt,
      splToken: splTokenFor(asset),
      reference,
      label: displayName,
      message: note.trim() || undefined,
    });
    const live: Live = { url, amount: amt, asset, reference, tapped: false, card };
    liveRef.current = live;
    setShowQr(false);
    setPhase({ name: "live", ...live });

    try {
      await startBroadcast(url, (e) => {
        if (e.type !== "read") return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setPhase((p) => (p.name === "live" ? { ...p, tapped: true } : p));
      });
    } catch (e: any) {
      setShowQr(true);
      setPhase((p) => (p.name === "live" ? { ...p, nfcError: e?.message ?? "NFC unavailable" } : p));
    }
  };

  const cancel = async () => {
    liveRef.current = null;
    await stopBroadcast();
    setPhase({ name: "form" });
  };

  usePoll(
    async () => {
      const live = liveRef.current;
      if (!live) return;
      const r = await findByReference(live.reference);
      if (r.status !== "paid" || liveRef.current !== live) return;
      liveRef.current = null;
      await stopBroadcast();
      addActivity({
        kind: "received",
        amount: live.amount,
        asset: live.asset,
        cardId: live.card.id,
        label: r.payer ? `From ${shortAddress(r.payer)}` : "Payment received",
        signature: r.signature,
      });
      setPhase({ name: "paid", amount: live.amount, asset: live.asset, payer: r.payer, card: live.card });
      refreshBalances();
    },
    1000,
    phase.name === "live",
  );

  const valid = normaliseAmount(amount, ASSET_DECIMALS[asset]);

  if (phase.name === "paid") {
    return (
      <PaidCelebration
        title="Received"
        amount={formatMoney(phase.amount, phase.asset)}
        subtitle={`${phase.payer ? `from ${shortAddress(phase.payer)} · ` : ""}into ${phase.card.name}`}
        artSeed={phase.card.address}
        cardName={phase.card.name}
        actionLabel="Done"
        onAction={() => router.back()}
      />
    );
  }

  if (phase.name === "live") {
    return (
      <Screen
        scroll={false}
        footer={
          <>
            <Button
              title={showQr ? "Show NFC" : "Show QR code"}
              variant="secondary"
              onPress={() => setShowQr((v) => !v)}
            />
            <Button title="Cancel" variant="ghost" onPress={cancel} />
          </>
        }
      >
        <View style={{ alignItems: "center", gap: 6, marginTop: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 17, fontFamily: fonts.semibold }}>Requesting · into {phase.card.name}</Text>
          <Text style={{ color: colors.text, fontSize: 60, lineHeight: 68, fontFamily: fonts.display, letterSpacing: -1.8 }}>
            {formatMoney(phase.amount, phase.asset)}
          </Text>
          {note.trim() ? <Text style={{ color: colors.muted, fontSize: 16, fontFamily: fonts.body }}>{note.trim()}</Text> : null}
        </View>

        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          {showQr ? (
            <View style={{ backgroundColor: "#fff", padding: 18, borderRadius: radius.lg }}>
              <QRCode value={phase.url} size={240} />
            </View>
          ) : (
            <NfcPulse tapped={phase.tapped} size={110} />
          )}
        </View>

        {phase.nfcError ? (
          <Status tone="error" text={`NFC broadcast failed: ${phase.nfcError}. Use the QR code.`} />
        ) : (
          <Status
            busy
            text={
              phase.tapped
                ? "They've got the request. Waiting for payment…"
                : showQr
                  ? "Scan with any Solana Pay wallet."
                  : "Hold their phone to the back of yours."
            }
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <Button
          title={valid ? `Request ${formatMoney(valid, asset)}` : "Request"}
          onPress={start}
          disabled={!valid}
        />
      }
    >
      <CardPicker label="Into" />
      <AmountInput value={amount} onChangeText={setAmount} asset={asset} autoFocus />
      <Pressable
        onPress={() => setAsset((a) => (a === "USDC" ? "SOL" : "USDC"))}
        accessibilityRole="button"
        hitSlop={8}
        style={{ alignSelf: "center", minHeight: 44, justifyContent: "center", paddingHorizontal: 12, marginTop: -12 }}
      >
        <Text style={{ color: colors.muted, fontFamily: fonts.medium, fontSize: 14 }}>
          {asset === "USDC" ? "Request in SOL instead" : "Request in £ instead"}
        </Text>
      </Pressable>
      <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Dinner, tickets…" maxLength={60} />
      {phase.error ? <Status tone="error" text={phase.error} /> : null}
    </Screen>
  );
}
