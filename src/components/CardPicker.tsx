// Compact card row for Pay / Receive: tap a card to make it the one that pays
// (or receives). The selected card carries the amber focus outline.
import * as Haptics from "expo-haptics";
import { Pressable, ScrollView, Text, View } from "react-native";
import { CardArt } from "./CardArt";
import { Label, colors, fonts, radius } from "./ui";
import { formatUsdc } from "@/lib/format";
import { selectCard, useCards } from "@/lib/store";

export function CardPicker({ label = "Paying with", disabled }: { label?: string; disabled?: boolean }) {
  const { cards, selectedId, defaultId, balances } = useCards();
  const selected = selectedId ?? defaultId;
  if (cards.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      <Label>{label}</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 4, paddingHorizontal: 4 }} style={{ marginHorizontal: -4 }}>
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
              style={{
                width: 132,
                borderRadius: radius.md + 3,
                borderWidth: 3,
                borderColor: on ? colors.accent : "transparent",
                padding: 3,
                opacity: on ? 1 : 0.6,
              }}
            >
              <View style={{ height: 70, borderRadius: radius.md - 2, overflow: "hidden" }}>
                <CardArt seed={c.address} />
              </View>
              <View style={{ paddingHorizontal: 4, paddingTop: 6 }}>
                <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 14 }} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={{ color: colors.muted, fontFamily: fonts.semibold, fontSize: 12 }}>
                  {b ? `£${formatUsdc(b.usdc)}` : "…"}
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
