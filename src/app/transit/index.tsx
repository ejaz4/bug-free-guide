import { useRouter } from "expo-router";
import { Text, View } from "react-native";
import { Button, Card, Screen, colors, type } from "@/components/ui";

export default function TransitHome() {
  const router = useRouter();
  return (
    <Screen topInset>
      <View style={{ gap: 4 }}>
        <Text style={[type.title, { color: colors.text }]}>Transit demo</Text>
        <Text style={{ color: colors.muted }}>
          A TfL-style transit proof of concept. Not affiliated with TfL, does not use the real TfL
          fare model, and cannot operate real TfL or EMV readers. See TRANSIT_INTEGRATION.md for
          what is real vs. simulated.
        </Text>
      </View>
      <Card style={{ gap: 12 }}>
        <Text style={{ color: colors.muted }}>Use two phones — one on each role.</Text>
        <Button title="I am the rider" onPress={() => router.push("/transit/rider")} />
        <Button title="I am the validator (gate)" variant="secondary" onPress={() => router.push("/transit/validator")} />
      </Card>
    </Screen>
  );
}
