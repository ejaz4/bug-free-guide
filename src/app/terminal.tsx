// Merchant terminal: poll the merchant API for the next order, broadcast its
// Solana Pay URL over HCE, poll /api/confirm, celebrate, repeat.
// If the API is unreachable, fall back to a manual amount (confirmed on-chain).
import Ionicons from "@expo/vector-icons/Ionicons";
import { RecordingPresets, requestRecordingPermissionsAsync, useAudioRecorder } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AmountInput } from "@/components/AmountInput";
import { NfcPulse } from "@/components/NfcPulse";
import { PaidCelebration } from "@/components/PaidCelebration";
import { Button, Field, Label, Status, colors, fonts, radius, type } from "@/components/ui";
import { USDC_MINT } from "@/config";
import { formatMoney, normaliseAmount, shortAddress } from "@/lib/format";
import { startBroadcast, stopBroadcast } from "@/lib/hce";
import { ApiUnreachableError, confirmPayment, getNextOrder } from "@/lib/merchantApi";
import { buildPaymentUrl, findByReference, newReference } from "@/lib/solana";
import { addActivity, defaultCard, refreshBalances, useSettings } from "@/lib/store";
import { usePoll } from "@/lib/usePoll";
import { speak, transcribe } from "@/lib/voice";

type Order = {
  id: string;
  url: string;
  amount: string;
  label?: string;
  message?: string;
  reference: string;
  /** "api" orders confirm via POST /api/confirm; "manual" ones via findByReference. */
  source: "api" | "manual";
};

type Phase =
  | { name: "waiting" }
  | { name: "manual" }
  | { name: "charging"; order: Order; tapped: boolean }
  | { name: "paid"; order: Order; payer?: string }
  | { name: "expired"; order: Order };

const UNREACHABLE_AFTER = 3; // consecutive failed polls before offering manual mode
const PAID_HOLD_MS = 4_000;

export default function Terminal() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { apiUrl, terminalId, displayName } = useSettings();
  const [phase, setPhase] = useState<Phase>({ name: "waiting" });
  const [apiError, setApiError] = useState<{ count: number; message: string } | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [manualAmount, setManualAmount] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [listening, setListening] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const done = useRef(new Set<string>()); // order ids already settled/expired
  const current = useRef<Order | null>(null);

  useEffect(() => () => void stopBroadcast(), []);

  const startListening = async () => {
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) return;
    await recorder.prepareToRecordAsync();
    recorder.record();
    setListening(true);
  };

  const stopListening = async () => {
    await recorder.stop();
    setListening(false);
    if (!recorder.uri) return;
    const text = await transcribe(recorder.uri);
    if (!text) return;
    const amountMatch = text.match(/\d+(\.\d{1,2})?/);
    if (amountMatch) setManualAmount(amountMatch[0]);
    setManualNote(text);
  };


  const charge = async (order: Order) => {
    current.current = order;
    setShowQr(false);
    setPhase({ name: "charging", order, tapped: false });
    try {
      await startBroadcast(order.url, (e) => {
        if (e.type !== "read") return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setPhase((p) => (p.name === "charging" ? { ...p, tapped: true } : p));
      });
    } catch {
      setShowQr(true);
    }
  };

  const finish = async (order: Order, result: "paid" | "expired", payer?: string, signature?: string) => {
    if (current.current?.id !== order.id) return;
    current.current = null;
    done.current.add(order.id);
    await stopBroadcast();
    if (result === "paid") {
      addActivity({ kind: "received", amount: order.amount, asset: "USDC", label: order.label ?? "Terminal sale", cardId: defaultCard()?.id, signature });
      setPhase({ name: "paid", order, payer });
      speak(`Payment of ${formatMoney(order.amount, "USDC")} received.`);
      refreshBalances();
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setPhase({ name: "expired", order });
    }
    setTimeout(() => setPhase((p) => (p.name === "paid" || p.name === "expired" ? { name: "waiting" } : p)), PAID_HOLD_MS);
  };

  // 1) Waiting: ask the API for the next order every second.
  usePoll(
    async () => {
      try {
        const o = await getNextOrder(apiUrl, terminalId);
        setApiError(null);
        if (!o || done.current.has(o.id)) return;
        await charge({ ...o, source: "api" });
      } catch (e: any) {
        const message = e instanceof ApiUnreachableError ? e.message : `Bad response: ${e?.message ?? e}`;
        setApiError((prev) => ({ count: (prev?.count ?? 0) + 1, message }));
      }
    },
    1000,
    phase.name === "waiting",
  );

  // 2) Charging: confirm via API (or chain, for manual orders) every second.
  usePoll(
    async () => {
      const order = current.current;
      if (!order) return;
      if (order.source === "api") {
        const r = await confirmPayment(apiUrl, order.reference);
        if (r.status !== "pending") await finish(order, r.status, r.payer, r.signature);
      } else {
        const r = await findByReference(order.reference);
        if (r.status === "paid") await finish(order, "paid", r.payer, r.signature);
      }
    },
    1000,
    phase.name === "charging",
  );

  const startManual = async () => {
    const amount = normaliseAmount(manualAmount);
    if (!amount) return;
    const reference = newReference();
    const memo = `${terminalId}-${Date.now().toString(36)}`;
    const url = buildPaymentUrl({
      recipient: defaultCard()!.address,
      amount,
      splToken: USDC_MINT,
      reference,
      label: displayName,
      message: manualNote.trim() || undefined,
      memo,
    });
    await charge({ id: memo, url, amount, label: displayName, message: manualNote.trim() || undefined, reference, source: "manual" });
  };

  const cancelCharge = async () => {
    const order = current.current;
    current.current = null;
    await stopBroadcast();
    if (order?.source === "api") done.current.add(order.id); // don't immediately re-show it
    setPhase(order?.source === "manual" ? { name: "manual" } : { name: "waiting" });
  };

  // ---------------------------------------------------------------- render
  if (phase.name === "paid") {
    return (
      <PaidCelebration
        title="Paid"
        amount={formatMoney(phase.order.amount)}
        subtitle={[phase.order.label, phase.payer && `from ${shortAddress(phase.payer)}`].filter(Boolean).join(" · ")}
        artSeed={defaultCard()?.address ?? phase.order.id}
        cardName={defaultCard()?.name}
        actionLabel="Next customer"
        onAction={() => setPhase({ name: "waiting" })}
      />
    );
  }

  const exit = (
    <Pressable
      onPress={() => router.back()}
      hitSlop={12}
      style={{ alignSelf: "flex-start", padding: 10, borderRadius: radius.pill, backgroundColor: colors.card }}
    >
      <Ionicons name="close" size={22} color={colors.text} />
    </Pressable>
  );
  const shell = (children: React.ReactNode, footer?: React.ReactNode) => (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16, paddingHorizontal: 20, gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        {exit}
        <Text style={{ color: colors.muted, fontSize: 15, fontFamily: fonts.body }}>
          Terminal {terminalId}
          {phase.name === "manual" || current.current?.source === "manual" ? " · manual" : ""}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 16 }}>{children}</View>
      {footer ? <View style={{ gap: 12 }}>{footer}</View> : null}
    </View>
  );

  if (phase.name === "charging" || phase.name === "expired") {
    const { order } = phase;
    const expired = phase.name === "expired";
    return shell(
      <>
        <View style={{ alignItems: "center", gap: 4, marginTop: 8 }}>
          {expired ? <Status tone="error" text="This order expired before it was paid." /> : null}
          <Text
            style={{ color: colors.text, fontSize: 80, lineHeight: 90, fontFamily: fonts.display, letterSpacing: -2.5 }}
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {formatMoney(order.amount)}
          </Text>
          {order.label ? <Text style={{ color: colors.text, fontSize: 22, fontFamily: fonts.bold }}>{order.label}</Text> : null}
          {order.message ? (
            <Text style={{ color: colors.muted, fontSize: 18, textAlign: "center", fontFamily: fonts.body }}>{order.message}</Text>
          ) : null}
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          {showQr ? (
            <View style={{ backgroundColor: "#fff", padding: 18, borderRadius: radius.lg }}>
              <QRCode value={order.url} size={240} />
            </View>
          ) : (
            <NfcPulse size={120} active={!expired} tapped={phase.name === "charging" && phase.tapped} />
          )}
        </View>
        {!expired && (
          <Text style={{ color: colors.muted, fontFamily: fonts.medium, fontSize: 16, textAlign: "center", minHeight: 24 }}>
            {phase.tapped ? "Got it. Confirming payment…" : "Hold your phone near this one"}
          </Text>
        )}
      </>,
      expired ? null : (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Button
            title={showQr ? "NFC" : "QR code"}
            variant="secondary"
            onPress={() => setShowQr((v) => !v)}
            style={{ flex: 1 }}
          />
          <Button title="Cancel" variant="ghost" onPress={cancelCharge} style={{ flex: 1 }} />
        </View>
      ),
    );
  }

  if (phase.name === "manual") {
    const valid = normaliseAmount(manualAmount);
    return shell(
      <>
        <Text style={[type.title, { color: colors.text }]}>Manual charge</Text>
        <Text style={{ color: colors.muted, fontSize: 15, fontFamily: fonts.body }}>
          Paid into your default card and confirmed on-chain.
        </Text>
        <AmountInput value={manualAmount} onChangeText={setManualAmount} autoFocus />
        <Field label="Description (optional)" value={manualNote} onChangeText={setManualNote} placeholder="2× coffee" />
        <Button
          title={listening ? "Stop — transcribing…" : "🎤 Say the amount and item"}
          variant="secondary"
          onPress={listening ? stopListening : startListening}
        />
      </>,
      <>
        <Button title={valid ? `Charge ${formatMoney(valid)}` : "Charge"} onPress={startManual} disabled={!valid} />
        <Button title="Back to API orders" variant="ghost" onPress={() => setPhase({ name: "waiting" })} />
      </>,
    );
  }

  // waiting
  const unreachable = (apiError?.count ?? 0) >= UNREACHABLE_AFTER;
  return shell(
    <>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 28 }}>
        <NfcPulse size={90} active={!unreachable} />
        <View style={{ alignItems: "center", gap: 8 }}>
          <Text style={[type.title, { color: colors.text, textAlign: "center" }]}>
            {unreachable ? "Merchant API offline" : "Waiting for an order"}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 16, textAlign: "center", fontFamily: fonts.body }}>
            {unreachable ? apiError!.message : "New bills from the till will appear here automatically."}
          </Text>
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Label>API</Label>
        <Text style={[type.mono, { color: unreachable ? colors.danger : colors.muted }]}>
          {apiUrl}/api/terminal/{terminalId}/next
        </Text>
      </View>
    </>,
    <Button
      title="Enter amount manually"
      variant={unreachable ? "primary" : "secondary"}
      onPress={() => setPhase({ name: "manual" })}
    />,
  );
}
