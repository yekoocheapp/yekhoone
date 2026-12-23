import React, { useEffect, useState } from "react";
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
import { FileText, Lock, X } from "lucide-react-native";
import type { PartnershipDocumentItem } from "@yekhoone/shared";
import { API_BASE_URL, getStoredAccessToken } from "../../services/api";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";

interface PrivateDocumentModalProps {
  visible: boolean;
  document: PartnershipDocumentItem | null;
  onClose: () => void;
}

export function PrivateDocumentModal({
  visible,
  document: doc,
  onClose,
}: PrivateDocumentModalProps) {
  const [token, setToken] = useState<string | null>(null);
  const [loadingToken, setLoadingToken] = useState(true);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoadingToken(true);
    getStoredAccessToken()
      .then((t) => {
        if (active) {
          setToken(t);
          setLoadingToken(false);
        }
      })
      .catch(() => {
        if (active) {
          setToken(null);
          setLoadingToken(false);
        }
      });
    return () => {
      active = false;
    };
  }, [visible, doc?.filename]);

  if (!doc) return null;

  const docUrl = `${API_BASE_URL}/api/properties/documents/${encodeURIComponent(doc.filename)}`;
  const isImage = doc.mime.startsWith("image/");
  const headers = token ? { Authorization: `Bearer ${token}` } : undefined;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeModalWrapper variant="fullscreen" backgroundColor={COLORS.bg}>
        <View style={styles.header}>
          <View style={styles.headerTitleWrap}>
            <FileText size={18} color={COLORS.skyLight} />
            <Text style={styles.headerTitle} numberOfLines={1}>
              {doc.label}
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <X size={18} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.body}>
          {loadingToken ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={COLORS.amber} />
              <Text style={styles.hint}>در حال بارگذاری امن مدرک...</Text>
            </View>
          ) : !token ? (
            <View style={styles.center}>
              <Lock size={30} color={COLORS.amberLight} />
              <Text style={styles.hint}>برای مشاهده مدارک فنی باید وارد حساب کاربری خود شوید.</Text>
            </View>
          ) : isImage ? (
            <Image
              source={{ uri: docUrl, headers }}
              style={styles.imageViewer}
              contentFit="contain"
              transition={200}
            />
          ) : (
            <WebView
              source={{ uri: docUrl, headers }}
              style={styles.webview}
              startInLoadingState
              renderLoading={() => (
                <View style={styles.webviewLoader}>
                  <ActivityIndicator size="large" color={COLORS.amber} />
                </View>
              )}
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  headerTitleWrap: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  headerTitle: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  hint: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textMuted, textAlign: "center" },
  imageViewer: { width: "100%", height: "100%", backgroundColor: COLORS.bg },
  webview: { flex: 1, backgroundColor: COLORS.bg },
  webviewLoader: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.bg,
  },
  pill: {
    borderRadius: RADIUS.sm,
  },
});
