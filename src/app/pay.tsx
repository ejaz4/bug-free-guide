// Pay: read a Solana Pay URL (NFC, or QR fallback) -> confirm sheet ->
// swipe to pay -> payUrl -> celebration with explorer link.
import Ionicons from "@expo/vector-icons/Ionicons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Modal, Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NfcPulse } from "@/components/NfcPulse";
import { PaidCelebration } from "@/components/PaidCelebration";
import { SwipeToPay } from "@/components/SwipeToPay";
import {
  Button,
  Label,
  Screen,
  Status,
  colors,
  radius,
  type,
} from "@/components/ui";
import { explorerTxUrl } from "@/config";
import { formatMoney, formatSol, formatUsdc, shortAddress } from "@/lib/format";
import { takePendingPayUrl } from "@/lib/pendingPay";
import { speak } from "@/lib/voice";
import {
  cancelScan,
  getNfcState,
  openNfcSettings,
  readSolanaUrl,
  type NfcState,
} from "@/lib/reader";
import {
  assetOf,
  parsePaymentUrl,
  payUrl,
  type Asset,
  type ParsedPaymentUrl,
} from "@/lib/solana";
import { addActivity, refreshWallet, useWallet } from "@/lib/store";

type Req = ParsedPaymentUrl & { asset: Asset };
type Phase =
  | { name: "scan" }
  | {
      name: "confirm";
      req: Req;
      paying?: boolean;
      error?: string;
      attempt: number;
    }
  | { name: "paid"; req: Req; signature: string };

/** Turns a raw string into a payable request, or explains why not. */
function toRequest(raw: string): Req {
  const req = parsePaymentUrl(raw);
  if (!req.amount) throw new Error("This request has no amount.");
  const asset = assetOf(req);
  if (!asset) throw new Error("Only USDC and SOL requests are supported.");
  return { ...req, asset };
}

export default function Pay() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { balances } = useWallet();
  const [phase, setPhase] = useState<Phase>({ name: "scan" });
  const [mode, setMode] = useState<"nfc" | "qr">("nfc");
  const [nfc, setNfc] = useState<NfcState | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [camPermission, requestCamPermission] = useCameraPermissions();
  const qrLock = useRef(false);

  const handleRaw = useCallback((raw: string) => {
    try {
      const req = toRequest(raw);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setScanError(null);
      setPhase({ name: "confirm", req, attempt: 0 });
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScanError(e?.message ?? "Couldn't read that request.");
    }
  }, []);

  // A URL handed over by another screen (Dev "simulate tap").
  useEffect(() => {
    const pending = takePendingPayUrl();
    if (pending) handleRaw(pending);
  }, []);

  useEffect(() => {
    if (!balances) refreshWallet();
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

  // Re-arm the QR scanner whenever we're back on the scan step.
  useEffect(() => {
    if (phase.name === "scan") qrLock.current = false;
  }, [phase.name]);

  const pay = async () => {
    if (phase.name !== "confirm") return;
    const { req } = phase;
    setPhase({ ...phase, paying: true, error: undefined });
    try {
      const { signature } = await payUrl(req);
      addActivity({
        kind: "sent",
        amount: req.amount!,
        asset: req.asset,
        label: req.label ?? shortAddress(req.recipient),
        signature,
      });
      setPhase({ name: "paid", req, signature });
      speak(`Payment of ${formatMoney(req.amount, req.asset)} sent.`);
      refreshWallet();
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPhase({
        ...phase,
        paying: false,
        error: e?.message ?? "Payment failed.",
        attempt: phase.attempt + 1,
      });
    }
  };

  if (phase.name === "paid") {
    const { req, signature } = phase;
    return (
      <PaidCelebration
        title="Paid"
        amount={formatMoney(req.amount, req.asset)}
        subtitle={`to ${req.label ?? shortAddress(req.recipient)}`}
        actionLabel="Done"
        onAction={() => router.back()}
      >
        <Pressable
          onPress={() => Linking.openURL(explorerTxUrl(signature))}
          hitSlop={12}
          style={{ marginTop: 12 }}
        >
          <Text
            style={{
              color: colors.onAccent,
              fontSize: 16,
              fontWeight: "700",
              textDecorationLine: "underline",
            }}
          >
            View on Solana Explorer ↗
          </Text>
        </Pressable>
      </PaidCelebration>
    );
  }

  const confirm = phase.name === "confirm" ? phase : null;

  return (
    <Screen
      scroll={false}
      footer={
        mode === "nfc" ? (
          <Button
            title="Scan QR instead"
            variant="secondary"
            onPress={() => setMode("qr")}
          />
        ) : nfc === "ready" ? (
          <Button
            title="Use NFC"
            variant="secondary"
            onPress={() => setMode("nfc")}
          />
        ) : nfc === "disabled" ? (
          <Button
            title="Turn on NFC"
            variant="secondary"
            onPress={openNfcSettings}
          />
        ) : null
      }
    >
      {mode === "nfc" ? (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 32,
          }}
        >
          <NfcPulse size={110} active={!confirm} />
          <View style={{ alignItems: "center", gap: 8 }}>
            <Text style={[type.title, { color: colors.text }]}>
              Ready to pay
            </Text>
            <Text
              style={{ color: colors.muted, fontSize: 17, textAlign: "center" }}
            >
              Hold the back of your phone against theirs.
            </Text>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, gap: 16 }}>
          <Text style={[type.title, { color: colors.text }]}>
            Scan a payment QR
          </Text>
          {camPermission?.granted ? (
            <View
              style={{
                flex: 1,
                borderRadius: radius.lg,
                overflow: "hidden",
                backgroundColor: "#000",
              }}
            >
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
                style={{
                  position: "absolute",
                  top: "20%",
                  left: "15%",
                  right: "15%",
                  aspectRatio: 1,
                  borderWidth: 3,
                  borderColor: colors.accent,
                  borderRadius: radius.lg,
                }}
              />
            </View>
          ) : (
            <View style={{ flex: 1, justifyContent: "center", gap: 16 }}>
              <Text style={{ color: colors.muted, fontSize: 17 }}>
                Camera access is needed to scan QR codes.
              </Text>
              <Button title="Allow camera" onPress={requestCamPermission} />
            </View>
          )}
        </View>
      )}

      {scanError && phase.name === "scan" ? (
        <Status tone="error" text={scanError} />
      ) : null}
      {nfc === "unsupported" && mode === "qr" ? (
        <Status text="This phone has no NFC, so QR only." />
      ) : null}

      <Modal
        visible={!!confirm}
        transparent
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => !confirm?.paying && setPhase({ name: "scan" })}
      >
        {/* Modal is a separate native window on Android: gestures need their own root. */}
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Pressable
            style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }}
            onPress={() => !confirm?.paying && setPhase({ name: "scan" })}
          />
          {confirm ? (
            <View
              style={{
                backgroundColor: colors.card,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                padding: 24,
                paddingBottom: insets.bottom + 24,
                gap: 20,
              }}
            >
              <View
                style={{
                  alignSelf: "center",
                  width: 40,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: colors.border,
                }}
              />
              <View style={{ alignItems: "center", gap: 6 }}>
                <Text style={{ color: colors.muted, fontSize: 17 }}>Pay</Text>
                <Text
                  style={[
                    type.title,
                    { color: colors.text, textAlign: "center" },
                  ]}
                  numberOfLines={2}
                >
                  {confirm.req.label ?? shortAddress(confirm.req.recipient)}
                </Text>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: 64,
                    fontWeight: "800",
                    letterSpacing: -2,
                    fontVariant: ["tabular-nums"],
                  }}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                >
                  {formatMoney(confirm.req.amount, confirm.req.asset)}
                </Text>
                {confirm.req.message ? (
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: 17,
                      textAlign: "center",
                    }}
                  >
                    {confirm.req.message}
                  </Text>
                ) : null}
              </View>

              <View
                style={{
                  backgroundColor: colors.raised,
                  borderRadius: radius.md,
                  padding: 16,
                  gap: 12,
                }}
              >
                <Row
                  label="To"
                  value={shortAddress(confirm.req.recipient, 6)}
                  mono
                />
                <Row
                  label="Asset"
                  value={`${confirm.req.asset} · Solana devnet`}
                />
                {confirm.req.memo ? (
                  <Row label="Order" value={confirm.req.memo} />
                ) : null}
                {balances ? (
                  <Row
                    label="Your balance"
                    value={
                      confirm.req.asset === "SOL"
                        ? `${formatSol(balances.sol)} SOL`
                        : `${formatUsdc(balances.usdc)} USDC`
                    }
                  />
                ) : null}
              </View>

              {confirm.error ? (
                <Status tone="error" text={confirm.error} />
              ) : null}

              <SwipeToPay
                label={`Swipe to pay ${formatMoney(confirm.req.amount, confirm.req.asset)}`}
                onComplete={pay}
                loading={confirm.paying}
                resetKey={confirm.attempt}
              />
              <Pressable
                onPress={() => !confirm.paying && setPhase({ name: "scan" })}
                hitSlop={8}
                style={{
                  alignSelf: "center",
                  padding: 8,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Ionicons name="close" size={18} color={colors.muted} />
                <Text
                  style={{
                    color: colors.muted,
                    fontSize: 16,
                    fontWeight: "600",
                  }}
                >
                  Cancel
                </Text>
              </Pressable>
            </View>
          ) : null}
        </GestureHandlerRootView>
      </Modal>
    </Screen>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
      }}
    >
      <Label>{label}</Label>
      <Text
        style={[
          mono ? type.mono : null,
          { color: colors.text, fontSize: 15, flexShrink: 1 },
        ]}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}
