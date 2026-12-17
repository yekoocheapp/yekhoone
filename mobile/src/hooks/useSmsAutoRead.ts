import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { extractOtpDigits } from "@yekhoone/shared";

interface NativeSmsRetrieverModule {
  startSmsRetriever?: () => Promise<boolean>;
  addSmsListener?: (cb: (event: { message?: string; error?: string }) => void) => void;
  removeSmsListener?: () => void;
}

/**
 * Listens for incoming OTP SMS without requiring READ_SMS permission.
 * - On OS level (Android SMS User Consent / Autofill & iOS oneTimeCode), the hidden TextInput receives the code.
 * - If a native SMS Retriever module is linked into the build, it automatically reads & extracts the 5-digit OTP too.
 */
export function useSmsAutoRead(
  enabled: boolean,
  onCodeDetected: (code: string) => void
): { nativeRetrieverActive: boolean } {
  const [nativeRetrieverActive, setNativeRetrieverActive] = useState(false);
  const callbackRef = useRef(onCodeDetected);
  callbackRef.current = onCodeDetected;

  useEffect(() => {
    if (!enabled || Platform.OS !== "android") {
      setNativeRetrieverActive(false);
      return;
    }

    let cancelled = false;
    let retrieverMod: NativeSmsRetrieverModule | null = null;

    const startListener = async () => {
      try {
        // Optional native module check — safe if not linked in current dev client binary
        const mod = require("react-native").NativeModules?.RNSmsRetriever as
          | NativeSmsRetrieverModule
          | undefined;
        if (!mod || typeof mod.startSmsRetriever !== "function" || typeof mod.addSmsListener !== "function") {
          return;
        }
        retrieverMod = mod;
        const registered = await mod.startSmsRetriever();
        if (!registered || cancelled) return;

        setNativeRetrieverActive(true);
        mod.addSmsListener((event) => {
          if (cancelled || !event?.message) return;
          const code = extractOtpDigits(event.message, 5);
          if (code.length === 5) {
            callbackRef.current(code);
          }
        });
      } catch {
        setNativeRetrieverActive(false);
      }
    };

    startListener();

    return () => {
      cancelled = true;
      setNativeRetrieverActive(false);
      try {
        retrieverMod?.removeSmsListener?.();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [enabled]);

  return { nativeRetrieverActive };
}
