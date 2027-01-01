/**
 * YeKhoone Telegram Bot API Cloudflare Worker Relay
 *
 * Enables seamless outbound & optional inbound connectivity between Iran servers /
 * local dev environments and `https://api.telegram.org` without requiring a VPN.
 *
 * Optional Environment Variables (Variables & Secrets in Cloudflare Dashboard):
 * - ALLOWED_BOT_ID: Restrict outbound relay requests to a single Telegram bot numeric ID
 *   (the digits BEFORE the `:` in `TELEGRAM_BOT_TOKEN`). Highly recommended!
 * - WEBHOOK_FORWARD_URL: Optional origin webhook URL (e.g. https://yekhoone.ir/api/webhooks/telegram)
 *   for forwarding inbound Telegram updates received on `POST /webhook`.
 */
const BOT_PATH_RE = /^\/(?:file\/)?bot(\d+):[A-Za-z0-9_-]+\/.+$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Health check (exposes no secrets)
    if (request.method === "GET" && url.pathname === "/health") {
      return new Response(
        JSON.stringify({ ok: true, service: "yekhoone-telegram-relay" }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" }
        }
      );
    }

    // 2. Optional inbound webhook relay (Telegram -> Worker /webhook -> Iran server)
    if (request.method === "POST" && url.pathname === "/webhook") {
      const forwardUrl = (env.WEBHOOK_FORWARD_URL || "").trim();
      if (!forwardUrl) {
        return new Response(
          JSON.stringify({ ok: false, error: "WEBHOOK_FORWARD_URL is not configured" }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        );
      }

      const headers = new Headers();
      const ct = request.headers.get("content-type");
      if (ct) headers.set("content-type", ct);
      const tgSecret = request.headers.get("x-telegram-bot-api-secret-token");
      if (tgSecret) headers.set("x-telegram-bot-api-secret-token", tgSecret);

      const upstream = await fetch(forwardUrl, {
        method: "POST",
        headers,
        body: request.body
      });
      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          "content-type": upstream.headers.get("content-type") || "application/json"
        }
      });
    }

    // 3. Outbound Bot API relay (/bot<id>:<token>/<method> or /file/bot<id>:<token>/<path>)
    const match = url.pathname.match(BOT_PATH_RE);
    if (!match) {
      return new Response(JSON.stringify({ ok: false, error: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }

    const allowedBotId = String(env.ALLOWED_BOT_ID || "").trim();
    if (allowedBotId && match[1] !== allowedBotId) {
      return new Response(JSON.stringify({ ok: false, error: "Bot ID not allowed" }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }

    if (request.method !== "GET" && request.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" }
      });
    }

    const telegramUrl = `https://api.telegram.org${url.pathname}${url.search}`;
    const proxyHeaders = new Headers();
    const contentType = request.headers.get("content-type");
    if (contentType) proxyHeaders.set("content-type", contentType);

    const tgResponse = await fetch(telegramUrl, {
      method: request.method,
      headers: proxyHeaders,
      body: request.method === "POST" ? request.body : undefined
    });

    const responseHeaders = new Headers();
    const respType = tgResponse.headers.get("content-type");
    if (respType) responseHeaders.set("content-type", respType);

    return new Response(tgResponse.body, {
      status: tgResponse.status,
      headers: responseHeaders
    });
  }
};
