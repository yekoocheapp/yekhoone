import React, { useMemo } from "react";
import { Linking, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView, type WebViewProps } from "react-native-webview";
import { ExternalLink, Film, X } from "lucide-react-native";
import { resolveMediaUrl } from "../../services/api";
import { COLORS, FONTS, RADIUS, SPACING } from "../../theme/tokens";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";

const TypedWebView = WebView as unknown as React.ComponentType<WebViewProps>;

interface PropertyVideoModalProps {
  visible: boolean;
  title: string;
  videoUrl: string;
  onClose: () => void;
}

function buildDirectVideoHtml(url: string): string {
  const safeJsonUrl = JSON.stringify(url);
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; background: #020617; overflow: hidden; display: flex; align-items: center; justify-content: center; font-family: sans-serif; }
  video { width: 100%; height: 100%; object-fit: contain; background: #020617; outline: none; }
  #err { display: none; color: #f8fafc; text-align: center; padding: 24px; line-height: 1.8; font-size: 14px; }
</style>
</head>
<body>
  <video id="player" controls autoplay playsinline webkit-playsinline preload="metadata"></video>
  <div id="err">پخش مستقیم ویدیو در این پنجره با مشکل روبه‌رو شد. از دکمه «باز کردن در مرورگر» در بالا استفاده کنید.</div>
  <script>
    (function() {
      var video = document.getElementById("player");
      var err = document.getElementById("err");
      video.src = ${safeJsonUrl};
      video.addEventListener("error", function() {
        video.style.display = "none";
        err.style.display = "block";
      });
    })();
  </script>
</body>
</html>`;
}

export function PropertyVideoModal({
  visible,
  title,
  videoUrl,
  onClose,
}: PropertyVideoModalProps) {
  const resolvedUrl = useMemo(() => resolveMediaUrl(videoUrl), [videoUrl]);

  const isDirectVideo = useMemo(
    () => /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(resolvedUrl) || /\/uploads\//i.test(resolvedUrl),
    [resolvedUrl],
  );

  const handleOpenExternal = () => {
    void Linking.openURL(resolvedUrl).catch(() => undefined);
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeModalWrapper variant="fullscreen" backgroundColor={COLORS.bg}>
        <View style={styles.header}>
          <View style={styles.headerRight}>
            <Film size={18} color={COLORS.amberLight} />
            <Text style={styles.title} numberOfLines={1}>
              ویدیو تور · {title}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable onPress={handleOpenExternal} style={styles.extBtn}>
              <ExternalLink size={14} color={COLORS.skyLight} />
              <Text style={styles.extBtnText}>پخش خارجی</Text>
            </Pressable>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textPrimary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.playerWrap}>
          {visible && resolvedUrl ? (
            <TypedWebView
              key={resolvedUrl}
              source={
                isDirectVideo
                  ? { html: buildDirectVideoHtml(resolvedUrl) }
                  : { uri: resolvedUrl }
              }
              originWhitelist={["*"]}
              style={styles.webview}
              javaScriptEnabled
              domStorageEnabled
              allowsFullscreenVideo
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
            />
          ) : null}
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
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
    gap: 8,
  },
  headerRight: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    flex: 1,
    fontFamily: FONTS.black,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  extBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  extBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.skyLight,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  playerWrap: {
    flex: 1,
    backgroundColor: "#020617",
  },
  webview: {
    flex: 1,
    backgroundColor: "#020617",
  },
});
