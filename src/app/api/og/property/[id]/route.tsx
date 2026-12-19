import { ImageResponse } from "next/og";
import fs from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { safeResolveInside } from "@/lib/fileSecurity";
import { isAllowedRemoteOgImageUrl } from "@/lib/urlSafety";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toFaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

/**
 * Satori shapes individual Persian/Arabic words properly when given a TTF font,
 * but lays out space-separated tokens LTR. Reversing tokens per visual line
 * produces 100% natural right-to-left Persian reading order.
 */
function rtlLine(text: string): string {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return tokens.reverse().join(" ");
}

/**
 * Splits a Persian title into balanced lines (maxCharsPerLine) and applies rtlLine
 * to each line so multi-line titles read naturally right-to-left, top-to-bottom.
 */
function wrapRtlLines(text: string, maxCharsPerLine = 26, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) {
        // Put remaining words on the last line (truncated if needed)
        break;
      }
    }
  }
  if (current) {
    const usedWordCount = lines.reduce((acc, l) => acc + l.split(/\s+/).length, 0);
    const remaining = words.slice(usedWordCount).join(" ");
    const finalLine =
      remaining.length > maxCharsPerLine + 4
        ? `${remaining.slice(0, maxCharsPerLine + 1)}...`
        : remaining;
    lines.push(finalLine);
  }

  return lines.slice(0, maxLines).map((line) => rtlLine(line));
}

function formatPriceShort(raw?: string | null): string {
  if (!raw) return "توافقی";
  const cleaned = String(raw).trim();
  if (!cleaned) return "توافقی";
  const digits = cleaned.replace(/[,_\s]/g, "");
  if (/^\d+$/.test(digits)) {
    const n = Number(digits);
    if (Number.isFinite(n) && n > 0) {
      if (n >= 1_000_000_000) {
        const b = n / 1_000_000_000;
        const txt = Number.isInteger(b) ? String(b) : b.toFixed(1).replace(/\.0$/, "");
        return `${toFaDigits(txt)} میلیارد تومان`;
      }
      if (n >= 1_000_000) {
        const m = Math.round(n / 1_000_000);
        return `${toFaDigits(m.toLocaleString("en-US"))} میلیون تومان`;
      }
      return `${n.toLocaleString("fa-IR")} تومان`;
    }
  }
  return toFaDigits(cleaned);
}

const MAX_OG_LOCAL_IMAGE_BYTES = 8 * 1024 * 1024; // 8MB

async function readLocalImageDataUri(relativePublicPath: string): Promise<string | null> {
  try {
    const normalized = relativePublicPath.replace(/^\/+/, "");
    if (!normalized || normalized.includes("\\") || normalized.includes("\0")) return null;
    const publicDir = path.join(process.cwd(), "public");
    const fullPath = safeResolveInside(publicDir, normalized);
    if (!fullPath) return null;
    const ext = path.extname(fullPath).toLowerCase();
    const mimeMap: Record<string, string> = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp"
    };
    const mime = mimeMap[ext];
    if (!mime) return null;
    const stat = await fs.stat(fullPath);
    if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_OG_LOCAL_IMAGE_BYTES) return null;
    const buf = await fs.readFile(fullPath);
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

let cachedPersianFont: ArrayBuffer | null = null;

async function loadPersianFont(): Promise<ArrayBuffer | null> {
  if (cachedPersianFont) return cachedPersianFont;
  const candidatePaths = [
    path.join(process.cwd(), "public", "fonts", "Vazirmatn-Bold.ttf"),
    path.join(process.cwd(), "public", "fonts", "Vazirmatn-Regular.ttf"),
    "C:\\Windows\\Fonts\\tahomabd.ttf",
    "C:\\Windows\\Fonts\\tahoma.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
  ];
  for (const p of candidatePaths) {
    try {
      const buf = await fs.readFile(p);
      cachedPersianFont = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      return cachedPersianFont;
    } catch {
      // try next font candidate
    }
  }
  return null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const propId = Number(id);

  let title = "سامانه هوشمند املاک یه خونه";
  let district = "تهران";
  let dealBadge = "آگهی ملک";
  let dealColor = "#f59e0b";
  let metersText = "";
  let bedroomsText = "";
  let priceLabel = "توافقی";
  let coverDataUri: string | null = null;
  let isBuyerDemand = false;

  if (Number.isFinite(propId) && propId > 0) {
    try {
      const property = await prisma.property.findUnique({
        where: { id: propId },
        select: {
          title: true,
          district: true,
          type: true,
          propertyType: true,
          meters: true,
          bedrooms: true,
          totalPrice: true,
          deposit: true,
          rent: true,
          images: true,
          agentRole: true,
          agencyName: true,
          tags: true,
          moderationStatus: true
        }
      });

      if (property && property.moderationStatus === "approved") {
        title = property.title;
        district = property.district || "تهران";
        metersText = `${toFaDigits(property.meters)} متر`;
        bedroomsText =
          property.bedrooms > 0
            ? `${toFaDigits(property.bedrooms)} خواب`
            : property.propertyType || "";

        let parsedTags: string[] = [];
        try {
          parsedTags = property.tags ? JSON.parse(property.tags) : [];
        } catch {}

        isBuyerDemand =
          property.agentRole === "متقاضی" ||
          property.agencyName === "درخواست متقاضی" ||
          parsedTags.includes("درخواست متقاضی");

        if (isBuyerDemand) {
          dealBadge = "درخواست متقاضی";
          dealColor = "#8b5cf6";
        } else if (property.type === "rent") {
          dealBadge = "رهن و اجاره";
          dealColor = "#38bdf8";
        } else if (property.type === "barter") {
          dealBadge = "تهاتر و معاوضه";
          dealColor = "#f59e0b";
        } else if (property.type === "partnership") {
          dealBadge = "مشارکت در ساخت";
          dealColor = "#10b981";
        } else {
          dealBadge = "فروش قطعی";
          dealColor = "#f59e0b";
        }

        priceLabel =
          property.type === "rent"
            ? `رهن ${formatPriceShort(property.deposit)}`
            : formatPriceShort(property.totalPrice);

        if (isBuyerDemand) {
          coverDataUri = await readLocalImageDataUri("/buyer-request-search.jpg");
        } else if (property.images) {
          try {
            const parsed = JSON.parse(property.images);
            if (Array.isArray(parsed)) {
              for (const img of parsed) {
                if (typeof img === "string" && img.startsWith("/")) {
                  const uri = await readLocalImageDataUri(img);
                  if (uri) {
                    coverDataUri = uri;
                    break;
                  }
                } else if (typeof img === "string" && isAllowedRemoteOgImageUrl(img)) {
                  coverDataUri = img.trim();
                  break;
                }
              }
            }
          } catch {}
        }
      }
    } catch {
      // fall back to defaults
    }
  }

  if (!coverDataUri) {
    coverDataUri = await readLocalImageDataUri("/tehran-night-hero.jpg");
  }
  const logoDataUri = await readLocalImageDataUri("/logo.jpg");
  const persianFont = await loadPersianFont();
  const titleLines = wrapRtlLines(title, 26, 3);

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "row",
          backgroundColor: "#020617",
          color: "#f8fafc",
          fontFamily: persianFont ? "YekhooneFa" : "sans-serif",
          position: "relative",
          overflow: "hidden"
        }}
      >
        {/* Left Visual Showcase: Full-Height Property Cover Image */}
        <div
          style={{
            width: "620px",
            height: "630px",
            display: "flex",
            position: "relative",
            overflow: "hidden",
            backgroundColor: "#0f172a"
          }}
        >
          {coverDataUri ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverDataUri}
              alt=""
              style={{
                width: "620px",
                height: "630px",
                objectFit: "cover"
              }}
            />
          ) : null}

          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(90deg, rgba(2,6,23,0.08) 0%, rgba(2,6,23,0.45) 85%, rgba(2,6,23,0.95) 100%)",
              display: "flex"
            }}
          />

          {/* Top-left Brand Pill */}
          <div
            style={{
              position: "absolute",
              top: "28px",
              left: "28px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
              backgroundColor: "rgba(2, 6, 23, 0.85)",
              border: "1px solid rgba(245, 158, 11, 0.45)",
              borderRadius: "18px",
              padding: "10px 18px"
            }}
          >
            {logoDataUri ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoDataUri}
                alt=""
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  objectFit: "cover"
                }}
              />
            ) : null}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "20px", fontWeight: 700, color: "#fbbf24" }}>
                YeKhoone
              </span>
              <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                yekhoone.ir
              </span>
            </div>
          </div>
        </div>

        {/* Right Info Panel */}
        <div
          style={{
            width: "580px",
            height: "630px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "44px 44px 44px 36px",
            background: "linear-gradient(160deg, #0f172a 0%, #020617 100%)",
            borderLeft: "1px solid rgba(148, 163, 184, 0.16)"
          }}
        >
          {/* Top Badges */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: "12px"
            }}
          >
            <div
              style={{
                display: "flex",
                padding: "8px 18px",
                borderRadius: "999px",
                backgroundColor: "rgba(30, 41, 59, 0.9)",
                border: "1px solid rgba(148, 163, 184, 0.25)",
                fontSize: "18px",
                color: "#cbd5e1"
              }}
            >
              {rtlLine(district)}
            </div>
            <div
              style={{
                display: "flex",
                padding: "8px 20px",
                borderRadius: "999px",
                backgroundColor: dealColor,
                color: "#020617",
                fontSize: "18px",
                fontWeight: 700
              }}
            >
              {rtlLine(dealBadge)}
            </div>
          </div>

          {/* Center Title & Specs */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "24px"
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: "8px"
              }}
            >
              {titleLines.map((line, i) => (
                <div
                  key={i}
                  style={{
                    fontSize: "34px",
                    fontWeight: 700,
                    lineHeight: 1.35,
                    color: "#ffffff",
                    display: "flex"
                  }}
                >
                  {line}
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: "14px"
              }}
            >
              {bedroomsText ? (
                <div
                  style={{
                    display: "flex",
                    padding: "10px 18px",
                    borderRadius: "14px",
                    backgroundColor: "rgba(15, 23, 42, 0.9)",
                    border: "1px solid rgba(148, 163, 184, 0.2)",
                    fontSize: "20px",
                    color: "#e2e8f0"
                  }}
                >
                  {rtlLine(bedroomsText)}
                </div>
              ) : null}
              {metersText ? (
                <div
                  style={{
                    display: "flex",
                    padding: "10px 18px",
                    borderRadius: "14px",
                    backgroundColor: "rgba(15, 23, 42, 0.9)",
                    border: "1px solid rgba(245, 158, 11, 0.35)",
                    fontSize: "20px",
                    color: "#fde68a"
                  }}
                >
                  {rtlLine(metersText)}
                </div>
              ) : null}
            </div>
          </div>

          {/* Bottom Price & CTA Strip */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "14px",
              paddingTop: "24px",
              borderTop: "1px solid rgba(148, 163, 184, 0.16)"
            }}
          >
            <div
              style={{
                fontSize: "30px",
                fontWeight: 700,
                color: isBuyerDemand ? "#c4b5fd" : "#fbbf24",
                display: "flex"
              }}
            >
              {rtlLine(priceLabel)}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
                fontSize: "16px",
                color: "#94a3b8"
              }}
            >
              <span>ID #{propId}</span>
              <span style={{ color: "#34d399" }}>
                {rtlLine("یه خونه • سامانه هوشمند مسکن تهران")}
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      ...(persianFont
        ? {
            fonts: [
              {
                name: "YekhooneFa",
                data: persianFont,
                style: "normal",
                weight: 700
              }
            ]
          }
        : {})
    }
  );
}
