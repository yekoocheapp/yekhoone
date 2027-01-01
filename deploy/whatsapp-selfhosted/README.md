# راه‌اندازی ربات واتساپ رایگان (WAHA روی Docker) برای «یه خونه»

این روش **۱۰۰٪ رایگان** است و به اکانت Meta، تأیید کسب‌وکار یا کارت ارزی نیاز ندارد. کافی است یک شماره واتساپ (ترجیحاً خط کاری اختصاصی یه خونه) را یک‌بار با QR Code اسکن کنید.

---

## گام ۱: روشن کردن Docker و بالا آوردن WAHA

۱. نرم‌افزار **Docker Desktop** را روی ویندوز باز کنید تا وضعیت آن `Running` شود.
۲. در ترمینال داخل پوشه پروژه (`f:\yekhooche\yekhoone`) اجرا کنید:

```powershell
docker compose -f deploy/whatsapp-selfhosted/docker-compose.yml --env-file .env.local up -d
```

*(در نسخه رایگان WAHA Core، نام سشن به‌صورت خودکار `default` تنظیم شده است.)*

---

## گام ۲: اسکن QR Code واتساپ

یکی از دو روش زیر را بزنید:

- **از داخل ترمینال (سریع‌ترین روش):**
  ```powershell
  npm run bot:whatsapp -- qr
  ```
- **از داخل داشبورد وب:**
  مرورگر را روی `http://localhost:3001/dashboard` باز کنید (نام کاربری: `admin` / رمز: مقدار `WHATSAPP_SELFHOSTED_API_KEY` در `.env.local`).

سپس در گوشی با شماره واتساپ یه خونه: **Linked Devices ← Link a Device** و QR Code را اسکن کنید.

---

## گام ۳: ثبت شماره واتساپ و تست زنده

۱. شماره واتساپی که اسکن کردید را با فرمت بین‌المللی (مثلاً `989121234567`) در `.env.local` تنظیم کنید:
   ```env
   WHATSAPP_PUBLIC_NUMBER="989121234567"
   ```
۲. وضعیت و ارسال پیام تست را بررسی کنید:
   ```powershell
   npm run bot:whatsapp -- status
   npm run bot:whatsapp -- test 09120000000
   ```
۳. یک پیام **`سلام`** به شماره واتساپ ربات بفرستید تا منوی عددی هوشمند برایتان نمایش داده شود!

---

## دیپلوی روی سرور اصلی (VPS)

در `.env` سرور این مقدار را اضافه کنید تا وب‌هوک‌های ورودی مستقیم به دامنه اصلی ارسال شوند:

```env
WAHA_WEBHOOK_TARGET_URL="https://yekhoone.ir/api/webhooks/whatsapp"
```

> **نکته امنیتی:** وب‌هوک `/api/webhooks/whatsapp` به‌صورت Fail-Closed است و امضای `X-Webhook-Hmac` (HMAC-SHA512) را با `WHATSAPP_WEBHOOK_SECRET` اعتبارسنجی می‌کند.
