# راه‌اندازی رله رایگان Cloudflare Worker برای ربات تلگرام «یه خونه»

این رله باعث می‌شود سرور ایران یا سیستم لوکال شما **بدون نیاز به VPN** به `https://api.telegram.org` متصل شود.

---

## روش ۱: سریع‌ترین روش (۳ دقیقه، بدون نصب هیچ ابزاری)

1. وارد پنل رایگان [dash.cloudflare.com](https://dash.cloudflare.com) شوید.
2. از منوی سمت چپ وارد **Workers & Pages** → **Create** → **Create Worker** شوید.
3. یک نام دلخواه (مثلاً `yekhoone-telegram-relay`) بگذارید و **Deploy** را بزنید.
4. روی **Edit code** کلیک کنید، محتوای پیش‌فرض را پاک کرده و کل کد فایل `worker.js` همین پوشه را جایگذاری کنید و **Deploy** بزنید.
5. آدرس اختصاصی ورکر را کپی کنید (مثلاً `https://yekhoone-telegram-relay.<your-name>.workers.dev`).
6. در فایل `.env.local` (یا `.env` سرور) این خط را اضافه کنید:
   ```env
   TELEGRAM_API_BASE_URL="https://yekhoone-telegram-relay.<your-name>.workers.dev"
   ```
7. برای تست، دستور زیر را اجرا کنید:
   ```bash
   npm run bot:webhooks -- status
   ```

> **نکته امنیتی مهم:** در تنظیمات ورکر (`Settings → Variables and Secrets`) متغیر `ALLOWED_BOT_ID` را برابر بخش عددی قبل از `:` در `TELEGRAM_BOT_TOKEN` بگذارید تا هیچ ربات دیگری نتواند از رله شما استفاده کند.

---

## روش ۲: دیپلوی با CLI (`wrangler`)

از داخل همین پوشه (`deploy/cloudflare-telegram-relay`):

```bash
npx wrangler login
npx wrangler deploy
```

---

## دریافت وب‌هوک ورودی روی سرور ایران (اختیاری)

اگر دامنه سرور ایران هم از سمت تلگرام محدود باشد، در تنظیمات ورکر مقدار زیر را اضافه کنید:

```env
WEBHOOK_FORWARD_URL="https://yekhoone.ir/api/webhooks/telegram"
```

سپس وب‌هوک تلگرام را روی `https://<your-worker>.workers.dev/webhook` تنظیم کنید تا ورکر پیام‌های تلگرام را همراه با هدر امنیتی `X-Telegram-Bot-Api-Secret-Token` به سرور یه خونه تحویل دهد.
