// Shared helpers for KeyCalm Music purchase functions.
import crypto from "node:crypto";

export const APP_URL = () => process.env.APP_URL || "https://keycalmmusic.com/app.html";

// The key is derived from the buyer's email with a private secret, so it can be
// checked without a database and can't be guessed. Format: KC-XXXX-XXXX-XXXX
export function makeKey(email) {
  const secret = process.env.LICENSE_SECRET;
  if (!secret) throw new Error("LICENSE_SECRET is not set");
  const h = crypto.createHmac("sha256", secret).update(String(email).trim().toLowerCase()).digest();
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 12; i++) s += A[h[i] % 32];
  return `KC-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

export const cleanEmail = (e) => String(e || "").trim().toLowerCase();
export const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length < 200;

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export function unlockLink(email, key) {
  return APP_URL() + "#unlock=" + encodeURIComponent(Buffer.from(email + "|" + key).toString("base64"));
}

// Sends the key by email through Resend (resend.com). Returns true if sent.
export async function sendKeyEmail(email, key) {
  if (!process.env.RESEND_API_KEY) return false;
  const link = unlockLink(email, key);
  const text = `Thank you for buying KeyCalm Music.

Your key: ${key}

Open KeyCalm Music (unlocks automatically on this device):
${link}

On another phone or computer, open ${APP_URL()} and enter this email address and your key once.

Questions? Just reply to this email.
KeyCalm Music · keycalmmusic.com`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.55;color:#18202b;max-width:520px">
<p>Thank you for buying <b>KeyCalm Music</b>.</p>
<p style="margin:18px 0 6px;color:#5b6573">Your key</p>
<p style="font-family:Consolas,Menlo,monospace;font-size:22px;letter-spacing:2px;background:#f7f5f0;border:1px dashed #dcd8cf;border-radius:8px;padding:12px 16px;margin:0">${key}</p>
<p style="margin:22px 0"><a href="${link}" style="background:#c9492f;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold">Open KeyCalm Music</a></p>
<p>That button unlocks the app on the device you open it on. On another phone or computer, open <a href="${APP_URL()}">${APP_URL()}</a> and enter this email address and your key once.</p>
<p>Questions? Just reply to this email.</p>
<p style="color:#5b6573;font-size:14px">KeyCalm Music · keycalmmusic.com</p></div>`;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || "KeyCalm Music <hello@keycalmmusic.com>",
        to: [email],
        reply_to: "hello@keycalmmusic.com",
        subject: "Your KeyCalm Music key",
        text,
        html,
      }),
    });
    if (!r.ok) console.error("email failed", r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error("email error", e && e.message);
    return false;
  }
}
