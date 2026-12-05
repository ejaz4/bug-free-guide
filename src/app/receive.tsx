import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Amount, Button, Field, Raw, Screen, Status, colors } from "@/components/ui";
import { setTagText, startEmulating, stopEmulating, type HceEvent } from "@/lib/hce";
import { createRequest, decode, encode, type PaymentRequest } from "@/lib/protocol";

type Phase =
  | { name: "form" }
  | { name: "waiting"; request: PaymentRequest; reads: number }
  | { name: "done"; request: PaymentRequest; status: "approved" | "declined"; raw: string }
  | { name: "error"; message: string };

export default function Receive() {
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [payee, setPayee] = useState("Zap Merchant");
  const [memo, setMemo] = useState("");
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [lastWriteRaw, setLastWriteRaw] = useState<string | null>(null);

  // The HCE handler outlives renders, so it reads the live request from a ref.
  const requestRef = useRef<PaymentRequest | null>(null);

  useEffect(() => {
    return () => {
      stopEmulating();
    };
  }, []);

  const handleEvent = (e: HceEvent) => {
    const request = requestRef.current;
    if (!request) return;

    if (e.type === "read") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setPhase((p) => (p.name === "waiting" ? { ...p, reads: p.reads + 1 } : p));
      return;
    }

    if (e.type === "write") {
      setLastWriteRaw(e.text);
      const msg = decode(e.text);
      if (msg?.kind === "zap.res" && msg.id === request.id) {
        requestRef.current = null;
        stopEmulating();
        Haptics.notificationAsync(
          msg.status === "approved"
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Warning,
        );
        setPhase({ name: "done", request, status: msg.status, raw: e.text });
      } else {
        // Someone wrote junk or answered another request: put ours back.
        console.warn("[receive] ignoring write:", e.text);
        setTagText(encode(request)).catch((err) => console.warn("[receive] restore failed", err));
      }
    }
  };

  const start = async () => {
    const n = Number(amount.replace(",", "."));
    if (!Number.isFinite(n) || n <= 0) {
      setPhase({ name: "error", message: "Enter an amount greater than 0." });
      return;
    }
    const request = createRequest({
      amount: String(n),
      currency: currency.trim() || "EUR",
      payee: payee.trim() || "Zap Merchant",
      memo: memo.trim() || undefined,
    });
    try {
      requestRef.current = request;
      setLastWriteRaw(null);
      await startEmulating(encode(request), handleEvent);
      setPhase({ name: "waiting", request, reads: 0 });
    } catch (err: any) {
      requestRef.current = null;
      setPhase({ name: "error", message: err?.message ?? "Couldn't start card emulation." });
    }
  };

  const reset = async () => {
    requestRef.current = null;
    await stopEmulating();
    setPhase({ name: "form" });
  };

  if (phase.name === "waiting") {
    return (
      <Screen>
        <Text style={{ textAlign: "center", color: colors.muted, marginTop: 24 }}>
          {phase.request.payee}
        </Text>
        <Amount amount={phase.request.amount} currency={phase.request.currency} />
        {phase.request.memo ? (
          <Text style={{ textAlign: "center", color: colors.muted }}>{phase.request.memo}</Text>
        ) : null}
        <Status
          busy
          text={
            phase.reads === 0
              ? "Hold the payer's phone against the back of this one."
              : "Request read. Waiting for the payer to confirm and tap again…"
          }
        />
        <Raw label="Broadcasting" value={encode(phase.request)} />
        <Raw label="Last write (ignored)" value={lastWriteRaw} />
        <View style={{ marginTop: "auto" }}>
          <Button title="Cancel" variant="secondary" onPress={reset} />
        </View>
      </Screen>
    );
  }

  if (phase.name === "done") {
    const ok = phase.status === "approved";
    return (
      <Screen>
        <Text
          style={{
            textAlign: "center",
            fontSize: 28,
            fontWeight: "700",
            marginTop: 24,
            color: ok ? colors.accent : colors.danger,
          }}
        >
          {ok ? "Payment approved" : "Payment declined"}
        </Text>
        <Amount amount={phase.request.amount} currency={phase.request.currency} />
        <Raw label="Response received" value={phase.raw} />
        <View style={{ marginTop: "auto" }}>
          <Button title="New payment" onPress={reset} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Field
        label="Amount"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0.00"
        autoFocus
      />
      <Field label="Currency" value={currency} onChangeText={setCurrency} autoCapitalize="characters" />
      <Field label="Payee name" value={payee} onChangeText={setPayee} />
      <Field label="Memo (optional)" value={memo} onChangeText={setMemo} placeholder="Coffee" />
      {phase.name === "error" && <Status text={phase.message} />}
      <View style={{ marginTop: "auto" }}>
        <Button title="Request payment" onPress={start} />
      </View>
    </Screen>
  );
}
