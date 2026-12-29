import { ImageResponse } from "next/og";
import prisma from "@/lib/prisma";
import { toFaDigits } from "@/lib/seo/seoConfig";
import {
  loadOgPersianFont,
  readLocalOgImageDataUri,
  rtlLine,
  wrapRtlLines,
} from "@/lib/seo/ogHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const agency = await prisma.agency
      .findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          city: true,
          province: true,
          logo: true,
          isVerified: true,
          _count: {
            select: {
              agents: true,
              properties: { where: { moderationStatus: "approved" } },
            },
          },
        },
      })
      .catch(() => null);

    if (!agency || !agency.isVerified) {
      return new Response("Agency not found", { status: 404 });
    }

    const [fontData, brandLogo, agencyLogo] = await Promise.all([
      loadOgPersianFont(),
      readLocalOgImageDataUri("/logo.jpg"),
      agency.logo && agency.logo.startsWith("/")
        ? readLocalOgImageDataUri(agency.logo)
        : Promise.resolve(null),
    ]);

    const nameLines = wrapRtlLines(agency.name, 26, 2);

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
              "linear-gradient(135deg, #020617 0%, #052e2b 55%, #0f172a 100%)",
            color: "#ffffff",
            fontFamily: fontData ? "Vazirmatn" : "sans-serif",
          }}
        >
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
                background: "rgba(16, 185, 129, 0.2)",
                border: "2px solid rgba(52, 211, 153, 0.5)",
                color: "#6ee7b7",
                fontSize: "24px",
                fontWeight: 700,
              }}
            >
              {rtlLine("دپارتمان املاک احرازشده")}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <span style={{ fontSize: "28px", fontWeight: 700, color: "#fbbf24" }}>
                {rtlLine("یه خونه")}
              </span>
              {brandLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={brandLogo}
                  alt=""
                  width={54}
                  height={54}
                  style={{ borderRadius: "14px", border: "2px solid #f59e0b" }}
                />
              )}
            </div>
          </div>

          {/* Center Identity */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: "32px",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: "12px",
              }}
            >
              {nameLines.map((l, i) => (
                <div key={i} style={{ fontSize: "52px", fontWeight: 700, color: "#f8fafc" }}>
                  {l}
                </div>
              ))}
              <div style={{ fontSize: "26px", color: "#cbd5e1" }}>
                {rtlLine(`${agency.city} ، استان ${agency.province}`)}
              </div>
            </div>

            {(agencyLogo || brandLogo) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={agencyLogo || brandLogo || ""}
                alt=""
                width={150}
                height={150}
                style={{
                  borderRadius: "28px",
                  border: "4px solid rgba(52, 211, 153, 0.5)",
                  objectFit: "cover",
                }}
              />
            )}
          </div>

          {/* Bottom Stats */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              width: "100%",
            }}
          >
            <span style={{ fontSize: "22px", color: "#94a3b8" }}>yekhoone.ir/agencies</span>

            <div style={{ display: "flex", gap: "20px" }}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  padding: "18px 28px",
                  borderRadius: "22px",
                  background: "rgba(15, 23, 42, 0.9)",
                  border: "1px solid rgba(56, 189, 248, 0.35)",
                }}
              >
                <span style={{ fontSize: "18px", color: "#94a3b8" }}>
                  {rtlLine("تعداد مشاوران")}
                </span>
                <span style={{ fontSize: "32px", fontWeight: 700, color: "#38bdf8" }}>
                  {rtlLine(`${toFaDigits(agency._count.agents)} مشاور`)}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  padding: "18px 28px",
                  borderRadius: "22px",
                  background: "rgba(15, 23, 42, 0.9)",
                  border: "1px solid rgba(245, 158, 11, 0.4)",
                }}
              >
                <span style={{ fontSize: "18px", color: "#94a3b8" }}>
                  {rtlLine("فایل‌های فعال")}
                </span>
                <span style={{ fontSize: "32px", fontWeight: 700, color: "#fbbf24" }}>
                  {rtlLine(`${toFaDigits(agency._count.properties)} آگهی`)}
                </span>
              </div>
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
    console.error("OG agency error:", error);
    return new Response("OG image generation failed", { status: 500 });
  }
}
