import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { WifiOff } from "lucide-react-native";
import { COLORS, FONTS, SPACING } from "../../theme/tokens";

export function NetworkBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const offline = state.isConnected === false || state.isInternetReachable === false;
      setIsOffline(offline);
    });
    return () => unsub();
  }, []);

  if (!isOffline) return null;

  return (
    <View style={styles.banner}>
      <WifiOff size={14} color={COLORS.amberLight} />
      <Text style={styles.text}>
        حالت آفلاین فعال است — فایل‌های ذخیره‌شده نمایش داده می‌شوند
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: "rgba(180, 83, 9, 0.92)",
    paddingVertical: SPACING.xs + 2,
    paddingHorizontal: SPACING.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
  },
  text: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
  },
});
