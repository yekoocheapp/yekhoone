import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Check, Search, X } from "lucide-react-native";
import { COLORS, FONTS, RADIUS, SPACING } from "../../theme/tokens";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";

export interface PickerOptionItem {
  value: string;
  label: string;
}

interface OptionPickerModalProps {
  visible: boolean;
  title: string;
  options: ReadonlyArray<PickerOptionItem | string>;
  selectedValue: string;
  searchable?: boolean;
  onSelect: (value: string) => void;
  onClose: () => void;
}

export function OptionPickerModal({
  visible,
  title,
  options,
  selectedValue,
  searchable = false,
  onSelect,
  onClose,
}: OptionPickerModalProps) {
  const [query, setQuery] = useState("");

  const normalizedOptions = useMemo<PickerOptionItem[]>(() => {
    return options.map((opt) =>
      typeof opt === "string" ? { value: opt, label: opt } : opt
    );
  }, [options]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.value.toLowerCase().includes(q)
    );
  }, [normalizedOptions, query]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeModalWrapper variant="sheet" avoidKeyboard>
        <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable
              onPress={() => {
                setQuery("");
                onClose();
              }}
              style={styles.closeBtn}
            >
              <X size={18} color={COLORS.textPrimary} />
            </Pressable>
          </View>

          {searchable ? (
            <View style={styles.searchWrap}>
              <Search size={15} color={COLORS.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="جستجو..."
                placeholderTextColor={COLORS.textMuted}
                style={styles.searchInput}
              />
            </View>
          ) : null}

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.value}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderItem={({ item }) => {
              const active = item.value === selectedValue;
              return (
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setQuery("");
                    onSelect(item.value);
                    onClose();
                  }}
                  style={[styles.row, active && styles.rowActive]}
                >
                  <Text style={[styles.rowText, active && styles.rowTextActive]}>
                    {item.label}
                  </Text>
                  {active ? <Check size={16} color={COLORS.amberLight} /> : null}
                </Pressable>
              );
            }}
          />
      </SafeModalWrapper>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  listContent: {
    padding: SPACING.lg,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowActive: {
    backgroundColor: COLORS.amberGlow,
    borderColor: COLORS.amber,
  },
  rowText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: "right",
  },
  rowTextActive: {
    fontFamily: FONTS.black,
    color: COLORS.amberLight,
  },
});
