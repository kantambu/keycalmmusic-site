// POST /.netlify/functions/issue  {admin, email, note}
// For you only: gives a free copy (founding testers, refunds handled by hand, etc.).
// Needs the ADMIN_KEY you set in Netlify. Records the person and emails their key.
import { getStore } from "@netlify/blobs";
import { makeKey, sendKeyEmail, json, cleanEmail, okEmail, APP_URL } from "../lib/license.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  const b = await req.json().catch(() => ({}));
  if (!process.env.ADMIN_KEY || b.admin !== process.env.ADMIN_KEY) return json({ ok: false, error: "Not allowed." }, 403);
  const email = cleanEmail(b.email);
  if (!okEmail(email)) return json({ ok: false, error: "Enter a valid email." }, 400);
  const key = makeKey(email);
  const store = getStore("kc-buyers");
  const prev = (await store.get(email, { type: "json" })) || {};
  const emailed = await sendKeyEmail(email, key);
  await store.setJSON(email, { ...prev, email, first: prev.first || Date.now(), source: prev.source || "given", note: String(b.note || "").slice(0, 200), emailed });
  return json({ ok: true, email, key, emailed, appUrl: APP_URL() });
};
