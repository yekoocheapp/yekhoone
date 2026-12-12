import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { Camera, CheckCircle2, MapPin, PlusCircle } from "lucide-react-native";
import { findProvinceShared, type PropertyCategory } from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { apiClient } from "../../src/services/api";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

const DEAL_OPTIONS = [
  { id: "sale", label: "خرید و فروش" },
  { id: "rent", label: "رهن و اجاره" },
  { id: "barter", label: "تهاتر و معاوضه" },
  { id: "partnership", label: "مشارکت در ساخت" },
];

const CATS: PropertyCategory[] = ["آپارتمان", "ویلایی", "زمین", "باغ", "کلنگی"];

export default function SubmitPropertyScreen() {
  const router = useRouter();
  const { user, activeProvince, activeCity } = useApp();

  const [dealType, setDealType] = useState("sale");
  const [propertyType, setPropertyType] = useState<PropertyCategory>("آپارتمان");
  const [title, setTitle] = useState("");
  const [district, setDistrict] = useState("");
  const [meters, setMeters] = useState("");
  const [bedrooms, setBedrooms] = useState("2");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [coords, setCoords] = useState(() => findProvinceShared(activeProvince).center);
  const [localPhotos, setLocalPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const pickAndCompressPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 5,
      quality: 0.9,
    });
    if (res.canceled) return;

    const compressed: string[] = [];
    for (const asset of res.assets) {
      const manip = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: 1400 } }],
        { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG }
      );
      compressed.push(manip.uri);
    }
    setLocalPhotos((prev) => [...prev, ...compressed].slice(0, 6));
    Haptics.selectionAsync().catch(() => undefined);
  };

  const captureGps = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("دسترسی موقعیت", "برای ثبت لوکیشن دقیق، دسترسی GPS لازم است.");
      return;
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    Alert.alert("موقعیت ثبت شد", "مختصات دقیق GPS روی فرم آگهی اعمال گردید.");
  };

  const handleSubmit = async () => {
    if (!user) {
      router.push("/auth");
      return;
    }
    if (!title.trim() || !district.trim() || !meters.trim()) {
      Alert.alert("تکمیل فرم", "لطفاً عنوان، محله و متراژ ملک را وارد کنید.");
      return;
    }

    try {
      setSubmitting(true);
      const uploadedUrls: string[] = [];
      for (const uri of localPhotos) {
        const form = new FormData();
        form.append("file", {
          uri,
          name: `mobile_${Date.now()}.jpg`,
          type: "image/jpeg",
        } as unknown as Blob);
        const up = await apiClient.request<{ url?: string; imageUrl?: string }>("/api/upload", {
          method: "POST",
          body: form,
        });
        if (up.url || up.imageUrl) {
          uploadedUrls.push(up.url || up.imageUrl || "");
        }
      }

      const res = await apiClient.createProperty({
        title: title.trim(),
        province: activeProvince,
        city: activeCity,
        district: district.trim(),
        address: `${activeCity}، ${district.trim()}`,
        type: dealType,
        propertyType,
        meters: Number(meters) || 100,
        bedrooms: Number(bedrooms) || 0,
        totalPrice: dealType === "rent" ? undefined : price.trim() || undefined,
        deposit: dealType === "rent" ? price.trim() || undefined : undefined,
        isBarter: dealType === "barter",
        isPartnership: dealType === "partnership",
        description: description.trim() || title.trim(),
        images: uploadedUrls,
        lat: coords.lat,
        lng: coords.lng,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert("ثبت موفق", "آگهی شما با موفقیت در سامانه یه خونه ثبت شد.");
      router.push(`/property/${res.property.id}`);
    } catch (e: unknown) {
      Alert.alert("خطا در ثبت", e instanceof Error ? e.message : "خطایی رخ داد.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PlusCircle size={20} color={COLORS.amber} />
        <Text style={styles.headerTitle}>ثبت هوشمند ملک در {activeCity}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>نوع معامله</Text>
        <View style={styles.rowWrap}>
          {DEAL_OPTIONS.map((d) => (
            <Pressable
              key={d.id}
              onPress={() => setDealType(d.id)}
              style={[styles.chip, dealType === d.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, dealType === d.id && styles.chipTextActive]}>
                {d.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>نوع ملک</Text>
        <View style={styles.rowWrap}>
          {CATS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setPropertyType(c)}
              style={[styles.chip, propertyType === c && styles.chipActive]}
            >
              <Text style={[styles.chipText, propertyType === c && styles.chipTextActive]}>
                {c}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>عنوان آگهی *</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="مثلاً: آپارتمان ۱۵۵ متری کلیدنخورده با ویو ابدی"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>محله / محدوده ({activeCity}) *</Text>
        <TextInput
          value={district}
          onChangeText={setDistrict}
          placeholder="مثلاً: نیاوران / معالی‌آباد / جلفا"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <View style={styles.twoCol}>
          <View style={styles.col}>
            <Text style={styles.label}>متراژ (متر) *</Text>
            <TextInput
              value={meters}
              onChangeText={setMeters}
              keyboardType="numeric"
              placeholder="150"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>تعداد خواب</Text>
            <TextInput
              value={bedrooms}
              onChangeText={setBedrooms}
              keyboardType="numeric"
              placeholder="3"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.label}>
          {dealType === "rent" ? "مبلغ ودیعه / رهن (تومان)" : "قیمت کل (تومان)"}
        </Text>
        <TextInput
          value={price}
          onChangeText={setPrice}
          keyboardType="numeric"
          placeholder="مثلاً: 15000000000"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>توضیحات تکمیلی</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          placeholder="امکانات، وضعیت سند، شرایط تهاتر یا درصد مشارکت..."
          placeholderTextColor={COLORS.textMuted}
          style={[styles.input, styles.textArea]}
        />

        {/* Media & GPS Action Row */}
        <View style={styles.twoCol}>
          <Pressable onPress={pickAndCompressPhoto} style={styles.secondaryBtn}>
            <Camera size={16} color={COLORS.amberLight} />
            <Text style={styles.secondaryBtnText}>انتخاب و فشرده‌سازی عکس</Text>
          </Pressable>
          <Pressable onPress={captureGps} style={styles.secondaryBtn}>
            <MapPin size={16} color={COLORS.emeraldLight} />
            <Text style={styles.secondaryBtnText}>ثبت لوکیشن GPS</Text>
          </Pressable>
        </View>

        {localPhotos.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoRow}>
            {localPhotos.map((uri) => (
              <Image key={uri} source={{ uri }} style={styles.thumb} contentFit="cover" />
            ))}
          </ScrollView>
        )}

        <Pressable onPress={handleSubmit} disabled={submitting} style={styles.submitBtn}>
          {submitting ? (
            <ActivityIndicator size="small" color="#020617" />
          ) : (
            <CheckCircle2 size={18} color="#020617" />
          )}
          <Text style={styles.submitBtnText}>انتشار فوری در سامانه یه خونه</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 16, color: COLORS.textPrimary },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  rowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amberLight },
  chipText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary },
  chipTextActive: { color: "#020617" },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 46,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  textArea: { height: 100, paddingTop: 10, textAlignVertical: "top" },
  twoCol: { flexDirection: "row", gap: 10 },
  col: { flex: 1, gap: 6 },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryBtnText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textPrimary },
  photoRow: { marginTop: 4 },
  thumb: { width: 78, height: 78, borderRadius: 12, marginLeft: 8 },
  submitBtn: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
  },
  submitBtnText: { fontFamily: FONTS.black, fontSize: 14, color: "#020617" },
});
