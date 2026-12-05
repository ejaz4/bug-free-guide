import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { colors, fonts } from "@/components/ui";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: fonts.bold, fontSize: 18 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="pay" options={{ title: "Pay" }} />
        <Stack.Screen name="request" options={{ title: "Receive" }} />
        <Stack.Screen name="terminal" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
        <Stack.Screen name="card/[id]" options={{ title: "Card" }} />
        <Stack.Screen name="card/new" options={{ title: "New card", presentation: "modal" }} />
        <Stack.Screen name="dev" options={{ title: "Dev" }} />
      </Stack>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}
