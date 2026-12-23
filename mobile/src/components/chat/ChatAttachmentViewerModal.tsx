import React from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { WebView } from "react-native-webview";
import { FileText, Image as ImageIcon, X } from "lucide-react-native";
import { toPersianDigits } from "@yekhoone/shared";
import { API_BASE_URL } from "../../services/api";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";
import { COLORS, FONTS } from "../../theme/tokens";

export interface ChatAttachmentPreview {
  url: string;
  name: string;
  mime?: string | null;
  size?: number | null;
  messageType: "image" | "document" | string;
}

interface ChatAttachmentViewerModalProps {
  visible: boolean;
  attachment: ChatAttachmentPreview | null;
  token: string | null;
  onClose: () => void;
}

function formatFileSizeFa(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${toPersianDigits((bytes / (1024 * 1024)).toFixed(1))} مگابایت`;
  }
  if (bytes >= 1024) {
    return `${toPersianDigits(Math.round(bytes / 1024))} کیلوبایت`;
  }
  return `${toPersianDigits(bytes)} بایت`;
}

export function ChatAttachmentViewerModal({
  visible,
  attachment,
  token,
  onClose,
}: ChatAttachmentViewerModalProps) {
  if (!attachment) return null;

  const fullUrl = attachment.url.startsWith("http")
    ? attachment.url
    : `${API_BASE_URL}${attachment.url}`;
  const isImage =
    attachment.messageType === "image" || Boolean(attachment.mime?.startsWith("image/"));
  const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
  const sizeLabel = formatFileSizeFa(attachment.size);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeModalWrapper variant="fullscreen" backgroundColor="#020617">
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            {isImage ? (
              <ImageIcon size={18} color={COLORS.amberLight} />
            ) : (
              <FileText size={18} color={COLORS.skyLight} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {attachment.name || "پیوست چت"}
              </Text>
              {sizeLabel ? <Text style={styles.sub}>{sizeLabel}</Text> : null}
            </View>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <X size={18} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.body}>
          {isImage ? (
            <Image
              source={{ uri: fullUrl, headers }}
              style={styles.image}
              contentFit="contain"
              transition={180}
            />
          ) : (
            <WebView
              source={{ uri: fullUrl, headers }}
              startInLoadingState
              renderLoading={() => (
                <View style={styles.loading}>
                  <ActivityIndicator size="large" color={COLORS.amber} />
                </View>
              )}
              style={styles.webview}
            />
          )}
        </View>
      </SafeModalWrapper>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
    gap: 10,
  },
  titleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  sub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    flex: 1,
    backgroundColor: "#020617",
  },
  image: {
    flex: 1,
    width: "100%",
  },
  webview: {
    flex: 1,
    backgroundColor: "#020617",
  },
  loading: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#020617",
  },
});
