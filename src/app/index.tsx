// Home, wallet-style: cards in a centred carousel with the neighbours' edges
// showing; the centred card is the one that pays. The NFC reader is armed while
// Home is on screen, so you just hold the phone near a reader.
import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions, type FlatList } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandMark } from "@/components/BrandMark";
import { ReadyToPay } from "@/components/ReadyToPay";
import { CARD_RATIO, WallCard } from "@/components/WallCard";
import { colors, fonts } from "@/components/ui";
import { explorerTxUrl } from "@/config";
import { formatMoney, timeAgo } from "@/lib/format";
import { setPendingPayUrl } from "@/lib/pendingPay";
import { cancelScan, getNfcState, openNfcSettings, readSolanaUrl, type NfcState } from "@/lib/reader";
import { MOCK_CHAIN } from "@/lib/solana";
import { cardById, loadCards, refreshBalances, selectCard, useActivity, useCards, useSettings, type CardMeta } from "@/lib/store";

const GAP = 12;
const PEEK = 20; // visible edge of the previous / next card

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { cards, selectedId, defaultId, balances, loaded } = useCards();
  const { displayName } = useSettings();
  const listRef = useRef<FlatList<CardMeta>>(null);
  const scrollX = useSharedValue(0);
  const [nfc, setNfc] = useState<NfcState | null>(null);

  const itemW = W - 2 * (PEEK + GAP);
  const snap = itemW + GAP;
  const side = (W - itemW) / 2;
  const selected = cardById(selectedId) ?? cardById(defaultId) ?? cards[0] ?? null;
  const activity = useActivity(selected?.address); // the card in front's own activity

  useEffect(() => {
    loadCards();
  }, []);

  // Armed reader: while Home is focused, wait for a Solana Pay tag and hand it to Pay.
  useFocusEffect(
    useCallback(() => {
      refreshBalances();
      let cancelled = false;
      (async () => {
        const state = await getNfcState();
        if (cancelled) return;
        setNfc(state);
        if (state !== "ready") return;
        while (!cancelled) {
          try {
            const url = await readSolanaUrl();
            if (cancelled) return;
            setPendingPayUrl(url);
            router.push("/pay");
            return;
          } catch {
            if (cancelled) return;
            await new Promise((r) => setTimeout(r, 600));
          }
        }
      })();
      return () => {
        cancelled = true;
        cancelScan();
      };
    }, []),
  );

  // Keep the carousel in step with the selection (e.g. back to the default after paying).
  useEffect(() => {
    const i = cards.findIndex((c) => c.id === selected?.id);
    if (i < 0) return;
    if (Math.round(scrollX.value / snap) !== i) listRef.current?.scrollToOffset({ offset: i * snap, animated: true });
  }, [selected?.id, cards.length, snap]);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  const settle = (x: number) => {
    const card = cards[Math.round(x / snap)];
    if (card) selectCard(card.id);
  };

  const initials = displayName.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "SS";

  // First run: no wallet yet, so set one up.
  if (loaded && cards.length === 0) return <Redirect href="/onboarding" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 16 + 56 + 24 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshBalances} tintColor={colors.accent} colors={[colors.accent]} progressBackgroundColor={colors.card} />}
      >
        {/* Top app bar */}
        <View style={{ paddingHorizontal: 20, height: 56, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View accessible accessibilityRole="header" accessibilityLabel="Solana Swipe" style={{ flex: 1 }}>
            <BrandMark size={36} />
          </View>
          <Pressable
            onPress={() => router.push("/settings")}
            accessibilityLabel="Settings"
            hitSlop={8}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tonal, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: colors.onTonal, fontFamily: fonts.semibold, fontSize: 15 }}>{initials}</Text>
          </Pressable>
        </View>

        {/* Card carousel */}
        <View style={{ marginTop: 16 }}>
          {loaded ? (
            <Animated.FlatList
              ref={listRef as any}
              data={cards}
              horizontal
              keyExtractor={(i) => i.id}
              showsHorizontalScrollIndicator={false}
              snapToInterval={snap}
              decelerationRate="fast"
              contentContainerStyle={{ paddingHorizontal: side, paddingVertical: 10 }}
              onScroll={onScroll}
              scrollEventThrottle={16}
              onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}
              getItemLayout={(_, index) => ({ length: snap, offset: snap * index, index })}
              initialScrollIndex={Math.max(0, cards.findIndex((c) => c.id === selected?.id))}
              renderItem={({ item, index }) => (
                <View style={{ marginRight: index === cards.length - 1 ? 0 : GAP }}>
                  <WallCard
                    seed={item.address}
                    name={item.name}
                    index={index}
                    width={itemW}
                    snap={snap}
                    scrollX={scrollX}
                    balance={balances[item.address]}
                    onPress={() =>
                      item.id === selected?.id
                        ? router.push({ pathname: "/card/[id]", params: { id: item.id } })
                        : listRef.current?.scrollToOffset({ offset: index * snap, animated: true })
                    }
                    onLongPress={() => router.push({ pathname: "/card/[id]", params: { id: item.id } })}
                  />
                </View>
              )}
            />
          ) : (
            <View style={{ height: Math.round(itemW / CARD_RATIO) + 20, width: itemW, marginLeft: side, borderRadius: 18, backgroundColor: colors.card }} />
          )}

          {/* Quiet, always-there pay state, like a wallet's "Hold to reader" */}
          <View style={{ marginTop: 4 }}>
            <ReadyToPay nfc={nfc} onPress={() => router.push("/pay")} onEnableNfc={openNfcSettings} />
          </View>
        </View>

        {/* Things you can do, as wallet tiles */}
        <View style={{ paddingHorizontal: 16, marginTop: 20, gap: 10 }}>
          <Tile
            icon="arrow-down"
            title="Receive money"
            subtitle={`Ask someone to pay ${selected?.name ?? "your card"}`}
            onPress={() => router.push("/request")}
          />
        </View>

        {/* Activity */}
        <View style={{ paddingHorizontal: 20, marginTop: 32, gap: 8 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 17 }}>Recent activity</Text>
          {activity.length === 0 ? (
            <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 15, lineHeight: 22, paddingVertical: 8 }}>
              Payments you make and receive show up here.{MOCK_CHAIN ? " This build runs on Solana devnet with demo money." : ""}
            </Text>
          ) : (
            <View>
              {activity.slice(0, 8).map((a) => {
                const received = a.kind === "received";
                const name = a.label.replace(/^From /, "");
                // Real on-chain payments open in Solana Explorer; demo ones (mock chain, or bills marked paid by hand) don't.
                const onChain = !MOCK_CHAIN && !!a.signature && !a.signature.startsWith("demo-");
                return (
                  <Pressable
                    key={a.id}
                    disabled={!onChain}
                    onPress={() => a.signature && Linking.openURL(explorerTxUrl(a.signature))}
                    accessibilityRole={onChain ? "link" : undefined}
                    accessibilityHint={onChain ? "Opens this payment in Solana Explorer" : undefined}
                    android_ripple={onChain ? { color: colors.raised } : undefined}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 16,
                      minHeight: 72,
                      marginHorizontal: -12,
                      paddingHorizontal: 12,
                      borderRadius: 16,
                      overflow: "hidden",
                      backgroundColor: pressed ? colors.raised : "transparent",
                    })}
                  >
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 15 }}>
                        {name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontFamily: fonts.medium, fontSize: 16 }} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14 }}>
                        {received ? "Received" : "Paid"} · {timeAgo(a.ts)}
                        {onChain ? (
                          <>
                            {"  "}
                            <Ionicons name="open-outline" size={13} color={colors.faint} />
                          </>
                        ) : null}
                      </Text>
                    </View>
                    <Text style={{ color: received ? colors.positive : colors.text, fontFamily: fonts.semibold, fontSize: 16, fontVariant: ["tabular-nums"] }}>
                      {received ? "+" : "−"}
                      {formatMoney(a.amount, a.asset)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
        {activity.length > 0 ? (
          <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, marginTop: 24, paddingHorizontal: 20, textAlign: "center" }}>
            Solana devnet{MOCK_CHAIN ? " · demo money, not real funds" : ""}
          </Text>
        ) : null}
      </ScrollView>

      {/* Extended FAB, like "Add to Wallet" */}
      <Pressable
        onPress={() => router.push("/card/new")}
        accessibilityRole="button"
        accessibilityLabel="Add a card"
        android_ripple={{ color: "rgba(255,255,255,0.12)" }}
        style={{
          position: "absolute",
          right: 16,
          bottom: insets.bottom + 16,
          height: 56,
          paddingHorizontal: 20,
          borderRadius: 16,
          backgroundColor: colors.tonal,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          overflow: "hidden",
          elevation: 4,
          shadowColor: "#000",
          shadowOpacity: 0.3,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        }}
      >
        <Ionicons name="add" size={22} color={colors.onTonal} />
        <Text style={{ color: colors.onTonal, fontFamily: fonts.semibold, fontSize: 15 }}>Add card</Text>
      </Pressable>
    </View>
  );
}

function Tile({ icon, title, subtitle, onPress }: { icon: React.ComponentProps<typeof Ionicons>["name"]; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={{ color: "rgba(255,255,255,0.06)" }}
      style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 76, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.card, overflow: "hidden" }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tonal, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={22} color={colors.onTonal} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.text, fontFamily: fonts.medium, fontSize: 16 }}>{title}</Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 13 }} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.faint} />
    </Pressable>
  );
}
