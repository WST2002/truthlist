// Points the Telegram bot at the live webhook and sets its commands and description.
// usage: TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... node scripts/telegram-setup.mjs [https://truthlist.vercel.app]
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
if (!token || !secret) throw new Error("Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET first");
const base = process.argv[2] ?? "https://truthlist.vercel.app";

async function call(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(`${method} failed: ${json.description}`);
  console.log(method, "ok");
  return json.result;
}

await call("setWebhook", { url: `${base}/api/telegram`, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
await call("setMyCommands", {
  commands: [
    { command: "listing", description: "Set the listing caption to check messages against" },
    { command: "start", description: "How TruthList works" },
  ],
});
await call("setMyDescription", { description: "Forward a customer's voice note or message. TruthList tells you which line of your listing it points to and how to fix it." });
await call("setMyShortDescription", { short_description: "Customer messages → the listing line to fix" });
const info = await call("getWebhookInfo", {});
console.log("webhook:", info.url, "pending:", info.pending_update_count, "last error:", info.last_error_message ?? "none");
