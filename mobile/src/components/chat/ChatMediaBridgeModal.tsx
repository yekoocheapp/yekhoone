import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  View,
} from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { API_BASE_URL, getStoredAccessToken } from "../../services/api";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";
import { COLORS } from "../../theme/tokens";

export interface UploadedChatMediaPayload {
  url: string;
  fileName: string;
  fileMime: string;
  fileSize: number;
  messageType: "image" | "document" | "voice";
  voiceDuration?: number;
}

interface ChatMediaBridgeModalProps {
  visible: boolean;
  mode: "voice" | "file";
  onUploaded: (payload: UploadedChatMediaPayload) => void;
  onClose: () => void;
}

export function ChatMediaBridgeModal({
  visible,
  mode,
  onUploaded,
  onClose,
}: ChatMediaBridgeModalProps) {
  const webViewRef = useRef<WebView<Record<string, unknown>>>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    getStoredAccessToken()
      .then((t) => {
        if (active) setToken(t);
      })
      .catch(() => {
        if (active) setToken(null);
      });
    return () => {
      active = false;
    };
  }, [visible, mode]);

  const sendToken = () => {
    if (!token) return;
    const safeTok = JSON.stringify(token);
    webViewRef.current?.injectJavaScript(
      `window.__ykSetToken && window.__ykSetToken(${safeTok}); window.postMessage(JSON.stringify({type:"SET_TOKEN",token:${safeTok}}),"*"); true;`
    );
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data || "{}") as Record<string, unknown>;
      if (data.type === "BRIDGE_READY") {
        setLoading(false);
        sendToken();
        return;
      }
      if (data.type === "VOICE_UPLOADED" && typeof data.url === "string") {
        onUploaded({
          url: data.url,
          fileName: String(data.fileName || "voice.webm"),
          fileMime: String(data.fileMime || "audio/webm"),
          fileSize: Number(data.fileSize || 0),
          messageType: "voice",
          voiceDuration: Number(data.voiceDuration || 1),
        });
        onClose();
        return;
      }
      if (data.type === "FILE_UPLOADED" && typeof data.url === "string") {
        const msgType =
          data.messageType === "image" || data.messageType === "voice"
            ? data.messageType
            : "document";
        onUploaded({
          url: data.url,
          fileName: String(data.fileName || "file"),
          fileMime: String(data.fileMime || "application/octet-stream"),
          fileSize: Number(data.fileSize || 0),
          messageType: msgType,
        });
        onClose();
        return;
      }
      if (data.type === "CANCEL") {
        onClose();
        return;
      }
      if (data.type === "ERROR") {
        Alert.alert("خطا", String(data.message || "عملیات انجام نشد."));
      }
    } catch {
      // ignore malformed messages
    }
  };

  const bridgeUrl = `${API_BASE_URL}/mobile-chat-bridge?mode=${mode}`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <SafeModalWrapper variant="sheet" backgroundColor={COLORS.bg} style={styles.sheet}>
        <View style={styles.container}>
          <WebView
            ref={webViewRef}
            source={{ uri: bridgeUrl }}
            onMessage={handleMessage}
            onLoadEnd={() => {
              setLoading(false);
              sendToken();
            }}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grant"
            style={styles.webview}
            originWhitelist={["*"]}
          />
          {loading ? (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color={COLORS.amber} />
            </View>
          ) : null}
        </View>
      </SafeModalWrapper>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: COLORS.bg,
    paddingHorizontal: 0,
    paddingTop: 4,
    overflow: "hidden",
  },
  container: {
    height: 360,
    width: "100%",
    backgroundColor: COLORS.bg,
  },
  webview: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  loader: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.bg,
  },
});
