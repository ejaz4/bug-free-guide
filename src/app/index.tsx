// Home, wallet-style: cards in a centred carousel with the neighbours' edges
// showing; the centred card is the one that pays. The NFC reader is armed while
// Home is on screen, so you just hold the phone near a reader.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions, type FlatList } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandMark } from "@/components/BrandMark";
import { ReadyToPay } from "@/components/ReadyToPay";
import { CARD_RATIO, NewCardTile, WallCard } from "@/components/WallCard";
import { Button, colors, fonts } from "@/components/ui";
import { formatMoney, timeAgo } from "@/lib/format";
import { setPendingPayUrl } from "@/lib/pendingPay";
import { cancelScan, getNfcState, openNfcSettings, readSolanaUrl, type NfcState } from "@/lib/reader";
import { MOCK_CHAIN } from "@/lib/solana";
import { cardById, loadCards, refreshBalances, selectCard, useActivity, useCards, useSettings, type CardMeta } from "@/lib/store";

const GAP = 12;
const PEEK = 20; // visible edge of the previous / next card
type Item = CardMeta | { id: "__new" };

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { cards, selectedId, defaultId, balances, loaded } = useCards();
  const { displayName } = useSettings();
  const activity = useActivity();
  const listRef = useRef<FlatList<Item>>(null);
  const scrollX = useSharedValue(0);
  const [nfc, setNfc] = useState<NfcState | null>(null);
  const [page, setPage] = useState(0);

  const itemW = W - 2 * (PEEK + GAP);
  const snap = itemW + GAP;
  const side = (W - itemW) / 2;
  const data: Item[] = useMemo(() => [...cards, { id: "__new" as const }], [cards]);
  const selected = cardById(selectedId) ?? cardById(defaultId) ?? cards[0] ?? null;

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
    setPage(i);
    if (Math.round(scrollX.value / snap) !== i) listRef.current?.scrollToOffset({ offset: i * snap, animated: true });
  }, [selected?.id, cards.length, snap]);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  const settle = (x: number) => {
    const i = Math.round(x / snap);
    setPage(i);
    const card = cards[i];
    if (card) selectCard(card.id);
  };

  const onNewTile = page >= cards.length;
  const initials = displayName.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "SS";

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshBalances} tintColor={colors.accent} colors={[colors.accent]} progressBackgroundColor={colors.card} />}
      >
        {/* Top app bar */}
        <View style={{ paddingHorizontal: 20, height: 56, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <BrandMark size={28} />
          <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 22, flex: 1 }} numberOfLines={1}>
            Solana Swipe
          </Text>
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
              data={data}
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
                <View style={{ marginRight: index === data.length - 1 ? 0 : GAP }}>
                  {item.id === "__new" ? (
                    <NewCardTile width={itemW} onPress={() => router.push("/card/new")} />
                  ) : (
                    <WallCard
                      card={item as CardMeta}
                      index={index}
                      width={itemW}
                      snap={snap}
                      scrollX={scrollX}
                      balance={balances[(item as CardMeta).address]}
                      onPress={() =>
                        item.id === selected?.id
                          ? router.push({ pathname: "/card/[id]", params: { id: item.id } })
                          : listRef.current?.scrollToOffset({ offset: index * snap, animated: true })
                      }
                      onLongPress={() => router.push({ pathname: "/card/[id]", params: { id: item.id } })}
                    />
                  )}
                </View>
              )}
            />
          ) : (
            <View style={{ height: Math.round(itemW / CARD_RATIO) + 20, width: itemW, marginLeft: side, borderRadius: 18, backgroundColor: colors.card }} />
          )}

          {/* Page dots */}
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 10 }}>
            {data.map((d, i) => (
              <View
                key={d.id}
                style={{ width: i === page ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? colors.text : colors.line }}
              />
            ))}
          </View>
        </View>

        {/* Pay state */}
        <View style={{ marginTop: 22, minHeight: 92, justifyContent: "center" }}>
          {onNewTile ? (
            <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 15, textAlign: "center" }}>
              Swipe back to a card to pay
            </Text>
          ) : (
            <ReadyToPay
              cardName={selected?.name}
              isDefault={selected?.id === defaultId}
              nfc={nfc}
              onPress={() => router.push("/pay")}
              onEnableNfc={openNfcSettings}
            />
          )}
        </View>

        {/* Actions */}
        <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 20, marginTop: 18 }}>
          <Button title="Receive" icon="arrow-down" variant="secondary" onPress={() => router.push("/request")} style={{ flex: 1 }} />
          <Button title="Merchant" icon="storefront-outline" variant="secondary" onPress={() => router.push("/terminal")} style={{ flex: 1 }} />
        </View>

        {/* Activity */}
        <View style={{ paddingHorizontal: 20, marginTop: 32, gap: 8 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 17 }}>Recent activity</Text>
          {activity.length === 0 ? (
            <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 15, lineHeight: 22, paddingVertical: 8 }}>
              Payments you make and receive show up here.
            </Text>
          ) : (
            <View>
              {activity.slice(0, 8).map((a) => {
                const received = a.kind === "received";
                const card = cardById(a.cardId);
                const name = a.label.replace(/^From /, "");
                return (
                  <View key={a.id} style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72 }}>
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
                        {received ? "Received" : "Paid"}
                        {card ? ` · ${card.name}` : ""} · {timeAgo(a.ts)}
                      </Text>
                    </View>
                    <Text style={{ color: received ? colors.positive : colors.text, fontFamily: fonts.semibold, fontSize: 16, fontVariant: ["tabular-nums"] }}>
                      {received ? "+" : "−"}
                      {formatMoney(a.amount, a.asset)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
        <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, textAlign: "center", marginTop: 28, paddingHorizontal: 20 }}>
          Solana devnet{MOCK_CHAIN ? " · demo money, not real funds" : ""}
        </Text>
      </ScrollView>
    </View>
  );
}
