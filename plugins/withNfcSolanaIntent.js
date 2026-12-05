// Let Android open the app when it reads a Solana Pay NFC tag (NDEF URI with the solana:
// scheme) while the app isn't open. Expo's intentFilters prefixes action names, so this
// writes the real android.nfc.action.NDEF_DISCOVERED filter itself.
const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

module.exports = function withNfcSolanaIntent(config) {
  return withAndroidManifest(config, (config) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(config.modResults);
    activity["intent-filter"] = activity["intent-filter"] ?? [];
    const exists = activity["intent-filter"].some((f) =>
      (f.action ?? []).some((a) => a.$["android:name"] === "android.nfc.action.NDEF_DISCOVERED"),
    );
    if (!exists) {
      activity["intent-filter"].push({
        action: [{ $: { "android:name": "android.nfc.action.NDEF_DISCOVERED" } }],
        category: [{ $: { "android:name": "android.intent.category.DEFAULT" } }],
        data: [{ $: { "android:scheme": "solana" } }],
      });
    }
    return config;
  });
};
