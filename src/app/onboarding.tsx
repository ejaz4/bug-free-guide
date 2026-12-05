// First run: create a wallet (name → why the phrase matters → write it down →
// check three words → ready) or bring one from another app (name → import → ready).
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, BackHandler, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, FadeInRight, FadeOutLeft } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandMark } from "@/components/BrandMark";
import { ImportForm } from "@/components/ImportForm";
import { PhraseGrid } from "@/components/PhraseGrid";
import { CardFace } from "@/components/WallCard";
import { Button, Field, Status, colors, fonts, radius } from "@/components/ui";
import { generatePhrase, quizPositions } from "@/lib/solana";
import { wordlist } from "@/lib/solana/keys";
import { createAccountFromPhrase, updateSettings, useCards, useSettings, type CardMeta } from "@/lib/store";

type Step = "welcome" | "name" | "intro" | "phrase" | "verify" | "import" | "ready";
const CREATE_STEPS: Step[] = ["name", "intro", "phrase", "verify"];

export default function Onboarding() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const settings = useSettings();
  const { balances } = useCards();
  const [step, setStep] = useState<Step>("welcome");
  const [path, setPath] = useState<"create" | "import">("create");
  const [name, setName] = useState(settings.displayName === "Solana Swipe" ? "" : settings.displayName);
  const [phrase] = useState(generatePhrase);
  const [wroteItDown, setWroteItDown] = useState(false);
  const [card, setCard] = useState<CardMeta | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const back: Partial<Record<Step, Step>> = { name: "welcome", intro: "name", phrase: "intro", verify: "phrase", import: "name" };

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      const prev = back[step];
      if (prev && !creating) setStep(prev);
      return step !== "welcome";
    });
    return () => sub.remove();
  }, [step, creating]);

  const go = (s: Step) => {
    Haptics.selectionAsync();
    setStep(s);
  };

  const finishName = () => {
    updateSettings({ displayName: name.trim() || "Solana Swipe" });
    go(path === "create" ? "intro" : "import");
  };

  const createWallet = async () => {
    setCreating(true);
    setError(null);
    try {
      const c = await createAccountFromPhrase(phrase, "Everyday");
      setCard(c);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep("ready");
    } catch (e: any) {
      setError(e?.message ?? "Couldn't create your wallet.");
    } finally {
      setCreating(false);
    }
  };

  const progress = path === "create" ? CREATE_STEPS.indexOf(step) : step === "name" ? 0 : step === "import" ? 1 : -1;
  const progressCount = path === "create" ? CREATE_STEPS.length : 2;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      {/* top bar: back + progress */}
      {step !== "welcome" && step !== "ready" ? (
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: 8, gap: 8 }}>
          <Pressable
            onPress={() => back[step] && !creating && setStep(back[step]!)}
            accessibilityLabel="Back"
            hitSlop={8}
            style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          {progress >= 0 ? (
            <View style={{ flex: 1, flexDirection: "row", gap: 6, paddingRight: 20 }}>
              {Array.from({ length: progressCount }, (_, i) => (
                <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= progress ? colors.accent : colors.line }} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <Animated.View key={step} entering={FadeInRight.duration(280)} exiting={FadeOutLeft.duration(160)} style={{ flex: 1 }}>
        {step === "welcome" && (
          <View style={{ flex: 1, paddingHorizontal: 24, paddingBottom: 20 }}>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <View style={{ height: 230, width: "100%", alignItems: "center", justifyContent: "center" }}>
                <CardFace seed="WeLcomeSavingsT8c1" name="Savings" balance={undefined} width={Math.min(300, width - 80)} style={{ position: "absolute", transform: [{ rotate: "-8deg" }, { translateX: -26 }, { translateY: -14 }], opacity: 0.7 }} />
                <CardFace seed="WeLcomeEverydayK4m2" name="Everyday" balance={undefined} width={Math.min(300, width - 80)} style={{ position: "absolute", transform: [{ rotate: "4deg" }, { translateX: 18 }, { translateY: 16 }] }} />
              </View>
              <View style={{ alignItems: "center", gap: 10, marginTop: 36 }}>
                <BrandMark size={44} />
                <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 32, letterSpacing: -0.6 }}>Solana Swipe</Text>
                <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 17, lineHeight: 24, textAlign: "center", maxWidth: 300 }}>
                  Tap your phone to pay anyone, anywhere. Your money, on Solana.
                </Text>
              </View>
            </View>
            <View style={{ gap: 12 }}>
              <Button
                title="Create a new wallet"
                onPress={() => {
                  setPath("create");
                  go("name");
                }}
              />
              <Button
                title="I already have a wallet"
                variant="secondary"
                onPress={() => {
                  setPath("import");
                  go("name");
                }}
              />
            </View>
          </View>
        )}

        {step === "name" && (
          <Page
            title="What should we call you?"
            body="People see this name when you ask them to pay you."
            footer={<Button title="Continue" onPress={finishName} disabled={!name.trim()} />}
          >
            <Field label="Your name" value={name} onChangeText={setName} placeholder="Alex" autoFocus maxLength={30} returnKeyType="next" onSubmitEditing={() => name.trim() && finishName()} />
          </Page>
        )}

        {step === "intro" && (
          <Page
            title="Your recovery phrase"
            body="Next we'll show you 12 words. They're the only way back into your wallet if you lose this phone."
            footer={<Button title="Show my words" onPress={() => go("phrase")} />}
          >
            <View style={{ gap: 18, marginTop: 8 }}>
              <Point icon="document-text-outline" text="Write them on paper, in order. Keep the paper somewhere safe." />
              <Point icon="key-outline" text="Anyone with these words can spend your money." />
              <Point icon="shield-checkmark-outline" text="We'll never ask for them, and they never leave this phone." />
            </View>
          </Page>
        )}

        {step === "phrase" && (
          <Page
            title="Write these down"
            body="In this order. Don't screenshot them or save them in notes."
            footer={
              <>
                <Pressable
                  onPress={() => setWroteItDown((v) => !v)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: wroteItDown }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}
                >
                  <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: wroteItDown ? colors.accent : colors.faint, backgroundColor: wroteItDown ? colors.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
                    {wroteItDown ? <Ionicons name="checkmark" size={16} color={colors.onAccent} /> : null}
                  </View>
                  <Text style={{ color: colors.text, fontFamily: fonts.medium, fontSize: 15, flex: 1 }}>I've written my words down somewhere safe</Text>
                </Pressable>
                <Button title="Continue" onPress={() => go("verify")} disabled={!wroteItDown} />
              </>
            }
          >
            <PhraseGrid phrase={phrase} />
          </Page>
        )}

        {step === "verify" && (
          <Verify
            phrase={phrase}
            creating={creating}
            error={error}
            onShowAgain={() => setStep("phrase")}
            onPassed={createWallet}
          />
        )}

        {step === "import" && (
          <Page title="Bring your wallet" body="Use the recovery phrase or private key from the app you use now.">
            <ImportForm
              cardName="Everyday"
              onDone={(c) => {
                setCard(c);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                setStep("ready");
              }}
            />
          </Page>
        )}

        {step === "ready" && card && (
          <View style={{ flex: 1, paddingHorizontal: 24, paddingBottom: 20 }}>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 28 }}>
              <Animated.View entering={FadeIn.duration(500).delay(150)}>
                <CardFace seed={card.address} name={card.name} balance={balances[card.address] ?? null} width={Math.min(320, width - 48)} />
              </Animated.View>
              <View style={{ alignItems: "center", gap: 10 }}>
                <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.4 }}>You're all set{name.trim() ? `, ${name.trim().split(" ")[0]}` : ""}</Text>
                <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 16, lineHeight: 23, textAlign: "center", maxWidth: 320 }}>
                  {path === "import" ? "Your wallet is on this phone now." : "Your Everyday card is ready."} Hold your phone near a reader to pay.
                </Text>
              </View>
            </View>
            <Text style={{ color: colors.faint, fontFamily: fonts.body, fontSize: 13, textAlign: "center", marginBottom: 12 }}>
              This is Solana devnet: add free test SOL from the card's details to try a payment.
            </Text>
            <Button title="Open my wallet" onPress={() => router.replace("/")} />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

function Page({ title, body, children, footer }: { title: string; body?: string; children?: ReactNode; footer?: ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.4, lineHeight: 34 }}>{title}</Text>
          {body ? <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 16, lineHeight: 23 }}>{body}</Text> : null}
        </View>
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: 24, paddingBottom: 20, paddingTop: 8, gap: 8 }}>{footer}</View> : null}
    </View>
  );
}

function Point({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 16, alignItems: "flex-start" }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tonal, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={22} color={colors.onTonal} />
      </View>
      <Text style={{ flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, paddingTop: 10 }}>{text}</Text>
    </View>
  );
}

function Verify({
  phrase,
  creating,
  error,
  onShowAgain,
  onPassed,
}: {
  phrase: string;
  creating: boolean;
  error: string | null;
  onShowAgain: () => void;
  onPassed: () => void;
}) {
  const words = phrase.split(" ");
  const positions = useMemo(() => quizPositions(3, words.length), [phrase]);
  const options = useMemo(
    () =>
      positions.map((p) => {
        const correct = words[p - 1];
        const decoys = new Set<string>();
        while (decoys.size < 2) {
          const w = wordlist[Math.floor(Math.random() * wordlist.length)];
          if (w !== correct && !words.includes(w)) decoys.add(w);
        }
        return [correct, ...decoys].sort(() => Math.random() - 0.5);
      }),
    [positions],
  );
  const [picked, setPicked] = useState<(string | null)[]>(positions.map(() => null));
  const allRight = picked.every((w, i) => w === words[positions[i] - 1]);

  return (
    <Page
      title="Check your words"
      body="Tap the right word for each number, from what you wrote down."
      footer={
        <>
          {error ? <Status tone="error" text={error} /> : null}
          {creating ? (
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center", justifyContent: "center", minHeight: 56 }}>
              <ActivityIndicator color={colors.accent} />
              <Text style={{ color: colors.muted, fontFamily: fonts.medium, fontSize: 15 }}>Creating your wallet…</Text>
            </View>
          ) : (
            <Button title="Create my wallet" onPress={onPassed} disabled={!allRight} />
          )}
          <Pressable onPress={onShowAgain} style={{ alignSelf: "center", minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }}>
            <Text style={{ color: colors.muted, fontFamily: fonts.medium, fontSize: 15 }}>Show my words again</Text>
          </Pressable>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        {positions.map((p, i) => (
          <View key={p} style={{ gap: 10 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 16 }}>Word #{p}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {options[i].map((w) => {
                const on = picked[i] === w;
                const wrong = on && w !== words[p - 1];
                return (
                  <Pressable
                    key={w}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setPicked((prev) => prev.map((x, j) => (j === i ? w : x)));
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      borderRadius: radius.pill,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: on ? (wrong ? "rgba(255,107,129,0.16)" : colors.accentDim) : colors.card,
                      borderWidth: 1.5,
                      borderColor: on ? (wrong ? colors.danger : colors.accent) : colors.line,
                    }}
                  >
                    <Text style={{ color: on ? (wrong ? colors.danger : colors.accent) : colors.text, fontFamily: fonts.semibold, fontSize: 15 }}>{w}</Text>
                  </Pressable>
                );
              })}
            </View>
            {picked[i] && picked[i] !== words[p - 1] ? (
              <Text style={{ color: colors.danger, fontFamily: fonts.body, fontSize: 13 }}>That's not word #{p}. Check your paper.</Text>
            ) : null}
          </View>
        ))}
      </View>
    </Page>
  );
}
