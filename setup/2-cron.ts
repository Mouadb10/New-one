// Runs every 5 minutes (Supabase Cron). Sends scheduled notifications in Morocco time:
//  - reminders at their date + time (once / daily / weekly / monthly / yearly) → both partners
//  - the day before and the day of: anniversary of meeting, wedding, birthdays (at 09:00) → both partners
//  - adhkar reminders each person switched on → that person only
//  - Friday 20:00: one memory of the week → both partners
//  - accepted repeating requests (tasks) at their time until ticked → the person who does them
//  - weekly talk day (default Sunday) 10:00 + the evening before, outing day (default Friday) 10:00
//  - 18:00 a pet nobody fed today, 09:00 a letter to the future that opens today, 20:00 game night when due
// push_log stops the same notification from being sent twice.
// Also sends the planned notifications of ميقات and دين (table push_queue). Runs every minute.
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

const TZ = "Africa/Casablanca";
function local(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute, wd: p.weekday };
}
const toMin = (t: string) => { const [h, m] = (t || "09:00").split(":").map(Number); return h * 60 + (m || 0); };
const WINDOW = 10; // minutes: catch anything due in the last 10 min (cron runs every 5)
const dueNow = (now: { min: number }, t: string) => { const m = toMin(t); return now.min >= m && now.min - m < WINDOW; };
const md = (s: string) => s.slice(5); // MM-DD
function occursOn(rep: string, start: string, day: string) {
  if (!start || day < start) return false;
  if (rep === "once") return day === start;
  if (rep === "day") return true;
  const a = new Date(start + "T12:00:00Z"), b = new Date(day + "T12:00:00Z");
  if (rep === "week") return Math.round((+b - +a) / 864e5) % 7 === 0;
  if (rep === "month") return a.getUTCDate() === b.getUTCDate();
  if (rep === "year") return md(start) === md(day);
  return false;
}
async function once(key: string) {
  const { error } = await admin.from("push_log").insert({ key });
  return !error; // duplicate key → already sent
}

// texts per language (each person picks theirs in the app; it is saved in their profile)
type Lang = "dar" | "ar" | "en";
const TX: Record<Lang, Record<string, (a?: string, b?: string) => string>> = {
  dar: { start: () => "ذكرى التعارف ديالكم", khetba: () => "ذكرى الخطبة", wedding: () => "ذكرى الزواج", today: (l) => `❤ اليوم ${l}! مبروك عليكم`, tomorrow: (l) => `⏰ غدا ${l}، وجدو شي حاجة زوينة`,
    hbd: (n) => `🎂 عيد ميلاد سعيد ${n}!`, bdayToday: (n) => `🎂 اليوم عيد ميلاد ${n}، ما تنساش!`, bdayTomorrow: (n) => `🎁 غدا عيد ميلاد ${n}، واش وجدتي الهدية؟`,
    sabah: () => "☀️ وقت أذكار الصباح", masa: () => "🌙 وقت أذكار المساء", kahf: () => "📖 اليوم الجمعة: سورة الكهف", mem: (t) => `📸 تفكرو هاد الذكرى: ${t}`, sess: (n) => `🗣️ اليوم الجلسة ديالكم! عندكم ${n} مواضيع مقيدين`, sessTom: () => "🗣️ غدا الجلسة ديالكم، قيدو المواضيع اللي بغيتو تهضرو عليها", out: () => "🚶 اليوم الخرجة ديالكم ❤", task: (n, t) => `💌 تذكير بحب من ${n}: ${t}`, pet: (n) => `🐾 حتى واحد ما عطا ل${n} ياكل اليوم! 🍽️`, cap: (n) => `📬 الرسالة اللي خلا ليك ${n} تحلات اليوم!`, capF: (n) => `📬 الرسالة اللي خلات ليك ${n} تحلات اليوم!`, game: () => "🎮 وقت اللعب! شوفو شكون عليه الدور يختار اللعبة" },
  ar: { start: () => "ذكرى تعارفكما", khetba: () => "ذكرى الخطبة", wedding: () => "ذكرى الزواج", today: (l) => `❤ اليوم ${l}! مبارك عليكما`, tomorrow: (l) => `⏰ غدًا ${l}، جهّزا شيئًا جميلًا`,
    hbd: (n) => `🎂 عيد ميلاد سعيد يا ${n}!`, bdayToday: (n) => `🎂 اليوم عيد ميلاد ${n}، لا تنسَ!`, bdayTomorrow: (n) => `🎁 غدًا عيد ميلاد ${n}، هل جهّزت الهدية؟`,
    sabah: () => "☀️ وقت أذكار الصباح", masa: () => "🌙 وقت أذكار المساء", kahf: () => "📖 اليوم الجمعة: سورة الكهف", mem: (t) => `📸 تذكّرا هذه الذكرى: ${t}`, sess: (n) => `🗣️ اليوم جلستكما! لديكما ${n} مواضيع`, sessTom: () => "🗣️ غدًا جلستكما، دوّنا المواضيع التي تريدان الحديث عنها", out: () => "🚶 اليوم نزهتكما ❤", task: (n, t) => `💌 تذكير بحب من ${n}: ${t}`, pet: (n) => `🐾 لم يُطعِم أحدٌ ${n} اليوم! 🍽️`, cap: (n) => `📬 رسالة ${n} المقفلة فُتحت اليوم!`, capF: (n) => `📬 رسالة ${n} المقفلة فُتحت اليوم!`, game: () => "🎮 وقت اللعب! من دوره يختار اللعبة؟" },
  en: { start: () => "the anniversary of the day you met", khetba: () => "your engagement anniversary", wedding: () => "your wedding anniversary", today: (l) => `❤ Today is ${l}! Congratulations`, tomorrow: (l) => `⏰ Tomorrow is ${l}, plan something nice`,
    hbd: (n) => `🎂 Happy birthday ${n}!`, bdayToday: (n) => `🎂 It's ${n}'s birthday today, don't forget!`, bdayTomorrow: (n) => `🎁 ${n}'s birthday is tomorrow, got the gift?`,
    sabah: () => "☀️ Time for the morning adhkar", masa: () => "🌙 Time for the evening adhkar", kahf: () => "📖 It's Friday: Surat Al-Kahf", mem: (t) => `📸 Remember this one? ${t}`, sess: (n) => `🗣️ Your weekly talk is today! ${n} topics noted`, sessTom: () => "🗣️ Your weekly talk is tomorrow, note what you want to talk about", out: () => "🚶 It's your outing day ❤", task: (n, t) => `💌 A loving reminder from ${n}: ${t}`, pet: (n) => `🐾 Nobody has fed ${n} today! 🍽️`, cap: (n) => `📬 ${n}'s locked letter opens today!`, capF: (n) => `📬 ${n}'s locked letter opens today!`, game: () => "🎮 Game time! Whose turn is it to pick?" },
};

Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return new Response("forbidden", { status: 403 });
  const now = local(), tomorrow = local(new Date(Date.now() + 864e5)).day;
  const { data: members } = await admin.from("members").select("user_id,couple_id,name,gender");
  const byCouple: Record<string, { user_id: string; name: string; gender: string }[]> = {};
  for (const m of members || []) (byCouple[m.couple_id] ||= []).push(m);
  const { data: items } = await admin.from("items").select("couple_id,id,owner,kind,data").in("kind", ["reminder", "settings", "profile", "mem", "topic", "task", "tdone", "pet", "cap", "gnight"]).eq("deleted", false);
  const langOf: Record<string, Lang> = {};
  for (const it of items || []) if (it.kind === "profile" && it.data && TX[it.data.lang as Lang]) langOf[it.owner] = it.data.lang;
  const tx = (u: string) => TX[langOf[u] || "dar"];
  // send to each user in their own language
  const pushEach = async (us: string[], body: (t: typeof TX.dar) => string, tag?: string) => { let n = 0; for (const u of us) n += await pushTo([u], { body: body(tx(u)), ...(tag ? { tag } : {}) }); return n; };
  let sent = 0;
  const doneIds = new Set((items || []).filter((x) => x.kind === "tdone").map((x) => x.id));
  const [cy, cm, cd] = now.day.split("-").map(Number), wkNow = Math.floor((Date.UTC(cy, cm - 1, cd) / 864e5 + 3) / 7);
  const wdNow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(now.wd);
  for (const it of items || []) {
    // accepted requests ("I need you to ... so I feel ...") → reminder to whoever has to do it, until it's ticked
    if (it.kind === "task" && it.data && it.data.ok !== false && it.data.rep !== "once") {
      const d = it.data, due = d.rep === "day" || (d.rep === "week" && wdNow === (d.wd ?? 5)) || (d.rep === "month" && cd === (d.md ?? 1));
      const pk = d.rep === "day" ? now.day : d.rep === "week" ? "w" + wkNow : "m" + now.day.slice(0, 7);
      if (due && dueNow(now, d.time || "19:00") && !doneIds.has(`td:${it.id}:${pk}`) && await once(`t:${it.id}:${now.day}`)) {
        const by = (byCouple[it.couple_id] || []).find((m) => m.user_id === it.owner)?.name || "";
        const to = d.who === "both" ? (byCouple[it.couple_id] || []).map((m) => m.user_id) : [d.who];
        sent += await pushEach(to, (t) => t.task(by, d.why ? `${d.t}، ${d.why}` : d.t), "task-" + it.id);
      }
    }
    const users = (byCouple[it.couple_id] || []).map((m) => m.user_id);
    const d = it.data || {};
    if (it.kind === "reminder" && !(d.rep === "once" && d.done) && occursOn(d.rep || "once", d.date, now.day) && dueNow(now, d.time)) {
      if (await once(`r:${it.couple_id}:${it.id}:${now.day}`)) sent += await pushTo(users, { body: "🔔 " + d.t, tag: it.id });
    }
    if (it.kind === "settings") {
      const WDS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], wd = WDS.indexOf(now.wd), tw = WDS.indexOf(local(new Date(Date.now() + 864e5)).wd);
      const sd = d.sessDay ?? 0, od = d.outDay ?? 5;
      if (wd === sd && dueNow(now, "10:00") && await once(`s:${it.couple_id}:${now.day}`)) {
        const n = (items || []).filter((x) => x.kind === "topic" && x.couple_id === it.couple_id && x.data?.sess === now.day && !x.data?.d).length;
        sent += await pushEach(users, (t) => t.sess(String(n)), "sess");
      }
      if (tw === sd && dueNow(now, "20:00") && await once(`s1:${it.couple_id}:${now.day}`)) sent += await pushEach(users, (t) => t.sessTom(), "sess");
      if (od >= 0 && wd === od && dueNow(now, "10:00") && await once(`out:${it.couple_id}:${now.day}`)) sent += await pushEach(users, (t) => t.out(), "out");
    }
    if (it.kind === "settings" && dueNow(now, "09:00")) {
      for (const k of ["start", "khetba", "wedding"]) {
        if (!d[k] || d[k].length < 10) continue;
        if (md(d[k]) === md(now.day) && await once(`o:${it.couple_id}:${k}:${now.day}`)) sent += await pushEach(users, (t) => t.today(t[k]()));
        if (md(d[k]) === md(tomorrow) && await once(`o1:${it.couple_id}:${k}:${now.day}`)) sent += await pushEach(users, (t) => t.tomorrow(t[k]()));
      }
    }
    if (it.kind === "profile") {
      const owner = (byCouple[it.couple_id] || []).find((m) => m.user_id === it.owner);
      const partner = (byCouple[it.couple_id] || []).find((m) => m.user_id !== it.owner);
      if (d.bday && dueNow(now, "09:00") && owner) {
        if (md(d.bday) === md(now.day) && await once(`b:${it.id}:${now.day}`)) {
          sent += await pushEach([owner.user_id], (t) => t.hbd(owner.name));
          if (partner) sent += await pushEach([partner.user_id], (t) => t.bdayToday(owner.name));
        }
        if (partner && md(d.bday) === md(tomorrow) && await once(`b1:${it.id}:${now.day}`)) sent += await pushEach([partner.user_id], (t) => t.bdayTomorrow(owner.name));
      }
      const ad = d.adhkar || {};
      const list: [string, string, boolean][] = [["sabah", "07:00", true], ["masa", "18:00", true], ["kahf", "10:00", now.wd === "Fri"]];
      for (const [k, t, ok] of list) {
        if (ad[k] && ok && dueNow(now, t) && await once(`a:${it.owner}:${k}:${now.day}`)) sent += await pushEach([it.owner], (x) => x[k](), "adhkar-" + k);
      }
    }
  }
  // Friday 20:00: the memory of the week (same pick as the app's weekMemory)
  if (now.wd === "Fri" && dueNow(now, "20:00")) {
    const [y, m, d] = now.day.split("-").map(Number), wk = Math.floor((Date.UTC(y, m - 1, d) / 864e5 + 3) / 7);
    const mems: Record<string, { id: string; t: string }[]> = {};
    for (const it of items || []) if (it.kind === "mem") (mems[it.couple_id] ||= []).push({ id: it.id, t: it.data?.t || "" });
    for (const [c, list] of Object.entries(mems)) {
      list.sort((a, b) => a.id < b.id ? -1 : 1);
      const pick = list[wk % list.length];
      if (await once(`m:${c}:${now.day}`)) sent += await pushEach((byCouple[c] || []).map((x) => x.user_id), (t) => t.mem(pick.t), "mem-week");
    }
  }
  // 18:00: a pet nobody fed today (no morning or evening food ticked) → whoever looks after the pets (settings.petWho, default her)
  if (dueNow(now, "18:00")) {
    const { data: care } = await admin.from("items").select("id").eq("kind", "pcare").like("id", `%:${now.day}:%`).eq("deleted", false);
    const fed = new Set((care || []).filter((x) => /:(am|pm)$/.test(x.id)).map((x) => x.id.split(":")[1]));
    for (const it of items || []) {
      if (it.kind !== "pet" || fed.has(it.id) || ((it.data?.off || []).includes("am") && (it.data?.off || []).includes("pm"))) continue;
      const set = (items || []).find((x) => x.kind === "settings" && x.couple_id === it.couple_id)?.data || {};
      if (set.petOn === false) continue;
      const mem = byCouple[it.couple_id] || [], who = it.data?.carer || set.petWho || mem.find((m) => m.gender === "f")?.user_id || "both";
      const to = who === "both" ? mem.map((m) => m.user_id) : [who];
      if (await once(`pet:${it.id}:${now.day}`)) sent += await pushEach(to, (t) => t.pet(it.data?.name || ""), "pet-" + it.id);
    }
  }
  // 09:00: a letter to the future opens today → the person it is for
  if (dueNow(now, "09:00")) for (const it of items || []) {
    if (it.kind !== "cap" || it.data?.open !== now.day || it.data?.openedAt) continue;
    const by = (byCouple[it.couple_id] || []).find((m) => m.user_id === it.owner);
    if (await once(`cap:${it.id}`)) sent += await pushEach([it.data.to], (t) => (by?.gender === "f" ? t.capF : t.cap)(by?.name || ""), "cap");
  }
  // 20:00: game night is due (every N days, default 3) → both partners
  if (dueNow(now, "20:00")) for (const it of items || []) {
    if (it.kind !== "settings") continue;
    const N = it.data?.gameEvery ?? 3; if (!N) continue;
    const last = (items || []).filter((x) => x.kind === "gnight" && x.couple_id === it.couple_id).map((x) => x.data?.day || "").sort().pop();
    const since = last ? Math.round((Date.parse(now.day) - Date.parse(last)) / 864e5) : N;
    if (since >= N && await once(`game:${it.couple_id}:${now.day}`)) sent += await pushEach((byCouple[it.couple_id] || []).map((m) => m.user_id), (t) => t.game(), "game");
  }
  // ميقات + دين: planned notifications that are due now
  sent += await sendQueue();
  // keep the log small
  await admin.from("push_log").delete().lt("sent_at", new Date(Date.now() - 40 * 864e5).toISOString());
  return new Response(JSON.stringify({ sent, at: now }), { headers: { "Content-Type": "application/json" } });
});
