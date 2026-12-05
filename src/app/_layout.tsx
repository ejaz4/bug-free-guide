import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colors } from "@/components/ui";

export default function RootLayout() {
  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Solana Swipe" }} />
        <Stack.Screen name="receive" options={{ title: "Receive" }} />
        <Stack.Screen name="pay" options={{ title: "Pay" }} />
      </Stack>
      <StatusBar style="dark" />
    </>
  );
}
