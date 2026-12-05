// Pay: read a Solana Pay URL (NFC, or QR fallback) -> confirm sheet ->
// swipe to pay with the selected card -> payUrl -> celebration.
// Express mode skips the sheet: the celebration shows at once ("Paying"), then turns
// into Paid, or shows the error with Try again.
import Ionicons from "@expo/vector-icons/Ionicons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useAudioPlayer } from "expo-audio";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CardPicker } from "@/components/CardPicker";
import { NfcPulse } from "@/components/NfcPulse";
import { PaidCelebration } from "@/components/PaidCelebration";
import { formatShares } from "@/components/RoundUpSection";
import { SwipeToPay } from "@/components/SwipeToPay";
import { Button, Label, Screen, Status, colors, fonts, radius, type } from "@/components/ui";
import { explorerTxUrl } from "@/config";
import { MOCK_CHAIN } from "@/lib/solana";
import { formatHeadline, formatMoney, formatSol, formatUsd, formatUsdc, shortAddress, usdValue } from "@/lib/format";
import { takePendingPayUrl } from "@/lib/pendingPay";
import { investForPayment, planForPayment, planRoundUp, useRoundUp, type RoundUpPlan } from "@/lib/roundup";
import { cancelScan, getNfcState, openNfcSettings, readSolanaUrl, type NfcState } from "@/lib/reader";
import { assetOf, parsePaymentUrl, payUrl, type Asset, type ParsedPaymentUrl } from "@/lib/solana";
import { addActivity, getSettings, getSolUsd, loadCards, refreshBalances, resetSelectionToDefault, selectedCard, useCards, usePrices, type CardMeta } from "@/lib/store";

type Req = ParsedPaymentUrl & { asset: Asset };
type Phase =
  | { name: "scan" }
  | { name: "confirm"; req: Req; paying?: boolean; error?: string; attempt: number }
  /** Express mode: no sheet, the celebration screen shows the payment in flight or its error. */
  | { name: "express"; req: Req; card: CardMeta; status: "pending" | "failed"; error?: string; attempt: number }
  | { name: "paid"; req: Req; signature: string; card: CardMeta };
/** The round-up after a merchant payment: invested on chain in a second step. */
type Invest = { plan: RoundUpPlan } & ({ status: "investing" } | { status: "done"; shares: number; signature: string } | { status: "failed"; error: string });

/** Turns a raw string into a payable request, or explains why not. */
function toRequest(raw: string): Req {
  const req = parsePaymentUrl(raw);
  if (!req.amount) throw new Error("This request has no amount.");
  const asset = assetOf(req); // token-agnostic: SOL, USDC or any SPL mint
  return { ...req, asset };
}

export default function Pay() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { balances: allBalances } = useCards();
  const { solUsd } = usePrices();
  const card = selectedCard();
  const balances = card ? allBalances[card.address] : undefined;
  const [phase, setPhase] = useState<Phase>({ name: "scan" });
  const [mode, setMode] = useState<"nfc" | "qr">("nfc");
  const [nfc, setNfc] = useState<NfcState | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [camPermission, requestCamPermission] = useCameraPermissions();
  const qrLock = useRef(false);
  const fromTap = useRef(false);
  const chime = useAudioPlayer(require("../../assets/sounds/paid.wav"));
  const payNowRef = useRef<(req: Req) => void>(() => {});
  const [showDetails, setShowDetails] = useState(false);
  const roundUpPref = useRoundUp(card?.id);
  const [invest, setInvest] = useState<Invest | null>(null);

  const handleRaw = useCallback((raw: string) => {
    try {
      const req = toRequest(raw);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setScanError(null);
      setShowDetails(false);
      // Express mode: pay the moment the request is read, no sheet, no swipe.
      if (getSettings().expressMode) payNowRef.current(req);
      else setPhase({ name: "confirm", req, attempt: 0 });
      return true;
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScanError(e?.message ?? "Couldn't read that request.");
      return false;
    }
  }, []);

  // A URL handed over by another screen (Dev "simulate tap").
  useEffect(() => {
    // Cold start (e.g. a tag read with the app closed): load the wallet before paying.
    loadCards().then(() => {
      const pending = takePendingPayUrl();
      if (pending) {
        fromTap.current = true;
        if (!handleRaw(pending)) fromTap.current = false;
      }
    });
  }, []);

  useEffect(() => {
    refreshBalances();
    getNfcState().then((s) => {
      setNfc(s);
      if (s !== "ready") setMode("qr");
    });
  }, []);

  // NFC reader loop (pattern from zap-payments-cannes app/nfc/context.tsx).
  useEffect(() => {
    if (phase.name !== "scan" || mode !== "nfc" || nfc !== "ready") return;
    let cancelled = false;
    (async () => {
      while (!cancelled) {
        try {
          const url = await readSolanaUrl();
          if (!cancelled) handleRaw(url);
          return;
        } catch (e: any) {
          if (cancelled) return;
          const msg = String(e?.message ?? e ?? "");
          if (msg && !/cancel/i.test(msg)) setScanError(msg);
          await new Promise((r) => setTimeout(r, 600));
        }
      }
    })();
    return () => {
      cancelled = true;
      cancelScan();
    };
  }, [phase.name, mode, nfc, handleRaw]);

  useEffect(() => {
    if (phase.name === "scan") qrLock.current = false;
  }, [phase.name]);

  const payNow = async (req: Req, attempt = 0, express = false) => {
    const card = selectedCard(); // read now, not from render: cards may have just loaded
    if (!card) return;
    setPhase(express ? { name: "express", req, card, status: "pending", attempt } : { name: "confirm", req, attempt, paying: true });
    try {
      const { signature } = await payUrl(req, { walletId: card.id, from: card.address });
      addActivity({ kind: "sent", amount: req.amount!, asset: req.asset, mint: req.splToken, usd: usdValue(req.amount, req.asset, getSolUsd()) ?? undefined, label: req.label ?? shortAddress(req.recipient), cardId: card.id, signature });
      setPhase({ name: "paid", req, signature, card });
      try {
        chime.seekTo(0);
        chime.play();
      } catch {}
      resetSelectionToDefault(); // the default card is back in charge for the next payment
      refreshBalances();
      // The shop is paid; now invest the round-up. Its own transaction, so a failure here never touches the payment.
      setInvest(null);
      planForPayment(card.id, req).then((plan) => {
        if (!plan) return;
        setInvest({ plan, status: "investing" });
        investForPayment(card, plan)
          .then(({ quote, signature: sig }) =>
            setInvest({ plan, status: "done", shares: Number(quote.shares) / 10 ** quote.decimals, signature: sig }),
          )
          .catch((e: any) => setInvest({ plan, status: "failed", error: e?.message ?? "Round-up failed." }))
          .finally(refreshBalances);
      });
    } catch (e: any) {
      const error = e?.message ?? "Payment failed.";
      if (express) return setPhase({ name: "express", req, card, status: "failed", error, attempt: attempt + 1 }); // the celebration screen buzzes
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPhase({ name: "confirm", req, paying: false, error, attempt: attempt + 1 });
    }
  };
  payNowRef.current = (req: Req) => payNow(req, 0, true);
  const pay = () => phase.name === "confirm" && payNow(phase.req, phase.attempt);

  // Paid, and Express mode's paying / failed: one celebration screen, so the animation carries on between them.
  if (phase.name === "paid" || phase.name === "express") {
    const { req, card: paidWith } = phase;
    const status = phase.name === "paid" ? "paid" : phase.status;
    // Express pays even with the app closed: then Pay is the only screen and there's nothing to go back to.
    const exit = () => (router.canGoBack() ? router.back() : router.replace("/"));
    const leave = () => (fromTap.current ? exit() : setPhase({ name: "scan" }));
    return (
      <PaidCelebration
        status={status}
        title={status === "paid" ? "Paid" : status === "pending" ? "Paying" : "Payment failed"}
        amount={formatHeadline(req.amount, req.asset, solUsd, req.splToken)}
        subtitle={`to ${req.label ?? shortAddress(req.recipient)}`}
        artSeed={paidWith.address}
        cardName={paidWith.name}
        {...(phase.name === "paid"
          ? { actionLabel: "Done", onAction: exit }
          : phase.status === "failed"
            ? { actionLabel: "Try again", onAction: () => payNow(req, phase.attempt, true), secondaryLabel: "Cancel", onSecondary: leave }
            : {})}
      >
        {phase.name === "paid" ? (
          <>
            {MOCK_CHAIN ? (
              <Text style={{ color: colors.faint, fontSize: 14, fontFamily: fonts.body, marginTop: 6 }}>Demo payment, not on chain</Text>
            ) : (
              <Pressable onPress={() => Linking.openURL(explorerTxUrl(phase.signature))} hitSlop={12} style={{ marginTop: 14, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={{ color: "#fff", fontSize: 16, fontFamily: fonts.bold, textDecorationLine: "underline" }}>View on Solana Explorer</Text>
                <Ionicons name="open-outline" size={16} color="#fff" />
              </Pressable>
            )}
            {invest ? <RoundUpStatus invest={invest} /> : null}
          </>
        ) : phase.status === "failed" ? (
          <Text style={{ color: colors.danger, fontSize: 16, fontFamily: fonts.medium, textAlign: "center", marginTop: 12, maxWidth: 320 }}>{phase.error}</Text>
        ) : null}
      </PaidCelebration>
    );
  }

  const confirm = phase.name === "confirm" ? phase : null;
  // Opened by a tap on Home: the sheet floats over the wallet; closing it goes straight back.
  const closeSheet = () => {
    if (confirm?.paying) return;
    if (fromTap.current) router.back();
    else setPhase({ name: "scan" });
  };

  const sheet = (
    <Modal visible={!!confirm} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={closeSheet}>
      {/* Modal is a separate native window on Android: gestures need their own root. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)" }} onPress={closeSheet} accessibilityLabel="Cancel payment" />
        {confirm ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 22,
              paddingBottom: insets.bottom + 18,
              gap: 18,
            }}
          >
            <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line }} />
            <View style={{ alignItems: "center", gap: 2 }}>
              <Text style={[type.heading, { color: colors.text, textAlign: "center", fontSize: 22 }]} numberOfLines={2}>
                {confirm.req.label ?? shortAddress(confirm.req.recipient)}
              </Text>
              <Text style={{ color: colors.text, fontSize: 60, lineHeight: 68, fontFamily: fonts.display, letterSpacing: -1.8 }} adjustsFontSizeToFit numberOfLines={1}>
                {formatHeadline(confirm.req.amount, confirm.req.asset, solUsd, confirm.req.splToken)}
              </Text>
              {confirm.req.asset !== "USDC" ? (
                <Text style={{ color: colors.muted, fontSize: 16, fontFamily: fonts.medium }}>{formatMoney(confirm.req.amount, confirm.req.asset, confirm.req.splToken)}</Text>
              ) : null}
              {confirm.req.message ? (
                <Text style={{ color: colors.muted, fontSize: 16, textAlign: "center", fontFamily: fonts.body }}>{confirm.req.message}</Text>
              ) : null}
              {(() => {
                const plan = planRoundUp(roundUpPref, confirm.req, solUsd);
                return plan ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
                    <Ionicons name="trending-up" size={16} color={colors.accent} />
                    <Text style={{ color: colors.text, fontSize: 15, fontFamily: fonts.medium }}>
                      Rounds up to {formatUsd(plan.roundedTo)} · {formatUsd(Number(plan.usd))} into {plan.symbol}
                    </Text>
                  </View>
                ) : null;
              })()}
            </View>

            <CardPicker label="Card" disabled={confirm.paying} />

            <Pressable
              onPress={() => setShowDetails((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showDetails }}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}
            >
              <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 14 }}>
                {confirm.req.asset === "SOL" ? "SOL" : "Demo money"} · Solana devnet
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Text style={{ color: colors.muted, fontFamily: fonts.medium, fontSize: 14 }}>Details</Text>
                <Ionicons name={showDetails ? "chevron-up" : "chevron-down"} size={16} color={colors.muted} />
              </View>
            </Pressable>
            {showDetails ? (
              <View style={{ backgroundColor: colors.raised, borderRadius: radius.md, padding: 14, gap: 10, marginTop: -8 }}>
                <Row label="To" value={shortAddress(confirm.req.recipient, 6)} mono />
                <Row label="Asset" value={confirm.req.asset} />
                {confirm.req.memo ? <Row label="Order" value={confirm.req.memo} /> : null}
              </View>
            ) : null}

            {confirm.error ? <Status tone="error" text={confirm.error} /> : null}

            <SwipeToPay
              label={`Swipe to pay ${formatHeadline(confirm.req.amount, confirm.req.asset, solUsd, confirm.req.splToken)}`}
              onComplete={pay}
              loading={confirm.paying}
              resetKey={confirm.attempt}
            />
            <Pressable onPress={closeSheet} hitSlop={8} style={{ alignSelf: "center", minHeight: 44, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="close" size={18} color={colors.muted} />
              <Text style={{ color: colors.muted, fontSize: 16, fontFamily: fonts.bold }}>Cancel</Text>
            </Pressable>
          </View>
        ) : null}
      </GestureHandlerRootView>
    </Modal>
  );

  if (fromTap.current && confirm) return <View style={{ flex: 1 }}>{sheet}</View>;

  return (
    <Screen
      scroll={false}
      topInset
      footer={
        mode === "nfc" ? (
          <Button title="Scan a QR code instead" icon="qr-code-outline" variant="secondary" onPress={() => setMode("qr")} />
        ) : nfc === "ready" ? (
          <Button title="Use NFC" icon="radio-outline" variant="secondary" onPress={() => setMode("nfc")} />
        ) : nfc === "disabled" ? (
          <Button title="Turn on NFC" icon="settings-outline" variant="secondary" onPress={openNfcSettings} />
        ) : null
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginLeft: -8 }}>
        <Pressable onPress={() => router.back()} accessibilityLabel="Close" hitSlop={8} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 24 }}>
          <Ionicons name="close" size={24} color={colors.text} />
        </Pressable>
        <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 20 }}>Pay</Text>
      </View>
      {mode === "nfc" ? (
        <>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 28 }}>
            <NfcPulse size={110} active={!confirm} />
            <View style={{ alignItems: "center", gap: 6 }}>
              <Text style={[type.title, { color: colors.text, textAlign: "center" }]}>Hold near reader to pay</Text>
              <Text style={{ color: colors.muted, fontSize: 17, textAlign: "center", fontFamily: fonts.body }}>
                Back of your phone against their phone or till.
              </Text>
            </View>
          </View>
          <CardPicker label="Card" />
        </>
      ) : (
        <View style={{ flex: 1, gap: 16 }}>
          <Text style={[type.title, { color: colors.text }]}>Scan a payment QR</Text>
          {camPermission?.granted ? (
            <View style={{ flex: 1, borderRadius: radius.lg, overflow: "hidden", backgroundColor: "#000" }}>
              {phase.name === "scan" && (
                <CameraView
                  style={{ flex: 1 }}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                  onBarcodeScanned={({ data }) => {
                    if (qrLock.current) return;
                    qrLock.current = true;
                    handleRaw(data);
                    setTimeout(() => (qrLock.current = false), 1500);
                  }}
                />
              )}
              <View
                pointerEvents="none"
                style={{ position: "absolute", top: "20%", left: "15%", right: "15%", aspectRatio: 1, borderWidth: 3, borderColor: colors.accent, borderRadius: radius.lg }}
              />
            </View>
          ) : (
            <View style={{ flex: 1, justifyContent: "center", gap: 16 }}>
              <Text style={{ color: colors.muted, fontSize: 17, fontFamily: fonts.body }}>Camera access is needed to scan QR codes.</Text>
              <Button title="Allow camera" icon="camera-outline" onPress={requestCamPermission} />
            </View>
          )}
          <CardPicker label="Card" />
        </View>
      )}

      {scanError && phase.name === "scan" ? <Status tone="error" text={scanError} /> : null}
      {nfc === "unsupported" && mode === "qr" ? <Status text="This phone has no NFC, so QR only." /> : null}

      {sheet}
    </Screen>
  );
}

function RoundUpStatus({ invest }: { invest: Invest }) {
  const { plan } = invest;
  const amount = formatUsd(Number(plan.usd));
  return (
    <View style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8, maxWidth: 320 }}>
      {invest.status === "investing" ? (
        <ActivityIndicator size="small" color={colors.accent} />
      ) : (
        <Ionicons name={invest.status === "done" ? "trending-up" : "alert-circle-outline"} size={18} color={invest.status === "done" ? colors.accent : colors.muted} />
      )}
      <Text style={{ color: invest.status === "failed" ? colors.muted : colors.text, fontSize: 15, fontFamily: fonts.body, flexShrink: 1 }}>
        {invest.status === "investing"
          ? `Investing your ${amount} round-up in ${plan.symbol}…`
          : invest.status === "done"
            ? `${amount} round-up bought ${formatShares(invest.shares)} ${plan.symbol}`
            : `Round-up not invested: ${invest.error}`}
      </Text>
    </View>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <Label>{label}</Label>
      <Text style={[mono ? type.mono : { fontFamily: fonts.semibold }, { color: colors.text, fontSize: 15, flexShrink: 1 }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}
