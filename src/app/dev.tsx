import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Button, Screen, colors } from "@/components/ui";
import { runSelfTest, type CheckResult } from "@/lib/dev/selfTest";
import { setPendingPayUrl } from "@/lib/pendingPay";
import { buildPaymentUrl, newReference, splTokenFor, type Asset } from "@/lib/solana";

const TEST_RECIPIENT = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

export default function Dev() {
  const router = useRouter();
  const simulateTap = (asset: "USDC" | "SOL") => {
    setPendingPayUrl(
      buildPaymentUrl({
        recipient: TEST_RECIPIENT,
        amount: asset === "USDC" ? "4.5" : "0.25",
        splToken: splTokenFor(asset),
        reference: newReference(),
        label: "Coffee Cart",
        message: "Flat white & croissant",
        memo: "order-42",
      }),
    );
    router.push("/pay");
  };
  const [results, setResults] = useState<CheckResult[]>([]);
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    setResults([]);
    await runSelfTest((r) => setResults((prev) => [...prev, r]));
    setRunning(false);
  };

  useEffect(() => {
    run();
  }, []);

  const passed = results.filter((r) => r.ok).length;

  return (
    <Screen>
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: "700" }}>Kit self-test</Text>
      <Text style={{ color: colors.muted }}>
        {running ? "Running…" : `${passed}/${results.length} passed`}
      </Text>
      {results.map((r) => (
        <View
          key={r.name}
          style={{
            backgroundColor: colors.card,
            borderRadius: 12,
            padding: 14,
            gap: 4,
            borderLeftWidth: 4,
            borderLeftColor: r.ok ? colors.accent : colors.danger,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: "600" }}>
            {r.ok ? "✓" : "✗"} {r.name} <Text style={{ color: colors.muted }}>· {r.ms}ms</Text>
          </Text>
          <Text selectable style={{ color: colors.muted, fontFamily: "monospace", fontSize: 12 }}>
            {r.detail}
          </Text>
        </View>
      ))}
      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button title="Run again" onPress={run} disabled={running} />
        <Button title="Simulate tap: USDC request" variant="secondary" onPress={() => simulateTap("USDC")} />
        <Button title="Simulate tap: SOL request" variant="secondary" onPress={() => simulateTap("SOL")} />
      </View>
    </Screen>
  );
}
