import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { Button, Screen, Status, colors } from "@/components/ui";
import { hceAvailable } from "@/lib/hce";
import { getNfcState, openNfcSettings, type NfcState } from "@/lib/reader";

export default function Home() {
  const router = useRouter();
  const [nfc, setNfc] = useState<NfcState | null>(null);

  useFocusEffect(
    useCallback(() => {
      getNfcState().then(setNfc);
    }, []),
  );

  return (
    <Screen>
      <View style={{ gap: 6, marginTop: 8 }}>
        <Text style={{ fontSize: 15, color: colors.muted, lineHeight: 21 }}>
          One phone requests a payment by emulating an NFC tag. The other reads it, approves or
          declines, and writes the answer back on a second tap.
        </Text>
      </View>

      {nfc === "unsupported" && <Status text="This device has no NFC." />}
      {nfc === "disabled" && (
        <>
          <Status text="NFC is turned off." />
          <Button title="Open NFC settings" variant="secondary" onPress={openNfcSettings} />
        </>
      )}
      {!hceAvailable && <Status text="Card emulation (HCE) is Android-only. Receiving is off here." />}

      <View style={{ gap: 12, marginTop: "auto" }}>
        <Button
          title="Receive a payment"
          onPress={() => router.push("/receive")}
          disabled={!hceAvailable || nfc === "unsupported"}
        />
        <Button
          title="Pay"
          variant="secondary"
          onPress={() => router.push("/pay")}
          disabled={nfc === "unsupported"}
        />
      </View>
    </Screen>
  );
}
