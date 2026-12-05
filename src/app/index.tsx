import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge, Button, Card, Label, colors, radius, type } from "@/components/ui";
import { formatMoney, formatSol, formatUsdc, shortAddress, timeAgo } from "@/lib/format";
import { MOCK_CHAIN } from "@/lib/solana";
import { refreshWallet, useActivity, useSettings, useWallet } from "@/lib/store";

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { address, balances, loading, error } = useWallet();
  const { displayName } = useSettings();
  const activity = useActivity();
  const [copied, setCopied] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshWallet();
    }, []),
  );

  const copy = async () => {
    if (!address) return;
    await Clipboard.setStringAsync(address);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, gap: 24, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={loading && !!balances}
            onRefresh={refreshWallet}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressBackgroundColor={colors.card}
          />
        }
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ gap: 4 }}>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>{displayName}</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              <Badge text="DEVNET" />
              {MOCK_CHAIN && <Badge text="MOCK CHAIN" tone="muted" />}
            </View>
          </View>
          <Pressable
            onPress={() => router.push("/settings")}
            hitSlop={12}
            style={{ padding: 10, borderRadius: radius.pill, backgroundColor: colors.card }}
          >
            <Ionicons name="settings-outline" size={22} color={colors.text} />
          </Pressable>
        </View>

        <View style={{ gap: 8, paddingVertical: 8 }}>
          <Label>USDC balance</Label>
          <Text style={[type.hero, { color: colors.text }]} adjustsFontSizeToFit numberOfLines={1}>
            {balances ? formatUsdc(balances.usdc) : "—"}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 17 }}>
            {balances ? `${formatSol(balances.sol)} SOL` : loading ? "Loading…" : error ?? ""}
          </Text>
          <Pressable
            onPress={copy}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              alignSelf: "flex-start",
              marginTop: 8,
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: radius.pill,
              backgroundColor: colors.card,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={[type.mono, { color: colors.text, fontSize: 15 }]}>{shortAddress(address, 5)}</Text>
            <Ionicons
              name={copied ? "checkmark" : "copy-outline"}
              size={16}
              color={copied ? colors.accent : colors.muted}
            />
          </Pressable>
        </View>

        <View style={{ gap: 12 }}>
          <Button title="Pay" icon="↗" onPress={() => router.push("/pay")} style={{ minHeight: 72 }} />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Button
              title="Receive"
              icon="↙"
              variant="secondary"
              onPress={() => router.push("/request")}
              style={{ flex: 1, minHeight: 72 }}
            />
            <Button
              title="Merchant"
              icon="▣"
              variant="secondary"
              onPress={() => router.push("/terminal")}
              style={{ flex: 1, minHeight: 72 }}
            />
          </View>
          <Button
            title="Transit demo"
            icon="▤"
            variant="ghost"
            onPress={() => router.push("/transit")}
          />
        </View>

        <View style={{ gap: 12 }}>
          <Label>Recent activity</Label>
          {activity.length === 0 ? (
            <Card>
              <Text style={{ color: colors.muted, fontSize: 15 }}>
                Nothing yet. Receive or pay to see it here.
              </Text>
            </Card>
          ) : (
            <Card style={{ paddingVertical: 4, gap: 0 }}>
              {activity.slice(0, 10).map((a, i) => (
                <View
                  key={a.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 14,
                    paddingVertical: 14,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: colors.border,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: a.kind === "received" ? colors.accentDim : colors.raised,
                    }}
                  >
                    <Ionicons
                      name={a.kind === "received" ? "arrow-down" : "arrow-up"}
                      size={18}
                      color={a.kind === "received" ? colors.accent : colors.text}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
                      {a.label}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 13 }}>{timeAgo(a.ts)}</Text>
                  </View>
                  <Text
                    style={{
                      color: a.kind === "received" ? colors.accent : colors.text,
                      fontSize: 17,
                      fontWeight: "700",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {a.kind === "received" ? "+" : "−"}
                    {formatMoney(a.amount, a.asset)}
                  </Text>
                </View>
              ))}
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
