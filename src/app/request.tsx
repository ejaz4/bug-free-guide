// Receive: enter an amount, broadcast a Solana Pay URL over HCE (+ QR), poll
// findByReference until it lands, then celebrate.
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { AmountInput, TokenChips } from "@/components/AmountInput";
import { CardPicker } from "@/components/CardPicker";
import { NfcPulse } from "@/components/NfcPulse";
import { PaidCelebration } from "@/components/PaidCelebration";
import { Button, Field, Screen, Status, colors, fonts, radius } from "@/components/ui";
import { formatHeadline, formatMoney, formatUsd, normaliseAmount, shortAddress, toAmountString, usdValue } from "@/lib/format";
import { startBroadcast, stopBroadcast } from "@/lib/hce";
import {
  ASSET_DECIMALS,
  buildPaymentUrl,
  findByReference,
  newReference,
  splTokenFor,
} from "@/lib/solana";
import { addActivity, refreshBalances, refreshPrices, selectedCard, usePrices, useSettings, type CardMeta } from "@/lib/store";
import { usePoll } from "@/lib/usePoll";
import { speak } from "@/lib/voice";

type Token = "SOL" | "USDC";
type Live = { url: string; amount: string; asset: Token; reference: string; tapped: boolean; nfcError?: string; card: CardMeta };
type Phase =
  | { name: "form"; error?: string }
  | ({ name: "live" } & Live)
  | { name: "paid"; amount: string; asset: Token; payer?: string; card: CardMeta };

export default function Request() {
  const router = useRouter();
  const { displayName } = useSettings();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [asset, setAsset] = useState<Token>("SOL");
  const { solUsd } = usePrices();
  // Amounts are typed in dollars whenever we can price the token; otherwise in the token itself.
  const inUsd = asset === "USDC" || !!solUsd;
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [showQr, setShowQr] = useState(false);
  const liveRef = useRef<Live | null>(null);

  useEffect(() => {
    refreshPrices();
    return () => void stopBroadcast();
  }, []);

  /** The on-chain amount (token units) for what was typed. */
  const tokenAmount = (): string | null => {
    if (asset === "USDC") return normaliseAmount(amount, ASSET_DECIMALS.USDC);
    if (!solUsd) return normaliseAmount(amount, ASSET_DECIMALS.SOL);
    const usd = Number(normaliseAmount(amount, 2) ?? NaN);
    return toAmountString(usd / solUsd, 6);
  };

  const start = async () => {
    const amt = tokenAmount();
    if (!amt) return setPhase({ name: "form", error: "Enter an amount." });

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
      speak(`Payment of ${formatMoney(live.amount, live.asset)} received.`);
      refreshBalances();
    },
    1000,
    phase.name === "live",
  );

  const valid = tokenAmount();
  const typedUsd = inUsd ? Number(normaliseAmount(amount, asset === "USDC" ? 6 : 2) ?? 0) : null;

  if (phase.name === "paid") {
    return (
      <PaidCelebration
        title="Received"
        amount={formatHeadline(phase.amount, phase.asset, solUsd)}
        subtitle={`${phase.asset === "SOL" ? `${formatMoney(phase.amount, "SOL")} · ` : ""}${phase.payer ? `from ${shortAddress(phase.payer)} · ` : ""}into ${phase.card.name}`}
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
            {formatHeadline(phase.amount, phase.asset, solUsd)}
          </Text>
          {phase.asset === "SOL" ? <Text style={{ color: colors.muted, fontSize: 16, fontFamily: fonts.medium }}>{formatMoney(phase.amount, "SOL")}</Text> : null}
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
          title={valid ? `Request ${inUsd && typedUsd ? formatUsd(typedUsd) : formatMoney(valid, asset)}` : "Request"}
          onPress={start}
          disabled={!valid}
        />
      }
    >
      <AmountInput
        value={amount}
        onChangeText={setAmount}
        prefix={inUsd ? "$" : undefined}
        suffix={inUsd ? undefined : "SOL"}
        caption={asset === "SOL" ? (valid && inUsd ? `≈ ${formatMoney(valid, "SOL")}` : solUsd ? "paid in SOL" : "paid in SOL · price unavailable") : "paid in USDC"}
        autoFocus
      />
      <TokenChips value={asset} options={["SOL", "USDC"] as Token[]} onChange={setAsset} />
      <CardPicker label="Into" />
      <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Dinner, tickets…" maxLength={60} />
      {phase.error ? <Status tone="error" text={phase.error} /> : null}
    </Screen>
  );
}
