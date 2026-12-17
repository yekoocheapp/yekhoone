export interface SendOtpSmsResult {
  delivered: boolean;
  provider: string;
  devCode?: string;
}

/**
 * Formats OTP SMS body for Android SMS Retriever / OS SMS Autofill and iOS oneTimeCode.
 * Keeping the domain + #code and optional SMS_APP_HASH lets Android & iOS extract the 5 digits automatically.
 */
export function formatOtpSmsMessage(code: string): string {
  const appHash = process.env.SMS_APP_HASH?.trim();
  const lines = [
    `<#> کد تأیید ورود به «یه خونه»: ${code}`,
    "اعتبار این کد ۲ دقیقه است.",
    `@yekhoone.ir #${code}`,
  ];
  if (appHash) {
    lines.push(appHash);
  }
  return lines.join("\n");
}

/**
 * Modular Iranian SMS provider dispatcher (Kavenegar, SMS.ir, Melipayamak, or Dev Sandbox).
 */
export async function sendOtpSms(phone: string, code: string): Promise<SendOtpSmsResult> {
  const provider = (process.env.SMS_PROVIDER || "dev").trim().toLowerCase();
  const apiKey = process.env.SMS_API_KEY?.trim();
  const template = (process.env.SMS_TEMPLATE || "yekhoone-otp").trim();

  if (!apiKey || provider === "dev") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMS provider is not configured in production.");
    }
    console.info(`[YeKhoone OTP DEV] phone=${phone} code=${code}`);
    return {
      delivered: true,
      provider: "dev",
      devCode: code,
    };
  }

  if (provider === "kavenegar") {
    const url = `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`;
    const body = new URLSearchParams({
      receptor: phone,
      token: code,
      template,
    });
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Kavenegar SMS error (${res.status}): ${txt}`);
    }
    return { delivered: true, provider: "kavenegar" };
  }

  if (provider === "smsir") {
    const templateId = Number(process.env.SMS_TEMPLATE_ID || template);
    const res = await fetch("https://api.sms.ir/v1/send/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-KEY": apiKey,
      },
      body: JSON.stringify({
        mobile: phone,
        templateId: Number.isFinite(templateId) ? templateId : 100000,
        parameters: [{ name: "CODE", value: code }],
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`SMS.ir error (${res.status}): ${txt}`);
    }
    return { delivered: true, provider: "smsir" };
  }

  if (provider === "melipayamak") {
    const bodyId = Number(process.env.SMS_TEMPLATE_ID || template);
    const res = await fetch(`https://console.melipayamak.com/api/send/shared/${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bodyId: Number.isFinite(bodyId) ? bodyId : 0,
        to: phone,
        args: [code],
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Melipayamak error (${res.status}): ${txt}`);
    }
    return { delivered: true, provider: "melipayamak" };
  }

  throw new Error(`Unsupported SMS_PROVIDER: ${provider}`);
}
