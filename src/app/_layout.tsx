import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { colors } from "@/components/ui";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Solana Swipe" }} />
        <Stack.Screen name="receive" options={{ title: "Receive" }} />
        <Stack.Screen name="pay" options={{ title: "Pay" }} />
        <Stack.Screen name="dev" options={{ title: "Dev" }} />
      </Stack>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}
