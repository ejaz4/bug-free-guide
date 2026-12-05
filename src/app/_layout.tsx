import {
  MomoTrustSans_400Regular,
  MomoTrustSans_500Medium,
  MomoTrustSans_600SemiBold,
  MomoTrustSans_700Bold,
  useFonts,
} from "@expo-google-fonts/momo-trust-sans";
import { Stack } from "expo-router";
import { View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { colors, fonts } from "@/components/ui";

export default function RootLayout() {
  // Embedded at build time via the expo-font plugin; loaded at runtime too so a
  // dev build made before Sora was added still renders it.
  const [loaded] = useFonts({ MomoTrustSans_400Regular, MomoTrustSans_500Medium, MomoTrustSans_600SemiBold, MomoTrustSans_700Bold });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 20 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="pay" options={{ headerShown: false, presentation: "transparentModal", animation: "fade", contentStyle: { backgroundColor: "transparent" } }} />
        <Stack.Screen name="request" options={{ title: "Receive" }} />
        <Stack.Screen name="terminal" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
        <Stack.Screen name="card/[id]" options={{ title: "Card" }} />
        <Stack.Screen name="card/new" options={{ title: "New card", presentation: "modal" }} />
        <Stack.Screen name="card/import" options={{ title: "Import a wallet" }} />
        <Stack.Screen name="recovery" options={{ title: "Recovery phrase" }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false, animation: "fade" }} />
        <Stack.Screen name="dev" options={{ title: "Dev" }} />
        <Stack.Screen name="transit/index" options={{ title: "Transit demo" }} />
        <Stack.Screen name="transit/rider" options={{ title: "Rider" }} />
        <Stack.Screen name="transit/validator" options={{ title: "Validator" }} />
      </Stack>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}
