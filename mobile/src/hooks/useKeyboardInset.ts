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
 * so Android (both adjustResize and edge-to-edge) and iOS never double-subtract
 * the navigation bar or leave inputs hidden behind the virtual keyboard.
 *
 * Critical RN 0.88 Android detail (ReactRootView.java):
 * `event.endCoordinates.height` is already `imeInsets.bottom - barInsets.bottom`,
 * i.e. it EXCLUDES the bottom navigation bar height.
 * On iOS, `event.endCoordinates.height` INCLUDES the home indicator inset.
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
  const includesSafeAreaBottomRef = useRef(includesSafeAreaBottom);
  const insetsBottomRef = useRef(insets.bottom);

  includesSafeAreaBottomRef.current = includesSafeAreaBottom;
  insetsBottomRef.current = insets.bottom;

  useEffect(() => {
    const clearRecheck = () => {
      if (recheckTimerRef.current) {
        clearTimeout(recheckTimerRef.current);
        recheckTimerRef.current = null;
      }
    };

    const computeInset = (rawHeight: number) => {
      const safeBottom = insetsBottomRef.current;
      if (Platform.OS === "android") {
        const currentWindowHeight = Dimensions.get("window").height;
        const osShrunk = Math.max(0, baselineWindowHeightRef.current - currentWindowHeight);
        // RN 0.88 Android already subtracts barInsets.bottom from rawHeight.
        // Do NOT subtract safeBottom again when includesSafeAreaBottom is true.
        const targetAboveSafe = includesSafeAreaBottomRef.current
          ? rawHeight
          : rawHeight + safeBottom;
        return Math.max(0, Math.round(targetAboveSafe - osShrunk));
      }

      // iOS rawHeight includes the home indicator area.
      const deduction = includesSafeAreaBottomRef.current ? safeBottom : 0;
      return Math.max(0, Math.round(rawHeight - deduction));
    };

    const applyHeight = (rawHeight: number) => {
      if (rawHeight <= 0) {
        clearRecheck();
        isVisibleRef.current = false;
        rawHeightRef.current = 0;
        baselineWindowHeightRef.current = Dimensions.get("window").height;
        setState({
          keyboardHeight: 0,
          keyboardInset: 0,
          isKeyboardVisible: false,
        });
        return;
      }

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

    const handleShow = (event: KeyboardEvent) => {
      applyHeight(Math.round(event.endCoordinates?.height ?? 0));
    };

    const handleFrameChange = (event: KeyboardEvent) => {
      if (!isVisibleRef.current) return;
      const nextHeight = Math.round(event.endCoordinates?.height ?? 0);
      if (nextHeight > 0 && nextHeight !== rawHeightRef.current) {
        applyHeight(nextHeight);
      }
    };

    const handleHide = () => {
      applyHeight(0);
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
    const frameSub = Keyboard.addListener("keyboardDidChangeFrame", handleFrameChange);

    return () => {
      clearRecheck();
      dimSub.remove();
      showSub.remove();
      hideSub.remove();
      frameSub.remove();
    };
  }, []);

  return state;
}
