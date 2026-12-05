// Compact card row for Pay / Receive: tap a card to make it the one that pays
// (or receives). The selected card carries a green check; others dim their art only.
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { CardArt } from "./CardArt";
import { Label, colors, fonts, radius } from "./ui";
import { formatUsd } from "@/lib/format";
import { selectCard, totalUsd, useCards, usePrices } from "@/lib/store";

export function CardPicker({ label = "Card", disabled }: { label?: string; disabled?: boolean }) {
  const { cards, selectedId, defaultId, balances } = useCards();
  const { solUsd } = usePrices();
  const selected = selectedId ?? defaultId;
  const scroller = useRef<ScrollView>(null);
  // Keep the selected card in view.
  useEffect(() => {
    const i = cards.findIndex((c) => c.id === selected);
    if (i > 0) setTimeout(() => scroller.current?.scrollTo({ x: Math.max(0, i * 140 - 40), animated: false }), 0);
  }, [selected, cards.length]);
  if (cards.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      <Label>{label}</Label>
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 4, paddingHorizontal: 4 }} style={{ marginHorizontal: -4 }}>
        {cards.map((c) => {
          const on = c.id === selected;
          const b = balances[c.address];
          return (
            <Pressable
              key={c.id}
              disabled={disabled}
              onPress={() => {
                Haptics.selectionAsync();
                selectCard(c.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${c.name}${c.id === defaultId ? ", default" : ""}`}
              style={{ width: 128 }}
            >
              <View style={{ height: 81, borderRadius: 12, overflow: "hidden" }}>
                <CardArt seed={c.address} style={{ opacity: on ? 1 : 0.45 }} />
                {on ? (
                  <View style={{ position: "absolute", top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="checkmark" size={16} color={colors.onAccent} />
                  </View>
                ) : null}
              </View>
              <View style={{ paddingHorizontal: 2, paddingTop: 8 }}>
                <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 14 }} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 12 }}>
                  {b ? formatUsd(totalUsd(b, solUsd) ?? 0) : "…"}
                  {c.id === defaultId ? " · Default" : ""}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
