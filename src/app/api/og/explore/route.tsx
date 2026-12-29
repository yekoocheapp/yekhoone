import { ImageResponse } from "next/og";
import { getExploreScopeData } from "@/lib/seo/marketPulse";
import { getCityPriceIndex, getNationalPriceIndex } from "@/lib/seo/priceIndex";
import {
  DEAL_SEO_META,
  formatTomansCompactFa,
  isValidDealSeoSlug,
  resolveCityFromParam,
  resolveCityGloballyFromParam,
  resolveCityIntentSlug,
  resolveProvinceFromParam,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import {
  loadOgPersianFont,
  readLocalOgImageDataUri,
  rtlLine,
  wrapRtlLines,
} from "@/lib/seo/ogHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawProvince = searchParams.get("province")?.trim() || "";
    const rawCity = searchParams.get("city")?.trim() || "";
    const rawDistrict = searchParams.get("district")?.trim() || "";
    const dealRaw = searchParams.get("deal")?.trim() || undefined;
    const intentRaw = searchParams.get("intent")?.trim() || undefined;
    const mode = searchParams.get("mode")?.trim() || "";

    // Validate geo parameters strictly against the official Iran locations dataset to prevent OG text spoofing
    let province: string | undefined;
    let city: string | undefined;
    const resolvedProv = rawProvince ? resolveProvinceFromParam(rawProvince) : null;
    if (resolvedProv) {
      province = resolvedProv.name;
      if (rawCity) {
        city = resolveCityFromParam(resolvedProv, rawCity) || undefined;
      }
    } else if (rawCity) {
      const globalCity = resolveCityGloballyFromParam(rawCity);
      if (globalCity) {
        province = globalCity.province;
        city = globalCity.city;
      }
    }
    const sanitizedDistrict = city && rawDistrict
      ? rawDistrict.replace(/[^\u0600-\u06FF\u200c\s-]/g, "").replace(/\s+/g, " ").trim().slice(0, 40)
      : "";
    const district = sanitizedDistrict || undefined;

    const intentMeta = intentRaw ? resolveCityIntentSlug(intentRaw) : null;
    const deal =
      intentMeta?.deal ||
      (dealRaw && isValidDealSeoSlug(dealRaw) ? dealRaw : undefined);

    let badgeText = "سامانه هوشمند املاک ایران";
    let mainTitle = "کاوش املاک ایران در یه‌خونه";
    let statLabel1 = "میانگین هر متر";
    let statValue1 = "به‌روزرسانی لحظه‌ای";
    let statLabel2 = "فایل‌های فعال";
    let statValue2 = "۳۱ استان";

    if (mode === "price-index") {
      badgeText = "شاخص زنده قیمت مسکن";
      if (province && city) {
        const pi = await getCityPriceIndex(province, city);
        mainTitle = `قیمت هر متر مسکن در محله‌های ${city}`;
        statValue1 =
          pi.avgPricePerMeter > 0
            ? formatTomansCompactFa(pi.avgPricePerMeter)
            : "در حال تکمیل";
        statValue2 = `${toFaDigits(pi.totalListings)} فایل فروش`;
        statLabel2 = "مبنای محاسبه";
      } else {
        const nat = await getNationalPriceIndex();
        mainTitle = "شاخص زنده قیمت مسکن شهرهای ایران";
        statValue1 =
          nat.nationalAvgPpm > 0
            ? formatTomansCompactFa(nat.nationalAvgPpm)
            : "در حال تکمیل";
        statValue2 = `${toFaDigits(nat.cities.length)} شهر فعال`;
        statLabel2 = "پوشش بازار";
      }
    } else {
      const scope = await getExploreScopeData({
        province,
        city,
        district,
        deal,
        propertyType: intentMeta?.propertyType,
        pageSize: 6,
      });

      const scopeName =
        district && city
          ? `${district} ${city}`
          : city || (province ? `استان ${province}` : "سراسر ایران");

      if (intentMeta) {
        badgeText = intentMeta.labelFa;
        mainTitle = `${intentMeta.titlePrefix} در ${scopeName}`;
      } else if (deal) {
        badgeText = DEAL_SEO_META[deal].shortLabelFa;
        mainTitle = `${DEAL_SEO_META[deal].titlePrefix} در ${scopeName}`;
      } else {
        badgeText = province ? `استان ${province}` : "کاوش املاک";
        mainTitle = `املاک و مسکن در ${scopeName}`;
      }

      statLabel1 = "میانگین قیمت هر متر";
      statValue1 =
        scope.avgPricePerMeter > 0
          ? formatTomansCompactFa(scope.avgPricePerMeter)
          : "آمار زنده";
      statLabel2 = "آگهی تأییدشده";
      statValue2 = `${toFaDigits(scope.totalCount)} فایل`;
    }

    const [fontData, logoUri] = await Promise.all([
      loadOgPersianFont(),
      readLocalOgImageDataUri("/logo.jpg"),
    ]);

    const titleLines = wrapRtlLines(mainTitle, 28, 2);

    return new ImageResponse(
      (
        <div
          style={{
            width: "1200px",
            height: "630px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px",
            background:
              "linear-gradient(135deg, #020617 0%, #0f172a 55%, #1e1b4b 100%)",
            color: "#ffffff",
            fontFamily: fontData ? "Vazirmatn" : "sans-serif",
            position: "relative",
          }}
        >
          {/* Decorative glow */}
          <div
            style={{
              position: "absolute",
              top: "-80px",
              left: "-80px",
              width: "360px",
              height: "360px",
              borderRadius: "9999px",
              background: "rgba(245, 158, 11, 0.14)",
              display: "flex",
            }}
          />

          {/* Top Bar */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                padding: "10px 24px",
                borderRadius: "9999px",
                background:
                  mode === "price-index"
                    ? "rgba(16, 185, 129, 0.2)"
                    : "rgba(245, 158, 11, 0.18)",
                border:
                  mode === "price-index"
                    ? "2px solid rgba(16, 185, 129, 0.45)"
                    : "2px solid rgba(245, 158, 11, 0.45)",
                color: mode === "price-index" ? "#6ee7b7" : "#fcd34d",
                fontSize: "24px",
                fontWeight: 700,
              }}
            >
              {rtlLine(badgeText)}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                }}
              >
                <span style={{ fontSize: "28px", fontWeight: 700, color: "#fbbf24" }}>
                  {rtlLine("یه خونه")}
                </span>
                <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                  yekhoone.ir
                </span>
              </div>
              {logoUri && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUri}
                  alt=""
                  width={60}
                  height={60}
                  style={{ borderRadius: "16px", border: "2px solid #f59e0b" }}
                />
              )}
            </div>
          </div>

          {/* Title */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "12px",
            }}
          >
            {titleLines.map((line, i) => (
              <div
                key={i}
                style={{
                  fontSize: "52px",
                  fontWeight: 700,
                  lineHeight: 1.25,
                  color: "#f8fafc",
                }}
              >
                {line}
              </div>
            ))}
          </div>

          {/* Bottom Stats Strip */}
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "24px",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                padding: "20px 32px",
                borderRadius: "24px",
                background: "rgba(15, 23, 42, 0.9)",
                border: "1px solid rgba(148, 163, 184, 0.25)",
                minWidth: "280px",
              }}
            >
              <span style={{ fontSize: "18px", color: "#94a3b8" }}>
                {rtlLine(statLabel2)}
              </span>
              <span style={{ fontSize: "32px", fontWeight: 700, color: "#fbbf24", marginTop: "6px" }}>
                {rtlLine(statValue2)}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                padding: "20px 32px",
                borderRadius: "24px",
                background: "rgba(15, 23, 42, 0.9)",
                border: "1px solid rgba(16, 185, 129, 0.35)",
                minWidth: "340px",
              }}
            >
              <span style={{ fontSize: "18px", color: "#94a3b8" }}>
                {rtlLine(statLabel1)}
              </span>
              <span style={{ fontSize: "32px", fontWeight: 700, color: "#34d399", marginTop: "6px" }}>
                {rtlLine(statValue1)}
              </span>
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: {
          "Cache-Control": "public, max-age=300, s-maxage=600",
        },
        fonts: fontData
          ? [{ name: "Vazirmatn", data: fontData, style: "normal", weight: 700 }]
          : [],
      }
    );
  } catch (error) {
    console.error("OG explore error:", error);
    return new Response("OG image generation failed", { status: 500 });
  }
}
