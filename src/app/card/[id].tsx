import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, Switch, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { CardArt } from "@/components/CardArt";
import { Button, Field, Label, Screen, colors, fonts, radius, type } from "@/components/ui";
import { explorerAddressUrl } from "@/config";
import { formatSol, formatUsdc } from "@/lib/format";
import { renameCard, selectCard, setDefaultCard, useCards } from "@/lib/store";

export default function CardDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { cards, defaultId, balances } = useCards();
  const card = cards.find((c) => c.id === id);
  const [name, setName] = useState(card?.name ?? "");
  const [copied, setCopied] = useState(false);

  if (!card) {
    return (
      <Screen>
        <Text style={[type.body, { color: colors.muted }]}>This card doesn't exist any more.</Text>
      </Screen>
    );
  }

  const isDefault = card.id === defaultId;
  const b = balances[card.address];

  const copy = async () => {
    await Clipboard.setStringAsync(card.address);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Screen
      footer={
        <Button
          title={`Pay with ${card.name}`}
          icon="radio-outline"
          onPress={() => {
            selectCard(card.id);
            router.replace("/pay");
          }}
        />
      }
    >
      <Stack.Screen options={{ title: card.name }} />
      <View style={{ aspectRatio: 1.6, borderRadius: radius.lg, overflow: "hidden" }}>
        <CardArt seed={card.address} />
        <Svg style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "70%" }} width="100%" height="100%">
          <Defs>
            <LinearGradient id="detailScrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.bg} stopOpacity="0" />
              <Stop offset="1" stopColor={colors.bg} stopOpacity="0.85" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#detailScrim)" />
        </Svg>
        <View style={{ position: "absolute", left: 18, bottom: 14 }}>
          <Text style={{ color: "#fff", fontFamily: fonts.display, fontSize: 56, lineHeight: 58, letterSpacing: 0.5 }}>
            {b ? `£${formatUsdc(b.usdc)}` : "£—"}
          </Text>
          <Text style={{ color: "#fff", opacity: 0.85, fontFamily: fonts.semibold, fontSize: 14 }}>{b ? `${formatSol(b.sol)} SOL for fees` : "…"}</Text>
        </View>
      </View>

      <Field
        label="Card name"
        value={name}
        onChangeText={setName}
        onEndEditing={() => renameCard(card.id, name)}
        returnKeyType="done"
        maxLength={24}
      />

      <Pressable
        onPress={() => !isDefault && setDefaultCard(card.id)}
        style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}
        accessibilityRole="switch"
        accessibilityState={{ checked: isDefault }}
      >
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 17 }}>Default card</Text>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14, lineHeight: 19 }}>
            {isDefault
              ? "Always selected when you pay. Pick another card here to change it."
              : "Make this the card that's selected whenever you pay."}
          </Text>
        </View>
        <Switch
          value={isDefault}
          disabled={isDefault}
          onValueChange={(v) => {
            if (v) setDefaultCard(card.id);
          }}
          trackColor={{ true: colors.accent, false: colors.line }}
          thumbColor={isDefault ? colors.onAccent : colors.muted}
        />
      </Pressable>

      <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 14 }}>
        <Label>Receive to this card</Label>
        <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
          <View style={{ backgroundColor: "#fff", padding: 10, borderRadius: radius.md }}>
            <QRCode value={`solana:${card.address}`} size={104} />
          </View>
          <Text selectable style={[type.mono, { color: colors.text, flex: 1, fontSize: 13, lineHeight: 20 }]}>
            {card.address}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button title={copied ? "Copied" : "Copy address"} icon={copied ? "checkmark" : "copy-outline"} variant="secondary" onPress={copy} style={{ flex: 1, minHeight: 52 }} />
          <Button
            title="Explorer"
            icon="open-outline"
            variant="ghost"
            onPress={() => Linking.openURL(explorerAddressUrl(card.address))}
            style={{ flex: 1, minHeight: 52 }}
          />
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 }}>
        <Ionicons name="shield-checkmark-outline" size={16} color={colors.faint} />
        <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, flex: 1 }}>
          Its key never leaves this phone. Devnet demo money only.
        </Text>
      </View>
    </Screen>
  );
}
