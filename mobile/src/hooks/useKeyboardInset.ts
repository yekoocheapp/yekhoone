import { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Keyboard,
  Platform,
  type KeyboardEvent,
  type ScaledSize,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface UseKeyboardInsetOptions {
  includesSafeAreaBottom?: boolean;
}

interface KeyboardInsetResult {
  keyboardHeight: number;
  keyboardInset: number;
  isKeyboardVisible: boolean;
}

/**
 * Computes the effective vertical space occupied above the app's bottom safe area
 * so Android Edge-to-Edge (API 35+), adjustResize Android, and iOS all avoid
 * double-padding or covered inputs.
 */
export function useKeyboardInset(
  options: UseKeyboardInsetOptions = {},
): KeyboardInsetResult {
  const { includesSafeAreaBottom = true } = options;
  const insets = useSafeAreaInsets();

  const [state, setState] = useState<KeyboardInsetResult>({
    keyboardHeight: 0,
    keyboardInset: 0,
    isKeyboardVisible: false,
  });

  const isVisibleRef = useRef(false);
  const rawHeightRef = useRef(0);
  const baselineWindowHeightRef = useRef(Dimensions.get("window").height);
  const recheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bottomAllowanceRef = useRef(includesSafeAreaBottom ? insets.bottom : 0);

  bottomAllowanceRef.current = includesSafeAreaBottom ? insets.bottom : 0;

  useEffect(() => {
    const clearRecheck = () => {
      if (recheckTimerRef.current) {
        clearTimeout(recheckTimerRef.current);
        recheckTimerRef.current = null;
      }
    };

    const computeInset = (rawHeight: number) => {
      const currentWindowHeight = Dimensions.get("window").height;
      const osShrunk =
        Platform.OS === "android"
          ? Math.max(0, baselineWindowHeightRef.current - currentWindowHeight)
          : 0;
      return Math.max(0, Math.round(rawHeight - bottomAllowanceRef.current - osShrunk));
    };

    const handleShow = (event: KeyboardEvent) => {
      const rawHeight = Math.round(event.endCoordinates?.height ?? 0);
      rawHeightRef.current = rawHeight;
      isVisibleRef.current = true;

      setState({
        keyboardHeight: rawHeight,
        keyboardInset: computeInset(rawHeight),
        isKeyboardVisible: true,
      });

      clearRecheck();
      recheckTimerRef.current = setTimeout(() => {
        if (!isVisibleRef.current) return;
        setState({
          keyboardHeight: rawHeightRef.current,
          keyboardInset: computeInset(rawHeightRef.current),
          isKeyboardVisible: true,
        });
      }, 60);
    };

    const handleHide = () => {
      clearRecheck();
      isVisibleRef.current = false;
      rawHeightRef.current = 0;
      baselineWindowHeightRef.current = Dimensions.get("window").height;
      setState({
        keyboardHeight: 0,
        keyboardInset: 0,
        isKeyboardVisible: false,
      });
    };

    const dimSub = Dimensions.addEventListener("change", ({ window }: { window: ScaledSize }) => {
      if (!isVisibleRef.current) {
        baselineWindowHeightRef.current = window.height;
      }
    });

    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, handleShow);
    const hideSub = Keyboard.addListener(hideEvent, handleHide);

    return () => {
      clearRecheck();
      dimSub.remove();
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return state;
}
