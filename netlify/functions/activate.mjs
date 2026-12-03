// GET /.netlify/functions/activate?session_id=cs_...
// Called by success.html after Stripe checkout. Confirms the payment with Stripe,
// makes sure it was a KeyCalm purchase, records the buyer, emails the key once,
// and returns the key so the page can show it.
import { getStore } from "@netlify/blobs";
import { makeKey, sendKeyEmail, json, cleanEmail, APP_URL } from "../lib/license.mjs";

export default async (req) => {
  const sid = new URL(req.url).searchParams.get("session_id") || "";
  if (!/^cs_[A-Za-z0-9_]+$/.test(sid)) return json({ ok: false, error: "This page needs to be opened from the checkout." }, 400);

  const r = await fetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(sid), {
    headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY },
  });
  const s = await r.json().catch(() => ({}));
  if (!r.ok) return json({ ok: false, error: "We couldn't find that purchase." }, 404);
  if (s.payment_status !== "paid") return json({ ok: false, error: "The payment isn't complete yet. Please refresh in a minute." }, 402);

  // Only KeyCalm (and bundle) payment links may unlock KeyCalm.
  const allowed = (process.env.KC_PAYMENT_LINKS || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(s.payment_link)) {
    return json({ ok: false, error: "This purchase isn't for KeyCalm Music." }, 403);
  }

  const email = cleanEmail(s.customer_details && s.customer_details.email);
  if (!email) return json({ ok: false, error: "No email was found on this purchase." }, 422);
  const key = makeKey(email);

  const store = getStore("kc-buyers");
  const prev = (await store.get(email, { type: "json" })) || null;
  let emailed = prev ? !!prev.emailed : false;
  if (!prev || !(prev.sessions || []).includes(sid)) {
    emailed = await sendKeyEmail(email, key);
    await store.setJSON(email, {
      email,
      first: (prev && prev.first) || Date.now(),
      sessions: [...((prev && prev.sessions) || []), sid],
      source: "stripe",
      emailed,
    });
  }
  return json({ ok: true, email, key, emailed, appUrl: APP_URL() });
};
