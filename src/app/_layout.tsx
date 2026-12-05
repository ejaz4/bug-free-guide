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
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="pay" options={{ title: "Pay" }} />
        <Stack.Screen name="request" options={{ title: "Receive" }} />
        <Stack.Screen name="terminal" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
        <Stack.Screen name="dev" options={{ title: "Dev" }} />
        <Stack.Screen name="transit/index" options={{ title: "Transit demo" }} />
        <Stack.Screen name="transit/rider" options={{ title: "Rider" }} />
        <Stack.Screen name="transit/validator" options={{ title: "Validator" }} />
      </Stack>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}
