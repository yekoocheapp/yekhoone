import React from "react";
import {
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useKeyboardInset } from "../../hooks/useKeyboardInset";
import { COLORS } from "../../theme/tokens";

interface SafeModalWrapperProps {
  children: React.ReactNode;
  variant?: "fullscreen" | "sheet";
  avoidKeyboard?: boolean;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
}

function SafeModalInner({
  children,
  variant = "fullscreen",
  avoidKeyboard = false,
  backgroundColor = COLORS.bg,
  style,
}: SafeModalWrapperProps) {
  const insets = useSafeAreaInsets();
  const { keyboardInset } = useKeyboardInset({ includesSafeAreaBottom: true });

  const androidStatusFallback = Platform.OS === "android" ? (RNStatusBar.currentHeight ?? 0) : 0;
  const safeTop = Math.max(insets.top, androidStatusFallback);
  const safeBottom = insets.bottom;
  const activeKeyboardInset = avoidKeyboard ? keyboardInset : 0;

  if (variant === "sheet") {
    return (
      <View
        style={[
          styles.sheetBackdrop,
          {
            paddingTop: safeTop + 24,
            paddingBottom: activeKeyboardInset > 0 ? activeKeyboardInset + safeBottom : 0,
          },
        ]}
      >
        <View
          style={[
            styles.sheetContainer,
            { paddingBottom: activeKeyboardInset > 0 ? 12 : Math.max(safeBottom, 16) },
            style,
          ]}
        >
          {children}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.fullscreen,
        {
          backgroundColor,
          paddingTop: safeTop,
          paddingBottom: safeBottom + activeKeyboardInset,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Wraps React Native `<Modal>` contents with an isolated `SafeAreaProvider` so
 * Android Dialog windows never overlap the top status bar, bottom 3-button bar,
 * or software keyboard.
 */
export function SafeModalWrapper(props: SafeModalWrapperProps) {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SafeModalInner {...props} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fullscreen: {
    flex: 1,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.72)",
    justifyContent: "flex-end",
  },
  sheetContainer: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    maxHeight: "92%",
  },
});
