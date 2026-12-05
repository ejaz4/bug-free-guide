// Registers react-native-hce's CardService (HostApduService) and writes the
// AID list it answers to. AID D2760000850101 = NFC Forum Type 4 Tag (NDEF).
// Lifted from react-hce-test / zap-payments, with the aid_list write awaited
// and resolved against the android project root instead of process.cwd().
const path = require("path");
const fs = require("fs");
const {
  AndroidConfig,
  XML,
  withAndroidManifest,
} = require("expo/config-plugins");

const SERVICE_NAME = "com.reactnativehce.services.CardService";

const NfcHceServiceXml = `
<service
  android:name="${SERVICE_NAME}"
  android:exported="true"
  android:enabled="false"
  android:permission="android.permission.BIND_NFC_SERVICE">
  <intent-filter>
    <action android:name="android.nfc.cardemulation.action.HOST_APDU_SERVICE"/>
    <category android:name="android.intent.category.DEFAULT"/>
  </intent-filter>
  <meta-data
    android:name="android.nfc.cardemulation.host_apdu_service"
    android:resource="@xml/aid_list"/>
</service>`;

function addHceFeature(androidManifest) {
  const manifest = androidManifest.manifest;
  if (!Array.isArray(manifest["uses-feature"])) manifest["uses-feature"] = [];
  const exists = manifest["uses-feature"].some(
    (item) => item.$["android:name"] === "android.hardware.nfc.hce",
  );
  if (!exists) {
    manifest["uses-feature"].push({
      $: {
        "android:name": "android.hardware.nfc.hce",
        "android:required": "true",
      },
    });
  }
  return androidManifest;
}

async function addHceService(androidManifest) {
  const application =
    AndroidConfig.Manifest.getMainApplicationOrThrow(androidManifest);
  if (!Array.isArray(application.service)) application.service = [];
  const exists = application.service.some(
    (item) => item.$["android:name"] === SERVICE_NAME,
  );
  if (!exists) {
    const parsed = await XML.parseXMLAsync(NfcHceServiceXml);
    application.service.push(parsed.service);
  }
  return androidManifest;
}

async function writeAidList(platformProjectRoot, appIds) {
  const dir = path.join(platformProjectRoot, "app/src/main/res/xml");
  fs.mkdirSync(dir, { recursive: true });
  await XML.writeXMLAsync({
    path: path.join(dir, "aid_list.xml"),
    xml: {
      "host-apdu-service": {
        $: {
          "xmlns:android": "http://schemas.android.com/apk/res/android",
          "android:description": "@string/app_name",
          "android:requireDeviceUnlock": "false",
        },
        "aid-group": [
          {
            $: {
              "android:category": "other",
              "android:description": "@string/app_name",
            },
            "aid-filter": appIds.map((id) => ({ $: { "android:name": id } })),
          },
        ],
      },
    },
  });
}

module.exports = function withReactNativeHce(config, { appIds }) {
  config = withAndroidManifest(config, async (config) => {
    config.modResults = addHceFeature(config.modResults);
    config.modResults = await addHceService(config.modResults);
    await writeAidList(config.modRequest.platformProjectRoot, appIds);
    return config;
  });
  return AndroidConfig.Permissions.withPermissions(config, [
    "android.permission.NFC",
  ]);
};
