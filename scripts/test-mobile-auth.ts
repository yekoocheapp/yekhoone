import assert from "assert";
import prisma from "../src/lib/prisma";
import {
  createRefreshToken,
  hashPassword,
  revokeRefreshToken,
  rotateRefreshToken,
  signAccessToken,
  verifyToken,
} from "../src/lib/auth";

async function run() {
  const testContact = `0999000${Math.floor(1000 + Math.random() * 8999)}`;
  const passwordHash = await hashPassword("TestPass123!");

  const user = await prisma.user.create({
    data: {
      firstName: "تست",
      lastName: "موبایل",
      fullName: "تست موبایل",
      contact: testContact,
      phone: testContact,
      passwordHash,
      role: "buyer",
      province: "پارس",
      city: "شیراز",
    },
  });

  try {
    // 1. Access token sign + verify
    const access = signAccessToken({
      userId: user.id,
      contact: user.contact,
      role: user.role,
      fullName: user.fullName,
    });
    const decoded = verifyToken(access);
    assert(decoded && decoded.userId === user.id && decoded.tokenType === "access", "Access token verification failed");

    // 2. Refresh token creation & rotation
    const { refreshToken: rt1 } = await createRefreshToken({
      userId: user.id,
      deviceName: "Pixel 9 Pro",
      platform: "android",
    });
    assert(rt1.startsWith("ykr_"), "Refresh token prefix mismatch");

    const rotated = await rotateRefreshToken(rt1, { platform: "android" });
    assert(rotated.ok, "First refresh rotation should succeed");
    assert(rotated.refreshToken !== rt1, "Rotated refresh token must differ");

    // 3. Reuse detection on already-rotated token must fail & revoke family
    const reused = await rotateRefreshToken(rt1);
    assert(!reused.ok && reused.reason === "reused", "Reused refresh token must be rejected");

    // 4. Newly issued token rt2 should now also be revoked by reuse-detection safety net
    const afterReuse = await rotateRefreshToken(rotated.refreshToken);
    assert(!afterReuse.ok, "Compromised session family must be revoked");

    // 5. Explicit logout revocation + Push token upsert
    const { refreshToken: rt3 } = await createRefreshToken({
      userId: user.id,
      deviceName: "iPhone 16 Pro",
      platform: "ios",
    });
    const revoked = await revokeRefreshToken(rt3);
    assert(revoked === true, "Explicit logout revocation failed");

    const push = await prisma.devicePushToken.create({
      data: {
        userId: user.id,
        token: `ExponentPushToken[test-${Date.now()}]`,
        platform: "android",
        provider: "expo",
      },
    });
    assert(push.isActive === true, "Push token should be active");

    console.log("ALL MOBILE AUTH, ROTATION, REUSE-DETECTION & PUSH TESTS PASSED!");
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
  });
