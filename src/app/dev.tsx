import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Button, Screen, colors } from "@/components/ui";
import { runSelfTest, type CheckResult } from "@/lib/dev/selfTest";

export default function Dev() {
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
      <View style={{ marginTop: "auto" }}>
        <Button title="Run again" onPress={run} disabled={running} />
      </View>
    </Screen>
  );
}
