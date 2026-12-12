import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { WebView, type WebViewMessageEvent, type WebViewProps } from "react-native-webview";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import {
  Compass,
  PenTool,
  Trash2,
  X,
} from "lucide-react-native";
import {
  findProvinceShared,
  formatPropertyPriceLabel,
  toPersianDigits,
  type MapPinItem,
  type PolygonPoint,
} from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { apiClient } from "../../src/services/api";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

const TypedWebView = WebView as unknown as React.ComponentType<WebViewProps>;

export default function AtlasMapScreen() {
  const router = useRouter();
  const { activeProvince, activeCity } = useApp();

  const provinceMeta = useMemo(() => findProvinceShared(activeProvince), [activeProvince]);
  const [drawMode, setDrawMode] = useState(false);
  const [polygon, setPolygon] = useState<PolygonPoint[]>([]);
  const [selectedPin, setSelectedPin] = useState<MapPinItem | null>(null);

  const { data, isFetching } = useQuery({
    queryKey: ["map-bounds", activeProvince, activeCity, polygon],
    queryFn: () =>
      apiClient.getMapBounds({
        province: activeProvince,
        city: activeCity,
        polygon: polygon.length >= 3 ? polygon : undefined,
      }),
  });

  const pins = useMemo(() => data?.properties || [], [data?.properties]);

  const mapHtml = useMemo(() => {
    const centerLat = provinceMeta.center.lat;
    const centerLng = provinceMeta.center.lng;
    const pinsJson = JSON.stringify(
      pins.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        label: formatPropertyPriceLabel(p),
        type: p.type,
        isBarter: p.isBarter,
        isPartnership: p.isPartnership,
      }))
    );
    const polyJson = JSON.stringify(polygon);

    return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #020617; }
    .pin-pill {
      background: #0f172a;
      color: #fde68a;
      border: 1.5px solid #f59e0b;
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 800;
      font-family: system-ui, sans-serif;
      box-shadow: 0 6px 18px rgba(0,0,0,0.65);
      white-space: nowrap;
      cursor: pointer;
    }
    .pin-pill.partnership { border-color: #10b981; color: #6ee7b7; }
    .pin-pill.barter { border-color: #0ea5e9; color: #7dd3fc; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const drawMode = ${drawMode ? "true" : "false"};
    const pins = ${pinsJson};
    const poly = ${polyJson};

    const map = new maplibregl.Map({
      container: 'map',
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'],
            tileSize: 256,
            attribution: 'YeKhoone Atlas'
          }
        },
        layers: [{ id: 'dark-base', type: 'raster', source: 'osm' }]
      },
      center: [${centerLng}, ${centerLat}],
      zoom: 11.8,
      pitch: 42
    });

    map.on('load', () => {
      if (poly.length >= 2) {
        const coords = poly.map(p => [p.lng, p.lat]);
        if (poly.length >= 3) coords.push([poly[0].lng, poly[0].lat]);
        map.addSource('drawn-poly', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: {
              type: poly.length >= 3 ? 'Polygon' : 'LineString',
              coordinates: poly.length >= 3 ? [coords] : coords
            }
          }
        });
        if (poly.length >= 3) {
          map.addLayer({
            id: 'poly-fill',
            type: 'fill',
            source: 'drawn-poly',
            paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.2 }
          });
        }
        map.addLayer({
          id: 'poly-line',
          type: 'line',
          source: 'drawn-poly',
          paint: { 'line-color': '#fbbf24', 'line-width': 2.5 }
        });
      }

      pins.forEach(p => {
        const el = document.createElement('div');
        el.className = 'pin-pill ' + (p.isPartnership ? 'partnership' : p.isBarter ? 'barter' : '');
        el.textContent = p.label;
        el.onclick = (e) => {
          e.stopPropagation();
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'selectPin', id: p.id }));
        };
        new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
      });
    });

    map.on('click', (e) => {
      if (drawMode) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'addPoint',
          lat: e.lngLat.lat,
          lng: e.lngLat.lng
        }));
      }
    });
  </script>
</body>
</html>`;
  }, [provinceMeta.center.lat, provinceMeta.center.lng, pins, polygon, drawMode]);

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg.type === "selectPin") {
          const found = pins.find((p) => p.id === msg.id) || null;
          setSelectedPin(found);
          Haptics.selectionAsync().catch(() => undefined);
        } else if (msg.type === "addPoint" && drawMode) {
          setPolygon((prev) => [...prev, { lat: msg.lat, lng: msg.lng }]);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        }
      } catch {
        // ignore malformed message
      }
    },
    [pins, drawMode]
  );

  return (
    <SafeAreaView style={styles.root}>
      {/* Floating Header Bar */}
      <View style={styles.topBar}>
        <View style={styles.titlePill}>
          <Compass size={16} color={COLORS.amber} />
          <Text style={styles.titleText}>اطلس ۳بعدی {activeCity}</Text>
          {isFetching ? (
            <ActivityIndicator size="small" color={COLORS.amber} />
          ) : (
            <Text style={styles.countBadge}>{toPersianDigits(pins.length)} ملک</Text>
          )}
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => {
              setDrawMode((d) => !d);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
            }}
            style={[styles.toolBtn, drawMode && styles.toolBtnActive]}
          >
            <PenTool size={15} color={drawMode ? "#020617" : COLORS.amberLight} />
            <Text style={[styles.toolBtnText, drawMode && styles.toolBtnTextActive]}>
              {drawMode ? "پایان ترسیم" : "ترسیم محدوده"}
            </Text>
          </Pressable>

          {polygon.length > 0 && (
            <Pressable
              onPress={() => setPolygon([])}
              style={styles.clearBtn}
            >
              <Trash2 size={15} color="#fda4af" />
            </Pressable>
          )}
        </View>
      </View>

      {drawMode && (
        <View style={styles.drawHint}>
          <Text style={styles.drawHintText}>
            نقاط محدوده دلخواه را روی نقشه لمس کنید ({toPersianDigits(polygon.length)} نقطه ثبت شده)
          </Text>
        </View>
      )}

      <TypedWebView
        source={{ html: mapHtml }}
        onMessage={handleMessage}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
      />

      {/* Selected Pin Floating Preview Card */}
      {selectedPin && (
        <View style={styles.previewCard}>
          <Pressable
            onPress={() => router.push(`/property/${selectedPin.id}`)}
            style={styles.previewContent}
          >
            <Image
              source={{ uri: apiClient.resolveAssetUrl(selectedPin.coverImage) }}
              style={styles.previewImg}
              contentFit="cover"
            />
            <View style={styles.previewInfo}>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {selectedPin.title}
              </Text>
              <Text style={styles.previewSub}>
                {selectedPin.district} • {toPersianDigits(selectedPin.meters)} متر
              </Text>
              <Text style={styles.previewPrice}>{formatPropertyPriceLabel(selectedPin)}</Text>
            </View>
          </Pressable>
          <Pressable onPress={() => setSelectedPin(null)} style={styles.previewClose}>
            <X size={16} color={COLORS.textMuted} />
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  titlePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  titleText: {
    fontFamily: FONTS.black,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  countBadge: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
    backgroundColor: COLORS.amberGlow,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  toolBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  toolBtnActive: {
    backgroundColor: COLORS.amber,
  },
  toolBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
  },
  toolBtnTextActive: {
    color: "#020617",
  },
  clearBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: "rgba(244,63,94,0.16)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.35)",
  },
  drawHint: {
    backgroundColor: "rgba(245, 158, 11, 0.18)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderAmber,
  },
  drawHintText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
    textAlign: "center",
  },
  webview: { flex: 1, backgroundColor: COLORS.bg },
  previewCard: {
    position: "absolute",
    bottom: 14,
    left: 14,
    right: 14,
    backgroundColor: "rgba(11, 18, 36, 0.96)",
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    borderRadius: RADIUS.lg,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  previewContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  previewImg: {
    width: 68,
    height: 68,
    borderRadius: 12,
  },
  previewInfo: {
    flex: 1,
    gap: 3,
  },
  previewTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  previewSub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  previewPrice: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: COLORS.amberLight,
  },
  previewClose: {
    padding: 6,
  },
});
