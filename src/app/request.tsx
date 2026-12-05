// Receive: enter an amount, broadcast a Solana Pay URL over HCE (+ QR), poll
// findByReference until it lands, then celebrate.
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { AmountInput } from "@/components/AmountInput";
import { NfcPulse } from "@/components/NfcPulse";
import { PaidCelebration } from "@/components/PaidCelebration";
import { Button, Field, Screen, Status, colors, radius } from "@/components/ui";
import { USDC_MINT } from "@/config";
import { formatMoney, normaliseAmount, shortAddress } from "@/lib/format";
import { startBroadcast, stopBroadcast } from "@/lib/hce";
import { buildPaymentUrl, findByReference, getAddress, newReference } from "@/lib/solana";
import { addActivity, refreshWallet, useSettings } from "@/lib/store";
import { usePoll } from "@/lib/usePoll";

type Live = { url: string; amount: string; reference: string; tapped: boolean; nfcError?: string };
type Phase =
  | { name: "form"; error?: string }
  | ({ name: "live" } & Live)
  | { name: "paid"; amount: string; payer?: string };

export default function Request() {
  const router = useRouter();
  const { displayName } = useSettings();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [showQr, setShowQr] = useState(false);
  const liveRef = useRef<Live | null>(null);

  useEffect(() => () => void stopBroadcast(), []);

  const start = async () => {
    const amt = normaliseAmount(amount);
    if (!amt) return setPhase({ name: "form", error: "Enter an amount, up to 6 decimals." });

    const reference = newReference();
    const url = buildPaymentUrl({
      recipient: await getAddress(),
      amount: amt,
      splToken: USDC_MINT,
      reference,
      label: displayName,
      message: note.trim() || undefined,
    });
    const live: Live = { url, amount: amt, reference, tapped: false };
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
        label: r.payer ? `From ${shortAddress(r.payer)}` : "Payment received",
        signature: r.signature,
      });
      setPhase({ name: "paid", amount: live.amount, payer: r.payer });
      refreshWallet();
    },
    1000,
    phase.name === "live",
  );

  if (phase.name === "paid") {
    return (
      <PaidCelebration
        title="Received"
        amount={formatMoney(phase.amount)}
        subtitle={phase.payer ? `from ${shortAddress(phase.payer)}` : undefined}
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
          <Text style={{ color: colors.muted, fontSize: 17 }}>Requesting</Text>
          <Text style={{ color: colors.text, fontSize: 56, fontWeight: "800", letterSpacing: -1.5 }}>
            {formatMoney(phase.amount)}
          </Text>
          {note.trim() ? <Text style={{ color: colors.muted, fontSize: 16 }}>{note.trim()}</Text> : null}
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
    <Screen footer={<Button title={amount ? `Request ${formatMoney(normaliseAmount(amount) ?? 0)}` : "Request"} onPress={start} disabled={!normaliseAmount(amount)} />}>
      <AmountInput value={amount} onChangeText={setAmount} autoFocus />
      <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Dinner, tickets…" maxLength={60} />
      {phase.error ? <Status tone="error" text={phase.error} /> : null}
    </Screen>
  );
}
