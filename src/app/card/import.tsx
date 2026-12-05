import { useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { ImportForm } from "@/components/ImportForm";
import { Field, Screen, colors, fonts } from "@/components/ui";

/** Settings → Import a wallet: add a wallet from another app as a new card. */
export default function ImportCard() {
  const router = useRouter();
  const [name, setName] = useState("Imported");
  return (
    <Screen>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 16, lineHeight: 23 }}>
        Add a wallet you use in another app as a card here.
      </Text>
      <Field label="Card name" value={name} onChangeText={setName} maxLength={24} />
      <ImportForm cardName={name.trim() || "Imported"} onDone={() => router.back()} />
    </Screen>
  );
}
