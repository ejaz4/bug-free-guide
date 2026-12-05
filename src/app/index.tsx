// Home: the card wall. Swipe to focus a card; the focused card is the one that
// pays. Pay / Receive / Merchant act on it. Pay again + recent activity below.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions, type FlatList } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CardArt } from "@/components/CardArt";
import { NewCardTile, WallCard } from "@/components/WallCard";
import { Badge, Button, RowHeading, colors, fonts, radius } from "@/components/ui";
import { formatMoney, timeAgo } from "@/lib/format";
import { MOCK_CHAIN } from "@/lib/solana";
import { cardById, loadCards, refreshBalances, selectCard, useActivity, useCards, type CardMeta } from "@/lib/store";

const GAP = 12;
type Item = CardMeta | { id: "__new" };

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { cards, selectedId, defaultId, balances, loaded } = useCards();
  const activity = useActivity();
  const listRef = useRef<FlatList<Item>>(null);
  const scrollX = useSharedValue(0);

  const itemW = Math.round(W * 0.78);
  const snap = itemW + GAP;
  const side = (W - itemW) / 2;
  const data: Item[] = useMemo(() => [...cards, { id: "__new" as const }], [cards]);
  const selected = cardById(selectedId) ?? cardById(defaultId) ?? cards[0] ?? null;

  useEffect(() => {
    loadCards();
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshBalances();
    }, []),
  );

  // Keep the wall's focus in step with the selection (e.g. reset to default after paying).
  useEffect(() => {
    const i = cards.findIndex((c) => c.id === selected?.id);
    if (i < 0) return;
    const current = Math.round(scrollX.value / snap);
    if (current !== i) listRef.current?.scrollToOffset({ offset: i * snap, animated: true });
  }, [selected?.id, cards.length, snap]);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  const settle = (x: number) => {
    const card = cards[Math.round(x / snap)];
    if (card) selectCard(card.id);
  };

  const people = useMemo(() => {
    const seen = new Map<string, string>();
    for (const a of activity) if (!seen.has(a.label)) seen.set(a.label, a.label.replace(/^From /, ""));
    return [...seen.entries()].slice(0, 8);
  }, [activity]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32, gap: 28 }}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={refreshBalances} tintColor={colors.accent} colors={[colors.accent]} progressBackgroundColor={colors.card} />
        }
      >
        <View style={{ paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.display, fontSize: 34, letterSpacing: 1.5, lineHeight: 36 }}>Solana Swipe</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              <Badge text="DEVNET" />
              {MOCK_CHAIN && <Badge text="DEMO MONEY" tone="muted" />}
            </View>
          </View>
          <Pressable
            onPress={() => router.push("/settings")}
            accessibilityLabel="Settings"
            hitSlop={8}
            style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
          >
            <Ionicons name="settings-outline" size={22} color={colors.text} />
          </Pressable>
        </View>

        <View style={{ gap: 14 }}>
          <View style={{ paddingHorizontal: 20, flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <RowHeading>Your cards</RowHeading>
            <Text style={{ color: colors.muted, fontFamily: fonts.semibold, fontSize: 13 }}>
              {cards.length > 1 ? "Swipe to choose who pays" : "Add cards to split your money"}
            </Text>
          </View>
          {loaded ? (
            <Animated.FlatList
              ref={listRef as any}
              data={data}
              horizontal
              keyExtractor={(i) => i.id}
              showsHorizontalScrollIndicator={false}
              snapToInterval={snap}
              decelerationRate="fast"
              contentContainerStyle={{ paddingHorizontal: side, paddingVertical: 8 }}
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
                      isDefault={item.id === defaultId}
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
            <View style={{ height: Math.round(itemW * 0.625) + 16, marginHorizontal: side, borderRadius: radius.lg, backgroundColor: colors.card }} />
          )}
        </View>

        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <Button
            title={selected ? `Pay with ${selected.name}` : "Pay"}
            icon="radio-outline"
            onPress={() => router.push("/pay")}
            disabled={!selected}
            style={{ minHeight: 64 }}
          />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Button title="Receive" icon="arrow-down-circle-outline" variant="secondary" onPress={() => router.push("/request")} style={{ flex: 1 }} />
            <Button title="Merchant" icon="storefront-outline" variant="secondary" onPress={() => router.push("/terminal")} style={{ flex: 1 }} />
          </View>
        </View>

        {people.length > 0 && (
          <View style={{ gap: 14 }}>
            <RowHeading style={{ paddingHorizontal: 20 }}>Pay again</RowHeading>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }}>
              {people.map(([key, name]) => (
                <Pressable key={key} onPress={() => router.push("/pay")} accessibilityLabel={`Pay ${name}`} style={{ width: 84, gap: 8, alignItems: "center" }}>
                  <View style={{ width: 84, height: 84, borderRadius: 20, overflow: "hidden" }}>
                    <CardArt seed={name} />
                    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(11,14,19,.35)" }}>
                      <Text style={{ color: "#fff", fontFamily: fonts.display, fontSize: 32, letterSpacing: 1 }}>
                        {name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: colors.muted, fontFamily: fonts.semibold, fontSize: 12, textAlign: "center" }} numberOfLines={1}>
                    {name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={{ gap: 10, paddingHorizontal: 20 }}>
          <RowHeading>Recent</RowHeading>
          {activity.length === 0 ? (
            <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 6 }}>
              <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 16 }}>No payments yet</Text>
              <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 15, lineHeight: 21 }}>
                Tap Pay to pay someone nearby, or Receive to ask for money.
              </Text>
            </View>
          ) : (
            <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 16 }}>
              {activity.slice(0, 8).map((a, i) => {
                const received = a.kind === "received";
                const card = cardById(a.cardId);
                return (
                  <View key={a.id} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name={received ? "arrow-down" : "arrow-up"} size={18} color={received ? colors.positive : colors.text} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 16 }} numberOfLines={1}>
                        {a.label}
                      </Text>
                      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 13 }}>
                        {received ? "Received" : "Paid"}
                        {card ? ` · ${card.name}` : ""} · {timeAgo(a.ts)}
                      </Text>
                    </View>
                    <Text style={{ color: received ? colors.positive : colors.text, fontFamily: fonts.heavy, fontSize: 16, fontVariant: ["tabular-nums"] }}>
                      {received ? "+" : "−"}
                      {formatMoney(a.amount, a.asset)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
