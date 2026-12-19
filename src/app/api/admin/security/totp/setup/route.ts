import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import {
  buildOtpAuthUri,
  encryptTotpSecret,
  generateOfflineQrDataUrl,
  generateTotpSecret,
} from "@/lib/totp";

/**
 * POST /api/admin/security/totp/setup
 * Generates a fresh 160-bit Base32 TOTP secret, stores it AES-256-GCM encrypted in Prisma
 * (without enabling yet), and returns an offline QR code + manual key for Google Authenticator.
 */
export async function POST() {
  try {
    const auth = await requireAdmin({ allowUnenrolledTotp: true });
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    if (auth.user.totpEnabled && !auth.user.mfaVerified) {
      return NextResponse.json(
        { error: "نشست فعلی تأیید دومرحله‌ای ندارد." },
        { status: 403 }
      );
    }

    if (auth.user.totpEnabled) {
      return NextResponse.json(
        {
          error:
            "احراز هویت دومرحله‌ای (Google Authenticator) هم‌اکنون برای این حساب فعال است.",
        },
        { status: 409 }
      );
    }

    const base32Secret = generateTotpSecret();
    const encryptedSecret = encryptTotpSecret(base32Secret);
    const accountLabel = auth.user.email || auth.user.contact;
    const otpauthUri = buildOtpAuthUri({
      accountLabel,
      base32Secret,
      issuer: "YeKhoone Admin",
    });
    const qrDataUrl = await generateOfflineQrDataUrl(otpauthUri);

    await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        totpSecretEnc: encryptedSecret,
        totpEnabled: false,
      },
    });

    return NextResponse.json({
      success: true,
      qrDataUrl,
      manualSecret: base32Secret.replace(/(.{4})/g, "$1 ").trim(),
      accountLabel,
      issuer: "YeKhoone Admin",
    });
  } catch (error) {
    console.error("POST /api/admin/security/totp/setup error:", error);
    return NextResponse.json(
      { error: "خطا در تولید کلید و QR Code احراز هویت دومرحله‌ای." },
      { status: 500 }
    );
  }
}
