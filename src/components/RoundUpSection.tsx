// Card details: round up merchant payments, invest the difference in a tokenised stock.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { Button, colors, fonts } from "@/components/ui";
import { formatMoney, formatUsd } from "@/lib/format";
import { DESK_SETUP_SOL, setRoundUp, setUpDesk, useHoldings, useRoundUp, useStocks, type Stock } from "@/lib/roundup";
import type { CardMeta } from "@/lib/store";

export const formatShares = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: 8 });

export function RoundUpSection({ card }: { card: CardMeta }) {
  const pref = useRoundUp(card.id);
  const stocks = useStocks();
  const holdings = useHoldings(card.address);
  const chosen = stocks.list.find((s) => s.symbol === pref.symbol);
  const held = stocks.list.filter((s) => (holdings?.[s.symbol] ?? 0) > 0);
  const toggle = (enabled: boolean) => setRoundUp(card.id, { enabled });

  // The desk can't sell stock until it has a little devnet SOL: offer to send it from this card.
  const needsSetup = stocks.ready === false && !!stocks.desk;
  const [setup, setSetup] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const runSetup = async () => {
    setSetup({ busy: true });
    try {
      const ready = await setUpDesk(card);
      setSetup({ busy: false, error: ready ? undefined : "The desk has the SOL but isn't ready yet. Give it a minute." });
    } catch (e: any) {
      setSetup({ busy: false, error: e?.message ?? String(e) });
    }
  };

  return (
    <View>
      <Pressable
        onPress={() => toggle(!pref.enabled)}
        accessibilityRole="switch"
        accessibilityState={{ checked: pref.enabled }}
        android_ripple={{ color: "rgba(255,255,255,0.06)" }}
        style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 56, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 12 }}
      >
        <View style={{ width: 24, alignItems: "center" }}>
          <Ionicons name="trending-up" size={22} color={colors.muted} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.medium, fontSize: 16 }}>Round up shop payments</Text>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14 }}>
            {pref.enabled ? `Spare change buys ${chosen?.name ?? pref.symbol}` : "Invest the spare change in a stock"}
          </Text>
        </View>
        <Switch
          value={pref.enabled}
          onValueChange={toggle}
          trackColor={{ true: colors.accent, false: colors.line }}
          thumbColor={pref.enabled ? colors.onAccent : colors.muted}
        />
      </Pressable>

      {pref.enabled ? (
        <View style={{ paddingLeft: 40, paddingBottom: 8 }}>
          {stocks.list.length ? (
            stocks.list.map((s) => (
              <StockOption key={s.symbol} stock={s} selected={s.symbol === pref.symbol} onPress={() => setRoundUp(card.id, { symbol: s.symbol })} />
            ))
          ) : (
            <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14, paddingVertical: 8 }}>
              {stocks.loading ? "Loading stocks…" : "No stocks to choose from yet."}
            </Text>
          )}
          {needsSetup ? (
            <View style={{ marginTop: 8, padding: 16, borderRadius: 16, backgroundColor: colors.raised, gap: 8 }}>
              <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 15 }}>Set up the stock desk</Text>
              <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }}>
                The desk needs a little devnet SOL, once, to make its stock tokens. This sends {DESK_SETUP_SOL} SOL of test money from{" "}
                {card.name}.
              </Text>
              <Button title={`Send ${DESK_SETUP_SOL} SOL and set up`} icon="flash-outline" loading={setup.busy} onPress={runSetup} style={{ marginTop: 4 }} />
              {setup.error ? <Text style={{ color: colors.danger, fontFamily: fonts.body, fontSize: 13 }}>{setup.error}</Text> : null}
            </View>
          ) : stocks.error ? (
            <Text style={{ color: colors.danger, fontFamily: fonts.body, fontSize: 13, marginTop: 4 }}>{stocks.error}</Text>
          ) : null}
          <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, marginTop: 6 }}>
            Pay a {formatUsd(4.3)} bill in USDC or SOL and the shop gets {formatUsd(4.3)}; the other {formatUsd(0.7)} up to {formatUsd(5)}{" "}
            buys {pref.symbol} on Solana devnet, paid in the same currency and priced live from{" "}
            {chosen?.pricedFrom ?? "its tokenised stock on Solana"}.
          </Text>
        </View>
      ) : null}

      {held.map((s) => {
        const shares = holdings![s.symbol];
        return (
          <View key={s.symbol} style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 56 }}>
            <View style={{ width: 24, alignItems: "center" }}>
              <Ionicons name="pie-chart-outline" size={22} color={colors.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: fonts.medium, fontSize: 16 }}>
                {formatShares(shares)} {s.symbol}
              </Text>
              <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14 }}>{s.name} from round-ups</Text>
            </View>
            {s.priceUsd ? (
              <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 16 }}>{formatMoney((shares * s.priceUsd).toFixed(2))}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function StockOption({ stock, selected, onPress }: { stock: Stock; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${stock.name}, ${stock.symbol}`}
      android_ripple={{ color: "rgba(255,255,255,0.06)" }}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, borderRadius: 12 }}
    >
      <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={20} color={selected ? colors.accent : colors.muted} />
      <Text style={{ flex: 1, color: colors.text, fontFamily: selected ? fonts.semibold : fonts.body, fontSize: 15 }}>
        {stock.name} <Text style={{ color: colors.muted }}>{stock.symbol}</Text>
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14 }}>{stock.priceUsd ? formatMoney(stock.priceUsd.toFixed(2)) : "—"}</Text>
    </Pressable>
  );
}
