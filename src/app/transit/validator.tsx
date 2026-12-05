import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Badge, Button, Card, Field, Label, Screen, Status, colors, type } from "@/components/ui";
import { CLUSTER } from "@/config";
import { hceAvailable, startBroadcastText, stopBroadcast } from "@/lib/hce";
import { readTransitPayload } from "@/lib/reader";
import { shortAddress } from "@/lib/format";
import { verifyReceipt, waitForConfirmation } from "@/lib/transit/chain";
import { buildCharge, createNonceLedger, decodeMessage, encodeMessage } from "@/lib/transit/protocol";
import { STATIONS, calcFareLamports, findStation, newChargeId, tripStore, type Trip } from "@/lib/transit/transit";

const nonces = createNonceLedger();

type Phase = "idle" | "reading-credential" | "fare" | "broadcasting-charge" | "reading-receipt" | "verifying" | "done" | "error";

export default function ValidatorScreen() {
  const [stationId, setStationId] = useState(STATIONS[0].id);
  const [operator, setOperator] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [trips, setTrips] = useState<Trip[]>(tripStore.all());

  useEffect(() => {
    const unsubscribe = tripStore.subscribe(() => setTrips(tripStore.all()));
    return () => {
      unsubscribe();
    };
  }, []);
  useEffect(() => () => void stopBroadcast().catch(() => {}), []);

  const fail = (e: unknown) => {
    setError(e instanceof Error ? e.message : String(e));
    setPhase("error");
  };

  const tapIn = async () => {
    setError(null);
    setPhase("reading-credential");
    try {
      const raw = await readTransitPayload("Hold the rider's phone near this one — tap in");
      const msg = decodeMessage(raw);
      if (msg.kind !== "credential") throw new Error(`Expected a credential, got "${msg.kind}"`);
      if (!nonces.admit(msg.nonce)) throw new Error("This tap was already used (replay).");
      if (tripStore.findOpenByRider(msg.rider)) throw new Error("This rider already has an open trip.");

      const trip: Trip = {
        chargeId: newChargeId(),
        rider: msg.rider,
        entryStationId: stationId,
        status: "open",
        openedAt: Date.now(),
      };
      tripStore.openTrip(trip);
      setPhase("idle");
    } catch (e) {
      fail(e);
    }
  };

  const tapOut = async () => {
    if (!operator.trim()) {
      setError("Enter the operator wallet address first.");
      setPhase("error");
      return;
    }
    setError(null);
    setPhase("reading-credential");
    try {
      const raw = await readTransitPayload("Hold the rider's phone near this one — tap out");
      const msg = decodeMessage(raw);
      if (msg.kind !== "credential") throw new Error(`Expected a credential, got "${msg.kind}"`);
      const trip = tripStore.findOpenByRider(msg.rider);
      if (!trip) throw new Error("No open trip for this rider — did they tap in?");
      if (!nonces.admit(msg.nonce)) throw new Error("This tap was already used (replay).");

      const entry = findStation(trip.entryStationId);
      const exit = findStation(stationId);
      if (!entry || !exit) throw new Error("Unknown station.");
      const lamports = calcFareLamports(entry.zone, exit.zone);

      tripStore.update(trip.chargeId, { exitStationId: stationId, lamports, status: "charged" });
      setActiveTrip({ ...trip, exitStationId: stationId, lamports, status: "charged" });
      setPhase("fare");
    } catch (e) {
      fail(e);
    }
  };

  const sendCharge = async () => {
    if (!activeTrip || activeTrip.lamports === undefined) return;
    setPhase("broadcasting-charge");
    setError(null);
    try {
      const msg = encodeMessage(
        buildCharge({
          chargeId: activeTrip.chargeId,
          lamports: activeTrip.lamports,
          operator: operator.trim(),
          entryStation: activeTrip.entryStationId,
          exitStation: activeTrip.exitStationId!,
        }),
      );
      await startBroadcastText(msg);
    } catch (e) {
      fail(e);
    }
  };

  const waitForReceipt = async () => {
    if (!activeTrip) return;
    setPhase("reading-receipt");
    setError(null);
    try {
      await stopBroadcast();
      const raw = await readTransitPayload("Hold the rider's phone near this one again — receipt");
      const msg = decodeMessage(raw);
      if (msg.kind !== "receipt") throw new Error(`Expected a receipt, got "${msg.kind}"`);
      if (msg.chargeId !== activeTrip.chargeId) throw new Error("Receipt is for a different charge.");
      if (!nonces.admit(msg.nonce)) throw new Error("This receipt was already used (replay).");

      setPhase("verifying");
      await waitForConfirmation(msg.signature, { timeoutMs: 45_000 });
      const verified = await verifyReceipt(msg.signature, {
        operator: operator.trim(),
        lamports: activeTrip.lamports!,
        memo: activeTrip.chargeId,
      });

      tripStore.update(activeTrip.chargeId, {
        signature: verified.signature,
        status: "confirmed",
        closedAt: Date.now(),
      });
      setPhase("done");
    } catch (e) {
      if (activeTrip) tripStore.update(activeTrip.chargeId, { status: "failed", error: String(e) });
      fail(e);
    }
  };

  const reset = async () => {
    await stopBroadcast().catch(() => {});
    setActiveTrip(null);
    setError(null);
    setPhase("idle");
  };

  return (
    <Screen topInset>
      <View style={{ gap: 4 }}>
        <Text style={[type.title, { color: colors.text }]}>Validator</Text>
        <Badge text={`${CLUSTER.toUpperCase()} · TfL-STYLE DEMO`} />
      </View>

      {!hceAvailable && (
        <Status text="NFC needs an Android dev build on a real NFC device." tone="error" />
      )}
      {error && <Status text={error} tone="error" />}

      <Card style={{ gap: 12 }}>
        <Label>This gate&apos;s station</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {STATIONS.map((s) => (
            <Button
              key={s.id}
              title={`${s.name} (z${s.zone})`}
              variant={s.id === stationId ? "primary" : "secondary"}
              onPress={() => setStationId(s.id)}
            />
          ))}
        </View>
        <Field
          label="Operator wallet (receives fares)"
          value={operator}
          onChangeText={setOperator}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Base58 address"
          hint="Manually entered for this demo — see TRANSIT_INTEGRATION.md."
        />
      </Card>

      {phase === "idle" && (
        <Card style={{ gap: 12 }}>
          <Button title="Tap in" onPress={tapIn} />
          <Button title="Tap out" variant="secondary" onPress={tapOut} />
        </Card>
      )}

      {phase === "reading-credential" && <Status text="Waiting for a tap…" busy />}

      {phase === "fare" && activeTrip && (
        <Card style={{ gap: 12 }}>
          <Label>Fare</Label>
          <Text style={{ color: colors.text, fontSize: 28, fontWeight: "700" }}>
            {((activeTrip.lamports ?? 0) / 1_000_000_000).toFixed(6)} SOL
          </Text>
          <Text style={{ color: colors.muted }}>
            {findStation(activeTrip.entryStationId)?.name} → {findStation(activeTrip.exitStationId!)?.name}
          </Text>
          <Button title="Broadcast fare to rider" onPress={sendCharge} />
        </Card>
      )}

      {phase === "broadcasting-charge" && (
        <Card style={{ gap: 12 }}>
          <Status text="Broadcasting fare — hold the rider's phone near this one…" busy />
          <Button title="Rider has the fare — wait for receipt" onPress={waitForReceipt} />
        </Card>
      )}

      {phase === "reading-receipt" && <Status text="Waiting for the paid receipt…" busy />}
      {phase === "verifying" && <Status text="Verifying the on-chain transfer…" busy />}
      {phase === "done" && <Status text="Verified. Gate open." />}

      {phase !== "idle" && <Button title="Reset" variant="ghost" onPress={reset} />}

      <View style={{ gap: 8 }}>
        <Label>Open / recent trips (this device only)</Label>
        {trips.length === 0 ? (
          <Card>
            <Text style={{ color: colors.muted }}>No trips yet.</Text>
          </Card>
        ) : (
          trips.slice(0, 10).map((t) => (
            <Card key={t.chargeId} style={{ gap: 4 }}>
              <Text style={{ color: colors.text, fontWeight: "600" }}>
                {shortAddress(t.rider)} · {t.status}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 13 }}>
                {findStation(t.entryStationId)?.name}
                {t.exitStationId ? ` → ${findStation(t.exitStationId)?.name}` : ""}
                {t.lamports !== undefined ? ` · ${(t.lamports / 1_000_000_000).toFixed(6)} SOL` : ""}
              </Text>
            </Card>
          ))
        )}
      </View>
    </Screen>
  );
}
