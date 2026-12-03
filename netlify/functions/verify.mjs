// POST /.netlify/functions/verify  {email, key}
// Checks that the key belongs to this email. No database needed.
import { makeKey, json, cleanEmail } from "../lib/license.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  const b = await req.json().catch(() => ({}));
  const email = cleanEmail(b.email);
  const raw = String(b.key || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = raw.startsWith("KC") ? raw.slice(2) : raw;
  const key = body.length === 12 ? `KC-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}` : "";
  if (!email || !key) return json({ ok: false, error: "Enter the email you paid with and your key." }, 400);
  return makeKey(email) === key
    ? json({ ok: true })
    : json({ ok: false, error: "That email and key don't match. Check both, or use “Send my key again.”" }, 401);
};
