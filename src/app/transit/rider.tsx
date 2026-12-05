import { useEffect, useState } from "react";
import { Alert, Linking, Text, View } from "react-native";
import { Badge, Button, Card, Label, Screen, Status, colors, type } from "@/components/ui";
import { CLUSTER, explorerTxUrl } from "@/config";
import { hceAvailable, startBroadcastText, stopBroadcast } from "@/lib/hce";
import { readTransitPayload } from "@/lib/reader";
import { getAddress } from "@/lib/solana";
import { payCharge, waitForConfirmation } from "@/lib/transit/chain";
import { buildCredential, buildReceipt, decodeMessage, encodeMessage, type ChargeMessage } from "@/lib/transit/protocol";
import { findStation } from "@/lib/transit/transit";
import { localKeypairAdapter } from "@/lib/transit/walletAdapter";

type Phase =
  | "idle"
  | "broadcasting-credential"
  | "reading-charge"
  | "charge-received"
  | "paying"
  | "paid"
  | "broadcasting-receipt"
  | "error";

export default function RiderScreen() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [charge, setCharge] = useState<ChargeMessage | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [address, setAddress] = useState<string | null>(null);

  useEffect(() => {
    getAddress().then(setAddress).catch(() => {});
    return () => {
      stopBroadcast().catch(() => {});
    };
  }, []);

  const fail = (e: unknown) => {
    setError(e instanceof Error ? e.message : String(e));
    setPhase("error");
  };

  const tapIn = async () => {
    if (!address) return;
    setError(null);
    setPhase("broadcasting-credential");
    try {
      const msg = encodeMessage(buildCredential(address));
      await startBroadcastText(msg);
    } catch (e) {
      fail(e);
    }
  };

  const waitForChargeAtExit = async () => {
    setError(null);
    setPhase("reading-charge");
    try {
      await stopBroadcast();
      const raw = await readTransitPayload("Hold near the validator to tap out");
      const msg = decodeMessage(raw);
      if (msg.kind !== "charge") throw new Error(`Expected a fare request, got "${msg.kind}"`);
      setCharge(msg);
      setPhase("charge-received");
    } catch (e) {
      fail(e);
    }
  };

  const pay = async () => {
    if (!charge) return;
    setPhase("paying");
    setError(null);
    try {
      const signer = await localKeypairAdapter.getSigner();
      const { signature: sig } = await payCharge(signer, charge.operator, charge.lamports, charge.chargeId);
      setSignature(sig);
      setPhase("paid");
    } catch (e) {
      fail(e);
    }
  };

  const sendReceipt = async () => {
    if (!charge || !signature) return;
    setPhase("broadcasting-receipt");
    setError(null);
    try {
      const msg = encodeMessage(buildReceipt({ chargeId: charge.chargeId, signature }));
      await startBroadcastText(msg);
      const status = await waitForConfirmation(signature, { timeoutMs: 45_000 });
      if (status === "failed") throw new Error("Transfer failed on-chain.");
      Alert.alert("Trip complete", `Payment ${status === "pending" ? "still confirming" : status}.`);
    } catch (e) {
      fail(e);
    }
  };

  const reset = async () => {
    await stopBroadcast().catch(() => {});
    setCharge(null);
    setSignature(null);
    setError(null);
    setPhase("idle");
  };

  return (
    <Screen topInset>
      <View style={{ gap: 4 }}>
        <Text style={[type.title, { color: colors.text }]}>Rider</Text>
        <Badge text={`${CLUSTER.toUpperCase()} · TfL-STYLE DEMO`} />
      </View>

      {!hceAvailable && (
        <Status
          text="NFC broadcast needs an Android dev build (npx expo run:android) on a real NFC device."
          tone="error"
        />
      )}

      {error && <Status text={error} tone="error" />}

      {phase === "idle" && (
        <Card style={{ gap: 12 }}>
          <Label>Step 1 — tap in</Label>
          <Text style={{ color: colors.muted }}>
            Broadcasts your wallet address to the validator. Hold your phone against the
            validator&apos;s phone until it confirms the read.
          </Text>
          <Button title="Start tap-in" onPress={tapIn} />
        </Card>
      )}

      {phase === "broadcasting-credential" && (
        <Card style={{ gap: 12 }}>
          <Status text="Broadcasting credential — hold near validator…" busy />
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            Once the validator confirms the read, move to the exit gate and tap again to get your fare.
          </Text>
          <Button title="I've tapped in — wait for fare at exit" onPress={waitForChargeAtExit} />
        </Card>
      )}

      {phase === "reading-charge" && <Status text="Waiting for a fare request…" busy />}

      {phase === "charge-received" && charge && (
        <Card style={{ gap: 12 }}>
          <Label>Fare request</Label>
          <Text style={{ color: colors.text, fontSize: 28, fontWeight: "700" }}>
            {(charge.lamports / 1_000_000_000).toFixed(6)} SOL
          </Text>
          <Text style={{ color: colors.muted }}>
            {findStation(charge.entryStation)?.name ?? charge.entryStation} →{" "}
            {findStation(charge.exitStation)?.name ?? charge.exitStation}
          </Text>
          <Text style={[type.mono, { color: colors.faint, fontSize: 12 }]}>charge {charge.chargeId}</Text>
          <Button title="Pay" onPress={pay} />
        </Card>
      )}

      {phase === "paying" && <Status text="Sending devnet SOL transfer…" busy />}

      {phase === "paid" && signature && (
        <Card style={{ gap: 12 }}>
          <Status text="Paid. Tap the validator again to deliver your receipt." tone="neutral" />
          <Text selectable style={[type.mono, { color: colors.muted, fontSize: 12 }]}>
            {signature}
          </Text>
          <Button variant="ghost" title="View on explorer" onPress={() => Linking.openURL(explorerTxUrl(signature))} />
          <Button title="Broadcast receipt" onPress={sendReceipt} />
        </Card>
      )}

      {phase === "broadcasting-receipt" && (
        <Status text="Broadcasting receipt and waiting for on-chain confirmation…" busy />
      )}

      {phase !== "idle" && <Button title="Reset" variant="ghost" onPress={reset} />}
    </Screen>
  );
}
