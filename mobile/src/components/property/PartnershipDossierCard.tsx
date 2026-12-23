import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  MapPin,
  Ruler,
  Scale,
  Wrench,
} from "lucide-react-native";
import {
  CONSTRAINT_OPTIONS,
  INHERITANCE_STATUS_OPTIONS,
  LAND_SHAPE_OPTIONS,
  LAND_SLOPE_OPTIONS,
  LEGAL_ISSUE_OPTIONS,
  OCCUPANCY_STATUS_OPTIONS,
  PLOT_POSITION_OPTIONS,
  UTILITY_OPTIONS,
  ZONING_OPTIONS,
  getOptionLabel,
  parseSafePartnershipDocs,
  parseSafeStringArray,
  toPersianDigits,
  type PartnershipDocumentItem,
  type PropertyItem,
} from "@yekhoone/shared";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";
import { PrivateDocumentModal } from "./PrivateDocumentModal";

interface PartnershipDossierCardProps {
  property: PropertyItem;
  canViewDocuments: boolean;
  isRestrictedGuest: boolean;
  onPressAuth: () => void;
  onPressProfile: () => void;
}

function InfoRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}:</Text>
      <Text style={[styles.infoValue, accent ? { color: accent } : undefined]}>{value}</Text>
    </View>
  );
}

export function PartnershipDossierCard({
  property,
  canViewDocuments,
  isRestrictedGuest,
  onPressAuth,
  onPressProfile,
}: PartnershipDossierCardProps) {
  const [selectedDoc, setSelectedDoc] = useState<PartnershipDocumentItem | null>(null);
  const pt = property.partnershipTerms;
  if (!pt) return null;

  const isDemand =
    property.postKind === "buyer_request" ||
    property.agentRole === "متقاضی" ||
    (Array.isArray(property.tags) && property.tags.includes("درخواست متقاضی"));

  const constraints = parseSafeStringArray(pt.constraintsJson ?? pt.constraints);
  const utilities = parseSafeStringArray(pt.utilitiesJson ?? pt.utilities);
  const legalIssues = parseSafeStringArray(pt.legalIssuesJson ?? pt.legalIssues);
  const desiredDistricts = parseSafeStringArray(pt.desiredDistrictsJson ?? pt.desiredDistricts);
  const docs = canViewDocuments ? parseSafePartnershipDocs(pt.documentsJson ?? pt.documents) : [];
  const totalDocCount = docs.length || Number(pt.documentsCount || 0);

  if (isDemand) {
    return (
      <View style={[styles.card, { borderColor: "rgba(139, 92, 246, 0.35)" }]}>
        <View style={styles.cardHeader}>
          <Building2 size={17} color={COLORS.violetLight} />
          <Text style={styles.cardTitle}>مشخصات زمین / کلنگی مدنظر متقاضی</Text>
        </View>

        <View style={styles.rowsWrap}>
          {pt.minDesiredMeters || pt.maxDesiredMeters ? (
            <InfoRow
              label="متراژ مدنظر"
              value={`${pt.minDesiredMeters ? toPersianDigits(pt.minDesiredMeters) : "—"} تا ${pt.maxDesiredMeters ? toPersianDigits(pt.maxDesiredMeters) : "—"} متر`}
            />
          ) : null}
          {property.frontageMeters ? (
            <InfoRow label="حداقل بر زمین" value={`${toPersianDigits(property.frontageMeters)} متر`} />
          ) : null}
          {property.streetWidth ? (
            <InfoRow label="حداقل عرض گذر" value={`${toPersianDigits(property.streetWidth)} متر`} />
          ) : null}
          {pt.zoningCode ? (
            <InfoRow label="پهنه مدنظر" value={getOptionLabel(ZONING_OPTIONS, pt.zoningCode)} />
          ) : null}
          {typeof pt.isWornTexture === "boolean" ? (
            <InfoRow label="ترجیح بافت فرسوده" value={pt.isWornTexture ? "بله" : "الزامی نیست"} />
          ) : null}
        </View>

        {desiredDistricts.length > 0 ? (
          <View style={styles.subBlock}>
            <Text style={styles.subLabel}>مناطق مدنظر:</Text>
            <View style={styles.chipsWrap}>
              {desiredDistricts.map((d) => (
                <View key={d} style={styles.violetChip}>
                  <Text style={styles.violetChipText}>{d}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  const kpiItems: Array<{ label: string; value: string; accent?: string }> = [];
  if (property.meters > 0) {
    kpiItems.push({ label: "مساحت سند", value: `${toPersianDigits(property.meters)} متر` });
  }
  if (typeof pt.netAreaMeters === "number" && pt.netAreaMeters > 0) {
    kpiItems.push({
      label: "پس از اصلاحی",
      value: `${toPersianDigits(pt.netAreaMeters)} متر`,
      accent: COLORS.emeraldLight,
    });
  }
  if (property.frontageMeters && property.frontageMeters > 0) {
    const dimText =
      pt.landLengthMeters && pt.landLengthMeters > 0
        ? `${toPersianDigits(property.frontageMeters)} × ${toPersianDigits(pt.landLengthMeters)} م`
        : `${toPersianDigits(property.frontageMeters)} متر`;
    kpiItems.push({
      label: pt.landLengthMeters ? "بر × عمق" : "طول بر زمین",
      value: dimText,
      accent: COLORS.amberLight,
    });
  }
  if (property.streetWidth && property.streetWidth > 0) {
    kpiItems.push({ label: "عرض گذر", value: `${toPersianDigits(property.streetWidth)} متر` });
  }
  if (pt.zoningCode) {
    kpiItems.push({ label: "کد پهنه", value: pt.zoningCode, accent: COLORS.skyLight });
  }
  if (pt.permittedFloors) {
    kpiItems.push({ label: "طبقات مجاز", value: `${toPersianDigits(pt.permittedFloors)} طبقه` });
  }

  const hasExistingData =
    typeof pt.existingFloors === "number" ||
    typeof pt.existingUnits === "number" ||
    Boolean(pt.occupancyStatus) ||
    utilities.length > 0;

  return (
    <View style={styles.stack}>
      {kpiItems.length > 0 ? (
        <View style={styles.kpiGrid}>
          {kpiItems.map((k) => (
            <View key={k.label} style={styles.kpiTile}>
              <Text style={styles.kpiLabel}>{k.label}</Text>
              <Text style={[styles.kpiValue, k.accent ? { color: k.accent } : undefined]}>
                {k.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Geometry */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ruler size={17} color={COLORS.amber} />
          <Text style={styles.cardTitle}>هندسه زمین، ابعاد و گذر</Text>
        </View>
        <View style={styles.rowsWrap}>
          {property.meters > 0 ? (
            <InfoRow label="مساحت طبق سند" value={`${toPersianDigits(property.meters)} متر`} />
          ) : null}
          {typeof pt.correctionMeters === "number" ? (
            <InfoRow
              label="بر اصلاحی / عقب‌نشینی"
              value={`${toPersianDigits(pt.correctionMeters)} متر`}
            />
          ) : null}
          {typeof pt.netAreaMeters === "number" ? (
            <InfoRow
              label="مساحت خالص پس از اصلاحی"
              value={`${toPersianDigits(pt.netAreaMeters)} متر`}
              accent={COLORS.emeraldLight}
            />
          ) : null}
          {property.frontageMeters ? (
            <InfoRow label="طول بر زمین" value={`${toPersianDigits(property.frontageMeters)} متر`} />
          ) : null}
          {pt.landLengthMeters ? (
            <InfoRow label="عمق / طول زمین" value={`${toPersianDigits(pt.landLengthMeters)} متر`} />
          ) : null}
          {property.streetWidth ? (
            <InfoRow label="عرض گذر اصلی" value={`${toPersianDigits(property.streetWidth)} متر`} />
          ) : null}
          {pt.secondaryStreetWidth ? (
            <InfoRow
              label="عرض گذر فرعی"
              value={`${toPersianDigits(pt.secondaryStreetWidth)} متر`}
            />
          ) : null}
          {pt.landShape ? (
            <InfoRow label="شکل هندسی" value={getOptionLabel(LAND_SHAPE_OPTIONS, pt.landShape)} />
          ) : null}
          {pt.plotPosition ? (
            <InfoRow
              label="موقعیت قطعه"
              value={getOptionLabel(PLOT_POSITION_OPTIONS, pt.plotPosition)}
            />
          ) : null}
          {property.orientation ? (
            <InfoRow label="جهت نورگیری" value={property.orientation} />
          ) : null}
          {pt.landSlope ? (
            <InfoRow label="شیب زمین" value={getOptionLabel(LAND_SLOPE_OPTIONS, pt.landSlope)} />
          ) : null}
          {typeof pt.hasSoilTest === "boolean" ? (
            <InfoRow
              label="آزمایش خاک / ژئوتکنیک"
              value={pt.hasSoilTest ? "انجام شده" : "انجام نشده"}
            />
          ) : null}
        </View>
      </View>

      {/* Zoning */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <MapPin size={17} color={COLORS.skyLight} />
          <Text style={styles.cardTitle}>طرح تفصیلی و ضوابط شهرداری</Text>
        </View>
        <View style={styles.rowsWrap}>
          {pt.permitStatus ? (
            <InfoRow label="وضعیت دستور نقشه" value={pt.permitStatus} />
          ) : null}
          {pt.zoningCode ? (
            <InfoRow label="کد پهنه" value={getOptionLabel(ZONING_OPTIONS, pt.zoningCode)} />
          ) : null}
          {property.densityPermit ? (
            <InfoRow label="توضیح تراکم / جواز" value={property.densityPermit} />
          ) : null}
          {pt.permittedFloors ? (
            <InfoRow label="طبقات مجاز" value={`${toPersianDigits(pt.permittedFloors)} طبقه`} />
          ) : null}
          {typeof pt.permittedBasements === "number" ? (
            <InfoRow label="زیرزمین مجاز" value={`${toPersianDigits(pt.permittedBasements)} طبقه`} />
          ) : null}
          {pt.occupancyPercent ? (
            <InfoRow label="سطح اشغال مجاز" value={`${toPersianDigits(pt.occupancyPercent)}٪`} />
          ) : null}
          {typeof pt.isWornTexture === "boolean" ? (
            <InfoRow
              label="واقع در بافت فرسوده"
              value={pt.isWornTexture ? "بله (مشمول تشویقی)" : "خیر"}
              accent={pt.isWornTexture ? COLORS.emeraldLight : undefined}
            />
          ) : null}
          {typeof pt.canAggregate === "boolean" ? (
            <InfoRow label="قابلیت تجمیع" value={pt.canAggregate ? "بله" : "خیر"} />
          ) : null}
          {typeof pt.hasUtmMap === "boolean" ? (
            <InfoRow label="نقشه UTM / بروکف" value={pt.hasUtmMap ? "دارد" : "ندارد"} />
          ) : null}
        </View>

        {constraints.length > 0 ? (
          <View style={styles.subBlock}>
            <View style={styles.subTitleRow}>
              <AlertTriangle size={13} color={COLORS.amberLight} />
              <Text style={styles.subLabel}>ملاحظات و حریم‌های خاص:</Text>
            </View>
            <View style={styles.chipsWrap}>
              {constraints.map((c) => (
                <View
                  key={c}
                  style={[styles.badgeChip, c === "none" ? styles.badgeGreen : styles.badgeAmber]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      c === "none" ? { color: COLORS.emeraldLight } : { color: COLORS.amberLight },
                    ]}
                  >
                    {getOptionLabel(CONSTRAINT_OPTIONS, c)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>

      {/* Existing Building */}
      {hasExistingData ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Wrench size={17} color={COLORS.amberLight} />
            <Text style={styles.cardTitle}>وضعیت بنای موجود (کلنگی)</Text>
          </View>
          <View style={styles.rowsWrap}>
            {typeof pt.existingFloors === "number" ? (
              <InfoRow label="طبقات فعلی" value={`${toPersianDigits(pt.existingFloors)} طبقه`} />
            ) : null}
            {typeof pt.existingUnits === "number" ? (
              <InfoRow label="واحدهای فعلی" value={`${toPersianDigits(pt.existingUnits)} واحد`} />
            ) : null}
            {property.age && property.age > 0 ? (
              <InfoRow label="سن تقریبی بنا" value={`${toPersianDigits(property.age)} سال`} />
            ) : null}
            {pt.occupancyStatus ? (
              <InfoRow
                label="وضعیت تخلیه / سکونت"
                value={getOptionLabel(OCCUPANCY_STATUS_OPTIONS, pt.occupancyStatus)}
              />
            ) : null}
          </View>
          {utilities.length > 0 ? (
            <View style={styles.chipsWrap}>
              {utilities.map((u) => (
                <View key={u} style={styles.utilityChip}>
                  <CheckCircle2 size={12} color={COLORS.emeraldLight} />
                  <Text style={styles.utilityText}>{getOptionLabel(UTILITY_OPTIONS, u)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Legal */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Scale size={17} color={COLORS.violetLight} />
          <Text style={styles.cardTitle}>وضعیت حقوقی، ثبتی و مالکیت</Text>
        </View>
        <View style={styles.rowsWrap}>
          {property.deedStatus ? <InfoRow label="نوع سند" value={property.deedStatus} /> : null}
          {typeof pt.ownersCount === "number" && pt.ownersCount > 0 ? (
            <InfoRow label="تعداد مالکین" value={`${toPersianDigits(pt.ownersCount)} نفر`} />
          ) : null}
          {pt.inheritanceStatus && pt.inheritanceStatus !== "none" ? (
            <InfoRow
              label="انحصار وراثت"
              value={getOptionLabel(INHERITANCE_STATUS_OPTIONS, pt.inheritanceStatus)}
            />
          ) : null}
        </View>
        {legalIssues.length > 0 ? (
          <View style={styles.chipsWrap}>
            {legalIssues.map((issue) => (
              <View
                key={issue}
                style={[styles.badgeChip, issue === "free" ? styles.badgeGreen : styles.badgeRose]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    issue === "free" ? { color: COLORS.emeraldLight } : { color: COLORS.rose },
                  ]}
                >
                  {getOptionLabel(LEGAL_ISSUE_OPTIONS, issue)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* Private Technical Documents */}
      {totalDocCount > 0 ? (
        <View style={[styles.card, { borderColor: "rgba(56, 189, 248, 0.35)" }]}>
          <View style={styles.headerBetween}>
            <View style={styles.cardHeader}>
              <FileText size={17} color={COLORS.skyLight} />
              <Text style={styles.cardTitle}>
                مدارک فنی پیوست‌شده ({toPersianDigits(totalDocCount)} فایل)
              </Text>
            </View>
            <View style={styles.lockPill}>
              <Lock size={11} color={COLORS.amberLight} />
              <Text style={styles.lockPillText}>اعضای احرازشده</Text>
            </View>
          </View>

          {canViewDocuments && docs.length > 0 ? (
            <View style={styles.docsList}>
              {docs.map((doc) => (
                <Pressable
                  key={doc.filename}
                  onPress={() => setSelectedDoc(doc)}
                  style={styles.docItem}
                >
                  <View style={styles.docLeft}>
                    <FileText size={16} color={COLORS.skyLight} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.docName} numberOfLines={1}>{doc.label}</Text>
                      <Text style={styles.docMeta}>
                        {doc.mime === "application/pdf" ? "PDF" : "تصویر"} •{" "}
                        {toPersianDigits(Math.max(1, Math.round(doc.size / 1024)))} کیلوبایت
                      </Text>
                    </View>
                  </View>
                  <ExternalLink size={16} color={COLORS.skyLight} />
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.lockedCard}>
              <Text style={styles.lockedText}>
                {isRestrictedGuest
                  ? "تا زمان تأیید دپارتمان املاک (یا تبدیل به مشاور شخصی)، دسترسی به مدارک فنی محدود است."
                  : "برای مشاهده و بررسی مدارک فنی (دستور نقشه / UTM)، لطفاً وارد حساب کاربری خود شوید."}
              </Text>
              <Pressable
                onPress={isRestrictedGuest ? onPressProfile : onPressAuth}
                style={styles.lockedCta}
              >
                <Text style={styles.lockedCtaText}>
                  {isRestrictedGuest ? "مدیریت حساب" : "ورود / ثبت‌نام"}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : null}

      <PrivateDocumentModal
        visible={Boolean(selectedDoc)}
        document={selectedDoc}
        onClose={() => setSelectedDoc(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kpiTile: {
    flexGrow: 1,
    minWidth: "30%",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 11,
    alignItems: "center",
    gap: 3,
  },
  kpiLabel: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted },
  kpiValue: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.textPrimary },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 11,
  },
  headerBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 7 },
  cardTitle: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary },
  rowsWrap: { gap: 7 },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  infoLabel: { fontFamily: FONTS.regular, fontSize: 11.5, color: COLORS.textMuted },
  infoValue: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textPrimary, flexShrink: 1, textAlign: "left" },
  subBlock: { gap: 7, paddingTop: 6, borderTopWidth: 1, borderTopColor: COLORS.border },
  subTitleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  subLabel: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textSecondary },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  violetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.violetGlow,
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.35)",
  },
  violetChipText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.violetLight },
  badgeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  badgeGreen: { backgroundColor: COLORS.emeraldGlow, borderColor: "rgba(16, 185, 129, 0.35)" },
  badgeAmber: { backgroundColor: COLORS.amberGlow, borderColor: "rgba(245, 158, 11, 0.35)" },
  badgeRose: { backgroundColor: COLORS.roseGlow, borderColor: "rgba(244, 63, 94, 0.35)" },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11 },
  utilityChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  utilityText: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textSecondary },
  lockPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  lockPillText: { fontFamily: FONTS.bold, fontSize: 9.5, color: COLORS.amberLight },
  docsList: { gap: 8 },
  docItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  docLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  docName: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.textPrimary },
  docMeta: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted },
  lockedCard: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    padding: 13,
    gap: 10,
  },
  lockedText: { fontFamily: FONTS.regular, fontSize: 11.5, color: COLORS.textSecondary, lineHeight: 19 },
  lockedCta: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.amber,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  lockedCtaText: { fontFamily: FONTS.black, fontSize: 12, color: "#020617" },
});
