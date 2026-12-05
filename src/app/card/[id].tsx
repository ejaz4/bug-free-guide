// Card details, wallet-style: thumbnail, title, then a plain list of actions.
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ContactlessMark } from "@/components/ContactlessMark";
import { RoundUpSection } from "@/components/RoundUpSection";
import { CardFace } from "@/components/WallCard";
import { colors, fonts, radius } from "@/components/ui";
import { SOL_FAUCET_URL, USDC_FAUCET_URL, explorerAddressUrl } from "@/config";
import { formatSol, formatUsd, formatUsdc } from "@/lib/format";
import { renameCard, selectCard, setDefaultCard, totalUsd, useCards, usePrices } from "@/lib/store";

export default function CardDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cards, defaultId, balances } = useCards();
  const { solUsd } = usePrices();
  const card = cards.find((c) => c.id === id);
  const [name, setName] = useState(card?.name ?? "");
  const [renaming, setRenaming] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!card) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 20 }}>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 16 }}>This card doesn't exist any more.</Text>
      </View>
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
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: "" }} />

      <CardFace seed={card.address} width={112} variant="thumb" />
      <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 28, marginTop: 16 }}>
        {card.name} •••• {card.address.slice(-4)}
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 15, marginTop: 4 }}>
        {b ? `${formatUsd(totalUsd(b, solUsd) ?? 0)} · ${formatSol(b.sol)} SOL${b.usdc ? ` · ${formatUsdc(b.usdc)} USDC` : ""}` : "…"}
      </Text>

      <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 16 }} />

      <Row icon={<ContactlessMark size={22} color={colors.muted} />} label="Default for contactless" onPress={() => !isDefault && setDefaultCard(card.id)}>
        <Switch
          value={isDefault}
          disabled={isDefault}
          onValueChange={(v) => {
            if (v) setDefaultCard(card.id);
          }}
          trackColor={{ true: colors.accent, false: colors.line }}
          thumbColor={isDefault ? colors.onAccent : colors.muted}
        />
      </Row>

      <RoundUpSection card={card} />

      {renaming ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 56 }}>
          <Ionicons name="pencil-outline" size={22} color={colors.muted} />
          <TextInput
            value={name}
            onChangeText={setName}
            autoFocus
            maxLength={24}
            returnKeyType="done"
            selectionColor={colors.accent}
            cursorColor={colors.accent}
            onEndEditing={() => {
              renameCard(card.id, name);
              setRenaming(false);
            }}
            style={{ flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 16, borderBottomWidth: 2, borderBottomColor: colors.accent, paddingVertical: 6 }}
          />
        </View>
      ) : (
        <Row icon="pencil-outline" label="Rename card" onPress={() => setRenaming(true)} />
      )}

      <Row
        icon="arrow-down"
        label="Request money to this card"
        onPress={() => {
          selectCard(card.id);
          router.push("/request");
        }}
      />
      <Row icon="qr-code-outline" label={showQr ? "Hide QR code" : "Show QR code"} onPress={() => setShowQr((v) => !v)} />
      {showQr ? (
        <View style={{ alignItems: "center", paddingVertical: 12 }}>
          <View style={{ backgroundColor: "#fff", padding: 14, borderRadius: radius.md }}>
            <QRCode value={`solana:${card.address}`} size={180} />
          </View>
        </View>
      ) : null}
      <Row icon={copied ? "checkmark" : "copy-outline"} label={copied ? "Address copied" : "Copy address"} onPress={copy} />
      <Row icon="open-outline" label="View on Solana Explorer" onPress={() => Linking.openURL(explorerAddressUrl(card.address))} />
      <Row
        icon="water-outline"
        label="Get devnet SOL (for fees)"
        onPress={async () => {
          await Clipboard.setStringAsync(card.address);
          Linking.openURL(SOL_FAUCET_URL);
        }}
      />
      <Row
        icon="cash-outline"
        label="Get devnet USDC"
        onPress={async () => {
          await Clipboard.setStringAsync(card.address);
          Linking.openURL(USDC_FAUCET_URL);
        }}
      />
      <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, marginTop: 2 }}>
        These copy this card's address; paste it into the faucet (choose Solana Devnet).
      </Text>

      <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 16 }} />
      <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 }}>
        Wallet address{"\n"}
        <Text selectable style={{ fontFamily: "monospace", color: colors.muted }}>
          {card.address}
        </Text>
      </Text>
      <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, marginTop: 12 }}>
        The key never leaves this phone. Devnet demo money only.
      </Text>
    </ScrollView>
  );
}

function Row({
  icon,
  label,
  onPress,
  children,
}: {
  icon: ComponentProps<typeof Ionicons>["name"] | ReactNode;
  label: string;
  onPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={{ color: "rgba(255,255,255,0.06)" }}
      style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 56, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 12 }}
    >
      <View style={{ width: 24, alignItems: "center" }}>
        {typeof icon === "string" ? <Ionicons name={icon as ComponentProps<typeof Ionicons>["name"]} size={22} color={colors.muted} /> : icon}
      </View>
      <Text style={{ flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 16 }}>{label}</Text>
      {children}
    </Pressable>
  );
}
