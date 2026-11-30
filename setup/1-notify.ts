// Called by the app right after a partner action (signal, mood, note, debt...).
// Sends a push notification to the OTHER member of the caller's couple.
// ---- shared helpers (inlined so this file can be pasted in the Supabase dashboard) ----
// Shared helpers: service-role client + Web Push sending (VAPID).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

export const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com",
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);

export async function pushTo(userIds: string[], payload: { title?: string; body: string; tag?: string; open?: string }) {
  if (!userIds.length) return 0;
  const { data: subs } = await admin.from("push_subs").select("endpoint,sub").in("user_id", userIds);
  let sent = 0;
  for (const s of subs || []) {
    try {
      await webpush.sendNotification(s.sub, JSON.stringify({ title: "Your Love", ...payload }), { TTL: 3600 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_subs").delete().eq("endpoint", s.endpoint); // phone unsubscribed
    }
  }
  return sent;
}

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ---- function ----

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
