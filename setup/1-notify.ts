// Called by the app right after a partner action (signal, mood, note, debt...).
// Sends a push notification to the OTHER member of the caller's couple.
// ---- shared helpers (inlined so this file can be pasted in the Supabase dashboard) ----
// Shared helpers: service-role client + Web Push sending (VAPID). Used by حب, ميقات and دين.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

export const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// Apple rejects pushes whose VAPID subject is not a real mailto: address or https URL.
const subj = (Deno.env.get("VAPID_SUBJECT") || "").trim();
webpush.setVapidDetails(
  /^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(subj) || /^https:\/\//.test(subj) ? subj : "https://mouadb10.github.io/",
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);

const NAMES: Record<string, string> = { hob: "حب", miqat: "ميقات", dayn: "دين" };
type Payload = { title?: string; body: string; tag?: string; open?: string };

async function sendOne(s: { endpoint: string; sub: unknown }, data: Payload & { title: string }) {
  try {
    // high urgency + a TTL so Android wakes the phone and Apple delivers while the app is closed
    await webpush.sendNotification(s.sub as webpush.PushSubscription, JSON.stringify(data), { TTL: 6 * 3600, urgency: "high" });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await admin.from("push_subs").delete().eq("endpoint", s.endpoint); // phone unsubscribed
    else console.error("push failed", code, String((e as { body?: string }).body || e).slice(0, 200));
    return false;
  }
}

// send to every phone of these users, for one app (default حب)
export async function pushTo(userIds: string[], payload: Payload, app = "hob") {
  if (!userIds.length) return 0;
  const { data: subs } = await admin.from("push_subs").select("endpoint,sub").in("user_id", userIds).eq("app", app);
  let sent = 0;
  for (const s of subs || []) if (await sendOne(s, { ...payload, title: payload.title || NAMES[app] || "حب" })) sent++;
  return sent;
}

// planned notifications uploaded by ميقات / دين (table push_queue): send what is due now
export async function sendQueue() {
  const now = new Date();
  const { data: due } = await admin.from("push_queue").select("user_id,app,key,at,title,body,open")
    .is("sent_at", null).lte("at", now.toISOString()).gt("at", new Date(+now - 20 * 60000).toISOString()).order("at").limit(500);
  let sent = 0;
  for (const q of due || []) {
    const { data: took } = await admin.from("push_queue").update({ sent_at: now.toISOString() })
      .match({ user_id: q.user_id, app: q.app, key: q.key, at: q.at }).is("sent_at", null).select("key");
    if (!took || !took.length) continue; // another run already sent it
    sent += await pushTo([q.user_id], { title: q.title, body: q.body, tag: q.key, open: q.open || "./" }, q.app);
  }
  return sent;
}

export const cors = {
  "Access-Control-Allow-Origin": "https://mouadb10.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Vary": "Origin",
};
// ---- end of shared helpers ----

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const jwt = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return new Response("unauthorized", { status: 401, headers: cors });
    const { text } = await req.json();
    const body = String(text || "").slice(0, 200);
    if (!body) return new Response("empty", { status: 400, headers: cors });
    const { data: me } = await admin.from("members").select("couple_id").eq("user_id", user.id).single();
    if (!me) return new Response("no couple", { status: 400, headers: cors });
    const { data: others } = await admin.from("members").select("user_id").eq("couple_id", me.couple_id).neq("user_id", user.id);
    const sent = await pushTo((others || []).map((o) => o.user_id), { body, tag: "hna-" + Date.now() });
    return new Response(JSON.stringify({ sent }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(String(e), { status: 500, headers: cors });
  }
});
