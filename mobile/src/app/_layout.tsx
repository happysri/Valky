import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useLeaveAlert } from "@/alerts";
import { useFeedSync } from "@/data";
import { StoreProvider, useStore } from "@/store";
import { C } from "@/theme";

function Sync() {
  useFeedSync();
  useLeaveAlert();
  return null;
}

/** First launch opens the welcome flow; after setup the tabs are the app. Sign-in by code is reachable from both. */
function Nav() {
  const { state, ready } = useStore();
  // Nothing is drawn until the phone's saved data is read, so a returning user never sees the welcome screen flash.
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.mist }} />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.mist } }}>
      {/* Order matters: when a screen is not allowed, the first allowed one here is opened instead. */}
      <Stack.Protected guard={!state.onboarded} redirectTo="(tabs)">
        <Stack.Screen name="start" />
      </Stack.Protected>
      <Stack.Protected guard={state.onboarded} redirectTo="start">
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Screen name="auth" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Sync />
        <StatusBar style="dark" />
        <Nav />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
