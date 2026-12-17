import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  Film,
  ImagePlus,
  Link as LinkIcon,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react-native";
import {
  TOUR_ROOM_NAME_PRESETS,
  toPersianDigits,
  type TourRoomItem,
  type VirtualTourPayload,
} from "@yekhoone/shared";
import { resolveMediaUrl, uploadMediaFile } from "../../services/api";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";
import { Panorama360Modal } from "./Panorama360Modal";

const MAX_PHOTOS = 20;

interface MediaStudioSectionProps {
  propertyTitle: string;
  images: string[];
  onChangeImages: (next: string[]) => void;
  videoUrl: string;
  onChangeVideoUrl: (next: string) => void;
  hasVirtualTour: boolean;
  onChangeHasVirtualTour: (next: boolean) => void;
  virtualTourData: string | null;
  onChangeVirtualTourData: (next: string | null) => void;
  onInputFocus?: (label: string) => void;
}

export function MediaStudioSection({
  propertyTitle,
  images,
  onChangeImages,
  videoUrl,
  onChangeVideoUrl,
  hasVirtualTour,
  onChangeHasVirtualTour,
  virtualTourData,
  onChangeVirtualTourData,
  onInputFocus,
}: MediaStudioSectionProps) {
  const [tab, setTab] = useState<"photos" | "video" | "tour360">("photos");
  const [uploading, setUploading] = useState(false);
  const [videoInput, setVideoInput] = useState(videoUrl);
  const [roomName, setRoomName] = useState<string>(TOUR_ROOM_NAME_PRESETS[0]);
  const [externalTourInput, setExternalTourInput] = useState("");
  const [preview360Open, setPreview360Open] = useState(false);

  const parsedTour = useMemo<VirtualTourPayload | null>(() => {
    if (!virtualTourData) return null;
    try {
      const obj = JSON.parse(virtualTourData) as VirtualTourPayload;
      if (obj && Array.isArray(obj.rooms)) return obj;
      return null;
    } catch {
      return null;
    }
  }, [virtualTourData]);

  const rooms = useMemo(() => parsedTour?.rooms || [], [parsedTour]);

  const syncTourRooms = (nextRooms: TourRoomItem[], externalUrl?: string) => {
    if (nextRooms.length === 0 && !externalUrl) {
      onChangeHasVirtualTour(false);
      onChangeVirtualTourData(null);
      return;
    }
    const payload: VirtualTourPayload = {
      enabled: true,
      startingRoomId: nextRooms[0]?.id,
      ...(externalUrl ? { externalUrl } : {}),
      rooms: nextRooms,
    };
    onChangeHasVirtualTour(true);
    onChangeVirtualTourData(JSON.stringify(payload));
  };

  const compressAndUploadImage = async (asset: ImagePicker.ImagePickerAsset): Promise<string> => {
    const useWebp = Platform.OS === "android";
    const actions: ImageManipulator.Action[] =
      asset.width && asset.width > 1600 ? [{ resize: { width: 1600 } }] : [];
    const manipulated = await ImageManipulator.manipulateAsync(asset.uri, actions, {
      compress: 0.78,
      format: useWebp ? ImageManipulator.SaveFormat.WEBP : ImageManipulator.SaveFormat.JPEG,
    });
    const ext = useWebp ? ".webp" : ".jpg";
    const mime = useWebp ? "image/webp" : "image/jpeg";
    const baseName = asset.fileName ? asset.fileName.replace(/\.[^.]+$/, "") : `photo-${Date.now()}`;
    const uploaded = await uploadMediaFile({
      uri: manipulated.uri,
      name: `${baseName}${ext}`,
      type: mime,
    });
    return uploaded.url;
  };

  const handlePickPhotos = async (fromCamera: boolean) => {
    if (images.length >= MAX_PHOTOS) {
      Alert.alert("سقف تصاویر", `حداکثر ${toPersianDigits(MAX_PHOTOS)} تصویر قابل آپلود است.`);
      return;
    }
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("دسترسی دوربین", "لطفاً دسترسی دوربین را تأیید کنید.");
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.85,
        });
        if (res.canceled || !res.assets[0]) return;
        setUploading(true);
        const url = await compressAndUploadImage(res.assets[0]);
        onChangeImages([...images, url]);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("دسترسی گالری", "لطفاً دسترسی گالری را تأیید کنید.");
          return;
        }
        const remaining = MAX_PHOTOS - images.length;
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsMultipleSelection: true,
          selectionLimit: remaining,
          quality: 0.85,
        });
        if (res.canceled || !res.assets.length) return;
        setUploading(true);
        const urls: string[] = [];
        for (const asset of res.assets.slice(0, remaining)) {
          urls.push(await compressAndUploadImage(asset));
        }
        onChangeImages([...images, ...urls]);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      }
    } catch (e: unknown) {
      Alert.alert("خطا در آپلود تصویر", e instanceof Error ? e.message : "آپلود تصویر انجام نشد.");
    } finally {
      setUploading(false);
    }
  };

  const handleSetCover = (idx: number) => {
    if (idx === 0) return;
    Haptics.selectionAsync().catch(() => undefined);
    const chosen = images[idx];
    onChangeImages([chosen, ...images.filter((_, i) => i !== idx)]);
  };

  const handleMoveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    Haptics.selectionAsync().catch(() => undefined);
    const copy = [...images];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChangeImages(copy);
  };

  const handlePickVideo = async (fromCamera: boolean) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("دسترسی رسانه", "دسترسی دوربین/گالری لازم است.");
        return;
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["videos"], videoMaxDuration: 90 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"] });
      if (res.canceled || !res.assets[0]) return;

      const asset = res.assets[0];
      if (asset.fileSize && asset.fileSize > 100 * 1024 * 1024) {
        Alert.alert("حجم بیش از حد", "حداکثر حجم مجاز ویدیو ۱۰۰ مگابایت است.");
        return;
      }

      setUploading(true);
      const uploaded = await uploadMediaFile({
        uri: asset.uri,
        name: asset.fileName || `video-${Date.now()}.mp4`,
        type: asset.mimeType || "video/mp4",
      });
      onChangeVideoUrl(uploaded.url);
      setVideoInput(uploaded.url);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (e: unknown) {
      Alert.alert("خطا در آپلود ویدیو", e instanceof Error ? e.message : "آپلود ویدیو انجام نشد.");
    } finally {
      setUploading(false);
    }
  };

  const handleAddPanoramaRoom = async (fromCamera: boolean) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("دسترسی رسانه", "دسترسی دوربین یا گالری لازم است.");
        return;
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 });
      if (res.canceled || !res.assets[0]) return;

      setUploading(true);
      const asset = res.assets[0];
      const useWebp = Platform.OS === "android";
      const panoActions: ImageManipulator.Action[] =
        asset.width && asset.width > 2400 ? [{ resize: { width: 2400 } }] : [];
      const manipulated = await ImageManipulator.manipulateAsync(asset.uri, panoActions, {
        compress: 0.84,
        format: useWebp ? ImageManipulator.SaveFormat.WEBP : ImageManipulator.SaveFormat.JPEG,
      });
      const uploaded = await uploadMediaFile({
        uri: manipulated.uri,
        name: `panorama-${Date.now()}${useWebp ? ".webp" : ".jpg"}`,
        type: useWebp ? "image/webp" : "image/jpeg",
      });

      const nextRoom: TourRoomItem = {
        id: `room-${Date.now()}`,
        name: roomName.trim() || `فضای ${toPersianDigits(rooms.length + 1)}`,
        panoramaUrl: uploaded.url,
        description: "تصویر پانوراما ۳۶۰ درجه ملک",
        hotspots: [],
      };
      syncTourRooms([...rooms, nextRoom], parsedTour?.externalUrl);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (e: unknown) {
      Alert.alert("خطا", e instanceof Error ? e.message : "آپلود پانوراما انجام نشد.");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveExternalTourLink = () => {
    const trimmed = externalTourInput.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      Alert.alert("لینک نامعتبر", "لطفاً لینک کامل با http:// یا https:// وارد کنید.");
      return;
    }
    const extRoom: TourRoomItem = {
      id: "room-external",
      name: roomName.trim() || "تور مجازی خارجی",
      panoramaUrl: trimmed,
      description: "تور مجازی ۳۶۰ درجه",
      hotspots: [],
    };
    syncTourRooms([extRoom], trimmed);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };

  return (
    <View style={styles.wrap}>
      {/* Segmented Studio Switcher */}
      <View style={styles.tabsBar}>
        <Pressable
          onPress={() => setTab("photos")}
          style={[styles.tabBtn, tab === "photos" && styles.tabBtnActive]}
        >
          <ImagePlus size={14} color={tab === "photos" ? "#020617" : COLORS.textSecondary} />
          <Text style={[styles.tabText, tab === "photos" && styles.tabTextActive]}>
            عکس ({toPersianDigits(images.length)})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setTab("video")}
          style={[styles.tabBtn, tab === "video" && styles.tabBtnActive]}
        >
          <Film size={14} color={tab === "video" ? "#020617" : COLORS.textSecondary} />
          <Text style={[styles.tabText, tab === "video" && styles.tabTextActive]}>
            ویدیو {videoUrl ? "✓" : ""}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setTab("tour360")}
          style={[styles.tabBtn, tab === "tour360" && styles.tabBtnActive]}
        >
          <Eye size={14} color={tab === "tour360" ? "#020617" : COLORS.textSecondary} />
          <Text style={[styles.tabText, tab === "tour360" && styles.tabTextActive]}>
            تور ۳۶۰ {hasVirtualTour ? `(${toPersianDigits(rooms.length)})` : ""}
          </Text>
        </Pressable>
      </View>

      {uploading ? (
        <View style={styles.uploadingBanner}>
          <ActivityIndicator size="small" color={COLORS.amberLight} />
          <Text style={styles.uploadingText}>در حال بهینه‌سازی و آپلود روی سرور یه خونه...</Text>
        </View>
      ) : null}

      {/* TAB 1: PHOTOS & COVER */}
      {tab === "photos" ? (
        <View style={styles.tabBody}>
          <View style={styles.captureRow}>
            <Pressable
              onPress={() => handlePickPhotos(false)}
              disabled={uploading}
              style={styles.captureBtn}
            >
              <ImagePlus size={17} color={COLORS.amberLight} />
              <Text style={styles.captureBtnText}>انتخاب از گالری</Text>
            </Pressable>

            <Pressable
              onPress={() => handlePickPhotos(true)}
              disabled={uploading}
              style={styles.captureBtn}
            >
              <Camera size={17} color={COLORS.emeraldLight} />
              <Text style={styles.captureBtnText}>عکاسی با دوربین</Text>
            </Pressable>
          </View>

          <Text style={styles.ruleHint}>
            حداکثر ۲۰ تصویر (بهینه‌سازی خودکار با هر حجم دلخواه) · اولین عکس «کاور اصلی» است؛ با لمس ستاره هر عکسی را کاور کنید.
          </Text>

          {images.length > 0 ? (
            <View style={styles.photoGrid}>
              {images.map((uri, idx) => {
                const isCover = idx === 0;
                return (
                  <View key={`${uri}-${idx}`} style={[styles.photoCard, isCover && styles.photoCardCover]}>
                    <Image
                      source={{ uri: resolveMediaUrl(uri) }}
                      style={styles.photoThumb}
                      contentFit="cover"
                    />
                    {isCover ? (
                      <View style={styles.coverBadge}>
                        <Star size={10} color="#020617" fill="#020617" />
                        <Text style={styles.coverBadgeText}>کاور اصلی</Text>
                      </View>
                    ) : null}

                    <View style={styles.photoActions}>
                      {!isCover ? (
                        <Pressable onPress={() => handleSetCover(idx)} style={styles.photoMiniBtn}>
                          <Star size={12} color={COLORS.amberLight} />
                        </Pressable>
                      ) : null}
                      {idx > 0 ? (
                        <Pressable onPress={() => handleMoveImage(idx, -1)} style={styles.photoMiniBtn}>
                          <ChevronRight size={13} color={COLORS.textPrimary} />
                        </Pressable>
                      ) : null}
                      {idx < images.length - 1 ? (
                        <Pressable onPress={() => handleMoveImage(idx, 1)} style={styles.photoMiniBtn}>
                          <ChevronLeft size={13} color={COLORS.textPrimary} />
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => onChangeImages(images.filter((_, i) => i !== idx))}
                        style={[styles.photoMiniBtn, styles.photoDeleteBtn]}
                      >
                        <Trash2 size={12} color={COLORS.rose} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* TAB 2: VIDEO TOUR */}
      {tab === "video" ? (
        <View style={styles.tabBody}>
          <View style={styles.captureRow}>
            <Pressable
              onPress={() => handlePickVideo(false)}
              disabled={uploading}
              style={styles.captureBtn}
            >
              <Film size={17} color={COLORS.amberLight} />
              <Text style={styles.captureBtnText}>انتخاب ویدیو (تا ۱۰۰MB)</Text>
            </Pressable>

            <Pressable
              onPress={() => handlePickVideo(true)}
              disabled={uploading}
              style={styles.captureBtn}
            >
              <Camera size={17} color={COLORS.emeraldLight} />
              <Text style={styles.captureBtnText}>ضبط ویدیو</Text>
            </Pressable>
          </View>

          <View style={styles.linkInputRow}>
            <LinkIcon size={15} color={COLORS.textMuted} />
            <TextInput
              value={videoInput}
              onChangeText={setVideoInput}
              onFocus={() => onInputFocus?.("لینک ویدیو ملک")}
              placeholder="یا لینک مستقیم ویدیو / آپارات را بچسبانید..."
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              style={styles.linkInput}
            />
            <Pressable
              onPress={() => onChangeVideoUrl(videoInput.trim())}
              style={styles.applyLinkBtn}
            >
              <Text style={styles.applyLinkText}>ثبت</Text>
            </Pressable>
          </View>

          {videoUrl ? (
            <View style={styles.activeAssetCard}>
              <Text style={styles.activeAssetTitle} numberOfLines={1}>
                ویدیو ثبت شد: {videoUrl}
              </Text>
              <Pressable
                onPress={() => {
                  onChangeVideoUrl("");
                  setVideoInput("");
                }}
                style={styles.removeAssetBtn}
              >
                <Trash2 size={14} color={COLORS.rose} />
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* TAB 3: 360 PANORAMA STUDIO */}
      {tab === "tour360" ? (
        <View style={styles.tabBody}>
          <Text style={styles.ruleHint}>
            برای هر فضای ملک (پذیرایی، آشپزخانه، مستر...) یک عکس پانوراما یا لینک تور ۳۶۰ ثبت کنید تا خریداران با ژیروسکوپ گوشی بازدید کنند.
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roomPresets}>
            {TOUR_ROOM_NAME_PRESETS.map((preset) => {
              const active = roomName === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setRoomName(preset)}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>{preset}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <TextInput
            value={roomName}
            onChangeText={setRoomName}
            onFocus={() => onInputFocus?.("نام فضای تور ۳۶۰")}
            placeholder="نام فضا (مثلاً: سالن پذیرایی)"
            placeholderTextColor={COLORS.textMuted}
            style={styles.roomNameInput}
          />

          <View style={styles.captureRow}>
            <Pressable
              onPress={() => handleAddPanoramaRoom(false)}
              disabled={uploading}
              style={styles.captureBtn}
            >
              <Sparkles size={16} color={COLORS.skyLight} />
              <Text style={styles.captureBtnText}>آپلود پانوراما از گالری</Text>
            </Pressable>

            <Pressable
              onPress={() => handleAddPanoramaRoom(true)}
              disabled={uploading}
              style={styles.captureBtn}
            >
              <Camera size={16} color={COLORS.emeraldLight} />
              <Text style={styles.captureBtnText}>عکاسی پانوراما</Text>
            </Pressable>
          </View>

          <View style={styles.linkInputRow}>
            <LinkIcon size={15} color={COLORS.textMuted} />
            <TextInput
              value={externalTourInput}
              onChangeText={setExternalTourInput}
              onFocus={() => onInputFocus?.("لینک تور ۳۶۰ خارجی")}
              placeholder="یا لینک تور خارجی (Matterport / Kuula)..."
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              style={styles.linkInput}
            />
            <Pressable onPress={handleSaveExternalTourLink} style={styles.applyLinkBtn}>
              <Plus size={14} color="#020617" />
            </Pressable>
          </View>

          {rooms.length > 0 ? (
            <View style={styles.roomsList}>
              {rooms.map((r) => (
                <View key={r.id} style={styles.roomRow}>
                  <View style={styles.roomInfo}>
                    <Eye size={14} color={COLORS.skyLight} />
                    <Text style={styles.roomRowTitle}>{r.name}</Text>
                  </View>
                  <Pressable
                    onPress={() => syncTourRooms(rooms.filter((item) => item.id !== r.id))}
                    style={styles.removeAssetBtn}
                  >
                    <Trash2 size={14} color={COLORS.rose} />
                  </Pressable>
                </View>
              ))}

              <Pressable onPress={() => setPreview360Open(true)} style={styles.preview360Btn}>
                <Eye size={16} color="#020617" />
                <Text style={styles.preview360Text}>
                  پیش‌نمایش زنده ۳۶۰ درجه با ژیروسکوپ ({toPersianDigits(rooms.length)} فضا)
                </Text>
              </Pressable>
            </View>
          ) : null}

          <Panorama360Modal
            visible={preview360Open}
            title={propertyTitle || "پیش‌نمایش ملک"}
            rooms={rooms}
            externalUrl={parsedTour?.externalUrl}
            onClose={() => setPreview360Open(false)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  tabsBar: {
    flexDirection: "row",
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
  },
  tabBtnActive: { backgroundColor: COLORS.amber },
  tabText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textSecondary },
  tabTextActive: { color: "#020617", fontFamily: FONTS.black },
  uploadingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  uploadingText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.amberLight },
  tabBody: { gap: 10 },
  captureRow: { flexDirection: "row", gap: 8 },
  captureBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.borderAmber,
  },
  captureBtnText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textPrimary },
  ruleHint: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 18,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  photoCard: {
    width: "48.5%",
    borderRadius: RADIUS.md,
    overflow: "hidden",
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  photoCardCover: { borderColor: COLORS.amber, borderWidth: 1.5 },
  photoThumb: { width: "100%", height: 110 },
  coverBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.amber,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  coverBadgeText: { fontFamily: FONTS.black, fontSize: 10, color: "#020617" },
  photoActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 6,
    gap: 4,
  },
  photoMiniBtn: {
    flex: 1,
    height: 28,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  photoDeleteBtn: { backgroundColor: "rgba(244, 63, 94, 0.14)" },
  linkInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    height: 46,
  },
  linkInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textPrimary,
    textAlign: "left",
  },
  applyLinkBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  applyLinkText: { fontFamily: FONTS.black, fontSize: 11.5, color: "#020617" },
  activeAssetCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  activeAssetTitle: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.emeraldLight,
    textAlign: "left",
  },
  removeAssetBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: "rgba(244, 63, 94, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  roomPresets: { gap: 6 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  presetChipActive: { backgroundColor: COLORS.skyLight, borderColor: COLORS.skyLight },
  presetText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textSecondary },
  presetTextActive: { color: "#020617", fontFamily: FONTS.black },
  roomNameInput: {
    height: 44,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  roomsList: { gap: 8 },
  roomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.3)",
  },
  roomInfo: { flexDirection: "row", alignItems: "center", gap: 8 },
  roomRowTitle: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.textPrimary },
  preview360Btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.skyLight,
  },
  preview360Text: { fontFamily: FONTS.black, fontSize: 12.5, color: "#020617" },
});
