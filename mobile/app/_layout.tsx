import React, { useEffect } from "react";
import { I18nManager, View, ActivityIndicator, StyleSheet } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { initialWindowMetrics, SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { AppProvider } from "../src/context/AppContext";
import { NetworkBanner } from "../src/components/ui/NetworkBanner";
import { ChatNotificationWatcher } from "../src/components/ChatNotificationWatcher";
import { COLORS } from "../src/theme/tokens";

// Enforce native Persian RTL layout globally
if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 1000 * 60 * 60 * 24,
      retry: 2,
      networkMode: "offlineFirst",
    },
  },
});

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "YEKHOONE_QUERY_CACHE_V1",
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    "Vazirmatn-Regular": require("../assets/fonts/Vazirmatn-Regular.ttf"),
    "Vazirmatn-Bold": require("../assets/fonts/Vazirmatn-Bold.ttf"),
    "Vazirmatn-Black": require("../assets/fonts/Vazirmatn-Black.ttf"),
    IranNastaliq: require("../assets/fonts/IranNastaliq.ttf"),
  });

  useEffect(() => {
    I18nManager.allowRTL(true);
    I18nManager.forceRTL(true);
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.amber} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: asyncStoragePersister,
            maxAge: 1000 * 60 * 60 * 24,
          }}
        >
          <BottomSheetModalProvider>
            <AppProvider>
              <SafeAreaView style={styles.flex} edges={["top", "bottom"]}>
                <StatusBar style="light" />
                <NetworkBanner />
                <ChatNotificationWatcher />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: COLORS.bg },
                    animation: "slide_from_left",
                  }}
                >
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="property/[id]" />
                  <Stack.Screen name="chat/[id]" />
                  <Stack.Screen name="invite/[token]" />
                  <Stack.Screen name="neshasst" />
                  <Stack.Screen name="favorites" />
                  <Stack.Screen name="support" />
                  <Stack.Screen name="notifications" />
                  <Stack.Screen name="auth" options={{ presentation: "modal" }} />
                </Stack>
              </SafeAreaView>
            </AppProvider>
          </BottomSheetModalProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
});
