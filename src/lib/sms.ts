export interface SendOtpSmsResult {
  delivered: boolean;
  provider: string;
  devCode?: string;
}

export interface SendInvitationSmsResult {
  delivered: boolean;
  provider: string;
  devMessage?: string;
  error?: string;
}

export function formatAgencyInvitationSmsMessage(agencyName: string, inviteUrl: string): string {
  return [
    "دعوت به همکاری در «یه خونه»",
    `مدیریت دپارتمان املاک «${agencyName}» شما را به تیم مشاوران خود دعوت کرده است.`,
    "برای مشاهده و پذیرش دعوت‌نامه روی لینک زیر بزنید (اعتبار: ۷ روز):",
    inviteUrl,
  ].join("\n");
}

/**
 * Sends an agency invitation SMS containing a direct clickable link.
 * Supports Kavenegar, SMS.ir, Melipayamak, or Dev Sandbox fallback.
 */
export async function sendAgencyInvitationSms(params: {
  phone: string;
  agencyName: string;
  inviteUrl: string;
}): Promise<SendInvitationSmsResult> {
  const { phone, agencyName, inviteUrl } = params;
  const provider = (process.env.SMS_PROVIDER || "dev").trim().toLowerCase();
  const apiKey = process.env.SMS_API_KEY?.trim();
  const senderLine = process.env.SMS_LINE_NUMBER?.trim();
  const message = formatAgencyInvitationSmsMessage(agencyName, inviteUrl);

  if (!apiKey || provider === "dev") {
    if (process.env.NODE_ENV === "production") {
      console.warn("[YeKhoone INVITE SMS] SMS provider is not configured in production.");
      return {
        delivered: false,
        provider: "unconfigured",
        error: "سرویس پیامک در محیط عملیاتی پیکربندی نشده است.",
      };
    }
    console.info(`[YeKhoone INVITE SMS DEV] phone=${phone} agency=${agencyName} url=${inviteUrl}`);
    return {
      delivered: true,
      provider: "dev",
      devMessage: message,
    };
  }

  try {
    if (provider === "kavenegar") {
      const inviteTemplate = process.env.SMS_INVITE_TEMPLATE?.trim();
      if (inviteTemplate) {
        const url = `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`;
        const body = new URLSearchParams({
          receptor: phone,
          token: agencyName.replace(/\s+/g, "_").slice(0, 40),
          token2: inviteUrl,
          template: inviteTemplate,
        });
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          return { delivered: false, provider: "kavenegar", error: `Kavenegar (${res.status}): ${txt}` };
        }
        return { delivered: true, provider: "kavenegar" };
      }

      const url = `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/sms/send.json`;
      const paramsObj: Record<string, string> = {
        receptor: phone,
        message,
      };
      if (senderLine) paramsObj.sender = senderLine;
      const body = new URLSearchParams(paramsObj);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        return { delivered: false, provider: "kavenegar", error: `Kavenegar (${res.status}): ${txt}` };
      }
      return { delivered: true, provider: "kavenegar" };
    }

    if (provider === "smsir") {
      const inviteTemplateId = Number(process.env.SMS_INVITE_TEMPLATE_ID || 0);
      if (inviteTemplateId > 0) {
        const res = await fetch("https://api.sms.ir/v1/send/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-KEY": apiKey,
          },
          body: JSON.stringify({
            mobile: phone,
            templateId: inviteTemplateId,
            parameters: [
              { name: "AGENCY", value: agencyName },
              { name: "LINK", value: inviteUrl },
            ],
          }),
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          return { delivered: false, provider: "smsir", error: `SMS.ir (${res.status}): ${txt}` };
        }
        return { delivered: true, provider: "smsir" };
      }

      if (senderLine) {
        const res = await fetch("https://api.sms.ir/v1/send/bulk", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-KEY": apiKey,
          },
          body: JSON.stringify({
            lineNumber: Number(senderLine) || senderLine,
            messageText: message,
            mobiles: [phone],
          }),
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          return { delivered: false, provider: "smsir", error: `SMS.ir (${res.status}): ${txt}` };
        }
        return { delivered: true, provider: "smsir" };
      }

      return {
        delivered: false,
        provider: "smsir",
        error: "SMS_INVITE_TEMPLATE_ID یا SMS_LINE_NUMBER برای ارسال پیامک دعوت تنظیم نشده است.",
      };
    }

    if (provider === "melipayamak") {
      const inviteTemplateId = Number(process.env.SMS_INVITE_TEMPLATE_ID || 0);
      if (inviteTemplateId > 0) {
        const res = await fetch(`https://console.melipayamak.com/api/send/shared/${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bodyId: inviteTemplateId,
            to: phone,
            args: [agencyName, inviteUrl],
          }),
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          return { delivered: false, provider: "melipayamak", error: `Melipayamak (${res.status}): ${txt}` };
        }
        return { delivered: true, provider: "melipayamak" };
      }

      if (senderLine) {
        const res = await fetch(`https://console.melipayamak.com/api/send/simple/${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: senderLine,
            to: phone,
            text: message,
          }),
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          return { delivered: false, provider: "melipayamak", error: `Melipayamak (${res.status}): ${txt}` };
        }
        return { delivered: true, provider: "melipayamak" };
      }

      return {
        delivered: false,
        provider: "melipayamak",
        error: "SMS_INVITE_TEMPLATE_ID یا SMS_LINE_NUMBER برای ارسال پیامک دعوت تنظیم نشده است.",
      };
    }

    return { delivered: false, provider, error: `Unsupported SMS_PROVIDER: ${provider}` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "SMS send error";
    console.error("[YeKhoone INVITE SMS ERROR]", msg);
    return { delivered: false, provider, error: msg };
  }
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

export const ACCOUNT_BAN_LEGAL_NOTICE_TEXT =
  "حساب کاربری شما در سامانه یه‌خونه به دلیل نقض شدید قوانین و انتشار محتوای غیرمجاز تعلیق و در لیست سیاه قرار گرفت. سامانه یه‌خونه حق پیگیری قانونی عمل مجرمانه انجام‌شده را برای خود محفوظ می‌دارد.";

/**
 * Sends a legal warning SMS when an account is blacklisted/suspended for severe violations.
 * Supports Kavenegar, SMS.ir, Melipayamak, or Dev Sandbox fallback.
 */
export async function sendAccountBanLegalNoticeSms(params: {
  phone: string;
  customMessage?: string;
}): Promise<SendInvitationSmsResult> {
  const { phone, customMessage } = params;
  const provider = (process.env.SMS_PROVIDER || "dev").trim().toLowerCase();
  const apiKey = process.env.SMS_API_KEY?.trim();
  const senderLine = process.env.SMS_LINE_NUMBER?.trim();
  const message = customMessage?.trim() || ACCOUNT_BAN_LEGAL_NOTICE_TEXT;

  if (!apiKey || provider === "dev") {
    console.info(`[YeKhoone LEGAL BAN SMS DEV] phone=${phone} msg=${message}`);
    return {
      delivered: true,
      provider: "dev",
      devMessage: message,
    };
  }

  try {
    if (provider === "kavenegar") {
      const url = `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/sms/send.json`;
      const paramsObj: Record<string, string> = { receptor: phone, message };
      if (senderLine) paramsObj.sender = senderLine;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(paramsObj).toString(),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        return { delivered: false, provider: "kavenegar", error: `Kavenegar (${res.status}): ${txt}` };
      }
      return { delivered: true, provider: "kavenegar" };
    }

    if (provider === "smsir" && senderLine) {
      const res = await fetch("https://api.sms.ir/v1/send/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
        body: JSON.stringify({
          lineNumber: Number(senderLine) || senderLine,
          messageText: message,
          mobiles: [phone],
        }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        return { delivered: false, provider: "smsir", error: `SMS.ir (${res.status}): ${txt}` };
      }
      return { delivered: true, provider: "smsir" };
    }

    if (provider === "melipayamak" && senderLine) {
      const res = await fetch(`https://console.melipayamak.com/api/send/simple/${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: senderLine, to: phone, text: message }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        return { delivered: false, provider: "melipayamak", error: `Melipayamak (${res.status}): ${txt}` };
      }
      return { delivered: true, provider: "melipayamak" };
    }

    return { delivered: false, provider, error: "سرویس ارسال پیامک خطی برای اعلان حقوقی پیکربندی نشده است." };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "SMS send error";
    console.error("[YeKhoone LEGAL BAN SMS ERROR]", msg);
    return { delivered: false, provider, error: msg };
  }
}
