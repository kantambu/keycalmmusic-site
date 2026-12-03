// POST /.netlify/functions/resend  {email}
// Emails the key again if this email bought KeyCalm (or was given a copy).
// The reply is the same either way, so nobody can test which emails are customers.
import { getStore } from "@netlify/blobs";
import { makeKey, sendKeyEmail, json, cleanEmail, okEmail } from "../lib/license.mjs";

const MSG = "If that email has a KeyCalm Music key, we've sent it again. Check your inbox and spam folder.";

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  const b = await req.json().catch(() => ({}));
  const email = cleanEmail(b.email);
  if (!okEmail(email)) return json({ ok: false, error: "Please type the email you paid with." }, 400);
  const store = getStore("kc-buyers");
  const rec = await store.get(email, { type: "json" });
  if (rec) {
    const now = Date.now();
    if (!rec.lastResend || now - rec.lastResend > 2 * 60 * 1000) {
      await sendKeyEmail(email, makeKey(email));
      await store.setJSON(email, { ...rec, lastResend: now });
    }
  }
  return json({ ok: true, message: MSG });
};
