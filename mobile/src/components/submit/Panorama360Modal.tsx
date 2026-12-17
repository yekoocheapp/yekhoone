import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WebView, type WebViewProps } from "react-native-webview";

type WebViewHandle = { injectJavaScript?: (script: string) => void };
const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;
import { Gyroscope } from "expo-sensors";
import * as Haptics from "expo-haptics";
import { Compass, Eye, X } from "lucide-react-native";
import type { TourRoomItem } from "@yekhoone/shared";
import { resolveMediaUrl } from "../../services/api";
import { COLORS, FONTS, RADIUS, SPACING } from "../../theme/tokens";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";

interface Panorama360ModalProps {
  visible: boolean;
  title: string;
  rooms: TourRoomItem[];
  externalUrl?: string;
  onClose: () => void;
}

function buildPanoramaHtml(imageUrl: string): string {
  const safeUrl = JSON.stringify(imageUrl);
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#020617;touch-action:none;}
  canvas{width:100%;height:100%;display:block;}
  #msg{position:fixed;top:16px;left:50%;transform:translateX(-50%);color:#e2e8f0;font-family:sans-serif;font-size:12px;background:rgba(2,6,23,0.7);padding:6px 12px;border-radius:999px;pointer-events:none;}
</style>
</head>
<body>
<div id="msg">در حال بارگذاری پانورامای ۳۶۰ درجه...</div>
<canvas id="gl"></canvas>
<script>
(function(){
  var canvas = document.getElementById('gl');
  var msg = document.getElementById('msg');
  var gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if(!gl){ msg.textContent = 'WebGL در دسترس نیست'; return; }

  var vsSrc = 'attribute vec2 p; varying vec2 vUv; void main(){ vUv=p*0.5+0.5; gl_Position=vec4(p,0.0,1.0); }';
  var fsSrc = [
    'precision highp float;',
    'uniform sampler2D uTex;',
    'uniform float uYaw;',
    'uniform float uPitch;',
    'uniform float uAspect;',
    'varying vec2 vUv;',
    'const float PI = 3.14159265359;',
    'void main(){',
    '  vec2 ndc = vUv * 2.0 - 1.0;',
    '  float fov = 1.15;',
    '  vec3 dir = normalize(vec3(ndc.x * uAspect * tan(fov*0.5), ndc.y * tan(fov*0.5), 1.0));',
    '  float cp = cos(uPitch), sp = sin(uPitch);',
    '  vec3 d1 = vec3(dir.x, dir.y * cp - dir.z * sp, dir.y * sp + dir.z * cp);',
    '  float cy = cos(uYaw), sy = sin(uYaw);',
    '  vec3 w = vec3(d1.x * cy + d1.z * sy, d1.y, -d1.x * sy + d1.z * cy);',
    '  float lon = atan(w.x, w.z);',
    '  float lat = asin(clamp(w.y, -0.999, 0.999));',
    '  vec2 uv = vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI);',
    '  gl_FragColor = texture2D(uTex, uv);',
    '}'
  ].join('\\n');

  function compile(t,s){ var sh=gl.createShader(t); gl.shaderSource(sh,s); gl.compileShader(sh); return sh; }
  var prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var uTex = gl.getUniformLocation(prog, 'uTex');
  var uYaw = gl.getUniformLocation(prog, 'uYaw');
  var uPitch = gl.getUniformLocation(prog, 'uPitch');
  var uAspect = gl.getUniformLocation(prog, 'uAspect');

  var yaw = 0, pitch = 0, dragging = false, lx = 0, ly = 0, ready = false;
  window.__addGyroDelta = function(dyaw, dpitch){
    yaw += dyaw;
    pitch = Math.max(-1.25, Math.min(1.25, pitch + dpitch));
  };

  function resize(){
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener('resize', resize);
  resize();

  canvas.addEventListener('touchstart', function(e){
    if(!e.touches[0]) return;
    dragging = true; lx = e.touches[0].clientX; ly = e.touches[0].clientY;
  });
  canvas.addEventListener('touchmove', function(e){
    if(!dragging || !e.touches[0]) return;
    var dx = e.touches[0].clientX - lx;
    var dy = e.touches[0].clientY - ly;
    lx = e.touches[0].clientX; ly = e.touches[0].clientY;
    yaw -= dx * 0.0055;
    pitch = Math.max(-1.25, Math.min(1.25, pitch + dy * 0.0055));
  });
  canvas.addEventListener('touchend', function(){ dragging = false; });

  var img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = function(){
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    ready = true;
    msg.style.display = 'none';
  };
  img.onerror = function(){ msg.textContent = 'خطا در بارگذاری تصویر ۳۶۰ درجه'; };
  img.src = ${safeUrl};

  function tick(){
    if(ready){
      gl.uniform1i(uTex, 0);
      gl.uniform1f(uYaw, yaw);
      gl.uniform1f(uPitch, pitch);
      gl.uniform1f(uAspect, canvas.width / Math.max(1, canvas.height));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    requestAnimationFrame(tick);
  }
  tick();
})();
</script>
</body>
</html>`;
}

export function Panorama360Modal({
  visible,
  title,
  rooms,
  externalUrl,
  onClose,
}: Panorama360ModalProps) {
  const webViewRef = useRef<WebViewHandle>(null);
  const [selectedRoomIdx, setSelectedRoomIdx] = useState(0);
  const [gyroEnabled, setGyroEnabled] = useState(true);

  const activeRoom = rooms[selectedRoomIdx] || rooms[0];
  const resolvedPanorama = useMemo(
    () => (activeRoom?.panoramaUrl ? resolveMediaUrl(activeRoom.panoramaUrl) : ""),
    [activeRoom?.panoramaUrl]
  );

  const isExternalWebTour = useMemo(() => {
    if (externalUrl && /^https?:\/\//i.test(externalUrl)) return true;
    if (resolvedPanorama && !/\.(jpg|jpeg|png|webp|avif)(\?|$)/i.test(resolvedPanorama) && /^https?:\/\//i.test(resolvedPanorama) && !resolvedPanorama.includes("/uploads/")) {
      return true;
    }
    return false;
  }, [externalUrl, resolvedPanorama]);

  useEffect(() => {
    if (!visible || !gyroEnabled || isExternalWebTour) return;
    Gyroscope.setUpdateInterval(32);
    const sub = Gyroscope.addListener(({ x, y }) => {
      const dyaw = (-y * 0.035).toFixed(5);
      const dpitch = (-x * 0.025).toFixed(5);
      webViewRef.current?.injectJavaScript?.(
        `window.__addGyroDelta && window.__addGyroDelta(${dyaw}, ${dpitch}); true;`
      );
    });
    return () => sub.remove();
  }, [gyroEnabled, isExternalWebTour, visible]);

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
            <Eye size={18} color={COLORS.skyLight} />
            <Text style={styles.title} numberOfLines={1}>
              تور ۳۶۰ درجه · {activeRoom?.name || title}
            </Text>
          </View>

          <View style={styles.headerActions}>
            {!isExternalWebTour ? (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setGyroEnabled((v) => !v);
                }}
                style={[styles.gyroBtn, gyroEnabled && styles.gyroBtnActive]}
              >
                <Compass size={14} color={gyroEnabled ? "#020617" : COLORS.skyLight} />
                <Text style={[styles.gyroBtnText, gyroEnabled && styles.gyroBtnTextActive]}>
                  {gyroEnabled ? "ژیروسکوپ فعال" : "ژیروسکوپ خاموش"}
                </Text>
              </Pressable>
            ) : null}

            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textPrimary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.viewerWrap}>
          {isExternalWebTour ? (
            <TypedWebView
              source={{ uri: externalUrl || resolvedPanorama }}
              style={styles.webview}
              javaScriptEnabled
              domStorageEnabled
            />
          ) : resolvedPanorama ? (
            <TypedWebView
              ref={webViewRef}
              key={resolvedPanorama}
              source={{ html: buildPanoramaHtml(resolvedPanorama) }}
              originWhitelist={["*"]}
              style={styles.webview}
              javaScriptEnabled
              allowFileAccess
            />
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>پانورامای ۳۶۰ درجه برای نمایش ثبت نشده است.</Text>
            </View>
          )}

          {!isExternalWebTour ? (
            <View pointerEvents="none" style={styles.guidePill}>
              <Text style={styles.guideText}>
                گوشی را بچرخانید یا با انگشت فضا را ۳۶۰ درجه بگردید
              </Text>
            </View>
          ) : null}
        </View>

        {rooms.length > 1 ? (
          <View style={styles.roomsFooter}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.roomsRail}
            >
              {rooms.map((room, idx) => {
                const active = idx === selectedRoomIdx;
                return (
                  <Pressable
                    key={room.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setSelectedRoomIdx(idx);
                    }}
                    style={[styles.roomPill, active && styles.roomPillActive]}
                  >
                    <Text style={[styles.roomPillText, active && styles.roomPillTextActive]}>
                      {room.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
      </SafeModalWrapper>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  headerRight: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, fontFamily: FONTS.black, fontSize: 13.5, color: COLORS.textPrimary, textAlign: "right" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  gyroBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(14, 165, 233, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.4)",
  },
  gyroBtnActive: { backgroundColor: COLORS.skyLight, borderColor: COLORS.skyLight },
  gyroBtnText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.skyLight },
  gyroBtnTextActive: { color: "#020617", fontFamily: FONTS.black },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  viewerWrap: { flex: 1, position: "relative" },
  webview: { flex: 1, backgroundColor: COLORS.bg },
  emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  emptyText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textMuted },
  guidePill: {
    position: "absolute",
    bottom: 16,
    alignSelf: "center",
    backgroundColor: "rgba(2, 6, 23, 0.78)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  guideText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textSecondary },
  roomsFooter: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
  },
  roomsRail: { paddingHorizontal: SPACING.md, gap: 8 },
  roomPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  roomPillActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  roomPillText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary },
  roomPillTextActive: { color: "#020617", fontFamily: FONTS.black },
});
