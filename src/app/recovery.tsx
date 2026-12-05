import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { PhraseGrid } from "@/components/PhraseGrid";
import { Screen, colors, fonts } from "@/components/ui";
import { getRecoveryPhrase } from "@/lib/solana";

/** Settings → Show recovery phrase. */
export default function Recovery() {
  const [phrase, setPhrase] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    getRecoveryPhrase().then(setPhrase);
  }, []);

  return (
    <Screen>
      <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.4 }}>Your recovery phrase</Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 16, lineHeight: 23 }}>
        These words back up every card made on this phone. Anyone who sees them can spend your money, so check nobody's looking.
      </Text>
      {phrase === undefined ? null : phrase ? (
        <PhraseGrid phrase={phrase} />
      ) : (
        <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 18 }}>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 15, lineHeight: 22 }}>
            This phone has no recovery phrase: your cards were imported with private keys.
          </Text>
        </View>
      )}
      <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 }}>
        Cards imported with a private key aren't covered by these words. Keep those keys separately.
      </Text>
    </Screen>
  );
}
