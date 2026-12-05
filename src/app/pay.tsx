import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Amount, Button, Raw, Screen, Status, colors } from "@/components/ui";
import { createResponse, type PaymentRequest, type PaymentStatus } from "@/lib/protocol";
import { cancelScan, scanRequest, sendResponse } from "@/lib/reader";

type Phase =
  | { name: "idle"; error?: string }
  | { name: "scanning" }
  | { name: "review"; request: PaymentRequest; raw: string; error?: string }
  | { name: "replying"; request: PaymentRequest; raw: string; status: PaymentStatus }
  | { name: "done"; request: PaymentRequest; status: PaymentStatus; raw: string };

export default function Pay() {
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const cancelled = useRef(false);

  useEffect(() => () => cancelScan(), []);

  const scan = async () => {
    cancelled.current = false;
    setPhase({ name: "scanning" });
    try {
      const { request, raw } = await scanRequest();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setPhase({ name: "review", request, raw });
    } catch (err: any) {
      if (cancelled.current) return setPhase({ name: "idle" });
      setPhase({ name: "idle", error: err?.message ?? "Scan failed. Try again." });
    }
  };

  const reply = async (request: PaymentRequest, raw: string, status: PaymentStatus) => {
    cancelled.current = false;
    setPhase({ name: "replying", request, raw, status });
    try {
      const res = await sendResponse(createResponse(request.id, status));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPhase({ name: "done", request, status, raw: res.raw });
    } catch (err: any) {
      setPhase({
        name: "review",
        request,
        raw,
        error: cancelled.current ? undefined : (err?.message ?? "Couldn't send. Tap again."),
      });
    }
  };

  const cancel = () => {
    cancelled.current = true;
    cancelScan();
  };

  if (phase.name === "scanning") {
    return (
      <Screen>
        <Status busy text="Hold the back of your phone against the receiver's phone." />
        <View style={{ marginTop: "auto" }}>
          <Button title="Cancel" variant="secondary" onPress={cancel} />
        </View>
      </Screen>
    );
  }

  if (phase.name === "review" || phase.name === "replying") {
    const { request } = phase;
    return (
      <Screen>
        <Text style={{ textAlign: "center", color: colors.muted, marginTop: 24 }}>
          Pay {request.payee}
        </Text>
        <Amount amount={request.amount} currency={request.currency} />
        {request.memo ? (
          <Text style={{ textAlign: "center", color: colors.muted }}>{request.memo}</Text>
        ) : null}

        {phase.name === "replying" ? (
          <Status
            busy
            text={`Tap the receiver again to send "${phase.status}".`}
          />
        ) : (
          phase.error && <Status text={phase.error} />
        )}

        <Raw label="Request read" value={phase.raw} />

        <View style={{ gap: 12, marginTop: "auto" }}>
          {phase.name === "replying" ? (
            <Button title="Cancel" variant="secondary" onPress={cancel} />
          ) : (
            <>
              <Button title="Approve" onPress={() => reply(request, phase.raw, "approved")} />
              <Button
                title="Decline"
                variant="secondary"
                onPress={() => reply(request, phase.raw, "declined")}
              />
              <Button title="Scan a different tag" variant="secondary" onPress={scan} />
            </>
          )}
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
          {ok ? "Sent approval" : "Sent decline"}
        </Text>
        <Amount amount={phase.request.amount} currency={phase.request.currency} />
        <Raw label="Response written" value={phase.raw} />
        <View style={{ marginTop: "auto" }}>
          <Button title="Done" onPress={() => setPhase({ name: "idle" })} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={{ fontSize: 15, color: colors.muted, lineHeight: 21 }}>
        Tap the receiver's phone to read their payment request. You'll confirm, then tap again to
        send your answer back.
      </Text>
      {phase.error && <Status text={phase.error} />}
      <View style={{ marginTop: "auto" }}>
        <Button title="Tap to pay" onPress={scan} />
      </View>
    </Screen>
  );
}
