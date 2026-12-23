import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MapPin, Navigation, Search, X } from "lucide-react-native";
import { IRAN_PROVINCES_SHARED } from "@yekhoone/shared";
import { COLORS, FONTS, RADIUS } from "../theme/tokens";
import { SafeModalWrapper } from "./ui/SafeModalWrapper";

interface CityPickerModalProps {
  visible: boolean;
  activeProvince: string;
  activeCity: string;
  onSelect: (province: string, city: string) => void;
  onDetectGps: () => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function CityPickerModal({
  visible,
  activeProvince,
  activeCity,
  onSelect,
  onDetectGps,
  onClose,
}: CityPickerModalProps) {
  const [query, setQuery] = useState("");
  const [selectedProv, setSelectedProv] = useState<string>(activeProvince);
  const [gpsLoading, setGpsLoading] = useState(false);

  const filteredProvinces = useMemo(() => {
    const q = query.trim();
    if (!q) return IRAN_PROVINCES_SHARED;
    return IRAN_PROVINCES_SHARED.filter(
      (p) =>
        p.name.includes(q) ||
        p.capital.includes(q) ||
        p.majorCities.some((c) => c.includes(q))
    );
  }, [query]);

  const currentProvinceObj = useMemo(
    () => IRAN_PROVINCES_SHARED.find((p) => p.name === selectedProv) || IRAN_PROVINCES_SHARED[0],
    [selectedProv]
  );

  const handleGps = async () => {
    setGpsLoading(true);
    const res = await onDetectGps();
    setGpsLoading(false);
    if (res.ok) onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeModalWrapper variant="fullscreen" avoidKeyboard backgroundColor={COLORS.bg}>
        <View style={styles.header}>
          <Text style={styles.title}>انتخاب استان و شهر (۳۱ استان ایران)</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <X size={18} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.controls}>
          <View style={styles.searchBox}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="جستجوی نام استان یا شهر (مثلاً پارس، شیراز، تبریز...)"
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
            />
          </View>

          <Pressable onPress={handleGps} style={styles.gpsBtn} disabled={gpsLoading}>
            {gpsLoading ? (
              <ActivityIndicator size="small" color="#020617" />
            ) : (
              <Navigation size={15} color="#020617" />
            )}
            <Text style={styles.gpsBtnText}>تشخیص خودکار موقعیت من با GPS</Text>
          </Pressable>
        </View>

        <View style={styles.columns}>
          <FlatList
            data={filteredProvinces}
            keyExtractor={(item) => item.name}
            style={styles.provList}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderItem={({ item }) => {
              const isSelected = item.name === selectedProv;
              return (
                <Pressable
                  onPress={() => setSelectedProv(item.name)}
                  style={[styles.provItem, isSelected && styles.provItemActive]}
                >
                  <Text style={[styles.provText, isSelected && styles.provTextActive]}>
                    {item.name}
                  </Text>
                </Pressable>
              );
            }}
          />

          <FlatList
            data={currentProvinceObj.majorCities}
            keyExtractor={(c) => c}
            style={styles.cityList}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderItem={({ item: cityName }) => {
              const isCurrent =
                currentProvinceObj.name === activeProvince && cityName === activeCity;
              return (
                <Pressable
                  onPress={() => {
                    onSelect(currentProvinceObj.name, cityName);
                    onClose();
                  }}
                  style={[styles.cityItem, isCurrent && styles.cityItemActive]}
                >
                  <MapPin size={14} color={isCurrent ? COLORS.amber : COLORS.textMuted} />
                  <Text style={[styles.cityItemText, isCurrent && styles.cityItemTextActive]}>
                    {cityName}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      </SafeModalWrapper>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontFamily: FONTS.black,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  controls: {
    padding: 14,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    height: 42,
  },
  gpsBtnText: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: "#020617",
  },
  columns: {
    flex: 1,
    flexDirection: "row",
  },
  provList: {
    flex: 1,
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
  },
  cityList: {
    flex: 1.15,
  },
  provItem: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  provItemActive: {
    backgroundColor: COLORS.amberGlow,
    borderRightWidth: 3,
    borderRightColor: COLORS.amber,
  },
  provText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  provTextActive: {
    color: COLORS.amberLight,
  },
  cityItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  cityItemActive: {
    backgroundColor: "rgba(245, 158, 11, 0.14)",
  },
  cityItemText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  cityItemTextActive: {
    fontFamily: FONTS.black,
    color: COLORS.amberLight,
  },
});
