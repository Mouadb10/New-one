/* حْنا – private app for a couple. Local-first: every change is saved on the phone right away,
   then synced through Supabase so both partners see it live. Without config.js values it runs
   in demo mode (one phone, a switch to see both sides). */
(() => {
'use strict';

// ---------- language ----------
// Darija is the source text; window.HNA_I18N holds the Arabic (ar) and English (en) versions keyed by the Darija string.
const LANGS = [['dar', 'الدارجة'], ['ar', 'العربية'], ['en', 'English']];
let LANG = 'dar';
try { LANG = localStorage.getItem('hna.lang') || 'dar'; } catch (e) { /* default */ }
const I18N = window.HNA_I18N || {};
const T = (s, ...a) => { let r = LANG !== 'dar' && I18N[LANG] ? I18N[LANG][s] : null; if (r == null) r = s; return a.length ? r.replace(/\{(\d)\}/g, (_, i) => a[i]) : r; };
const LOC = () => LANG === 'en' ? 'en-GB' : 'ar-MA';
function applyLang() { document.documentElement.lang = LANG === 'en' ? 'en' : 'ar'; document.documentElement.dir = LANG === 'en' ? 'ltr' : 'rtl'; }
function withLang(l, fn) { const p = LANG; LANG = l || 'dar'; try { return fn(); } finally { LANG = p; } }
applyLang();

// ---------- utils ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2));
const pad = n => String(n).padStart(2, '0');
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayStart = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const todayISO = () => isoDay(new Date());
const daysUntil = s => Math.round((dayStart(s) - today()) / 864e5);
const hm = () => new Date().toTimeString().slice(0, 5);
const fmtDate = (s, year) => s ? dayStart(s).toLocaleDateString(LOC(), year ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' }) : '—';
const relDay = n => n === 0 ? T("اليوم") : n === 1 ? T("غدا") : n < 0 ? T("فات ب {0} يام", -n) : T("بقا {0} يام", n);
function nextYearly(s) { if (!s) return null; const d = dayStart(s), t = today(); let n = new Date(t.getFullYear(), d.getMonth(), d.getDate()); if (n < t) n.setFullYear(n.getFullYear() + 1); return Math.round((n - t) / 864e5); }
const isYr = s => /^\d{4}$/.test(s || '');
const fullDate = s => s && !isYr(s) ? s : '';
function since(s) {
  if (isYr(s)) return { y: today().getFullYear() - +s, m: 0, d: 0, total: 0, yo: 1 };
  const a = dayStart(s), t = today();
  let y = t.getFullYear() - a.getFullYear(), m = t.getMonth() - a.getMonth(), d = t.getDate() - a.getDate();
  if (d < 0) { m--; d += new Date(t.getFullYear(), t.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  return { y, m, d, total: Math.round((t - a) / 864e5) };
}
// next date (YYYY-MM-DD) a reminder happens, on or after today
function nextOcc(r) {
  if (!r.date) return null;
  const d = dayStart(r.date), t = today();
  if (r.rep === 'once' || d >= t) return r.date;
  const x = new Date(d);
  if (r.rep === 'day') return todayISO();
  if (r.rep === 'week') { while (x < t) x.setDate(x.getDate() + 7); return isoDay(x); }
  if (r.rep === 'month') { while (x < t) x.setMonth(x.getMonth() + 1); return isoDay(x); }
  if (r.rep === 'year') { while (x < t) x.setFullYear(x.getFullYear() + 1); return isoDay(x); }
  return r.date;
}
const REP = { once: 'مرة وحدة', day: 'كل نهار', week: 'كل سيمانة', month: 'كل شهر', year: 'كل عام' };

// ---------- content ----------
const MIC = { 'فرحان': '😊', 'مزيان': '😌', 'متحمس': '🤩', 'عيان': '😩', 'حزين': '😢', 'مقلق': '😠', 'مشتاق ليك': '🥰', 'مريض شوية': '🤒',
  'مشغول فالخدمة': '💼', 'فالطريق للدار': '🚗', 'كنفكر فيك': '💭', 'ناعس': '😴', 'كناكل': '🍽', 'فالدار': '🏠' };
const MOODS = ['فرحان', 'مزيان', 'متحمس', 'عيان', 'حزين', 'مقلق', 'مشتاق ليك', 'مريض شوية'];
const NOW = ['مشغول فالخدمة', 'فالطريق للدار', 'كنفكر فيك', 'ناعس', 'كناكل', 'فالدار', 'مشتاق ليك', 'مقلق'];
const mi = m => m ? (MIC[m] || '💬') + ' ' + T(m) : '—';
const SIGNALS = ['❤ كنفكر فيك', '🫂 محتاجك', '🏠 أجي عندي', '📞 عيط ليا', '😘 بوسة', '🥺 توحشتك', '🍽 العشا واجد', '🚗 راني جاي', '🤲 دعي معايا', '😴 تصبح على خير', '☕ نشربو قهوة؟', '😤 أنا مقلق، طمني'];
const NOTES = ['صباح الخير يا أحلى حاجة فحياتي ☀️', 'الله يحفظك ليا ويخليك ليا', 'توحشتك بزاف، رجع بكري', 'انت السبب ديال الضحكة ديالي اليوم', 'الله يعطيك الصحة فالخدمة، كنفكر فيك',
  'شكرا على كل حاجة كديرها ليا', 'كنبغيك اليوم كثر من البارح', 'ما تنساش تاكل مزيان 😄', 'نتلاقاو فالعشية؟ عندي ليك مفاجأة', 'تصبح على خير، الله يجمعنا فالجنة 🤲'];
const QUESTIONS = ['فين بغيتي نمشيو فالعطلة الجاية؟', 'شنو أكثر حاجة كتفرحك فيا؟', 'شنو الماكلة اللي بغيتيني نطيبها ليك؟', 'شنو الحلم اللي بغيتي نحققوه بجوج؟',
  'شنو أحسن ذكرى عندك معايا؟', 'شنو الحاجة اللي بغيتيني نديرها كثر؟', 'إلا ربحنا مليون، شنو أول حاجة نديرو؟', 'شنو الأغنية اللي كتفكرك فيا؟',
  'شنو العادة ديالي اللي كتضحكك؟', 'كيفاش بغيتي يكون نهار الجمعة المثالي ديالنا؟', 'شنو الحاجة اللي تعلمتيها مني؟', 'فين كتشوفنا من هنا 5 سنين؟',
  'شنو أكثر حاجة كتريحك ملي تكون عيان؟', 'شنو الهدية اللي عمرك نسيتيها؟', 'شنو الحاجة الصغيرة اللي كدير ليك نهارك مزيان؟', 'شنو البلاصة اللي بغيتي نرجعو ليها؟',
  'شنو الحاجة اللي بغيتي نتعلموها بجوج؟', 'شكون فينا كيطيب أحسن؟ علاش؟', 'شنو أول حاجة عجباتك فيا؟', 'شنو الحاجة اللي كتخليك تحس بلي كنبغيك؟'];
const IDEAS = ['نطيبو عشا جديد بجوج', 'تمشية فالكورنيش مع الغروب', 'ليلة فيلم فالدار مع البوبكورن', 'نزورو مدينة قريبة نهار واحد', 'ناكلو فبلاصة عمرنا ما جربناها',
  'نكتبو رسالة لبعضياتنا ونقراوها', 'بيكنيك فالغابة', 'نلعبو لعبة ديال الأسئلة', 'نشوفو التصاور القدام ديالنا', 'نخرجو نفطرو برا الصباح بكري', 'نديرو رياضة بجوج', 'نزورو العائلة بجوج ونجيبو حلوى'];
const QUIZ = [
  { id: 'food', q: 'شنو الماكلة المفضلة؟', a: ['الطاجين', 'البسطيلة', 'الكسكس', 'الحريرة'] },
  { id: 'color', q: 'شنو اللون المفضل؟', a: ['الحمر', 'الزرق', 'الكحل', 'الأخضر'] },
  { id: 'surah', q: 'السورة اللي كيحب يسمع أكثر؟', a: ['يوسف', 'الكهف', 'الرحمن', 'الملك'] },
  { id: 'trip', q: 'فين بغا يسافر أكثر؟', a: ['تركيا', 'مرزوكة', 'مكة', 'أوروبا'] },
  { id: 'angry', q: 'شنو كيدير ملي يكون مقلق؟', a: ['كيسكت', 'كيخرج يتمشى', 'كياكل', 'كينعس'] },
  { id: 'prophet', q: 'قصة النبي اللي كتأثر فيه أكثر؟', a: ['يوسف عليه السلام', 'موسى عليه السلام', 'إبراهيم عليه السلام', 'يونس عليه السلام'] },
  { id: 'morning', q: 'الصباح كيبدا ب...', a: ['قهوة', 'أتاي', 'التيليفون', 'الرياضة'] },
  { id: 'gift', q: 'شنو الهدية اللي كتفرحو أكثر؟', a: ['حاجة مكتوبة باليد', 'حاجة غالية', 'خرجة', 'مفاجأة صغيرة'] },
  { id: 'sahabi', q: 'الصحابي ولا الصحابية اللي كيعجبوه أكثر؟', a: ['أبو بكر الصديق', 'عمر بن الخطاب', 'خديجة رضي الله عنها', 'علي بن أبي طالب'] },
  { id: 'season', q: 'الفصل المفضل؟', a: ['الصيف', 'الشتا', 'الربيع', 'الخريف'] },
  { id: 'night', q: 'السهرة المثالية؟', a: ['فيلم فالدار', 'عشا برا', 'العائلة', 'النعاس بكري'] },
  { id: 'dhikr', q: 'الذكر اللي كيرتاح بيه أكثر؟', a: ['الاستغفار', 'الصلاة على النبي ﷺ', 'سبحان الله وبحمده', 'لا حول ولا قوة إلا بالله'] },
  { id: 'sweet', q: 'الحلوى المفضلة؟', a: ['الشباكية', 'كعب غزال', 'الشوكولا', 'الآيس كريم'] },
  { id: 'fear', q: 'شنو أكثر حاجة كيخاف منها؟', a: ['الظلام', 'الحشرات', 'الطيارة', 'الوحدة'] },
  { id: 'salah', q: 'الصلاة اللي كيحس فيها براحة أكثر؟', a: ['الفجر', 'المغرب', 'العشاء', 'قيام الليل'] },
  { id: 'drink', q: 'المشروب المفضل؟', a: ['أتاي بالنعناع', 'عصير الليمون', 'قهوة نص نص', 'الما'] },
  { id: 'weekend', q: 'الويكاند المثالي؟', a: ['النعاس حتى للظهر', 'خرجة للبحر', 'زيارة العائلة', 'الدار والفيلم'] },
  { id: 'qari', q: 'القارئ المفضل؟', a: ['مشاري العفاسي', 'عبد الباسط عبد الصمد', 'ماهر المعيقلي', 'عبد الرحمن السديس'] },
  { id: 'love', q: 'كيفاش كيبين الحب أكثر؟', a: ['بالكلام', 'بالهدايا', 'بالوقت مع بعض', 'بالعناق'] },
  { id: 'dream', q: 'شنو الحلم الكبير ديالو؟', a: ['دار كبيرة', 'السفر فالعالم', 'مشروع خاص', 'الحج'] },
  { id: 'closer', q: 'شنو أكثر حاجة كتقربو من الله؟', a: ['الصلاة', 'قراءة القرآن', 'الصدقة', 'الدعاء'] },
  { id: 'annoy', q: 'شنو أكثر حاجة كتقلقو؟', a: ['التأخير', 'الكذب', 'الحس', 'الجوع'] },
  { id: 'animal', q: 'الحيوان المفضل؟', a: ['القط', 'الكلب', 'الطير', 'الحصان'] },
  { id: 'deengoal', q: 'شنو بغا يحقق فالدين هاد العام؟', a: ['يحفظ سورة جديدة', 'يصلي كلشي فالوقت', 'يختم القرآن', 'يمشي للعمرة'] },
  { id: 'movie', q: 'نوع الأفلام المفضل؟', a: ['الكوميديا', 'الأكشن', 'الرومانسي', 'الرعب'] },
  { id: 'place', q: 'المدينة المفضلة فالمغرب؟', a: ['شفشاون', 'مراكش', 'أكادير', 'طنجة'] },
  { id: 'eid', q: 'الوقت اللي كيفرح بيه أكثر فالعام؟', a: ['عيد الفطر', 'عيد الأضحى', 'رمضان', 'ليلة القدر'] },
  { id: 'cook', q: 'شنو كيطيب أحسن؟', a: ['الطاجين', 'الباسطا', 'البيض', 'والو 😅'] },
  { id: 'memory', q: 'أحسن ذكرى معايا؟', a: ['أول لقاء', 'العرس', 'شي سفرة', 'نهار عادي زوين'] },
  { id: 'dua', q: 'شنو أكثر حاجة كيدعي بيها؟', a: ['الصحة', 'الذرية الصالحة', 'الرزق', 'الجنة'] }];
// options shown for a question: the answerer's own list (their own answer may be custom), else the default list
const optsOf = (q, ab) => (ab && ab.data.opts) || q.a;
const PEACE = ['سمح ليا 🙏', 'بغيت نهضرو بالهدوء', 'عيط ليا', 'أجي نتعانقو 🫂', 'نخرجو نتمشاو', 'كنت غالط', 'ما بغيتش ننعسو زعفانين', 'نسمحو لبعضياتنا', 'نشربو قهوة ونهضرو ☕', 'عندي ليك مفاجأة صغيرة'];
const LISTS = ['الحوايج', 'بلايص بغينا نمشيو ليهم', 'أفلام نشوفوهم'];
const ADHKAR = [['sabah', 'أذكار الصباح', '07:00'], ['masa', 'أذكار المساء', '18:00'], ['kahf', 'سورة الكهف نهار الجمعة', '10:00']];

// ---------- config / mode ----------
const CFG = window.HNA_CONFIG || {};
const CLOUD = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase);
const sb = CLOUD ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } }) : null;

// ---------- local store ----------
const KEY = CLOUD ? 'hna.v1' : 'hna.demo.v1';
const blank = () => ({ items: {}, members: [], meta: { lastPull: null, dirty: {}, owner: null, couple: null, code: null, seen: 0, pin: null } });
let DB = blank();
try { const raw = localStorage.getItem(KEY); if (raw) DB = Object.assign(blank(), JSON.parse(raw)); } catch (e) { /* empty start */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { toast(T("ما قدرتش نحفظ فالتيليفون")); } }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// ---------- UI state ----------
const S = { pick: null, tab: 'home', usSec: '', giftTab: 'wish', idea: null, user: null, sync: 'ok', gate: CLOUD, err: '', demoMe: 'A' };
const ME = () => CLOUD ? (S.user && S.user.id) : S.demoMe;
const PARTNER = () => { const m = DB.members.find(x => x.user_id !== ME()); return m ? m.user_id : null; };
const member = id => DB.members.find(x => x.user_id === id) || { name: T("الشريك"), gender: 'f' };
const nm = id => member(id).name;
const fem = id => member(id).gender === 'f';
const g = (id, m, f) => fem(id) ? f : m;              // grammar by gender
const dear = id => g(id, T("حبيبي"), T("حبيبتي"));

// ---------- items ----------
const visible = i => !i.deleted && (!i.private || i.owner === ME());
const all = kind => Object.values(DB.items).filter(i => i.kind === kind && visible(i));
const get = id => { const i = DB.items[id]; return i && visible(i) ? i : null; };
function put(kind, data, opt = {}) {
  const id = opt.id || kind + ':' + uuid();
  const cur = DB.items[id];
  const it = cur ? Object.assign(cur, { data: Object.assign({}, cur.data, data), deleted: false })
    : { id, kind, owner: ME(), private: !!opt.private, data, deleted: false };
  it.updated_at = Date.now();
  DB.items[id] = it; DB.meta.dirty[id] = 1; save(); scheduleSync();
  return it;
}
function del(id) { const it = DB.items[id]; if (!it) return; it.deleted = true; it.updated_at = Date.now(); DB.meta.dirty[id] = 1; save(); scheduleSync(); }
const settings = () => (get('settings') || { data: {} }).data;
const profile = id => (get('profile:' + id) || { data: {} }).data;
const setProfile = patch => put('profile', patch, { id: 'profile:' + ME() });

// events = notifications for the partner (signals, mood changes, notes, new debts...)
function notifyPartner(text) {
  const to = PARTNER(); if (!to) return;
  if (typeof text === 'function') text = withLang(profile(to).lang, text);
  put('event', { to, text, at: Date.now() });
  if (sb && S.user) sb.functions.invoke('notify', { body: { text } }).catch(() => {});
}
const inbox = () => all('event').filter(e => e.data.to === ME()).sort((a, b) => b.data.at - a.data.at);

// ---------- demo data ----------
function seedDemo() {
  DB = blank();
  DB.members = [{ user_id: 'A', name: 'معاد', gender: 'm' }, { user_id: 'B', name: 'إيمان', gender: 'f' }];
  const add = (who, kind, data, opt = {}) => { const id = opt.id || kind + ':' + uuid(); DB.items[id] = { id, kind, owner: who, private: !!opt.private, data, deleted: false, updated_at: Date.now() }; };
  const t = n => { const d = today(); d.setDate(d.getDate() + n); return isoDay(d); };
  add('A', 'settings', { start: '2020', khetba: '2023-06-15', wedding: '2024-08-02', fmt: 'ym' }, { id: 'settings' });
  add('A', 'profile', { bday: '1997-09-21', mood: 'فرحان', now: 'مشغول فالخدمة', nowAt: '14:20', note: 'ما تنساش تشربي الما 😄', adhkar: { sabah: true, masa: true } }, { id: 'profile:A' });
  add('B', 'profile', { bday: '1999-02-14', mood: 'مريض شوية', now: 'مشتاق ليك', nowAt: '15:05', note: 'صباح الخير، الله يعطيك الصحة فالخدمة اليوم ❤', adhkar: { sabah: true } }, { id: 'profile:B' });
  add('A', 'reminder', { t: 'عيد ميلاد ماما ديالها', date: t(5), time: '10:00', rep: 'year' });
  add('B', 'reminder', { t: 'نشريو الخضرة والحليب', date: t(0), time: '18:00', rep: 'once' });
  add('A', 'reminder', { t: 'موعد الطبيب', date: t(2), time: '09:30', rep: 'once' });
  add('A', 'reminder', { t: 'نخلصو الكرا', date: t(-20), time: '09:00', rep: 'month' });
  add('B', 'wish', { t: 'ساك جلد بني', price: 650 });
  add('B', 'wish', { t: 'عطر خفيف', price: 420 });
  add('A', 'wish', { t: 'ساعة رياضية', price: 900 });
  add('A', 'secret', { t: 'عشا فمطعم فوق البحر', price: 500 }, { private: true });
  add('B', 'secret', { t: 'تيشورت ديال الفريق ديالو', price: 250 }, { private: true });
  add('A', 'mem', { t: 'أول لقاء', date: '2023-06-15', n: 'قهوة فالكورنيش، وبقينا كنهضرو 3 ساعات.' });
  add('B', 'mem', { t: 'العرس', date: '2024-08-02', n: 'أحسن نهار فحياتنا.' });
  add('A', 'mem', { t: 'سفرة شفشاون', date: '2025-04-10', n: 'الزرقة، الشتا، والطاجين ديال الدرب.' });
  [['الحوايج', 'حليب'], ['الحوايج', 'بيض'], ['بلايص بغينا نمشيو ليهم', 'مرزوكة'], ['بلايص بغينا نمشيو ليهم', 'إفران فالثلج'], ['أفلام نشوفوهم', 'وثائقي على الفضاء']]
    .forEach(([list, x]) => add('A', 'li', { list, t: x, d: false }));
  add('A', 'debt', { from: 'A', amt: 300, n: 'سلفتها للصيدلية', date: t(-9), paid: false });
  add('B', 'debt', { from: 'B', amt: 150, n: 'خلصات عليا البنزين', date: t(-5), paid: false });
  add('A', 'goal', { t: 'فلوس السفر للصيف', have: 3400, need: 8000 });
  add('B', 'qa', { day: todayISO(), a: 'البحر، حيت كنرتاح فيه' }, { id: `qa:${todayISO()}:B` });
  add('B', 'about', { qid: 'food', a: 1 }, { id: 'about:food:B' });
  add('A', 'about', { qid: 'food', a: 2 }, { id: 'about:food:A' });
  add('B', 'about', { qid: 'color', a: 0 }, { id: 'about:color:B' });
  save();
}
if (!CLOUD && !DB.members.length) seedDemo();

// ---------- toast & sheets ----------
function toast(t, ms = 2200) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), ms); }
let sheetOpen = false;
function sheet(html, onSave, btn = T("زيد")) {
  const L = $('layer'); sheetOpen = true;
  L.innerHTML = `<div class="sheet-bg"><form class="sheet">${html}<div class="row">${onSave ? `<button class="btn" type="submit" style="flex:1">${btn}</button>` : ''}<button class="btn ghost" type="button" data-close>${onSave ? T("لغي") : T("سد")}</button></div></form></div>`;
  const bg = L.firstChild;
  bg.addEventListener('click', e => { if (e.target === bg || e.target.hasAttribute('data-close')) close(); });
  bg.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault(); if (!onSave) return;
    const f = Object.fromEntries(new FormData(e.target));
    if (await onSave(f, e.target) !== false) { close(); render(); }
  });
  history.pushState({ sheet: 1 }, '');
  const first = bg.querySelector('input:not([type=checkbox]):not([type=file]),textarea'); if (first && matchMedia('(hover:hover)').matches) first.focus();
  return bg;
}
function close() { if (!sheetOpen) return; sheetOpen = false; $('layer').innerHTML = ''; if (history.state && history.state.sheet) history.back(); }
addEventListener('popstate', () => { if (sheetOpen) { sheetOpen = false; $('layer').innerHTML = ''; } });

// ---------- icons ----------
const ICONS = {
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
  love: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  rem: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
  mem: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  play: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  us: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'
};
const GLOGO = '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const IMG = window.HNA_IMG || { him: 'img/him.webp', her: 'img/her.webp', himFace: 'img/him-face.webp', herFace: 'img/her-face.webp', us: 'img/us.webp' };
const face = id => fem(id) ? IMG.herFace : IMG.himFace;
const body = id => fem(id) ? IMG.her : IMG.him;
const plT = (n, one, few) => (LANG === 'en' ? n !== 1 : n > 1 && n < 11) ? T(few, n) : T(one, n);
const ONE = { y: ['عام', 'سنة', '1 year'], m: ['شهر', 'شهر', '1 month'], d: ['نهار', 'يوم', '1 day'] }, one = k => ONE[k][LANG === 'ar' ? 1 : LANG === 'en' ? 2 : 0];
const yrsT = n => n === 1 ? one('y') : n === 2 ? T("عامين") : plT(n, "{0} عام", "{0} سنين"), mosT = n => n === 1 ? one('m') : n === 2 ? T("شهرين") : plT(n, "{0} شهر", "{0} شهور"), dysT = n => n === 1 ? one('d') : n === 2 ? T("يومين") : plT(n, "{0} يوم", "{0} يام");
// how long since a date, as years / months / days depending on the chosen format
function durText(date, fmt) {
  const s = since(date), f = s.yo ? 'y' : (fmt || 'ym'), p = [];
  if (s.y) p.push(yrsT(s.y));
  if (s.m && (f !== 'y' || !s.y)) p.push(mosT(s.m));
  if (s.d && (f === 'ymd' || (!s.y && !s.m))) p.push(dysT(s.d));
  if (!p.length) return s.yo ? T("هاد العام") : T("اليوم");
  return p.join(LANG === 'en' ? ', ' : ' و');
}
const counters = st => [[T("من التعارف"), st.start, '🤝'], [T("من الخطبة"), st.khetba, '💍'], [T("من الزواج"), st.wedding, '❤️']].filter(c => c[1]);
function togetherText(st) {
  const cs = counters(st);
  if (!cs.length) return T("زيد التاريخ ديالكم");
  const c = cs[cs.length - 1];
  return durText(c[1], st.fmt === 'y' ? 'y' : 'ym');
}
const togetherIcon = st => { const cs = counters(st); return cs.length ? cs[cs.length - 1][2] : '❤️'; };
// centered pop-up card with a big emoji pattern behind it
const EMO_RE = /\p{Extended_Pictographic}/u;
const emoOf = t => { const m = String(t || '').match(EMO_RE); return m ? m[0] : '💌'; };
const POP_TONE = [[/[😴🌙]/u, 'night'], [/[😤😢🥺😔💔]/u, 'soft'], [/[🍽☕🚗🏠📞]/u, 'warm'], [/[🤲🕌📖]/u, 'calm']];
function popup(html, { emo = '💌', tone, onClose } = {}) {
  const L = $('layer'); sheetOpen = true;
  const t = tone || (POP_TONE.find(([r]) => r.test(emo)) || [0, 'love'])[1];
  const bgE = Array.from({ length: 14 }, (_, i) => `<span style="top:${(i * 37) % 100}%;left:${(i * 53 + 7) % 100}%;font-size:${22 + (i * 13) % 30}px;transform:rotate(${(i * 47) % 60 - 30}deg)">${emo}</span>`).join('');
  L.innerHTML = `<div class="pop-bg"><div class="pop pop-${t}" role="dialog"><div class="pop-emo" aria-hidden="true">${bgE}</div><div class="pop-in">${html}</div></div></div>`;
  const bg = L.firstChild;
  const shut = () => { if (!sheetOpen) return; close(); if (onClose) onClose(); };
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) shut(); });
  history.pushState({ sheet: 1 }, '');
  return bg;
}
function msgPopup(ev, more = 0) {
  const from = PARTNER(), emo = emoOf(ev.data.text), pre = (nm(from) || '') + ': ';
  const txt = ev.data.text.startsWith(pre) ? ev.data.text.slice(pre.length) : ev.data.text;
  const bg = popup(`<div class="pop-big">${emo}</div><div class="pop-from">${esc(nm(from) || '')}</div><p class="pop-txt">${esc(txt)}</p>
    <div class="muted pop-when">${new Date(ev.data.at).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' })}${more ? ' · ' + T("{0} رسائل أخرى فالجرس", more) : ''}</div>
    <div class="pop-reply">${['❤', '🫂', '😘', '🥰'].map(r => `<button type="button" data-rep="${r}">${r}</button>`).join('')}</div>
    <button type="button" class="btn ghost full" data-close>${T("سد")}</button>`, { emo });
  bg.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => { const r = b.dataset.rep; notifyPartner(() => `${r} ${T(g(ME(), "{0} رد عليك", "{0} ردات عليك"), nm(ME()))}`); close(); toast(T("تصيفط ✓")); });
  DB.meta.popSeen = Math.max(DB.meta.popSeen || 0, ev.data.at); save();
}
// show the newest message I haven't seen as a pop-up (on open / when it arrives)
function popNewest() {
  if (sheetOpen || (CLOUD && S.gate) || document.querySelector('.lock')) return;
  const fresh = inbox().filter(e => !e.deleted && e.data.at > (DB.meta.popSeen || 0));
  if (!fresh.length) return;
  if (!DB.meta.popSeen) { DB.meta.popSeen = fresh[0].data.at; save(); return; }   // first run: don't replay old messages
  msgPopup(fresh[0], fresh.length - 1);
}
// "sent!" card shown after sending something to the partner
function sent(title, sub) {
  const o = PARTNER(), L = document.createElement('div');
  L.className = 'sent-bg';
  L.innerHTML = `<div class="card glow sent"><div class="bub"><img src="${IMG.us}" alt=""></div><h2>${esc(title)}</h2>
    <div class="made">❤ ${esc(sub || (o ? T("فرحتي النهار ديال {0}", dear(o)) : ''))}</div><button class="btn full" type="button">${T("مزيان!")}</button></div>`;
  document.body.appendChild(L);
  const done = () => L.remove();
  L.querySelector('button').onclick = done; L.onclick = e => { if (e.target === L) done(); };
  setTimeout(done, 3500);
}
const TABS = [['home', 'الرئيسية'], ['love', 'حبنا'], ['rem', 'نديرو'], ['us', 'المزيد']];

// ---------- screens ----------
function home() {
  const v = ME(), o = PARTNER(), st = settings(), pv = profile(v), po = o ? profile(o) : {};
  const parts = [];
  const hr = new Date().getHours(), hi = hr < 12 ? T("صباح الخير") : hr < 18 ? T("نهارك مبروك") : T("مساء الخير");
  parts.push(`<div><div class="muted">${hi}</div><h1 style="font-size:26px">${esc(nm(v))}${o ? ' ' + T("و") + (LANG === 'en' ? ' ' : '') + esc(nm(o)) : ''}</h1></div>`);
  // hero: the partner's note + mood (the thing you open the app for)
  if (o) parts.push(`<div class="card glow lovehero"><img class="cat" src="${body(o)}" alt="">
      <span class="tag">${T("💌 كلمة من {0}", dear(o))}</span>
      <p class="lovenote">${po.note ? esc(po.note) : T("مازال ما كتب والو اليوم")}</p>
      <div class="moodrow"><div><span class="e">${MIC[po.mood] || '💬'}</span><span>${T("النهار")}<b>${esc(po.mood ? T(po.mood) : '—')}</b></span></div>
        <div><span class="e">${MIC[po.now] || '💬'}</span><span><i class="num" style="font-style:normal">${T("دابا ·")} ${esc(po.nowAt || '')}</i><b>${esc(po.now ? T(po.now) : '—')}</b></span></div></div></div>`);
  if (o) {
    const aboutN = QUIZ.filter(q => !get(`about:${q.id}:${v}`) && !get(`skip:${q.id}:${v}`)).length ? 1 : 0;
    const guessN = QUIZ.filter(q => get(`about:${q.id}:${o}`) && !get(`guess:${q.id}:${v}`)).length + cqFor(v).length;
    parts.push(`<button class="card playbtn" data-goplay="1"><span class="pi">🎯</span><span class="pt"><b>${T("نلعبو")}</b><span class="muted">${guessN ? T(g(o, "{0} جاوب على {1} أسئلة، خمن!", "{0} جاوبات على {1} أسئلة، خمن!"), esc(nm(o)), guessN) : aboutN ? T("عندك سؤال جديد على راسك") : T("سول {0} شي سؤال", esc(nm(o)))}</span></span>${guessN + aboutN ? `<span class="pn num">${guessN + aboutN}</span>` : ''}<span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`);
  }
  if (ramOn()) { const y = ramKey(), dn = Array.from({ length: 30 }, (_, i) => get(`juz:${y}:${i + 1}`)).filter(Boolean).length, rd = ramDay();
    parts.splice(Math.min(parts.length, 2), 0, `<button class="card playbtn" data-go2="us:ramadan"><span class="pi">🌙</span><span class="pt"><b>${T("رمضان مبارك")}${rd ? ' · ' + T("النهار {0}", rd) : ''}</b><span class="lbar"><i style="width:${dn / 30 * 100}%"></i></span><span class="muted" style="font-size:12.5px">${T("الختمة {0}/30", dn)}</span></span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`); }
  if (o) { const sk = daysToWd(wdOf(st, 'sessDay', 0)), ow = wdOf(st, 'outDay', 5), nT = all('topic').filter(x => x.data.sess >= sessDate() && !x.data.d).length;
    if (sk <= 1) parts.splice(Math.min(parts.length, 2), 0, `<button class="card playbtn rep-in" data-go2="us:sunday"><span class="pi">📊</span><span class="pt"><b>${T("التقرير ديال السيمانة واجد")}</b><span class="muted">${T("قراوه قبل {0}", esc(sessName()))}</span></span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`);
    parts.push(`<button class="card playbtn" data-go2="us:sunday"><span class="pi">🗣️</span><span class="pt"><b>${esc(sessName())} · ${relDay(sk)}</b><span class="muted">${T("{0} مواضيع مقيدين", nT)}${ow >= 0 ? ` · 🚶 ${T("الخرجة")} ${relDay(daysToWd(ow))}` : ''}</span></span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`); }
  if (o) {
    const fresh = jarFor(v).filter(x => !x.data.drawn);
    if (fresh.length) parts.splice(1, 0, `<button class="card thx-in" data-act="draw"><span class="thx-env">💌</span><span class="pt"><b>${T(g(o, "{0} بغا يقولك شي حاجة", "{0} بغات تقولك شي حاجة"), esc(nm(o)))}</b><span class="muted">${T("ضغط باش تحلها")}</span></span>${fresh.length > 1 ? `<span class="pn num">${fresh.length}</span>` : ''}</button>`);
    const did = partnerDidToday();
    if (!thankedToday()) parts.splice(fresh.length ? 3 : 2, 0, `<button class="card thx-nudge" data-act="addthank"><span class="pi">🙏</span><span class="pt"><b>${did.length ? T(g(o, "{0} دار اليوم: {1}", "{0} دارت اليوم: {1}"), esc(nm(o)), esc(T(did[0]))) : T(g(o, "ما شكرتيهش اليوم", "ما شكرتيهاش اليوم"))}</b><span class="muted">${did.length ? T(g(o, "شكرو دابا ❤", "شكرها دابا ❤")) : T(g(o, "قول ليه شي كلمة زوينة", "قول ليها شي كلمة زوينة"))}</span></span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`);
  }
  if (o) { const owe = rewardsOwed(), pm = points(v), gl = goalOf();
    parts.splice(Math.min(parts.length, 3), 0, `<button class="card playbtn" data-tab="love"><span class="pi">${owe.length ? '🎁' : '💞'}</span><span class="pt"><b>${owe.length ? T("عليك تعطي ل{0}: {1}", esc(nm(o)), esc(T(owe[0].data.choice))) : T("حبنا")}</b>${owe.length ? '' : `<span class="lbar"><i style="width:${Math.min(100, pm / gl * 100)}%"></i></span><span class="muted" style="font-size:12.5px">${!touchDoneToday() ? T("عندك لمسة اليوم ل{0}", esc(nm(o))) + ' · ' : ''}${pm}/${gl}</span>`}</span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`); }
  const mt = o ? myTasks() : [];
  { const pp = pets().map(p => [p, petPending(p)]).filter(x => x[1].length), bdp = pets().find(p => petBdayIn(p) === 0);
    if (bdp) parts.push(`<button class="card playbtn" data-go2="us:pets"><span class="pi">🎂</span><span class="pt"><b>${T("اليوم عيد ميلاد {0}!", esc(bdp.data.name))}</b><span class="muted">${T("عمرو {0}", petAge(bdp))}</span></span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`);
    if (pp.length) parts.push(`<button class="card playbtn" data-go2="us:pets"><span class="pi">🐾</span><span class="pt"><b>${T("الحيوانات محتاجين")}</b><span class="muted">${pp.map(([p, t]) => esc(p.data.name) + ' ' + t.map(x => x[1]).join('')).join(' · ')}</span></span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`); }
  if (mt.length) parts.push(`<button class="card playbtn" data-go2="rem:tasks"><span class="pi">✅</span><span class="pt"><b>${T("عندك {0} مهام", mt.length)}</b><span class="muted">${esc(mt.slice(0, 2).map(x => x.data.t).join('، '))}</span></span><span class="pn num">${mt.length}</span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`);
  const wm = weekMemory();
  if (wm) parts.push(`<button class="card playbtn" data-memo="${wm.id}"><span class="pi">📸</span><span class="pt"><b>${T("ذكرى هاد السيمانة")}</b><span class="muted">${esc(wm.data.t)}${wm.data.date ? ' · ' + T("قبل {0}", durText(wm.data.date, 'ym')) : ''}</span></span><span class="pa">${LANG === 'en' ? '›' : '‹'}</span></button>`);
  if (!counters(st).length) parts.push(`<div class="card glow row between"><span>${T("زيد التاريخ اللي تلاقيتو فيه باش يبان شحال وانتوما مع بعض")}</span><button class="btn" data-act="dates">${T("زيد")}</button></div>`);
  const occ = [];
  if (st.wedding) occ.push([T("ذكرى الزواج"), nextYearly(st.wedding), fmtDate(st.wedding)]);
  else if (st.khetba) occ.push([T("ذكرى الخطبة"), nextYearly(st.khetba), fmtDate(st.khetba)]);
  if (o && po.bday) occ.push([T("عيد ميلاد {0}", nm(o)), nextYearly(po.bday), fmtDate(po.bday)]);
  else if (pv.bday) occ.push([T("عيد ميلادك"), nextYearly(pv.bday), fmtDate(pv.bday)]);
  if (occ.length) parts.push(`<div class="grid2">${occ.slice(0, 2).map(([t, n, d]) => `<div class="card occ"><span class="muted">${esc(t)}</span><span class="d num">${n}</span><span class="muted">${T("يوم باقي")} · ${d}</span></div>`).join('')}</div>`);
  if (o) {
    const pc = peaceCard(); if (pc.includes('incoming')) parts.splice(1, 0, pc);   // a pending request goes to the top
    ciFor(v).slice(0, 2).reverse().forEach(x => parts.splice(1, 0, ciCard(x)));
  } else parts.push(pairWaiting());
  parts.push(`<div class="card mine"><div class="row between"><h2>${T("أنا اليوم")}</h2><button class="btn ghost" data-act="mymood" style="padding:6px 14px;font-size:13px">${T("بدل")}</button></div>
    <div class="moodrow me"><div><span class="e">${MIC[pv.mood] || '💬'}</span><span>${T("النهار")}<b>${esc(pv.mood ? T(pv.mood) : T("اختار"))}</b></span></div>
      <div><span class="e">${MIC[pv.now] || '💬'}</span><span>${T("دابا")}<b>${esc(pv.now ? T(pv.now) : T("اختار"))}</b></span></div></div>
    ${o ? `<button class="btn full" style="margin-top:12px" data-act="note">${T("✎ كتب كلمة ل{0}", dear(o))}</button>` : ''}</div>`);
  const di = Math.floor(today() / 864e5) % QUESTIONS.length, q = QUESTIONS[di];
  const mineA = get(`qa:${todayISO()}:${v}`), theirA = o ? get(`qa:${todayISO()}:${o}`) : null;
  parts.push(`<div class="card glow q"><span class="tag">${T("❓ سؤال اليوم")}</span><h2 style="margin-top:12px;font-size:21px">${T(q)}</h2>
    <div class="ans"><div class="a"><b>${esc(nm(v))}</b><br>${mineA ? esc(mineA.data.a) : T("<button class=\"btn\" data-act=\"answer\" style=\"padding:7px 16px;margin-top:6px\">جاوب</button>")}</div>
    <div class="a ${mineA ? '' : 'blur'}"><b>${o ? esc(nm(o)) : T("الشريك")}</b><br>${theirA ? (mineA ? esc(theirA.data.a) : T("مخبي حتى تجاوب")) : T("مازال ما جاوب")}</div></div>
    ${!mineA && theirA ? T("<p class=\"muted\" style=\"margin:8px 0 0\">الجواب ديال الشريك كيبان غير ملي تجاوب نتا.</p>") : ''}</div>`);
  return parts.join('');
}
function peaceCard() {
  const v = ME(), o = PARTNER();
  const ps = all('peace').sort((a, b) => b.data.at - a.data.at);
  const inc = ps.find(p => p.data.to === v && p.data.status === 'pending');
  const out = ps.find(p => p.owner === v && Date.now() - p.data.at < 3 * 864e5);
  const chips = p => `<div class="pchips">${(p.data.reasons || []).map(r => `<span>${esc(r)}</span>`).join('')}</div>${p.data.text ? `<p style="margin:0">${esc(p.data.text)}</p>` : ''}`;
  if (inc) return `<div class="card glow peace incoming"><span class="big3">🕊️</span><h2>${T(g(o, "{0} باغي تتصالحو", "{0} باغية تتصالحو"), esc(nm(o)))}</h2>${chips(inc)}
    <div class="row" style="flex-wrap:wrap"><button class="btn" data-peace="${inc.id}|yes">${T("❤ سمحت ليك، نتصالحو")}</button><button class="btn ghost" data-peace="${inc.id}|later">${T("عطيني شوية الوقت")}</button></div></div>`;
  if (out) {
    const n = esc(nm(o));
    const st = { pending: T("تصيفط ل{0}، كنتسناو الجواب...", n), yes: '🎉 ' + T(g(o, "{0} قبل! تصالحتو ❤", "{0} قبلات! تصالحتو ❤"), n), later: T(g(o, "{0} محتاج شوية الوقت. صبر عليه", "{0} محتاجة شوية الوقت. صبر عليها"), n) + ' 🤍' }[out.data.status];
    return `<div class="card glow peace"><div class="row between"><span class="big3">🕊️</span><button class="del" data-act="peacenew">${T("طلب جديد")}</button></div><h3>${T("طلب الصلح ديالك")}</h3>${chips(out)}<p class="muted" style="margin:0">${st}</p></div>`;
  }
  return '';
}
function pairWaiting() {
  return `<div class="card"><h2>${T("مازال الشريك ما دخلش")}</h2><p class="muted" style="margin:6px 0 10px">${T("عطي هاد الكود لشريكك. ملي يدخل بحساب Google ديالو ويكتبو، غادي تولي كل حاجة مشتركة.")}</p>
   <div class="row between"><span class="pill num" style="font-size:18px;letter-spacing:2px">${esc(DB.meta.code || '...')}</span><button class="btn ghost" data-act="copycode">${T("نسخ الكود")}</button></div></div>`;
}
// ---------- weekly session (Sunday by default) + weekly outing (Friday) ----------
const WD = ['الحد', 'الاثنين', 'الثلاث', 'الربع', 'الخميس', 'الجمعة', 'السبت'];
const TOPIC_IDEAS = ['شنو عجبك هاد السيمانة؟', 'شي حاجة ضايقاتك؟', 'شنو نحسنو السيمانة الجاية؟', 'الخطة ديال السيمانة الجاية', 'المصاريف ديال السيمانة', 'شكرا على شي حاجة'];
const wdOf = (st, k, def) => st[k] === undefined || st[k] === '' ? def : +st[k];
const daysToWd = wd => (wd - today().getDay() + 7) % 7;
const sessDate = () => { const d = today(); d.setDate(d.getDate() + daysToWd(wdOf(settings(), 'sessDay', 0))); return isoDay(d); };
const sessName = () => T("جلسة {0}", T(WD[wdOf(settings(), 'sessDay', 0)]));
// ---------- Ramadan mode: shared khatma (30 juz), dua of the day; on automatically during Ramadan (dates approximate) or by hand ----------
const RAMADAN = [['2027-02-08', '2027-03-09'], ['2028-01-28', '2028-02-26'], ['2029-01-16', '2029-02-14']];
const ramNow = () => { const t = todayISO(); return RAMADAN.find(([a, b]) => t >= a && t <= b); };
const ramOn = () => settings().ramadan === 'on' || (settings().ramadan !== 'off' && !!ramNow());
const ramKey = () => (ramNow() || [String(today().getFullYear())])[0].slice(0, 4);
const ramDay = () => { const r = ramNow(); return r ? Math.round((today() - dayStart(r[0])) / 864e5) + 1 : null; };
const DUAS = ['اللهم إنك عفو تحب العفو فاعف عني', 'ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار', 'اللهم أعني على ذكرك وشكرك وحسن عبادتك', 'ذهب الظمأ وابتلت العروق وثبت الأجر إن شاء الله',
  'ربنا هب لنا من أزواجنا وذرياتنا قرة أعين واجعلنا للمتقين إماما', 'ربنا تقبل منا إنك أنت السميع العليم', 'يا مقلب القلوب ثبت قلبي على دينك'];
function ramadanScr() {
  const v = ME(), o = PARTNER(), y = ramKey(), juz = n => get(`juz:${y}:${n}`), done = Array.from({ length: 30 }, (_, i) => juz(i + 1)).filter(Boolean).length, rd = ramDay();
  const dua = DUAS[((rd || today().getDate()) - 1) % DUAS.length];
  return `<div class="card glow" style="text-align:center"><div style="font-size:40px">🌙</div><h2 style="margin:4px 0">${T("رمضان مبارك")}</h2>${rd ? `<div class="muted">${T("النهار {0} من رمضان", rd)}</div>` : ''}</div>
  <div class="card"><div class="row between"><h3>📖 ${T("الختمة ديالنا")}</h3><span class="pill gold num">${done}/30</span></div><div class="lbar big" style="margin:8px 0"><i style="width:${done / 30 * 100}%"></i></div>
    <div class="juz">${Array.from({ length: 30 }, (_, i) => { const j = juz(i + 1); return `<button class="${j ? 'on' + (fem(j.owner) ? ' h' : '') : ''}" data-juz="${i + 1}">${i + 1}${j ? `<small>${esc(nm(j.owner)).slice(0, 5)}</small>` : ''}</button>`; }).join('')}</div>
    <p class="muted" style="margin:8px 0 0;font-size:13px">${T("ضغط على الجزء اللي قريتي. كل واحد كيقرا جزء ونكملو الختمة بجوج.")}</p></div>
  <div class="card"><h3>🤲 ${T("دعاء النهار")}</h3><p style="font-size:18px;line-height:1.9;margin:8px 0">${esc(dua)}</p>
    ${o ? `<button class="btn ghost" data-sig="${esc('🤲 ' + dua)}">${T("صيفطو ل{0}", esc(nm(o)))}</button>` : ''}</div>
  <div class="card"><div class="setrow"><span>${T("وضع رمضان")}</span><select id="s-ram"><option value="" ${!settings().ramadan ? 'selected' : ''}>${T("أوتوماتيك")}</option><option value="on" ${settings().ramadan === 'on' ? 'selected' : ''}>${T("مشعول")}</option><option value="off" ${settings().ramadan === 'off' ? 'selected' : ''}>${T("مطفي")}</option></select></div></div>`;
}
// weekly report: the 7 days before the talk
function weekReport() {
  const v = ME(), o = PARTNER(), end = Date.now(), start = end - 7 * 864e5, inW = t => t > start && t <= end, at = x => x.data.at || x.updated_at || 0;
  const per = u => ({ thanks: all('thank').filter(x => x.owner === u && inW(at(x))).length, deeds: all('deed').filter(x => x.owner === u && inW(at(x))).length,
    tasks: all('tdone').filter(x => x.owner === u && inW(at(x))).length, habits: all('hdone').filter(x => x.owner === u && inW(at(x))).length,
    asked: all('task').filter(x => x.owner === u && inW(x.updated_at || 0)).length });
  const a = per(v), b = per(o);
  const tog = all('tog').filter(x => x.data.ok && inW(x.data.okAt || 0)), ci = all('ci').filter(x => inW(x.data.ansAt || 0)).length;
  const games = ['about', 'guess'].reduce((n, k) => n + all(k).filter(x => inW(at(x))).length, 0) + all('cq').filter(x => inW(x.data.ansAt || 0)).length;
  const mems = all('mem').filter(x => inW(x.updated_at || 0)).length, open = all('task').filter(x => x.data.ok !== false && x.data.rep === 'once' && !taskDone(x));
  const best = all('habit').map(h => [h, habitStreak(h)]).sort((p, q) => q[1] - p[1])[0];
  const rows = [['🙏', T("شكر"), a.thanks, b.thanks], ['💪', T("حوايج درنا لبعضياتنا"), a.deeds, b.deeds], ['✅', T("مهام تسالاو"), a.tasks, b.tasks], ['⭐', T("عادات"), a.habits, b.habits]];
  return `<div class="card report"><h3>📊 ${T("تقرير السيمانة")}</h3><p class="muted" style="margin:2px 0 8px;font-size:12.5px">${fmtDate(isoDay(new Date(start)))} ← ${fmtDate(todayISO())}</p>
    <table class="rtab"><tr><th></th><th>${esc(nm(v))}</th><th>${esc(nm(o))}</th></tr>${rows.map(([ic, l, x, y]) => `<tr><td>${ic} ${l}</td><td class="num">${x}</td><td class="num">${y}</td></tr>`).join('')}</table>
    <div class="list" style="gap:4px;margin-top:10px;font-size:14px">
      <div>🤝 ${T("درتو مع بعض {0} حوايج", tog.length)}${tog.length ? ': ' + tog.slice(0, 3).map(x => esc(T(x.data.t))).join('، ') : ''}</div>
      <div>💬 ${T("{0} أسئلة سريعة تجاوبو · {1} أجوبة فاللعب", ci, games)}</div>
      ${best && best[1] ? `<div>🔥 ${T("أحسن سلسلة: {0} ({1})", esc(T(best[0].data.t)), best[1])}</div>` : ''}
      ${mems ? `<div>📸 ${T("{0} ذكريات جداد", mems)}</div>` : ''}
      ${open.length ? `<div>⏳ ${T("مازال: {0}", open.map(x => esc(T(x.data.t))).join('، '))}</div>` : ''}
    </div>
    <p class="muted" style="margin:8px 0 0;font-size:12.5px">${T("هضرو عليه فالجلسة: شنو عجبكم وشنو تحسنو.")}</p></div>`;
}
// ---------- pets ----------
const PET_SP = [['cat', '🐱', 'قط'], ['dog', '🐶', 'كلب'], ['bird', '🐦', 'طير'], ['fish', '🐠', 'حوتة'], ['rabbit', '🐰', 'قنية'], ['other', '🐾', 'آخر']];
const PCARE = [['am', '🍽️', 'ماكلة الصباح'], ['pm', '🍗', 'ماكلة العشية'], ['water', '💧', 'الما'], ['poop', '💩', 'الليتيير / البوبو']];
const pets = () => all('pet').sort((a, b) => String(a.data.got || '').localeCompare(String(b.data.got || '')));
const petEmo = p => (PET_SP.find(x => x[0] === p.data.sp) || PET_SP[5])[1];
const PET_IMG = window.HNA_PETS || { 'مشمش': 'img/pet-mishmish.webp', mishmish: 'img/pet-mishmish.webp', snowy: 'img/pet-snowy.webp', 'سنوي': 'img/pet-snowy.webp' };
const petImg = p => PET_IMG[String(p.data.name || '').trim().toLowerCase()] || p.data.img || '';
const pcId = (pid, k, day = todayISO()) => `pcare:${pid}:${day}:${k}`;
const petTasks = p => PCARE.filter(([k]) => !(p.data.off || []).includes(k));
const petPending = p => petTasks(p).filter(([k]) => !get(pcId(p.id, k)) && (k !== 'pm' || new Date().getHours() >= 15));
const petAge = p => p.data.born ? durText(p.data.born, 'ym') : '';
function petBdayIn(p) {
  if (!p.data.born) return -1; const b = dayStart(p.data.born), t = today();
  let n = new Date(t.getFullYear(), b.getMonth(), b.getDate()); if (n < t) n = new Date(t.getFullYear() + 1, b.getMonth(), b.getDate());
  return Math.round((n - t) / 864e5);
}
function petsScr() {
  const v = ME(), o = PARTNER(), ps = pets(), st = settings();
  const wk = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return isoDay(d); });
  const count = u => all('pcare').filter(x => x.data.by === u && wk.includes(x.data.day)).length;
  const quick = [['مشمش', 'cat', st.wedding || '', '2025-06'], ['Snowy', 'cat', '2026-10-23', '2026-11']].filter(q => !ps.some(p => String(p.data.name).toLowerCase() === q[0].toLowerCase()));
  return `${ps.map(p => { const bd = petBdayIn(p), img = petImg(p), pend = petPending(p);
    return `<div class="card pet">
      <div class="row" style="gap:12px">${img ? `<img class="pet-img" src="${esc(img)}" alt="">` : `<span class="pet-emo">${petEmo(p)}</span>`}
        <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(p.data.name)}</h3>
          <div class="muted" style="font-size:13px">${p.data.born ? T("عمرو {0}", petAge(p)) : ''}${p.data.got ? ` · ${T("معانا من {0}", durText(p.data.got.length === 7 ? p.data.got + '-01' : p.data.got, 'ym'))}` : ''}</div>
          ${bd === 0 ? `<span class="pill gold">🎂 ${T("عيد ميلادو اليوم!")}</span>` : bd > 0 && bd <= 30 ? `<span class="pill">🎂 ${T("عيد ميلادو بعد {0}", dysT(bd))}</span>` : ''}</div>
        <button class="iconb" data-petedit="${p.id}" aria-label="${T("بدل")}">✎</button></div>
      <div class="pc-grid">${petTasks(p).map(([k, ic, l]) => { const d = get(pcId(p.id, k)); return `<button class="pc ${d ? 'on' : ''}" data-pc="${p.id}|${k}"><span class="pc-ic">${ic}</span><span class="pc-l">${T(l)}</span>${d ? `<span class="pc-by">${esc(nm(d.data.by))} · ${new Date(d.data.at).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' })}</span>` : `<span class="pc-by">${T("مازال")}</span>`}</button>`; }).join('')}</div>
      ${pend.length ? '' : `<div class="muted" style="text-align:center;margin-top:8px">✨ ${T("{0} مهني اليوم", esc(p.data.name))}</div>`}
    </div>`; }).join('')}
    ${quick.length ? `<div class="card"><h3>🐾 ${T("زيد الحيوانات ديالكم")}</h3><div class="chips" style="margin-top:8px">${quick.map(q => `<button class="chip" data-petquick="${esc(q.join('|'))}">${q[1] === 'cat' ? '🐱' : '🐾'} ${esc(q[0])}</button>`).join('')}</div></div>` : ''}
    <button class="btn ghost full" data-act="addpet">${T("+ زيد حيوان")}</button>
    ${ps.length && o ? `<div class="card"><h3>📊 ${T("شكون تهلا فيهم هاد السيمانة")}</h3><div class="row between" style="margin-top:8px"><span>${esc(nm(v))}</span><b class="num">${count(v)}</b></div><div class="row between"><span>${esc(nm(o))}</span><b class="num">${count(o)}</b></div></div>` : ''}`;
}
function petForm(p) {
  const d = (p && p.data) || {};
  const bg = sheet(`<h2>${p ? '✎ ' + esc(d.name) : T("حيوان جديد")}</h2>
    <label>${T("السمية")}<input name="name" required value="${esc(d.name || '')}"></label>
    <label>${T("شنو هو؟")}<select name="sp">${PET_SP.map(([k, e, l]) => `<option value="${k}" ${d.sp === k ? 'selected' : ''}>${e} ${T(l)}</option>`).join('')}</select></label>
    <div class="grid2"><label>${T("نهار تزاد")}<input name="born" type="date" value="${esc(d.born || '')}"></label><label>${T("جبناه فـ")}<input name="got" type="month" value="${esc((d.got || '').slice(0, 7))}"></label></div>
    <div class="muted" style="font-size:13px">${T("المهام ديال كل نهار:")}</div>
    <div class="chips">${PCARE.map(([k, ic, l]) => `<label class="chip ${(d.off || []).includes(k) ? '' : 'on'}"><input type="checkbox" name="t_${k}" ${(d.off || []).includes(k) ? '' : 'checked'} hidden>${ic} ${T(l)}</label>`).join('')}</div>
    ${p ? `<button type="button" class="del" data-petdel="${p.id}">${T("مسح")}</button>` : ''}`,
    f => { const off = PCARE.map(x => x[0]).filter(k => !f['t_' + k]); put('pet', { ...d, name: f.name.trim(), sp: f.sp, born: f.born, got: f.got, off }, p ? { id: p.id } : {}); }, p ? T("حفظ") : T("زيد"));
  bg.querySelectorAll('.chips label.chip').forEach(l => l.querySelector('input').addEventListener('change', e => l.classList.toggle('on', e.target.checked)));
  const dl = bg.querySelector('[data-petdel]'); if (dl) dl.onclick = () => { del(p.id); close(); render(); };
}
function sundayScr() {
  const st = settings(), v = ME(), sd = sessDate(), sw = wdOf(st, 'sessDay', 0), ow = wdOf(st, 'outDay', 5);
  const tp = all('topic'), cur = tp.filter(x => x.data.sess >= sd).sort((a, b) => (a.data.d ? 1 : 0) - (b.data.d ? 1 : 0) || a.updated_at - b.updated_at);
  const past = {}; tp.filter(x => x.data.sess < sd).forEach(x => (past[x.data.sess] = past[x.data.sess] || []).push(x));
  const used = new Set(cur.map(x => x.data.t)), k = daysToWd(sw);
  const row = x => `<div class="item ${x.data.d ? 'done' : ''}"><button class="check ${x.data.d ? 'on' : ''}" data-topic="${x.id}" aria-label="${T("تهضر عليها")}">${x.data.d ? '✓' : ''}</button><div class="body"><div class="t">${esc(T(x.data.t))}</div><div class="muted" style="font-size:12.5px">${esc(nm(x.owner))}</div></div><button class="del" data-del="${x.id}" aria-label="${T("مسح")}">✕</button></div>`;
  const opt = (id, val) => `<select id="${id}">${ow >= -1 && id === 's-out' ? `<option value="-1" ${val === -1 ? 'selected' : ''}>${T("بلا")}</option>` : ''}${WD.map((w, i) => `<option value="${i}" ${val === i ? 'selected' : ''}>${T(w)}</option>`).join('')}</select>`;
  return `<div class="card glow" style="text-align:center"><div class="muted">${esc(sessName())}</div><div class="num" style="font-size:40px;font-weight:700;color:var(--accent)">${k === 0 ? T("اليوم") : k}</div><div class="muted">${k === 0 ? fmtDate(sd) : T("أيام باقية") + ' · ' + fmtDate(sd)}</div>
    ${ow >= 0 ? `<div class="pill gold" style="margin-top:8px;display:inline-block">🚶 ${T("الخرجة ديال {0}", T(WD[ow]))} · ${relDay(daysToWd(ow))}</div>` : ''}</div>
  ${PARTNER() && (k <= 1 || S.showRep) ? weekReport() : PARTNER() ? `<button class="btn ghost full" data-act="showrep">📊 ${T("شوف تقرير السيمانة دابا")}</button>` : ''}
  <div class="muted nh">${T("المواضيع ديال هاد الجلسة")}</div>
  <div class="list">${cur.map(row).join('') || `<p class="muted" style="margin:0">${T("قيدو هنا أي حاجة بغيتو تهضرو عليها، ولا بغيتو تتفكروها.")}</p>`}</div>
  ${TOPIC_IDEAS.some(t => !used.has(t)) ? `<div class="chips">${TOPIC_IDEAS.filter(t => !used.has(t)).map(t => `<button class="chip" data-addtopic="${esc(t)}">+ ${T(t)}</button>`).join('')}</div>` : ''}
  ${Object.keys(past).length ? `<div class="muted nh">${T("الجلسات اللي فاتو")}</div>${Object.keys(past).sort().reverse().slice(0, 8).map(d => `<details class="card"><summary><b>${fmtDate(d, true)}</b> <span class="muted">· ${past[d].length}</span></summary><div class="list" style="margin-top:8px">${past[d].map(row).join('')}</div></details>`).join('')}` : ''}
  <div class="card"><div class="setrow"><span>${T("نهار الجلسة")}</span>${opt('s-sess', sw)}</div><div class="setrow"><span>${T("نهار الخرجة")}</span>${opt('s-out', ow)}</div></div>`;
}
// ---------- jar of thanks: write small thank-yous, the partner draws them one by one ----------
const THANK_IDEAS = ['شكرا على القهوة ديال الصباح', 'شكرا حيت سمعتيني', 'شكرا على الصبر ديالك', 'شكرا على العشا', 'شكرا حيت ضحكتيني', 'شكرا حيت كتعاوني'];
const jarFor = u => all('thank').filter(x => x.data.to === u);
// ---------- daily love touch: an idea suited to the partner (words to send, or something to do); nothing is sent without your OK ----------
// love languages: w = words, t = quality time, g = gifts, s = acts of service, p = physical touch
const LL = [['w', 'الكلام الزوين', '💬'], ['t', 'الوقت مع بعض', '⏳'], ['g', 'الهدايا', '🎁'], ['s', 'المساعدة', '🤲'], ['p', 'العناق واللمسة', '🫂']];
const TOUCH = {
  f: [['say', 'راكي زوينة بزاف اليوم 😍', 'w'], ['do', 'جيب ليها وردة ولا شوكولا فالطريق', 'g'], ['say', 'الضحكة ديالك كتنسيني كلشي', 'w'], ['do', 'عاونها فالكوزينة بلا ما تطلب', 's'], ['say', 'محظوظ بيك بزاف', 'w'],
    ['say', 'العينين ديالك كيحمقوني', 'w'], ['do', 'صاوب ليها أتاي ولا قهوة', 's'], ['say', 'نتي أحسن حاجة وقعات ليا', 'w'], ['do', 'ديها لشي بلاصة كتبغيها', 't'], ['say', 'شكرا حيت كتهلاي فيا وفالدار', 'w'], ['say', 'كنبغيك كثر من البارح', 'w'],
    ['do', 'عنقها مزيان ملي ترجع للدار', 'p'], ['do', 'جلسو 20 دقيقة بلا تيليفون', 't'], ['do', 'شري ليها شي حاجة صغيرة كتبغيها', 'g'], ['do', 'شد ليها يدها فالطريق', 'p'], ['do', 'خلص شي خدمة ديال الدار كانت عليها', 's']],
  m: [['say', 'فخورة بيك بزاف ❤', 'w'], ['do', 'طيبي ليه الماكلة اللي كيبغي', 's'], ['say', 'شكرا على التعب ديالك فالخدمة', 'w'], ['do', 'سوليه على نهارو وسمعي ليه مزيان', 't'], ['say', 'راك راجل مزيان وأنا محظوظة بيك', 'w'],
    ['do', 'دلكي ليه كتافو ملي يرجع عيان', 'p'], ['say', 'كنحس بالأمان معاك', 'w'], ['do', 'خليه يرتاح شوية بوحدو ملي يرجع', 's'], ['say', 'أنا معاك فكل حاجة', 'w'], ['say', 'كنثيق فيك بزاف', 'w'], ['do', 'شجعيه على شي حاجة كيخدم عليها', 'w'],
    ['do', 'عنقيه مزيان ملي يرجع للدار', 'p'], ['do', 'جلسو 20 دقيقة بلا تيليفون', 't'], ['do', 'شري ليه شي حاجة صغيرة كيبغيها', 'g'], ['do', 'خرجو تتمشاو شوية مع بعض', 't'], ['do', 'وجدي ليه حوايجو للغد', 's']]
};
const llOf = u => (profile(u) || {}).ll || [];
function todayTouch() {
  const o = PARTNER(); if (!o) return null;
  const all_ = TOUCH[fem(o) ? 'f' : 'm'], ll = llOf(o), pref = all_.filter(x => ll.includes(x[2]));
  // mostly ideas in the partner's love languages, sometimes the others too
  const t = today(), n = Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5) + (S.touchShift || 0);
  const list = pref.length && n % 4 !== 3 ? pref : all_;
  return list[((n % list.length) + list.length) % list.length];
}
function llCard() {
  const v = ME(), o = PARTNER(), mine = llOf(v), his = llOf(o), name = k => { const x = LL.find(l => l[0] === k); return x ? x[2] + ' ' + T(x[1]) : ''; };
  return `<div class="card"><h3>💘 ${T("لغة الحب")}</h3>
    ${!mine.length || S.llEdit ? `<p class="muted" style="margin:6px 0 8px;font-size:13px">${T("اختار جوج حوايج كيخليوك تحس بالحب أكثر. لمسة اليوم ديال {0} غادي تولي على حسابهم.", esc(nm(o)))}</p>
      <div class="chips">${LL.map(([k, l, ic]) => `<button class="chip ${(S.llPick || mine).includes(k) ? 'on' : ''}" data-llpick="${k}">${ic} ${T(l)}</button>`).join('')}</div>
      <button class="btn full" style="margin-top:10px" data-act="llsave">${T("حفظ")}</button>`
    : `<div class="list" style="gap:6px;margin-top:8px"><div class="row between"><span>${T("أنا")}</span><b>${mine.map(name).join(' · ')}</b></div><div class="row between"><span>${esc(nm(o))}</span><b>${his.length ? his.map(name).join(' · ') : `<span class="muted">${T("مازال ما جاوب")}</span>`}</b></div></div>
      <button class="btn ghost" style="margin-top:8px;padding:6px 12px;font-size:13px" data-act="lledit">${T("بدل ديالي")}</button>`}</div>`;
}
const touchDoneToday = () => !!get(`ln:${ME()}:${todayISO()}`);
function sendLove(text) {
  const v = ME(), o = PARTNER();
  put('thank', { t: text, to: o, at: Date.now(), drawn: false, love: true });
  notifyPartner(() => `💌 ${T(g(v, "{0} بغا يقولك شي حاجة", "{0} بغات تقولك شي حاجة"), nm(v))}`);
  put('ln', { day: todayISO() }, { id: `ln:${v}:${todayISO()}`, private: true }); toast(T("وصل إشعار ل{0}", nm(o)));
}
// ---------- حبنا: love points → reward ----------
const REWARDS = ['الماكلة اللي كنبغي', 'خرجة نختارها أنا', 'ماساج', 'هدية صغيرة', 'نهار بلا شغل الدار', 'فيلم نختارو أنا'];
const goalOf = () => +(settings().goal || 15);
const lastReward = u => all('reward').filter(x => x.owner === u).reduce((m, x) => Math.max(m, x.data.at || 0), 0);
function points(u) {
  const since = lastReward(u), t = x => x.data.at || x.updated_at || 0;
  const own = ['thank', 'deed', 'tdone', 'hdone', 'about', 'guess'].reduce((n, k) => n + all(k).filter(x => x.owner === u && t(x) > since).length, 0);
  const cq = all('cq').filter(x => x.data.to === u && (x.data.ansAt || 0) > since).length;
  const ci = all('ci').filter(x => (x.owner === u || x.data.to === u) && (x.data.ansAt || 0) > since).length;
  const tog = all('tog').filter(x => x.data.ok && (x.data.okAt || 0) > since).length;
  return own + cq + ci + tog;
}
const rewardsOwed = () => all('reward').filter(x => x.owner === PARTNER() && !x.data.given);
// quick check-ins ("how's your mood?", "are you hungry?") and things we did together
const CHECKINS = [
  { k: 'mood', q: ['كيداير المود ديالك؟', 'كيداير المود ديالك؟'], a: [['مزيان ❤', 'عادي', 'عيان شوية', 'ماشي مزيان'], ['مزيانة ❤', 'عادي', 'عيانة شوية', 'ماشي مزيانة']] },
  { k: 'hungry', q: ['واش فيك الجوع؟', 'واش فيك الجوع؟'], a: [['إيه بزاف 😋', 'شوية', 'لا، شبعان'], ['إيه بزاف 😋', 'شوية', 'لا، شبعانة']] },
  { k: 'tired', q: ['واش عيان؟', 'واش عيانة؟'], a: [['لا، مزيان', 'شوية', 'بزاف 😴'], ['لا، مزيانة', 'شوية', 'بزاف 😴']] },
  { k: 'need', q: ['واش محتاج شي حاجة؟', 'واش محتاجة شي حاجة؟'], a: [['لا شكرا ❤', 'إيه، عيط ليا', 'جيب ليا شي حاجة معاك'], ['لا شكرا ❤', 'إيه، عيط ليا', 'جيب ليا شي حاجة معاك']] },
  { k: 'where', q: ['فين وصلتي؟', 'فين وصلتي؟'], a: [['فالخدمة', 'فالطريق', 'فالدار', 'مع العائلة'], ['فالخدمة', 'فالطريق', 'فالدار', 'مع العائلة']] },
  { k: 'bring', q: ['واش نجيب ليك شي حاجة معايا؟', 'واش نجيب ليك شي حاجة معايا؟'], a: [['لا شكرا', 'الخبز', 'شي حلوى 😋', 'غادي نقول ليك'], ['لا شكرا', 'الخبز', 'شي حلوى 😋', 'غادي نقول ليك']] },
  { k: 'talk', q: ['واش نهضرو شوية؟', 'واش نهضرو شوية؟'], a: [['إيه دابا ❤', 'من بعد شوية', 'فالعشية'], ['إيه دابا ❤', 'من بعد شوية', 'فالعشية']] }];
const TOG_IDEAS = ['🎯 لعبنا مع بعض', '☕ هضرنا شوية', '🚶 تمشينا', '🕌 صلينا مع بعض', '🎬 تفرجنا ففيلم', '🍳 طيبنا مع بعض', '📖 قرينا القرآن'];
const ciFor = u => all('ci').filter(x => x.data.to === u && x.data.ans === undefined).sort((a, b) => a.data.at - b.data.at);
function ciCard(x) {
  const c = CHECKINS.find(c => c.k === x.data.k), ans = c ? c.a[fem(ME()) ? 1 : 0] : [];
  return `<div class="card glow ci-in"><div class="muted" style="font-size:12.5px">💬 ${T(g(x.owner, "{0} كيسول:", "{0} كتسول:"), esc(nm(x.owner)))}</div><h3 style="margin:4px 0 10px">${esc(T(x.data.q))}</h3>
    <div class="chips">${ans.map(a => `<button class="chip" data-cians="${x.id}|${esc(a)}">${esc(T(a))}</button>`).join('')}<button class="chip" data-ciown="${x.id}">✍️ ${T("جواب آخر")}</button></div></div>`;
}
function loveScr() {
  const v = ME(), o = PARTNER(); if (!o) return `<h2>${T("حبنا")}</h2>` + pairWaiting();
  const gl = goalOf(), bar = u => { const p = Math.min(points(u), gl); return `<div class="lprog"><img src="${face(u)}" alt=""><div style="flex:1"><div class="row between"><b>${esc(nm(u))}</b><span class="num muted">${p}/${gl}</span></div><div class="lbar big"><i style="width:${p / gl * 100}%"></i></div></div></div>`; };
  const full = points(v) >= gl, owe = rewardsOwed(), mineOpen = all('reward').filter(x => x.owner === v && !x.data.given);
  const tt = !touchDoneToday() && todayTouch(), L = TOUCH[fem(o) ? 'f' : 'm'], mine = all('mysig').map(x => x.data.t), pc = peaceCard();
  return `<h2>💞 ${T("حبنا")}</h2>
  <div class="card glow">${bar(v)}${bar(o)}
    <p class="muted" style="margin:8px 0 0;font-size:13px">${T("+1 كل مرة كتشكر، كتدير شي حاجة، كتسالي مهمة ولا عادة. اللي عمر البار كيختار المكافأة ديالو من عند الآخر.")}</p>
    ${full ? `<button class="btn full" style="margin-top:10px" data-act="claim">🎉 ${T("عمرتي البار! اختار المكافأة ديالك")}</button>` : ''}
    ${mineOpen.map(x => `<div class="pill gold" style="margin-top:8px;display:inline-block">🎁 ${T("كتسنى من {0}: {1}", esc(nm(o)), esc(T(x.data.choice)))}</div>`).join('')}
    ${owe.map(x => `<div class="ask pending" style="margin-top:10px"><b>🎁 ${T(g(o, "{0} عمر البار وبغا: {1}", "{0} عمرات البار وبغات: {1}"), esc(nm(o)), esc(T(x.data.choice)))}</b><button class="btn" style="margin-top:8px;padding:7px 14px;font-size:13px" data-given="${x.id}">${T("عطيتها ليه ✓")}</button></div>`).join('')}</div>
  ${llCard()}
  ${tt ? `<div class="card touch"><div class="muted" style="font-size:12.5px">${T("لمسة اليوم ل{0}", esc(nm(o)))}</div><b>${tt[0] === 'say' ? '💐 “' + esc(T(tt[1])) + '”' : '💡 ' + esc(T(tt[1]))}</b>
    <div class="row" style="gap:8px;margin-top:10px">${tt[0] === 'say' ? `<button class="btn" style="padding:7px 14px;font-size:13px" data-say="${esc(T(tt[1]))}">${T("شوف وصيفط ❤")}</button>` : `<button class="btn" style="padding:7px 14px;font-size:13px" data-dodid="${esc(tt[1])}">${T("درتها ✓")}</button>`}<button class="btn ghost" style="padding:7px 12px;font-size:13px" data-act="touchnext">↻ ${T("فكرة أخرى")}</button></div></div>` : ''}
  <div class="card"><h3>💐 ${T("كلام تقولو ل{0}", esc(nm(o)))}</h3><div class="chips" style="margin-top:8px">${L.filter(x => x[0] === 'say').map(x => `<button class="chip" data-say="${esc(T(x[1]))}">${esc(T(x[1]))}</button>`).join('')}<button class="chip" data-say="">✍️ ${T("كلام ديالك")}</button></div></div>
  <div class="card"><h3>💡 ${T("حوايج تديرها ل{0}", esc(nm(o)))}</h3><div class="list" style="gap:6px;margin-top:8px">${L.filter(x => x[0] === 'do').map(x => `<div class="row between"><span>${esc(T(x[1]))}</span><button class="btn ghost" style="padding:5px 10px;font-size:12.5px" data-dodid="${esc(x[1])}">${T("درتها ✓")}</button></div>`).join('')}</div></div>
  <div class="card"><h3>💬 ${T("سول {0}", esc(nm(o)))}</h3><div class="chips" style="margin-top:8px">${CHECKINS.map(c => `<button class="chip" data-ciask="${c.k}">${esc(T(c.q[fem(o) ? 1 : 0]))}</button>`).join('')}</div>
    ${(() => { const last = all('ci').filter(x => x.owner === v).sort((a, b) => b.data.at - a.data.at).slice(0, 3); return last.length ? `<div class="list" style="gap:6px;margin-top:10px">${last.map(x => `<div class="row between" style="font-size:14px"><span>${esc(T(x.data.q))}</span><b style="color:var(--accent)">${x.data.ans !== undefined ? esc(T(x.data.ans)) : '⏳'}</b></div>`).join('')}</div>` : ''; })()}</div>
  <div class="card"><h3>🤝 ${T("درنا مع بعض")}</h3><p class="muted" style="margin:4px 0 8px;font-size:13px">${T("سجل حاجة درتوها بجوج، والآخر يأكد. +1 لكل واحد فيكم.")}</p>
    <div class="chips">${TOG_IDEAS.map(t => `<button class="chip" data-tog="${esc(t)}">${esc(T(t))}</button>`).join('')}</div>
    ${(() => { const ts = all('tog').filter(x => !x.data.ok || Date.now() - (x.data.okAt || 0) < 7 * 864e5).sort((a, b) => b.data.at - a.data.at); return ts.length ? `<div class="list" style="gap:6px;margin-top:10px">${ts.map(x => `<div class="row between" style="font-size:14px"><span>${esc(T(x.data.t))}</span>${x.data.ok ? '<span class="pill ok">✓ +1</span>' : x.owner === v ? `<span class="pill gold">${T("كنتسناو التأكيد")}</span>` : `<button class="btn" style="padding:5px 12px;font-size:12.5px" data-togok="${x.id}">${T("إيه ✓")}</button>`}</div>`).join('')}</div>` : ''; })()}</div>
  <div class="card"><h3>⚡ ${T("إشارات سريعة")}</h3><div class="sig" style="margin-top:8px">${[...SIGNALS.map(x => T(x)), ...mine].map(x => `<button data-sig="${esc(x)}">${esc(x)}</button>`).join('')}<button data-act="customsig" class="add">${T("+ ديالك")}</button></div></div>
  <div class="grid2"><button class="card bigact" data-sig="${esc(T("🎯 يلاه نلعبو!"))}"><span>🎯</span><b>${T("يلاه نلعبو")}</b></button><button class="card bigact" data-act="peacenew"><span>🕊️</span><b>${T("طلب الصلح")}</b></button></div>
  ${pc && !pc.includes('incoming') ? pc : ''}
  <div class="card"><div class="setrow"><span>${T("شحال من نقطة باش يعمر البار")}</span><select id="s-goal">${[10, 15, 20, 30, 50].map(n => `<option ${n === gl ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>`;
}
const isToday = at => at && new Date(at).toDateString() === new Date().toDateString();
const thankedToday = () => all('thank').some(x => x.owner === ME() && isToday(x.data.at));
function partnerDidToday() {
  const o = PARTNER(); if (!o) return [];
  const deeds = all('deed').filter(x => x.owner === o && isToday(x.data.at)).map(x => x.data.t);
  const tasks = all('tdone').filter(x => x.owner === o && isToday(x.updated_at)).map(x => { const t = get(x.data.ref); return t && t.data.t; }).filter(Boolean);
  return [...deeds, ...tasks];
}
function showThanks(x) {
  sheet(`<div class="thx-card"><img src="${IMG.us}" alt=""><div class="muted">${T("من عند {0}", esc(nm(x.owner)))}</div><div class="thx-text">“${esc(x.data.t)}”</div><div class="muted">${fmtDate(new Date(x.data.at || Date.now()).toISOString().slice(0, 10))}</div></div>`, null);
}
function jarScr() {
  const v = ME(), o = PARTNER(); if (!o) return pairWaiting();
  const mine = jarFor(v), fresh = mine.filter(x => !x.data.drawn), cur = S.drawn && get(S.drawn);
  return `<div class="card jar glow" style="text-align:center"><div style="font-size:54px">🫙</div>
    <b>${fresh.length ? T("فالجرة ديالك {0} ورقات جداد", fresh.length) : T("الجرة ديالك خاوية دابا")}</b>
    ${cur ? `<div class="idea" style="font-size:19px;margin:12px 0">“${esc(cur.data.t)}”</div><div class="muted">${T("من عند {0}", esc(nm(cur.owner)))} · ${fmtDate(new Date(cur.data.at || Date.now()).toISOString().slice(0, 10))}</div>` : ''}
    <div class="row" style="justify-content:center;margin-top:10px;gap:8px">${fresh.length ? `<button class="btn" data-act="draw">${T("جبد ورقة")}</button>` : mine.length ? `<button class="btn ghost" data-act="drawold">${T("جبد وحدة قديمة")}</button>` : ''}</div></div>
  <button class="btn full" data-act="addthank">🫙 ${T("كتب شكر ل{0}", esc(nm(o)))}</button>
  <p class="muted" style="margin:0">${T(g(o, "{0} كيوصلو إشعار باللي زدتي ورقة، ولكن ما كيعرفش شنو فيها حتى يجبدها.", "{0} كيوصلها إشعار باللي زدتي ورقة، ولكن ما كتعرفش شنو فيها حتى تجبدها."), esc(nm(o)))}</p>
  ${mine.filter(x => x.data.drawn).length ? `<div class="muted nh">${T("الورقات اللي جبدتي")}</div><div class="list">${mine.filter(x => x.data.drawn).sort((a, b) => (b.data.at || 0) - (a.data.at || 0)).map(x => `<div class="item"><span class="hic">💌</span><div class="body"><div class="t">${esc(x.data.t)}</div></div></div>`).join('')}</div>` : ''}`;
}
function addThank() {
  const v = ME(), o = PARTNER();
  const bg = sheet(`<h2>🫙 ${T("شكر ل{0}", esc(nm(o)))}</h2>${partnerDidToday().length ? `<p class="muted" style="margin:0">${T(g(o, "{0} دار اليوم: {1}", "{0} دارت اليوم: {1}"), esc(nm(o)), esc(partnerDidToday().map(t => T(t)).join('، ')))}</p>` : ''}<label>${T("على شنو بغيتي تشكر؟")}<textarea id="f-th" name="t" rows="3" required></textarea></label>
    <div class="chips">${THANK_IDEAS.map(t => `<button type="button" class="chip" data-fill="${esc(T(t))}">${T(t)}</button>`).join('')}</div>`,
    f => { put('thank', { t: f.t.trim(), to: o, at: Date.now(), drawn: false }); notifyPartner(() => `💌 ${T(g(v, "{0} بغا يقولك شي حاجة", "{0} بغات تقولك شي حاجة"), nm(v))}`); toast(T("تزادت فالجرة ديال {0}", nm(o))); });
  bg.addEventListener('click', e => { const c = e.target.closest('[data-fill]'); if (c) bg.querySelector('#f-th').value = c.dataset.fill; });
}
function addTopic(t) { put('topic', { t, sess: sessDate(), d: false }); const v = ME(); notifyPartner(() => `🗣️ ${T(g(v, "{0} زاد موضوع ل{1}: {2}", "{0} زادت موضوع ل{1}: {2}"), nm(v), sessName(), T(t))}`); }
// ---------- نديرو: tasks for each other, shared habits, agreements ----------
const TASK_IDEAS = ['تخرج الزبل', 'تشري الخبز', 'تغسل الماعن', 'تجمع البيت', 'تخلص الضو والما', 'تشري الخضرة', 'تنشر الصابون', 'تعيط لماماك', 'تجيب الدوا', 'تصايب العشا'];
const TASK_IDEAS_F = ['تخرجي الزبل', 'تشري الخبز', 'تغسلي الماعن', 'تجمعي البيت', 'تخلصي الضو والما', 'تشري الخضرة', 'تنشري الصابون', 'تعيطي لماماك', 'تجيبي الدوا', 'تصايبي العشا'];
const HABIT_IDEAS = [['🕌', 'نصليو مع بعض'], ['🚶', 'نتمشاو 30 دقيقة'], ['📖', 'نقراو حزب'], ['📵', 'العشا بلا تيليفون'], ['💬', 'نحكيو كيف داز النهار'], ['💧', 'نشربو 8 كيسان ديال الما'], ['🤲', 'أذكار الصباح والمساء'], ['😴', 'نناعسو بكري']];
const DEAL_IDEAS = ['ما نناعسوش زعفانين', 'خرجة وحدة فالسيمانة على الأقل', 'إلا تقلقنا نتسناو 10 دقايق قبل ما نهضرو', 'نقولو شكرا حتى على الحوايج الصغار', 'ما نحكيوش مشاكلنا لحتى واحد', 'نهار فالسيمانة بلا مصاريف زايدة', 'كل واحد كيعاون فالبيت'];
const TREP = { once: 'مرة وحدة', day: 'كل نهار', week: 'كل سيمانة', month: 'كل شهر' };
const WHY_IDEAS = ['باش نحس براسي مرتاحة', 'باش نحس باللي ماشي بوحدي', 'باش نحس باللي التعب ديالي ماشي ضايع', 'باش يبقى عندي الوقت ليك', 'حيت كتفرحني بزاف'];
const DEED_IDEAS = ['خرجت الزبل', 'غسلت الماعن', 'جمعت البيت', 'طيبت العشا', 'شريت الخضرة', 'نشرت الصابون', 'صايبت القهوة'];
const taskOk = x => x.data.ok !== false;
const weekNo = (d = today()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 3) / 7);
const periodKey = (rep, d = today()) => rep === 'day' ? isoDay(d) : rep === 'week' ? 'w' + weekNo(d) : rep === 'month' ? 'm' + isoDay(d).slice(0, 7) : 'x';
const taskDone = x => get(`td:${x.id}:${periodKey(x.data.rep)}`);
const habitDone = (h, u, d) => !!get(`hd:${h.id}:${u}:${periodKey(h.data.rep, d)}`);
function habitStreak(h) {
  const v = ME(), o = PARTNER(), step = h.data.rep === 'week' ? 7 : 1, both = d => habitDone(h, v, d) && (!o || habitDone(h, o, d));
  let d = today(), n = 0; if (!both(d)) d = new Date(d.getTime() - step * 864e5);
  while (n < 400 && both(d)) { n++; d = new Date(d.getTime() - step * 864e5); }
  return n;
}
const myTasks = () => all('task').filter(x => (x.data.who === ME() || x.data.who === 'both') && (!taskOk(x) || !taskDone(x)));
const askText = x => x.data.why ? `${T(x.data.t)}، ${T(x.data.why)}` : T(x.data.t);
function todoScr() {
  const tab = S.remTab || 'tasks', v = ME(), o = PARTNER();
  const segs = [['tasks', 'المهام'], ['habits', 'العادات'], ['deals', 'اتفاقاتنا'], ['rem', 'التذكيرات']];
  const head = `<h2>${T("نديرو")}</h2><div class="seg sm">${segs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-rtab="${k}">${T(l)}</button>`).join('')}</div>`;
  if (tab === 'rem') return head + remindersScr();
  if (!o) return head + pairWaiting();
  if (tab === 'tasks') {
    const ts = all('task'), sort = arr => arr.sort((a, b) => !!taskDone(a) - !!taskDone(b) || (b.updated_at || 0) - (a.updated_at || 0));
    const card = x => { const dn = taskOk(x) && taskDone(x), forMe = x.data.who === v || x.data.who === 'both', by = x.owner, ok = taskOk(x);
      const lead = by === v ? (x.data.who === 'both' ? T("محتاجين بجوج:") : T(g(o, "محتاجك:", "محتاجاك:"))) : T(g(by, "{0} محتاجك:", "{0} محتاجاك:"), esc(nm(by)));
      return `<div class="ask ${dn ? 'done' : ''} ${!ok ? 'pending' : ''}">
        <div class="row" style="gap:10px;align-items:flex-start">${ok && forMe ? `<button class="check ${dn ? 'on' : ''}" data-task="${x.id}" aria-label="${T("تم")}">${dn ? '✓' : ''}</button>` : `<span class="check ${dn ? 'on' : ''}" style="opacity:.6">${dn ? '✓' : ok ? '' : '⏳'}</span>`}
        <div class="body" style="flex:1;min-width:0"><div class="muted" style="font-size:12.5px">${lead}</div><div class="t">${esc(T(x.data.t))}</div>${x.data.why ? `<div class="why">❤ ${esc(T(x.data.why))}</div>` : ''}
        <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><span class="pill ok">${T(TREP[x.data.rep] || TREP.once)}${x.data.rep !== 'once' && x.data.time ? ' · ' + esc(x.data.time) : ''}</span>${dn ? `<span class="pill">${T("دارها {0}", esc(nm(dn.owner)))}</span>` : ''}${!ok && by === v ? `<span class="pill gold">${T("كنتسناو {0} يقبل", esc(nm(o)))}</span>` : ''}</div>
        ${!ok && by !== v ? `<div class="row" style="gap:8px;margin-top:10px"><button class="btn" style="padding:7px 14px;font-size:13px" data-taskok="${x.id}">${T("قبلت ❤")}</button><button class="btn ghost" style="padding:7px 12px;font-size:13px" data-tasktalk="${x.id}">🗣️ ${T("نهضرو عليها")}</button></div>` : ''}</div>
        <button class="del" data-del="${x.id}" aria-label="${T("مسح")}">✕</button></div></div>`; };
    const pend = sort(ts.filter(x => !taskOk(x) && x.owner !== v)), forMe = sort(ts.filter(x => taskOk(x) && (x.data.who === v || x.data.who === 'both'))), forO = sort(ts.filter(x => x.data.who === o && (taskOk(x) || x.owner === v)));
    const deeds = all('deed').filter(x => Date.now() - (x.data.at || 0) < 14 * 864e5).sort((a, b) => (b.data.at || 0) - (a.data.at || 0));
    const block = (title, arr, empty) => `<div class="muted nh" style="margin-top:6px">${title}</div><div class="list">${arr.length ? arr.map(card).join('') : `<p class="muted" style="margin:0">${empty}</p>`}</div>`;
    return head + (pend.length ? block(`💌 ${T("طلبات جداد")}`, pend, '') : '')
      + block(T(g(o, "اللي محتاجك {0} دير", "اللي محتاجاك {0} دير"), esc(nm(o))), forMe, T("ما عندك والو دابا 👌"))
      + block(T("اللي محتاج من {0}", esc(nm(o))), forO, T("ضغط + وكتب ليها/ليه شنو محتاج وعلاش"))
      + `<div class="muted nh" style="margin-top:6px">💪 ${T("درنا لبعضياتنا")}</div>
      <button class="btn ghost full" data-act="deed">💪 ${T("درت شي حاجة بلا ما تطلبها")}</button>
      <div class="list">${deeds.map(x => `<div class="item"><img class="dface" src="${face(x.owner)}" alt=""><div class="body"><div class="t">${esc(T(x.data.t))}</div><div class="muted" style="font-size:12.5px">${esc(nm(x.owner))} · ${relDay(daysUntil(new Date(x.data.at).toISOString().slice(0, 10)))}</div></div>${x.owner !== v ? `<button class="iconb ${x.data.loved ? 'on' : ''}" data-deedlove="${x.id}" aria-label="❤">${x.data.loved ? '❤️' : '🤍'}</button>` : x.data.loved ? '<span>❤️</span>' : ''}</div>`).join('')}</div>`;
  }
  if (tab === 'habits') {
    const hs = all('habit');
    const used = new Set(hs.map(h => h.data.t));
    return head + `<p class="muted" style="margin:0">${T("عادات كنديروها بجوج. كل واحد كيعلم على راسو، والسلسلة 🔥 كتطلع ملي تديروها بجوج.")}</p>
      <div class="list">${hs.map(h => { const st = habitStreak(h), me = habitDone(h, v), ot = habitDone(h, o);
        return `<div class="item habit"><span class="hic">${esc(h.data.ic || '⭐')}</span><div class="body"><div class="t">${esc(T(h.data.t))}</div><div class="row" style="gap:6px;margin-top:4px"><span class="pill ok">${T(TREP[h.data.rep])}</span>${st ? `<span class="pill gold">🔥 ${st}</span>` : ''}</div></div>
          <div class="hchk"><button class="check ${me ? 'on' : ''}" data-habit="${h.id}" aria-label="${T("أنا")}"><img src="${face(v)}" alt=""></button><span class="check ${ot ? 'on' : ''}" title="${esc(nm(o))}"><img src="${face(o)}" alt=""></span></div>
          <button class="del" data-del="${h.id}" aria-label="${T("مسح")}">✕</button></div>`; }).join('')}</div>
      ${HABIT_IDEAS.some(([, t]) => !used.has(t)) ? `<div class="muted nh">${T("اقتراحات (ضغط باش تزيدها)")}</div><div class="chips">${HABIT_IDEAS.filter(([, t]) => !used.has(t)).map(([ic, t]) => `<button class="chip" data-addhabit="${ic}|${esc(t)}">${ic} ${T(t)}</button>`).join('')}</div>` : ''}`;
  }
  const ds = all('deal').sort((a, b) => (a.data.ok ? 1 : 0) - (b.data.ok ? 1 : 0)), used = new Set(ds.map(x => x.data.t));
  return head + `<p class="muted" style="margin:0">${T("قواعد صغيرة كنتفقو عليها بجوج. واحد كيقترح، والآخر كيقبل.")}</p>
    <div class="list">${ds.map(x => `<div class="item"><span class="hic">${x.data.ok ? '🤝' : '⏳'}</span><div class="body"><div class="t">${esc(T(x.data.t))}</div><div class="muted" style="font-size:13px">${x.data.ok ? T("متفقين") : x.owner === v ? T("كنتسناو {0} يقبل", esc(nm(o))) : T(g(x.owner, "{0} اقترحها", "{0} اقترحاتها"), esc(nm(x.owner)))}</div></div>
      ${!x.data.ok && x.owner !== v ? `<button class="btn" style="padding:6px 12px;font-size:13px" data-deal="${x.id}">${T("متفق ✓")}</button>` : ''}<button class="del" data-del="${x.id}" aria-label="${T("مسح")}">✕</button></div>`).join('') || `<p class="muted">${T("مازال ما كاين حتى اتفاق.")}</p>`}</div>
    ${DEAL_IDEAS.some(t => !used.has(t)) ? `<div class="muted nh">${T("اقتراحات (ضغط باش تقترحها)")}</div><div class="chips">${DEAL_IDEAS.filter(t => !used.has(t)).map(t => `<button class="chip" data-adddeal="${esc(t)}">${T(t)}</button>`).join('')}</div>` : ''}`;
}
function addTodo() {
  const v = ME(), o = PARTNER(), tab = S.remTab || 'tasks';
  if (tab === 'tasks') {
    const bg = sheet(`<h2>💌 ${T("طلب بحب")}</h2>
      <label>${T("شكون؟")}<select name="who"><option value="${o}">${esc(nm(o))}</option><option value="both">${T("بجوج")}</option></select></label>
      <label>${T("شنو محتاج؟")}<input id="f-tt" name="t" required placeholder="${T(g(o, "مثلا: تخرج الزبل", "مثلا: تخرجي الزبل"))}"></label>
      <div class="chips" style="margin-top:-4px">${(fem(o) ? TASK_IDEAS_F : TASK_IDEAS).map(t => `<button type="button" class="chip" data-fill="${esc(T(t))}" data-to="f-tt">${T(t)}</button>`).join('')}</div>
      <label>${T("علاش؟ كيفاش كتحس ملي كيتدار")}<input id="f-tw" name="why" placeholder="${T("باش نحس براسي مرتاحة")}"></label>
      <div class="chips" style="margin-top:-4px">${WHY_IDEAS.map(t => `<button type="button" class="chip" data-fill="${esc(T(t))}" data-to="f-tw">${T(t)}</button>`).join('')}</div>
      <div class="grid2"><label>${T("شحال من مرة")}<select name="rep">${Object.entries(TREP).map(([k, l]) => `<option value="${k}" ${k === 'day' ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label><label>${T("وقت التذكير")}<input name="time" type="time" value="19:00"></label></div>
      <p class="muted" style="margin:0;font-size:13px">${T(g(o, "{0} خاصو يقبل الطلب، ومن بعد كيولي تذكير ليه.", "{0} خاصها تقبل الطلب، ومن بعد كيولي تذكير ليها."), esc(nm(o)))}</p>`,
      f => { put('task', { t: f.t.trim(), why: (f.why || '').trim(), who: f.who, rep: f.rep, time: f.time || '19:00', wd: today().getDay(), md: today().getDate(), ok: false });
        notifyPartner(() => `💌 ${T(g(v, "{0} محتاجك: {1}", "{0} محتاجاك: {1}"), nm(v), f.why ? `${f.t}، ${f.why}` : f.t)}`); toast(T("وصل إشعار ل{0}", nm(o))); });
    bg.addEventListener('click', e => { const c = e.target.closest('[data-fill]'); if (c) bg.querySelector('#' + (c.dataset.to || 'f-tt')).value = c.dataset.fill; });
    return;
  }
  if (tab === 'habits') return sheet(`<h2>${T("عادة جديدة")}</h2><div class="grid2" style="grid-template-columns:80px 1fr"><label>${T("إيموجي")}<input name="ic" value="⭐" maxlength="4"></label><label>${T("العادة")}<input name="t" required></label></div>
    <label>${T("التكرار")}<select name="rep"><option value="day">${T("كل نهار")}</option><option value="week">${T("كل سيمانة")}</option></select></label>`,
    f => addHabit(f.ic || '⭐', f.t, f.rep));
  if (tab === 'deals') return sheet(`<h2>${T("اقتراح اتفاق")}</h2><label>${T("الاتفاق")}<input name="t" required></label>`, f => addDeal(f.t));
  return addFor();
}
function addHabit(ic, t, rep = 'day') { put('habit', { ic, t, rep }); const v = ME(); notifyPartner(() => `${ic} ${T(g(v, "{0} زاد عادة جديدة: {1}", "{0} زادت عادة جديدة: {1}"), nm(v), T(t))}`); }
function addDeal(t) { put('deal', { t, ok: false }); const v = ME(), o = PARTNER(); notifyPartner(() => `🤝 ${T(g(v, "{0} اقترح اتفاق: {1}", "{0} اقترحات اتفاق: {1}"), nm(v), T(t))}`); toast(T("وصل إشعار ل{0}", nm(o))); }
function remindersScr(mode) {
  const rs = all('reminder').map(r => Object.assign({ next: nextOcc(r.data) }, r)).sort((a, b) => (a.data.done && a.data.rep === 'once') - (b.data.done && b.data.rep === 'once') || String(a.next).localeCompare(String(b.next)));
  const st = settings(), v = ME(), o = PARTNER();
  const yearly = [[T("ذكرى الزواج"), st.wedding], [T("ذكرى الخطبة"), st.khetba], [T("ذكرى التعارف"), fullDate(st.start)], [T("عيد ميلاد {0}", nm(v)), profile(v).bday], ...(o ? [[T("عيد ميلاد {0}", nm(o)), profile(o).bday]] : [])]
    .filter(x => x[1]).map(([t, d]) => [t, nextYearly(d), d]).sort((a, b) => a[1] - b[1]);
  const t = today(), y = t.getFullYear(), mo = t.getMonth(), first = new Date(y, mo, 1).getDay(), nd = new Date(y, mo + 1, 0).getDate();
  const marks = {};
  const mark = (d, text) => { const x = dayStart(d); if (x.getMonth() === mo && x.getFullYear() === y) (marks[x.getDate()] = marks[x.getDate()] || []).push(text); };
  rs.forEach(r => r.next && mark(r.next, r.data.t));
  yearly.forEach(([tt, n]) => { const d = new Date(t); d.setDate(d.getDate() + n); mark(isoDay(d), tt); });
  S.marks = marks;
  const cells = [...Array((first + 1) % 7).fill(''), ...Array.from({ length: nd }, (_, i) => i + 1)];
  const calHtml = `<div class="card"><div class="row between"><h3>${T("الكاليندي المشترك")}</h3><span class="muted">${t.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' })}</span></div>
   <div class="cal">${(LANG === 'en' ? ['S', 'S', 'M', 'T', 'W', 'T', 'F'] : ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج']).map(d => `<b>${d}</b>`).join('')}${cells.map(d => d === '' ? '<span></span>' : `<button class="${d === t.getDate() ? 'today' : ''} ${marks[d] ? 'has' : ''}" data-cal="${d}">${d}</button>`).join('')}</div>
   <p class="muted" id="calinfo" style="margin:8px 0 0">${T("النقطة")} = ${T("كاين شي حاجة فهاد النهار. ضغط عليها.")}</p></div>`;
  if (mode === 'cal') return calHtml;
  return `<p class="muted" style="margin:0">${T("كل حاجة هنا كيشوفها بجوج، وكيوصلكم إشعار فالوقت.")}</p>
  <div class="list">${rs.length ? rs.map(r => { const x = r.data, done = x.done && x.rep === 'once', n = r.next ? daysUntil(r.next) : null; return `<div class="item ${done ? 'done' : ''}">
    ${x.rep === 'once' ? `<button class="check ${done ? 'on' : ''}" data-done="${r.id}" aria-label="${T("تم")}">${done ? '✓' : ''}</button>` : '<span class="check" style="border-style:dashed">↻</span>'}
    <div class="body"><div class="t">${esc(x.t)}</div><div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap"><span class="pill ${n !== null && n <= 1 && !done ? '' : 'gold'}">${n === null ? '' : relDay(n)} · ${esc(x.time || '')}</span><span class="pill ok">${REP[x.rep] ? T(REP[x.rep]) : ''}</span><span class="pill ${fem(r.owner) ? 'her' : ''}">${T(g(r.owner, "زادها {0}", "زادتها {0}"), esc(nm(r.owner)))}</span></div></div>
    <div style="display:flex;flex-direction:column;align-items:center;gap:2px">${n !== null && n >= 0 && !done ? `<b class="num" style="font-size:18px;color:var(--accent);white-space:nowrap">${n === 0 ? T("اليوم") : 'D-' + n}</b>` : ''}<button class="del" data-del="${r.id}" aria-label="${T("مسح")}">✕</button></div></div>`; }).join('') : T("<p class=\"muted\">مازال ما كاين حتى تذكير. ضغط + باش تزيد.</p>")}</div>
  <h2 style="margin-top:6px">${T("المناسبات ديال العام")}</h2>
  <div class="card list" style="gap:10px">${yearly.length ? yearly.map(([tt, n]) => `<div class="row between"><span>${esc(tt)}</span><span class="pill">${relDay(n)}</span></div>`).join('') : T("<p class=\"muted\" style=\"margin:0\">زيد التواريخ من المزيد ← الإعدادات.</p>")}</div>`;
}
const giftHead = () => `<div class="row" style="gap:8px"><button class="iconb" data-tab="us" aria-label="${T("رجوع")}">${LANG === 'en' ? '←' : '→'}</button><h2>🎁 ${T("الهدايا")}</h2></div>`;
function gifts() {
  const v = ME(), o = PARTNER(), tab = S.giftTab;
  if (!o) return `${giftHead()}${pairWaiting()}`;
  let body;
  if (tab === 'wish') {
    const mine = all('wish').filter(w => w.owner === v);
    body = `<div class="secret">💌 ${T(g(o, "كتب الهدايا اللي بغيتي من عند {0}. كتمشي نيشان لليستة السرية ديالو، ونتا ما كتشوفش الليستة ديالو ولا واش شرا شي حاجة.", "كتب الهدايا اللي بغيتي من عند {0}. كتمشي نيشان لليستة السرية ديالها، ونتا ما كتشوفش الليستة ديالها ولا واش شرات شي حاجة."), esc(nm(o)))}</div>
    <div class="list">${mine.map(w => `<div class="item"><div class="body"><div class="t">${esc(w.data.t)}</div><div class="muted num">${w.data.price || 0} ${T("درهم")}</div></div><span class="pill">${T("تصيفطات")}</span><button class="del" data-del="${w.id}" aria-label="${T("مسح")}">✕</button></div>`).join('') || T("<p class=\"muted\">زيد شي حاجة بغيتيها بالبوطونة +.</p>")}</div>`;
  } else {
    const asked = all('wish').filter(w => w.owner === o).map(w => ({ id: w.id, t: w.data.t, price: w.data.price, got: !!get('bought:' + w.id), wish: true }));
    const sec = all('secret').filter(x => x.owner === v).map(x => ({ id: x.id, t: x.data.t, price: x.data.price, got: !!x.data.got, wish: false }));
    body = `<div class="secret">🔒 ${T(g(o, "هاد الليستة سرية. {0} ما كيشوفهاش أبدا، وما كيعرفش واش شريتي الحوايج اللي طلب.", "هاد الليستة سرية. {0} ما كتشوفهاش أبدا، وما كتعرفش واش شريتي الحوايج اللي طلبات."), esc(nm(o)))}</div>
    <div class="list">${[...asked, ...sec].map(x => `<div class="item ${x.got ? 'done' : ''}"><div class="body"><div class="t">${esc(x.t)}</div>
      <div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap"><span class="muted num">${x.price || 0} ${T("درهم")}</span>${x.wish ? `<span class="pill her">${T(g(o, "طلبها {0}", "طلباتها {0}"), esc(nm(o)))}</span>` : T("<span class=\"pill gold\">فكرة ديالي</span>")}</div></div>
      <button class="btn ${x.got ? 'ghost' : ''}" style="padding:6px 10px;font-size:13px" data-got="${x.wish ? 'w' : 's'}|${x.id}">${x.got ? T("تشرات ✓") : T("شريتها")}</button>${x.wish ? '' : `<button class="del" data-del="${x.id}" aria-label="${T("مسح")}">✕</button>`}</div>`).join('') || T("<p class=\"muted\">مازال ما كاين حتى فكرة.</p>")}</div>
    <div class="card"><h3>${T("أفكار سريعة")}</h3><div class="ideas" style="margin-top:6px"><div><b>•</b>${T("كارت مكتوبة بيدك مع حاجة صغيرة")}</div><div><b>•</b>${T(g(o, "نهار كامل فيه غير الحوايج اللي كيبغي", "نهار كامل فيه غير الحوايج اللي كتبغي"))}</div><div><b>•</b>${T("ألبوم ديال التصاور ديالكم مطبوع")}</div></div></div>`;
  }
  return `${giftHead()}<div class="seg"><button class="${tab === 'wish' ? 'on' : ''}" data-gtab="wish">${T("اللي بغيت أنا")}</button><button class="${tab === 'secret' ? 'on' : ''}" data-gtab="secret">🔒 ${T("هدايا ل{0}", esc(nm(o)))}</button></div>${body}`;
}
const COLORS = ['#C8102E', '#8E1B3A', '#B57A12', '#2F6F8F'];
// one memory per week, the same on both phones (and in the Friday push from cron)
function weekMemory() {
  const m = all('mem').sort((a, b) => a.id < b.id ? -1 : 1); if (!m.length) return null;
  const t = today(), wk = Math.floor((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5 + 3) / 7);
  return m[wk % m.length];
}
function memories() {
  const m = all('mem').sort((a, b) => String(b.data.date).localeCompare(String(a.data.date)));
  setTimeout(loadPhotos, 0);
  const tile = (x, i) => `<button class="mtile ${i === 0 ? 'big' : ''}" data-memo="${x.id}" style="--c:${COLORS[i % 4]}">
    ${x.data.photo || x.data.photoData ? `<span class="ph" data-photo="${esc(x.data.photo || '')}" data-pid="${x.id}"></span>` : `<span class="noimg">❤</span>`}
    <span class="cap"><b>${esc(x.data.t)}</b><small>${fmtDate(x.data.date, true)}</small></span></button>`;
  return `<div class="row" style="gap:8px"><button class="iconb" data-tab="us" aria-label="${T("رجوع")}">${LANG === 'en' ? '←' : '→'}</button><div><div class="muted">${T("لحظات ديالنا")}</div><h1 style="font-size:24px">${T("الذكريات")}</h1></div></div>
  ${m.length ? `<div class="mgrid">${m.map(tile).join('')}</div>` : `<div class="card glow" style="text-align:center"><img src="${IMG.us}" alt="" style="width:140px"><h2>${T("زيد أول ذكرى ديالكم")}</h2><p class="muted">${T("بالبوطونة +، مع تصويرة إلا بغيتي.")}</p></div>`}`;
}
const photoCache = {};
async function loadPhotos() {
  for (const el of document.querySelectorAll('[data-pid]')) {
    const it = DB.items[el.dataset.pid]; if (!it) continue;
    let url = it.data.photoData || photoCache[it.data.photo];
    if (!url && sb && it.data.photo) {
      const { data } = await sb.storage.from('memories').createSignedUrl(it.data.photo, 3600).catch(() => ({}));
      if (data) url = photoCache[it.data.photo] = data.signedUrl;
    }
    if (url) el.innerHTML = `<img src="${esc(url)}" alt="">`, el.classList.add('has');
  }
}
const QIC = { surah: '📖', prophet: '🌙', sahabi: '⭐', dhikr: '📿', salah: '🕌', qari: '🎧', closer: '🤲', deengoal: '🎯', eid: '🌙', dua: '🤲', food: '🍲', color: '🎨', trip: '✈️', angry: '😤', morning: '☕', gift: '🎁', season: '🌦️', night: '🌙' };
function quizOpts(q, kind, list) {
  return `<div class="qz-opts">${list.map((a, i) => `<button class="qz-opt ${S.pick === i ? 'on' : ''}" data-pick="${i}"><i></i>${esc(T(a))}</button>`).join('')}
    ${kind === 'about' ? `<button class="qz-opt ${S.pick === -1 ? 'on' : ''}" data-pick="-1"><i></i>${T("شي حاجة أخرى...")}</button>${S.pick === -1 ? `<input class="qz-other" id="qz-other" placeholder="${T("كتب الجواب ديالك")}" maxlength="40">` : ''}` : ''}</div>
    <button class="btn full" data-qsubmit="${kind}|${q.id}" ${S.pick === null || S.pick === undefined ? 'disabled style="opacity:.4"' : ''}>${kind === 'about' ? T("صيفط الجواب") : T("التالي")}</button>`;
}
// ---------- questions you write for your partner ----------
const cqFor = u => all('cq').filter(x => x.data.to === u && x.data.ans === undefined).sort((a, b) => (a.data.at || 0) - (b.data.at || 0));
function cqCard(x) {
  const opts = x.data.opts || [];
  return `<div class="card glow qz"><div class="qz-ic">💭</div><div class="tag" style="align-self:center">${T(g(x.owner, "سؤال من عند {0}", "سؤال من عند {0}"), esc(nm(x.owner)))}</div><h2 class="qz-q">${esc(x.data.q)}</h2>
    ${opts.length ? `<div class="qz-opts">${opts.map((a, i) => `<button class="qz-opt ${S.pick === i ? 'on' : ''}" data-pick="${i}"><i></i>${esc(a)}</button>`).join('')}</div>` : `<textarea id="cq-ans" rows="3" placeholder="${T("كتب الجواب ديالك")}" style="width:100%"></textarea>`}
    <button class="btn full" data-cqans="${x.id}">${T("صيفط الجواب")}</button></div>`;
}
function myCqList() {
  const v = ME(), o = PARTNER(); if (!o) return '';
  const mine = all('cq').filter(x => x.owner === v).sort((a, b) => (b.data.at || 0) - (a.data.at || 0));
  return `<button class="btn ghost full" data-act="askq">💭 ${T("سول {0} شي سؤال", esc(nm(o)))}</button>
    ${mine.length ? `<div class="muted nh">${T("الأسئلة ديالي ل{0}", esc(nm(o)))}</div><div class="list">${mine.map(x => `<div class="item"><div class="body"><div class="t">${esc(x.data.q)}</div>${x.data.ans !== undefined ? `<div class="why">❤ ${esc(x.data.ans)}</div>` : `<div class="muted" style="font-size:13px">${T("كنتسناو الجواب...")}</div>`}</div><button class="del" data-del="${x.id}" aria-label="${T("مسح")}">✕</button></div>`).join('')}</div>` : ''}`;
}
function quizCard() {
  const v = ME(), o = PARTNER();
  if (!o) return pairWaiting();
  const score = who => { const other = who === v ? o : v; return QUIZ.filter(q => { const gs = get(`guess:${q.id}:${who}`), ab = get(`about:${q.id}:${other}`); return gs && ab && gs.data.a === ab.data.a; }).length; };
  const skipped = QUIZ.filter(q => !get(`about:${q.id}:${v}`) && get(`skip:${q.id}:${v}`));
  const aboutTodo = QUIZ.find(q => !get(`about:${q.id}:${v}`) && !get(`skip:${q.id}:${v}`));
  const guessTodo = QUIZ.find(q => get(`about:${q.id}:${o}`) && !get(`guess:${q.id}:${v}`));
  const doneN = QUIZ.filter(q => get(`about:${q.id}:${v}`)).length + QUIZ.filter(q => get(`guess:${q.id}:${v}`)).length, total = QUIZ.length * 2;
  const head = `<div class="qz-top"><div class="qz-bar"><i style="width:${Math.round(doneN / total * 100)}%"></i></div><span class="num muted">${doneN}/${total}</span></div>
    <div class="qz-score"><span><img src="${face(v)}" alt="">${esc(nm(v))} <b class="num">${score(v)}</b></span><span class="muted">${T("ضد")}</span><span><b class="num">${score(o)}</b> ${esc(nm(o))}<img src="${face(o)}" alt=""></span></div>`;
  const last = S.lastGuess, cq = !last && cqFor(v)[0];
  if (cq) return cqCard(cq);
  const opts = (q, kind) => quizOpts(q, kind, kind === 'guess' ? optsOf(q, get(`about:${q.id}:${o}`)) : q.a);
  let body;
  if (last) {
    const q = QUIZ.find(x => x.id === last.qid), ab = get(`about:${q.id}:${o}`), right = ab.data.a, ok = last.a === right, oq = optsOf(q, ab);
    body = `<div class="qz-ic">${ok ? '🥳' : '🙈'}</div><h2 class="qz-q">${ok ? T("صحيح! +1") : T("لا، ماشي هادي")}</h2>
      <p class="muted" style="text-align:center;margin:0">${esc(T(q.q))}<br>${T(g(o, "{0} جاوب:", "{0} جاوبات:"), esc(nm(o)))} <b style="color:var(--accent)">${esc(T(oq[right]))}</b></p><button class="btn full" data-act="nextq">${T("التالي")}</button>`;
  } else if (guessTodo) {
    body = `<div class="qz-ic">${QIC[guessTodo.id] || '❓'}</div><div class="tag" style="align-self:center">${T("خمن الجواب ديال {0}", esc(nm(o)))}</div><h2 class="qz-q">${T(guessTodo.q)}</h2>${opts(guessTodo, 'guess')}`;
  } else if (aboutTodo) {
    body = `<div class="qz-ic">${QIC[aboutTodo.id] || '❓'}</div><div class="tag" style="align-self:center">${T("جاوب على راسك")}</div><h2 class="qz-q">${T(aboutTodo.q)}</h2>${opts(aboutTodo, 'about')}<button class="btn ghost full" data-qskip="${aboutTodo.id}">↻ ${T("ما كيناسبنيش، بدل السؤال")}</button>`;
  } else body = `<div class="qz-ic">⏳</div><h2 class="qz-q">${T("سالينا الأسئلة لدابا")}</h2><p class="muted" style="text-align:center;margin:0">${T(g(o, "تسناو {0} يجاوب على راسو باش تخمنو.", "تسناو {0} تجاوب على راسها باش تخمنو."), esc(nm(o)))}</p>`;
  return `<div class="card glow qz">${head}${body}</div>${skipped.length && !aboutTodo ? `<button class="btn ghost full" data-act="unskip">${T("رجع الأسئلة اللي بدلتي ({0})", skipped.length)}</button>` : ''}`;
}
function us() {
  const v = ME(), o = PARTNER(), pv = profile(v), st = settings();
  const debts = all('debt'), open = debts.filter(x => !x.data.paid);
  const bal = open.reduce((t, x) => t + (x.data.from === v ? +x.data.amt : -x.data.amt), 0);
  const balTxt = !o ? '' : bal === 0 ? T("ما كاين حتى دين بيناتكم") : bal > 0 ? T(g(o, "{0} عندو ليك", "{0} عندها ليك"), esc(nm(o))) : T("عندك ل{0}", esc(nm(o)));
  const goals = all('goal');
  const lists = [...new Set([...LISTS, ...all('li').map(x => x.data.list)])];
  const sec = {
    ramadan: { ic: '🌙', t: T("رمضان"), sub: ramOn() ? T("الختمة {0}/30", Array.from({ length: 30 }, (_, i) => get(`juz:${ramKey()}:${i + 1}`)).filter(Boolean).length) : T("كيتشعل بوحدو فرمضان"), html: () => ramadanScr() },
    pets: { ic: '🐾', t: T("الحيوانات ديالنا"), sub: pets().length ? pets().map(p => p.data.name + (petPending(p).length ? ' · ' + petPending(p).map(x => x[1]).join('') : ' ✓')).join(' — ') : T("زيد مشمش و Snowy"), html: () => petsScr() },
    sunday: { ic: '🗣️', t: sessName(), sub: relDay(daysToWd(wdOf(settings(), 'sessDay', 0))) + ' · ' + T("{0} مواضيع", all('topic').filter(x => x.data.sess >= sessDate()).length), html: () => sundayScr() },
    jar: { ic: '🫙', t: T("جرة الشكر"), sub: o ? T("{0} ورقات جداد", jarFor(v).filter(x => !x.data.drawn).length) : '', html: () => jarScr() },
    money: { ic: '💰', t: T("فلوسنا"), sub: !o ? T("الديون والأهداف") : bal === 0 ? T("ما كاين حتى دين") : `${balTxt} ${Math.abs(bal)} ${T("درهم")}`,
      html: () => `${o ? `<div class="card"><div class="row between"><h3>${T("الحساب بيناتنا")}</h3><button class="btn ghost" style="padding:5px 10px;font-size:13px" data-act="adddebt">${T("+ زيد")}</button></div>
        <div style="text-align:center;margin:10px 0"><div class="muted">${balTxt}</div>${bal ? `<div class="num" style="font-size:28px;font-weight:700;color:${bal > 0 ? 'var(--ok)' : 'var(--accent)'}">${Math.abs(bal)} ${T("درهم")}</div>` : ''}</div>
        <div class="list" style="gap:6px">${[...debts].sort((a, b) => a.data.paid - b.data.paid || String(b.data.date).localeCompare(a.data.date)).map(x => `<div class="row ${x.data.paid ? 'muted' : ''}" style="gap:8px">
          <span class="pill ${x.data.from === v ? 'ok' : ''}" style="flex:none">${x.data.from === v ? T("سلفت") : T("تسلفت")}</span><span style="flex:1;min-width:0;${x.data.paid ? 'text-decoration:line-through' : ''}">${esc(x.data.n)}</span>
          <b class="num" style="flex:none">${x.data.amt}</b><button class="check ${x.data.paid ? 'on' : ''}" data-debt="${x.id}" aria-label="${T("تخلص")}">${x.data.paid ? '✓' : ''}</button></div>`).join('')}</div>
        <p class="muted" style="margin:8px 0 0">${T("علم ✓ ملي يتخلص الدين. كل زيادة كيوصل عليها إشعار للآخر.")}</p></div>` : pairWaiting()}
        ${goals.map(gl => { const pct = Math.min(100, Math.round(gl.data.have / gl.data.need * 100)) || 0; return `<div class="card goal"><div class="row between"><h3>${esc(gl.data.t)}</h3><span class="pill gold num">${pct}%</span></div>
          <div class="bar"><i style="width:${pct}%"></i></div><div class="row between muted num"><span>${gl.data.have} ${T("درهم")}</span><span>${T("الهدف:")} ${gl.data.need} ${T("درهم")}</span></div>
          <div class="row" style="margin-top:8px"><button class="btn ghost" data-goaladd="${gl.id}">${T("+ زيد فلوس")}</button><button class="del" data-del="${gl.id}">${T("مسح")}</button></div></div>`; }).join('')}
        <button class="btn ghost full" data-act="addgoal">${T("+ هدف جديد (سفر، دار، طوموبيل...)")}</button>` },
    plan: { ic: '🗺️', t: T("نخططو"), sub: T("أفكار للخرجات و{0} ليستات", lists.length),
      html: () => `<div class="card jar"><span class="pill gold">${T("شنو نديرو؟")}</span><div class="idea">${S.idea ? esc(T(S.idea)) : T("ضغط وجبد فكرة من الجرة")}</div><button class="btn" data-act="idea">${T("جبد فكرة")}</button></div>
        ${lists.map(k => { const arr = all('li').filter(x => x.data.list === k); return `<div class="card"><div class="row between"><h3>${esc(T(k))}</h3><span class="muted num">${arr.filter(x => x.data.d).length}/${arr.length}</span></div><div class="list" style="margin-top:8px;gap:6px">
          ${arr.map(x => `<div class="row ${x.data.d ? 'muted' : ''}"><button class="check ${x.data.d ? 'on' : ''}" data-li="${x.id}">${x.data.d ? '✓' : ''}</button><span style="flex:1;${x.data.d ? 'text-decoration:line-through' : ''}">${esc(x.data.t)}</span><button class="del" data-del="${x.id}">✕</button></div>`).join('')}</div></div>`; }).join('')}
        <p class="muted">${T("بالبوطونة + كتزيد حاجة لشي ليستة، ولا ليستة جديدة.")}</p>` },
    cal: { ic: '📅', t: T("الكاليندي"), sub: T("التذكيرات والمناسبات ديال الشهر"), html: () => remindersScr('cal') },
    play: { ic: '🎯', t: T("نلعبو"), sub: T("شكون كيعرف الآخر كثر؟"), tab: 'play' },
    mem: { ic: '📸', t: T("الذكريات"), sub: T("{0} ذكريات", all('mem').length), tab: 'mem' },
    gift: { ic: '🎁', t: T("الهدايا"), sub: T("الليستة السرية ديال الهدايا"), tab: 'gift' },
    deen: { ic: '🤲', t: T("الأذكار"), sub: T("{0} تذكيرات خدامين", Object.values(pv.adhkar || {}).filter(Boolean).length),
      html: () => `<div class="card"><div class="row between"><h3>${T("الأذكار مع بعضياتنا")}</h3><span class="pill ok">${T("تذكير ليك")}</span></div>
        <p style="margin:8px 0;font-size:16px;line-height:1.9">﴿رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا﴾ <span class="muted">${T("الفرقان 74")}</span></p>${LANG === 'en' ? '<p class="muted" style="margin:0 0 8px;font-size:13px">“Our Lord, grant us from among our spouses and offspring comfort to our eyes, and make us leaders of the righteous.”</p>' : ''}
        <div class="list" style="gap:6px">${ADHKAR.map(([k, l, t]) => `<div class="row between"><span>${T(l)} · <span class="num">${t}</span></span><button class="tog ${(pv.adhkar || {})[k] ? 'on' : ''}" data-adh="${k}" aria-label="${T(l)}"><i></i></button></div>`).join('')}</div>
        ${o ? `<button class="btn ghost" style="margin-top:10px" data-sig="${T("🤲 دعي معايا")}">🤲 ${T(g(o, "قول ل{0} يدعي معاك", "قول ل{0} تدعي معاك"), esc(nm(o)))}</button>` : ''}</div>` },
    set: { ic: '⚙️', t: T("الإعدادات"), sub: T("التواريخ، القفل، الإشعارات"),
      html: () => settingsScr() }
  };
  const cur = sec[S.usSec];
  if (cur) return `<div class="row" style="gap:8px"><button class="iconb" data-sec="" aria-label="${T("رجوع")}">${LANG === 'en' ? '←' : '→'}</button><h2>${cur.ic} ${cur.t}</h2></div>${cur.html()}`;
  return `<h2>${T("المزيد")}</h2><div class="hub">${Object.entries(sec).map(([k, x]) => `<button class="tile" ${x.tab ? `data-tab="${x.tab}"` : `data-sec="${k}"`}><span class="ic">${x.ic}</span><b>${x.t}</b><span class="muted">${x.sub}</span></button>`).join('')}</div>`;
}
const langSeg = () => `<div class="seg lang">${LANGS.map(([k, l]) => `<button type="button" class="${LANG === k ? 'on' : ''}" data-lang="${k}">${l}</button>`).join('')}</div>`;
function settingsScr() {
  const v = ME(), st = settings(), pv = profile(v), me = member(v);
  const pushOk = 'PushManager' in window && CFG.VAPID_PUBLIC_KEY;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return `<div class="card"><h3>${T("اللغة")}</h3><div style="margin-top:8px">${langSeg()}</div></div>
  <div class="card"><h3>${T("التواريخ ديالنا")}</h3>
    <div class="setrow"><span>${T("أول نهار تعارفنا")}</span>${isYr(st.start) ? `<input type="number" inputmode="numeric" id="s-startY" min="1950" max="${today().getFullYear()}" placeholder="2020" value="${esc(st.start)}" style="width:110px">` : `<input type="date" id="s-start" value="${esc(st.start || '')}">`}</div>
    <label class="setrow" style="justify-content:flex-start;gap:8px;padding-top:0"><input type="checkbox" id="s-yronly" ${isYr(st.start) ? 'checked' : ''}><span class="muted">${T("ما عاقلش على النهار، غير العام")}</span></label>
    <div class="setrow"><span>${T("نهار الخطبة")}</span><input type="date" id="s-khetba" value="${esc(st.khetba || '')}"></div>
    <div class="setrow"><span>${T("نهار الزواج")}</span><input type="date" id="s-wedding" value="${esc(st.wedding || '')}"></div>
    <div class="setrow"><span>${T("العداد يبين")}</span><select id="s-fmt">${[['y', T("العام فقط")], ['ym', T("العام والشهر")], ['ymd', T("العام والشهر والنهار")]].map(([k, l]) => `<option value="${k}" ${(st.fmt || 'ym') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="setrow"><span>${T("عيد ميلادي")}</span><input type="date" id="s-bday" value="${esc(pv.bday || '')}"></div></div>
  <div class="card"><h3>${T("أنا")}</h3>
    <div class="setrow"><span>${T("السمية")}</span><input id="s-name" value="${esc(me.name || '')}"></div>
    <div class="setrow"><span>${T("نتا/نتي")}</span><select id="s-gender"><option value="m" ${me.gender === 'm' ? 'selected' : ''}>${T("راجل")}</option><option value="f" ${me.gender === 'f' ? 'selected' : ''}>${T("مرا")}</option></select></div></div>
  <div class="card"><div class="row between"><h3>${T("الإشعارات")}</h3><button class="btn ${S.pushOn ? 'ghost' : ''}" data-act="push" style="padding:6px 12px;font-size:13px">${S.pushOn ? T("خدامين ✓") : T("شعل")}</button></div>${CLOUD && PARTNER() ? `<button class="btn ghost full" style="margin-top:10px" data-act="testpush">🔔 ${T("جرّب: صيفط إشعار لـ{0}", nm(PARTNER()))}</button>` : ''}
    <p class="muted" style="margin:6px 0 0">${!CLOUD ? T("فالنسخة التجريبية الإشعارات كتبان غير فالتطبيق.") : !pushOk ? T("هاد المتصفح ما كيدعمش الإشعارات.") : !standalone && /iPhone|iPad/.test(navigator.userAgent) ? T("فالآيفون: زيد التطبيق للشاشة الرئيسية الأول (Partager ← Sur l'écran d'accueil)، ومن تما شعل الإشعارات.") : T("باش توصلك الإشارات والتذكيرات حتى إلا كان التطبيق مسدود.")}</p></div>
  <div class="card"><div class="row between"><h3>${T("قفل التطبيق")}</h3><button class="tog ${DB.meta.pin ? 'on' : ''}" data-act="lock" aria-label="${T("قفل")}"><i></i></button></div>
    <p class="muted" style="margin:4px 0 0">${T("كود ديال 4 أرقام كيتسول ملي يتحل التطبيق فهاد التيليفون.")}</p></div>
  <div class="card"><h3>${T("الحساب والربط")}</h3>
    ${CLOUD ? `<p class="muted" style="margin:4px 0 8px">${T("داخل ب")} ${esc(S.user && S.user.email || '')}</p>
    <div class="row between"><span>${T("كود الربط")}</span><span class="pill num" style="font-size:15px;letter-spacing:2px">${esc(DB.meta.code || '')}</span></div>
    <div class="row between" style="margin-top:8px"><span class="sync ${S.sync}"><i></i>${S.sync === 'busy' ? T("كنزامن...") : S.sync === 'err' ? T("مشكل فالمزامنة") : T("كلشي محفوظ")}</span><button class="btn ghost" data-act="syncnow" style="padding:5px 10px;font-size:13px">${T("زامن دابا")}</button></div>
    <button class="btn ghost" style="margin-top:10px" data-act="signout">${T("خرج من الحساب")}</button>`
    : `<p class="muted" style="margin:4px 0 8px">${T("هادي نسخة تجريبية فتيليفون واحد. باش تولي مشتركة بين جوج تيليفونات خاص الإعدادات ديال Supabase.")}</p><button class="btn ghost" data-act="reset">${T("رجع المثال للأصل")}</button>`}</div>`;
}

// ---------- bell (notifications + this week) ----------
function bellInfo() {
  const o = PARTNER(), seen = DB.meta.seen || 0, inb = inbox();
  const week = [];
  all('reminder').forEach(r => { const n = nextOcc(r.data); const k = n ? daysUntil(n) : 99; if (k >= 0 && k <= 7 && !(r.data.done && r.data.rep === 'once')) week.push({ ic: '⏰', t: r.data.t, sub: k === 0 ? T("اليوم") : k === 1 ? T("غدا") : T("بعد {0} أيام", k), go: 'rem:rem', k }); });
  const st = settings(), po = o ? profile(o) : {};
  [['❤️ ' + T("ذكرى الزواج"), st.wedding], ['💍 ' + T("ذكرى الخطبة"), st.khetba], ['🤝 ' + T("ذكرى التعارف"), fullDate(st.start)], o && ['🎂 ' + T("عيد ميلاد {0}", nm(o)), po.bday]].filter(x => x && x[1]).forEach(([t, d]) => { const k = nextYearly(d); if (k <= 7) week.push({ ic: '', t, sub: k === 0 ? T("اليوم!") : T("بعد {0} أيام", k), go: 'rem:rem', k }); });
  week.sort((a, b) => a.k - b.k);
  const wishes = o ? all('wish').filter(w => w.owner === o && !get('bought:' + w.id)).length : 0;
  const mt = myTasks().length; if (o && mt) week.unshift({ ic: '✅', t: T("{0} مهام عندك", mt), sub: T("شوفهم"), go: 'rem:tasks', k: -1 });
  if (wishes) week.push({ ic: '🎁', t: T(g(o, "{0} هدايا طلبهم {1}", "{0} هدايا طلباتهم {1}"), wishes, nm(o)), sub: T("مازال ما شريتيهمش"), go: 'gift' });
  return { fresh: inb.filter(e => e.data.at > seen), old: inb.filter(e => e.data.at <= seen).slice(0, 10), week };
}
function bellSheet() {
  const bn = bellInfo(), tm = at => { const dt = new Date(at); return dt.toDateString() === new Date().toDateString() ? dt.toTimeString().slice(0, 5) : fmtDate(dt.toISOString().slice(0, 10)); };
  const row = (n, isNew) => `<div class="nrow ${isNew ? 'new' : ''}"><span>${esc(n.data.text)}</span><span class="muted num">${tm(n.data.at)}</span></div>`;
  const bg = sheet(`<h2>${T("الإشعارات")}</h2>
    ${bn.week.length ? `<div class="muted nh">${T("هاد السيمانة")}</div><div class="nlist">${bn.week.map(w => `<button type="button" class="nrow go" data-go="${w.go}"><span>${w.ic} ${esc(w.t)}</span><span class="muted">${w.sub} ${LANG === 'en' ? '›' : '‹'}</span></button>`).join('')}</div>` : ''}
    ${bn.fresh.length ? `<div class="muted nh">${T("جديد")}</div><div class="nlist">${bn.fresh.map(n => row(n, 1)).join('')}</div>` : ''}
    ${bn.old.length ? `<div class="muted nh">${T("قبل")}</div><div class="nlist">${bn.old.map(n => row(n)).join('')}</div>` : ''}
    ${!bn.week.length && !bn.fresh.length && !bn.old.length ? T("<p class=\"muted\" style=\"text-align:center;padding:24px 0\">ما كاين والو جديد ✨</p>") : ''}`, null);
  bg.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; const [gt, gs] = b.dataset.go.split(':'); S.tab = gt; if (gs) S.remTab = gs; S.pick = null; close(); scrollTo(0, 0); render(); });
  if (bn.fresh.length) { DB.meta.seen = Date.now(); save(); }
}
function moodSheet() {
  const pv = profile(ME());
  const bg = sheet(`<h2>${T("المود ديال النهار")}</h2>
    <div class="moods" style="margin-top:8px">${MOODS.map(m => `<button type="button" class="${pv.mood === m ? 'on' : ''}" data-mood="${m}"><span class="e">${MIC[m]}</span>${T(m)}</button>`).join('')}</div>
    <h2 style="margin-top:14px">${T("دابا أنا...")}</h2>
    <div class="moods" style="margin-top:8px">${NOW.map(m => `<button type="button" class="${pv.now === m ? 'on' : ''}" data-now="${m}"><span class="e">${MIC[m]}</span>${T(m)}</button>`).join('')}</div>
    ${PARTNER() ? `<p class="muted" style="margin:8px 0 0">${T(g(PARTNER(), "{0} كيوصلو إشعار ملي تبدل.", "{0} كيوصلها إشعار ملي تبدل."), esc(nm(PARTNER())))}</p>` : ''}`, null);
  bg.addEventListener('click', e => { const b = e.target.closest('[data-mood],[data-now]'); if (!b) return; close(); setMood(b.dataset.mood, b.dataset.now); render(); });
}
function setMood(mood, now) {
  const v = ME(), o = PARTNER();
  if (mood) { setProfile({ mood }); if (o) { notifyPartner(() => `${nm(v)} ${T("بدل المود ديال النهار:")} ${mi(mood)}`); toast(T("وصل إشعار ل{0}", nm(o))); } }
  if (now) { setProfile({ now, nowAt: hm() }); if (o) { notifyPartner(() => `${nm(v)} ${T("دابا:")} ${mi(now)}`); toast(T("وصل إشعار ل{0}", nm(o))); } }
}

// ---------- render ----------
function render() {
  const app = $('app'), tabs = $('tabs'), fab = $('fab');
  if (CLOUD && S.gate) { app.innerHTML = gateScreen(); tabs.parentElement.hidden = true; fab.hidden = true; return; }
  tabs.parentElement.hidden = false;
  if (CLOUD && ME() && DB.meta.couple && profile(ME()).lang !== LANG) setProfile({ lang: LANG });   // so the partner's notifications reach me in my language
  const scr = { home, love: loveScr, rem: todoScr, play: () => `<div class="row" style="gap:8px"><button class="iconb" data-tab="us" aria-label="${T("رجوع")}">${LANG === 'en' ? '←' : '→'}</button><h2>🎯 ${T("نلعبو")}</h2></div><p class="muted" style="margin-top:-4px">${T("شكون كيعرف الآخر كثر؟")}</p>${quizCard()}${myCqList()}`, gift: gifts, mem: memories, us }[S.tab]();
  const sw = !CLOUD ? `<div class="who" role="group" aria-label="${T("شوف التطبيق من تيليفون")}">${DB.members.map(m => `<button class="${S.demoMe === m.user_id ? 'on' + (m.gender === 'f' ? ' h' : '') : ''}" data-demo="${m.user_id}">${esc(m.name)}</button>`).join('')}</div>` : `<span class="sync ${S.sync}"><i></i>${S.sync === 'busy' ? T("كنزامن") : S.sync === 'err' ? T("ما تزامنش") : S.sync === 'off' ? T("بلا انترنت") : ''}</span>`;
  const v = ME(), o = PARTNER();
  const avs = `<div class="avs">${[v, o].filter(Boolean).map(id => `<img src="${face(id)}" alt="${esc(nm(id))}">`).join('')}</div>`;
  const bn = bellInfo(), badge = bn.fresh.length ? `<span class="badge num">${bn.fresh.length > 9 ? '9+' : bn.fresh.length}</span>` : (bn.week.length ? '<span class="badge dot"></span>' : '');
  app.innerHTML = `<div class="top">${avs}<div class="row" style="gap:8px"><button class="tpill" data-act="together"><span class="fl">${togetherIcon(settings())}</span><span class="tt">${esc(togetherText(settings()))}</span></button><button class="bell" data-act="bell" aria-label="${T("الإشعارات")}"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>${badge}</button></div></div>
    ${!CLOUD ? `<div class="sample"><span>${T("نسخة تجريبية: شوف من تيليفون")}</span>${sw}</div>` : (S.sync === 'err' || S.sync === 'off' ? `<div class="sample">${sw}</div>` : '')}${scr}`;
  tabs.innerHTML = TABS.map(([k, l]) => `<button class="${S.tab === k || (['gift', 'mem', 'play'].includes(S.tab) && k === 'us') ? 'on' : ''}" data-tab="${k}" aria-label="${T(l)}"><svg viewBox="0 0 24 24">${ICONS[k]}</svg><span>${T(l)}</span></button>`).join('');
  fab.hidden = S.tab === 'home' || S.tab === 'play' || S.tab === 'love' || (S.tab === 'rem' && (S.remTab || 'tasks') !== 'rem' && !PARTNER()) || (S.tab === 'us' && !['plan', 'money', 'sunday'].includes(S.usSec)) || (S.tab === 'gift' && !PARTNER());
}
function gateScreen() {
  if (!S.user) return `<div class="gate">${langSeg()}<img class="hero-img" src="${IMG.us}" alt=""><span class="brand">Your Love</span><p class="muted">${T("التطبيق الخاص بيكم بجوج: الأيام، التذكيرات، الهدايا، الذكريات...")}</p>
    <button class="gbtn" data-act="signin">${GLOGO} ${T("دخل بحساب Google")}</button>${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}</div>`;
  return `<div class="gate"><img class="hero-img" src="${IMG.us}" alt="" style="width:140px"><p>${T("مرحبا! شكون نتا/نتي؟")}</p>
   <div class="card"><label>${T("السمية ديالك")}<input id="g-name" value="${esc((S.user.user_metadata || {}).full_name ? S.user.user_metadata.full_name.split(' ')[0] : '')}"></label>
    <label>${T("نتا/نتي")}<select id="g-gender"><option value="m">${T("راجل")}</option><option value="f">${T("مرا")}</option></select></label></div>
   <div class="card"><b>${T("أول واحد فيكم؟")}</b><p class="muted" style="margin:0">${T("صاوب الكود وعطيه للشريك.")}</p><button class="btn" data-act="create">${T("صاوب كود جديد")}</button></div>
   <div class="card"><b>${T("الشريك عطاك كود؟")}</b><label>${T("الكود")}<input id="g-code" placeholder="HNA-1234" autocapitalize="characters"></label><button class="btn her" data-act="join">${T("دخل")}</button></div>
   ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}<button class="del" data-act="signout">${T("خرج من")} ${esc(S.user.email || '')}</button></div>`;
}
function drawHearts() {
  const c = $('hearts'); if (!c) return; const r = c.getBoundingClientRect(); c.width = r.width; c.height = r.height; const x = c.getContext('2d'); x.fillStyle = '#fff';
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 22; i++) {
    const px = rnd() * r.width, py = rnd() * r.height, s = 4 + rnd() * 10; x.beginPath(); x.moveTo(px, py + s * .3);
    x.bezierCurveTo(px, py, px - s, py, px - s, py + s * .3); x.bezierCurveTo(px - s, py + s * .7, px, py + s, px, py + s * 1.2);
    x.bezierCurveTo(px, py + s, px + s, py + s * .7, px + s, py + s * .3); x.bezierCurveTo(px + s, py, px, py, px, py + s * .3); x.fill();
  }
}

// ---------- add sheets ----------
async function shrink(file, max = 1400) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8));
  } finally { URL.revokeObjectURL(url); }
}
function addFor() {
  const v = ME(), o = PARTNER();
  if (S.tab === 'rem') return sheet(`<h2>${T("تذكير جديد")}</h2>
    <label>${T("شنو؟")}<input id="f-t" name="t" required placeholder="${T("مثلا: نعيطو لجدة")}"></label>
    <div class="grid2"><label>${T("النهار")}<input id="f-d" name="date" type="date" value="${todayISO()}" required></label><label>${T("الساعة")}<input id="f-h" name="time" type="time" value="09:00" required></label></div>
    <label>${T("التكرار")}<select id="f-r" name="rep">${Object.entries(REP).map(([k, l]) => `<option value="${k}">${T(l)}</option>`).join('')}</select></label>`,
    f => { put('reminder', { t: f.t, date: f.date, time: f.time, rep: f.rep, done: false }); if (o) notifyPartner(() => `🔔 ${nm(v)} ${T("زاد تذكير:")} ${f.t}`); toast(T("تزاد، ويوصلكم بجوج فالوقت")); });
  if (S.tab === 'gift') return sheet(`<h2>${S.giftTab === 'wish' ? T("هدية بغيتيها من عند {0}", esc(nm(o))) : T("فكرة هدية سرية")}</h2>
    <label>${T("الحاجة")}<input id="f-g" name="t" required></label><label>${T("الثمن التقريبي (درهم)")}<input id="f-p" name="price" type="number" inputmode="numeric" value="200"></label>`,
    f => { if (S.giftTab === 'wish') { put('wish', { t: f.t, price: +f.price || 0 }); toast(T("تصيفطات لليستة السرية ديال {0}", nm(o))); } else { put('secret', { t: f.t, price: +f.price || 0, got: false }, { private: true }); toast(T("تزادت، ما كيشوفهاش حد غيرك")); } });
  if (S.tab === 'mem') return sheet(`<h2>${T("ذكرى جديدة")}</h2>
    <label>${T("العنوان")}<input id="f-mt" name="t" required></label><label>${T("التاريخ")}<input id="f-md" name="date" type="date" value="${todayISO()}"></label>
    <label>${T("شنو وقع؟")}<textarea id="f-mn" name="n" rows="3"></textarea></label><label>${T("تصويرة (اختيارية)")}<input id="f-mp" name="photo" type="file" accept="image/*"></label>`,
    async (f, form) => {
      const file = form.querySelector('#f-mp').files[0], data = { t: f.t, date: f.date, n: f.n };
      if (file) {
        toast(T("كنحمل التصويرة..."));
        const blob = await shrink(file, CLOUD ? 1400 : 700);
        if (sb && DB.meta.couple) {
          const path = `${DB.meta.couple}/${uuid()}.jpg`;
          const { error } = await sb.storage.from('memories').upload(path, blob, { contentType: 'image/jpeg' });
          if (error) { toast(T("ما تحملاتش التصويرة: ") + error.message); return false; }
          data.photo = path;
        } else data.photoData = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
      }
      put('mem', data); if (o) notifyPartner(() => `📸 ${nm(v)} ${T("زاد ذكرى:")} ${f.t}`);
    });
  if (S.tab === 'us' && S.usSec === 'plan') {
    const lists = [...new Set([...LISTS, ...all('li').map(x => x.data.list)])];
    return sheet(`<h2>${T("زيد فليستة")}</h2><label>${T("الليستة")}<select id="f-l" name="l">${lists.map(k => `<option value="${esc(k)}">${esc(T(k))}</option>`).join('')}<option value="__new">${T("+ ليستة جديدة")}</option></select></label>
      <label>${T("سمية الليستة الجديدة (إلا اخترتي جديدة)")}<input id="f-ln" name="ln"></label><label>${T("الحاجة")}<input id="f-lt" name="t" required></label>`,
      f => { const list = f.l === '__new' ? (f.ln || '').trim() : f.l; if (!list) { toast(T("كتب سمية الليستة")); return false; } put('li', { list, t: f.t, d: false }); });
  }
  if (S.tab === 'us' && S.usSec === 'money') return openDebt();
  if (S.tab === 'us' && S.usSec === 'sunday') return sheet(`<h2>${T("موضوع ل{0}", esc(sessName()))}</h2><label>${T("شنو بغيتي تهضر عليه ولا تتفكرو؟")}<textarea name="t" rows="3" required></textarea></label>`, f => addTopic(f.t.trim()));
}
function openDebt() {
  const v = ME(), o = PARTNER(); if (!o) return;
  sheet(`<h2>${T("دين جديد")}</h2>
    <label>${T("شكون سلف لشكون؟")}<select id="f-dw" name="w"><option value="me">${T("أنا سلفت ل{0}", esc(nm(o)))}</option><option value="o">${T(g(o, "{0} سلف ليا", "{0} سلفات ليا"), esc(nm(o)))}</option></select></label>
    <label>${T("المبلغ (درهم)")}<input id="f-da" name="a" type="number" inputmode="decimal" required></label><label>${T("على شنو؟")}<input id="f-dn" name="n" required placeholder="${T("مثلا: الكادو ديال ماما")}"></label>`,
    f => { put('debt', { from: f.w === 'me' ? v : o, amt: +f.a, n: f.n, date: todayISO(), paid: false }); notifyPartner(() => `💰 ${nm(v)} ${T("زاد دين:")} ${f.a} ${T("درهم")} (${f.n})`); toast(T("تزاد، و{0} وصلو إشعار", nm(o))); });
}

// ---------- lock ----------
async function hashPin(pin) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hna:' + pin)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); }
function lockScreen(mode) {
  const L = document.createElement('div'); document.body.appendChild(L); let code = '', first = null;
  const draw = msg => {
    L.innerHTML = `<div class="lock"><span class="brand" style="font-size:44px">${T("حْنا")}</span><p>${msg || (mode === 'set' ? (first ? T("عاود الكود") : T("ختار كود ديال 4 أرقام")) : T("دخل الكود"))}</p>
    <div class="dots">${[0, 1, 2, 3].map(i => `<i class="${i < code.length ? 'f' : ''}"></i>`).join('')}</div>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, mode === 'set' ? '✕' : '', 0, '⌫'].map(k => `<button data-k="${k}" ${k === '' ? 'disabled style="visibility:hidden"' : ''}>${k}</button>`).join('')}</div></div>`;
    L.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
      const k = b.dataset.k;
      if (k === '✕') { L.remove(); return; }
      if (k === '⌫') code = code.slice(0, -1); else code += k;
      if (code.length === 4) {
        if (mode === 'set') {
          if (!first) { first = code; code = ''; return draw(); }
          if (first === code) { DB.meta.pin = await hashPin(code); save(); L.remove(); toast(T("القفل خدام")); render(); return; }
          first = null; code = ''; return draw(T("ما تطابقوش، عاود"));
        }
        if (await hashPin(code) === DB.meta.pin) { L.remove(); return; }
        code = ''; return draw(T("الكود غالط"));
      }
      draw(msg);
    });
  };
  draw();
}

// ---------- events ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.closest('.sheet') || b.closest('.lock')) return; const d = b.dataset, v = ME(), o = PARTNER();
  if (d.tab) { S.pick = null; S.tab = d.tab; if (d.tab === 'us') S.usSec = ''; scrollTo(0, 0); }
  else if (d.sec !== undefined) { S.pick = null; S.usSec = d.sec; S.lastGuess = null; scrollTo(0, 0); }
  else if (d.demo) { S.pick = null; S.demoMe = d.demo; S.lastGuess = null; setTimeout(popNewest, 400); }
  else if (d.mood || d.now) { setMood(d.mood, d.now); }
  else if (d.sig) { notifyPartner(() => `${nm(v)}: ${d.sig}`); sent(T("تصيفطات!"), d.sig + ' · ' + T("وصلات ل{0}", nm(o))); return; }
  else if (d.act === 'customsig') { sheet(`<h2>${T("إشارة ديالك")}</h2><label>${T("الكلمة اللي توصل")}<input id="f-sig" name="t" required placeholder="${T("مثلا: جيب معاك الخبز")}"></label>`, f => { put('mysig', { t: f.t }, { private: true }); notifyPartner(() => `${nm(v)}: ${f.t}`); setTimeout(() => sent(T("تصيفطات!"), T("وتزادت للإشارات ديالك")), 50); }, T("صيفط")); return; }
  else if (d.act === 'peacenew') {
    sheet(`<h2>🕊️ ${T("طلب الصلح ل{0}", dear(o))}</h2><p class="muted" style="margin:0">${T("ختار وحدة ولا بزاف، ولا كتب ديالك.")}</p>
      <div class="chips">${PEACE.map(t => `<button type="button" class="chip multi">${esc(T(t))}</button>`).join('')}</div>
      <label>${T("كلمة من عندك (اختيارية)")}<textarea id="f-peace" name="text" rows="2" placeholder="${T("مثلا: سمح ليا على البارح، ما كانش قصدي")}"></textarea></label>`,
      f => { const reasons = [...document.querySelectorAll('.chip.multi.on')].map(c => c.textContent); if (!reasons.length && !(f.text || '').trim()) { toast(T("ختار شي حاجة ولا كتب كلمة")); return false; }
        put('peace', { to: o, reasons, text: (f.text || '').trim(), status: 'pending', at: Date.now() }); notifyPartner(() => `🕊️ ${T(g(v, "{0} باغي تتصالحو:", "{0} باغية تتصالحو:"), nm(v))} ${reasons[0] || f.text}`); setTimeout(() => sent(T("طلب الصلح تصيفط 🕊️"), T("إن شاء الله تتصالحو ❤")), 50); }, T("صيفط"));
    document.querySelectorAll('.chip.multi').forEach(c => c.onclick = () => c.classList.toggle('on'));
    return;
  }
  else if (d.peace) { const [id, ans] = d.peace.split('|'); put('peace', { status: ans }, { id }); notifyPartner(() => ans === 'yes' ? '❤ ' + T(g(v, "{0} قبل الصلح! تصالحتو 🎉", "{0} قبلات الصلح! تصالحتو 🎉"), nm(v)) : '🤍 ' + T(g(v, "{0} محتاج شوية الوقت", "{0} محتاجة شوية الوقت"), nm(v))); if (ans === 'yes') toast(T("الله يخليكم لبعضياتكم ❤")); }
  else if (d.memo) { const x = get(d.memo); if (!x) return;
    const bg = sheet(`${x.data.photo || x.data.photoData ? `<div class="ph" data-pid="${x.id}" style="height:260px;margin:0"></div>` : ''}<div class="row between"><h2>${esc(x.data.t)}</h2><span class="muted">${fmtDate(x.data.date, true)}</span></div>
      ${x.data.n ? `<p style="margin:0">${esc(x.data.n)}</p>` : ''}<p class="muted" style="margin:0">${T(g(x.owner, "زادها {0}", "زادتها {0}"), esc(nm(x.owner)))}</p><button type="button" class="del" data-del2="${x.id}" style="align-self:flex-start">${T("مسح هاد الذكرى")}</button>`, null);
    loadPhotos(); bg.querySelector('[data-del2]').onclick = () => { close(); setTimeout(() => { const b2 = document.createElement('button'); b2.dataset.del = x.id; document.body.appendChild(b2); b2.click(); b2.remove(); }, 50); };
    return; }
  else if (d.act === 'together') {
    const st = settings(), cs = counters(st); if (!cs.length) { S.tab = 'us'; S.usSec = 'set'; render(); return; }
    popup(`<div style="text-align:center"><img src="${IMG.us}" alt="" style="width:120px"><h2 style="margin:4px 0 10px">${T("مع بعضياتنا هادي")}</h2></div>
      ${cs.map(([l, dt, ic]) => { const s = since(dt); return `<div class="card" style="padding:12px"><div class="row between"><b>${ic} ${l}</b><span class="muted">${s.yo ? esc(dt) : fmtDate(dt, true)}</span></div>
        <div class="grid2" style="grid-template-columns:repeat(${s.yo ? 1 : 3},1fr);margin-top:8px">${(s.yo ? [[s.y, T("عام")]] : [[s.y, T("عام")], [s.m, T("شهر")], [s.d, T("يوم")]]).map(([n, u]) => `<div style="text-align:center"><b class="num" style="font-size:24px;color:var(--accent)">${n}</b><div class="muted">${u}</div></div>`).join('')}</div>
        ${s.yo ? '' : `<div class="muted" style="text-align:center;margin-top:4px">${T("{0} نهار فالمجموع", s.total.toLocaleString(LOC()))}</div>`}</div>`; }).join('')}<button type="button" class="btn ghost full" data-close>${T("سد")}</button>`, { emo: '❤️', tone: 'love' });
    return;
  }
  else if (d.lang) { LANG = d.lang; try { localStorage.setItem('hna.lang', LANG); } catch (err) { /* ignore */ } applyLang(); if (ME() && (!CLOUD || !S.gate)) setProfile({ lang: LANG }); }
  else if (d.act === 'seen') { DB.meta.seen = Date.now(); save(); }
  else if (d.act === 'bell') { bellSheet(); return; }
  else if (d.act === 'mymood') { moodSheet(); return; }
  else if (d.act === 'note') {
    sheet(`<h2>${T("كلمة ل{0}", dear(o))}</h2><p class="muted" style="margin:0">${T("ختار جملة واجدة، ولا كتب ديالك.")}</p>
      <div class="chips">${[...all('mynote').map(x => x.data.t), ...NOTES.map(t => T(t))].map(t => `<button type="button" class="chip">${esc(t)}</button>`).join('')}</div>
      <label>${T("الكلمة")}<textarea id="f-note" name="n" rows="3" required></textarea></label>
      <label class="row" style="flex-direction:row;gap:8px"><input type="checkbox" id="f-keep" name="keep"> ${T("حفظ هاد الجملة فالجمل ديالي")}</label>`,
      f => { setProfile({ note: f.n }); if (f.keep && !NOTES.some(n => n === f.n || T(n) === f.n) && !all('mynote').some(x => x.data.t === f.n)) put('mynote', { t: f.n }, { private: true }); notifyPartner(() => '💌 ' + T(g(v, "{0} كتب ليك كلمة", "{0} كتبات ليك كلمة"), nm(v))); setTimeout(() => sent(T("الكلمة ديالك تصيفطات!")), 50); }, T("صيفط"));
    document.querySelectorAll('.chip').forEach(c => c.onclick = () => { $('f-note').value = c.textContent; document.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); });
    return;
  }
  else if (d.act === 'answer') { sheet(`<h2>${T("الجواب ديالك")}</h2><label>${T(QUESTIONS[Math.floor(today() / 864e5) % QUESTIONS.length])}<textarea id="f-ans" name="a" rows="2" required></textarea></label>`, f => { put('qa', { day: todayISO(), a: f.a }, { id: `qa:${todayISO()}:${v}` }); if (o) { notifyPartner(() => '❓ ' + T(g(v, "{0} جاوب على سؤال اليوم", "{0} جاوبات على سؤال اليوم"), nm(v))); setTimeout(() => sent(T("الجواب ديالك تصيفط!")), 50); } }, T("جاوب")); return; }
  else if (d.cal) { const m = (S.marks || {})[d.cal]; $('calinfo').textContent = d.cal + ': ' + (m ? m.join(T("، ")) : T("والو فهاد النهار")); return; }
  else if (d.done) { const r = get(d.done); put('reminder', { done: !r.data.done }, { id: r.id }); }
  else if (d.del) { const it = get(d.del); if (!it) return; const bg = sheet(`<h2>${T("نمسح \"{0}\"؟", esc(it.data.t || it.data.n || ''))}</h2>`, () => { del(it.id); toast(T("تمسح")); }, T("مسح")); bg.querySelector('[type=submit]').style.background = 'var(--accent)'; return; }
  else if (d.gtab) { S.giftTab = d.gtab; }
  else if (d.got) { const [k, id] = d.got.split('|'); if (k === 'w') { const bid = 'bought:' + id; if (get(bid)) del(bid); else put('bought', { ref: id }, { id: bid, private: true }); } else { const s = get(id); put('secret', { got: !s.data.got }, { id }); } toast(T(g(o, "مخبية، {0} ما غادي يعرف والو", "مخبية، {0} ما غادي تعرف والو"), nm(o))); }
  else if (d.rtab) { S.remTab = d.rtab; }
  else if (d.addtopic) { addTopic(d.addtopic); }
  else if (d.act === 'touchnext') { S.touchShift = (S.touchShift || 0) + 1; }
  else if (d.say !== undefined) { sheet(`<h2>💐 ${T("رسالة ل{0}", esc(nm(o)))}</h2><p class="muted" style="margin:0">${T("بدل فيها كيف بغيتي. ما كتتصيفط حتى تضغط صيفط.")}</p><label>${T("الرسالة")}<textarea name="t" rows="3" required>${esc(d.say)}</textarea></label>`, f => sendLove(f.t.trim()), T("صيفط ❤")); return; }
  else if (d.dodid) { put('deed', { t: d.dodid, at: Date.now() }); if (todayTouch() && todayTouch()[1] === d.dodid) put('ln', { day: todayISO() }, { id: `ln:${v}:${todayISO()}`, private: true }); notifyPartner(() => `💡 ${T("{0}: {1} ❤", nm(v), T(d.dodid))}`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.ciask) { const c = CHECKINS.find(c => c.k === d.ciask), q = c.q[fem(o) ? 1 : 0]; put('ci', { k: c.k, q, to: o, at: Date.now() }); notifyPartner(() => `💬 ${nm(v)}: ${T(q)}`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.cians) { const [id, a] = d.cians.split('|'); const x = get(id); if (!x) return; put('ci', { ans: a, ansAt: Date.now() }, { id }); notifyPartner(() => `💬 ${nm(v)}: ${T(a)} (${T(x.data.q)})`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.ciown) { const x = get(d.ciown); sheet(`<h2>💬 ${esc(T(x.data.q))}</h2><label>${T("الجواب")}<input name="a" required></label>`, f => { put('ci', { ans: f.a.trim(), ansAt: Date.now() }, { id: x.id }); notifyPartner(() => `💬 ${nm(v)}: ${f.a.trim()} (${T(x.data.q)})`); }, T("صيفط")); return; }
  else if (d.tog) { put('tog', { t: d.tog, at: Date.now(), ok: false }); notifyPartner(() => `🤝 ${T("{0} سجل: {1}. أكد باش تزيدو +1 ❤", nm(v), T(d.tog))}`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.togok) { const x = get(d.togok); put('tog', { ok: true, okAt: Date.now() }, { id: d.togok }); notifyPartner(() => `🤝 ${T(g(v, "{0} أكد: {1} (+1 لكل واحد)", "{0} أكدات: {1} (+1 لكل واحد)"), nm(v), T(x.data.t))}`); }
  else if (d.pc) { const [pid, k] = d.pc.split('|'), id = pcId(pid, k), cur = get(id), pet = get(pid);
    if (cur) { if (cur.data.by !== v) { toast(T("{0} ديجا دارها ✓", nm(cur.data.by))); return; } del(id); }
    else { put('pcare', { by: v, at: Date.now(), day: todayISO(), pet: pid, k }, { id }); const all4 = pet && !petPending(pet).length; if (all4) toast('✨ ' + T("{0} مهني اليوم", pet.data.name)); } }
  else if (d.petedit) { petForm(get(d.petedit)); return; }
  else if (d.act === 'addpet') { petForm(null); return; }
  else if (d.petquick) { const [name, sp, born, got] = d.petquick.split('|'); petForm(null); const f = document.querySelector('#layer form'); f.name.value = name; f.sp.value = sp; f.born.value = born; f.got.value = got; return; }
  else if (d.llpick) { const cur = S.llPick || [...llOf(v)]; const i = cur.indexOf(d.llpick); if (i >= 0) cur.splice(i, 1); else { cur.push(d.llpick); if (cur.length > 2) cur.shift(); } S.llPick = cur; }
  else if (d.act === 'llsave') { const ll = S.llPick || llOf(v); if (!ll.length) return; setProfile({ ll }); S.llPick = null; S.llEdit = false; notifyPartner(() => `💘 ${T(g(v, "{0} قال شنو كيخليه يحس بالحب أكثر", "{0} قالت شنو كيخليها تحس بالحب أكثر"), nm(v))}`); }
  else if (d.act === 'lledit') { S.llEdit = true; S.llPick = [...llOf(v)]; }
  else if (d.act === 'showrep') { S.showRep = true; }
  else if (d.juz) { const id = `juz:${ramKey()}:${d.juz}`, x = get(id); if (x) { if (x.owner === v) del(id); else return; } else { put('juz', { n: +d.juz }, { id }); notifyPartner(() => `📖 ${T(g(v, "{0} قرا الجزء {1} ❤", "{0} قرات الجزء {1} ❤"), nm(v), d.juz)}`); } }
  else if (d.act === 'claim') { const bg = sheet(`<h2>🎉 ${T("شنو بغيتي من عند {0}؟", esc(nm(o)))}</h2><div class="chips">${REWARDS.map(t => `<button type="button" class="chip" data-fill="${esc(T(t))}">${T(t)}</button>`).join('')}</div><label>${T("المكافأة")}<input id="f-rw" name="t" required></label>`,
      f => { put('reward', { choice: f.t.trim(), at: Date.now(), given: false }); notifyPartner(() => `🎉 ${T(g(v, "{0} عمر البار ديال الحب وبغا: {1}", "{0} عمرات البار ديال الحب وبغات: {1}"), nm(v), f.t.trim())}`); toast(T("وصل إشعار ل{0}", nm(o))); }, T("اختار"));
    bg.addEventListener('click', e => { const c = e.target.closest('[data-fill]'); if (c) bg.querySelector('#f-rw').value = c.dataset.fill; }); return; }
  else if (d.given) { const x = get(d.given); put('reward', { given: true }, { id: d.given }); notifyPartner(() => `🎁 ${T(g(v, "{0} عطاك: {1} ❤", "{0} عطاتك: {1} ❤"), nm(v), x.data.choice)}`); }
  else if (d.act === 'touchsend') { const tt = todayTouch(); sheet(`<h2>💐 ${T("رسالة ل{0}", esc(nm(o)))}</h2><p class="muted" style="margin:0">${T("بدل فيها كيف بغيتي. ما كتتصيفط حتى تضغط صيفط.")}</p><label>${T("الرسالة")}<textarea name="t" rows="3" required>${esc(T(tt[1]))}</textarea></label>`, f => sendLove(f.t.trim()), T("صيفط ❤")); return; }
  else if (d.act === 'touchdid') { const tt = todayTouch(); put('deed', { t: tt[1], at: Date.now() }); put('ln', { day: todayISO() }, { id: `ln:${v}:${todayISO()}`, private: true }); notifyPartner(() => `💡 ${T("{0}: {1} ❤", nm(v), T(tt[1]))}`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.taskok) { const x = get(d.taskok); if (!x) return; put('task', { ok: true }, { id: x.id }); notifyPartner(() => `❤ ${T(g(v, "{0} قبل: {1}", "{0} قبلات: {1}"), nm(v), x.data.t)}`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.tasktalk) { const x = get(d.tasktalk); if (!x) return; addTopic(askText(x)); toast(T("تزادت لـ{0}", sessName())); }
  else if (d.act === 'deed') { const bg = sheet(`<h2>💪 ${T("شنو درتي؟")}</h2><label>${T("الحاجة")}<input id="f-dd" name="t" required></label><div class="chips">${DEED_IDEAS.map(t => `<button type="button" class="chip" data-fill="${esc(T(t))}">${T(t)}</button>`).join('')}</div>`,
      f => { put('deed', { t: f.t.trim(), at: Date.now() }); notifyPartner(() => `💪 ${T("{0}: {1} ❤", nm(v), f.t.trim())}`); toast(T("وصل إشعار ل{0}", nm(o))); });
    bg.addEventListener('click', e => { const c = e.target.closest('[data-fill]'); if (c) bg.querySelector('#f-dd').value = c.dataset.fill; }); return; }
  else if (d.deedlove) { const x = get(d.deedlove); if (!x) return; put('deed', { loved: !x.data.loved }, { id: x.id }); if (!x.data.loved) notifyPartner(() => `❤️ ${T(g(v, "{0} عجبو: {1}", "{0} عجبها: {1}"), nm(v), x.data.t)}`); }
  else if (d.act === 'addthank') { addThank(); return; }
  else if (d.act === 'draw' || d.act === 'drawold') { const pool = jarFor(v).filter(x => d.act === 'draw' ? !x.data.drawn : x.data.drawn); if (!pool.length) return; const x = d.act === 'draw' ? pool.sort((a, b) => (a.data.at || 0) - (b.data.at || 0))[0] : pool[Math.floor(Math.random() * pool.length)]; S.drawn = x.id; if (!x.data.drawn) { put('thank', { drawn: true }, { id: x.id }); notifyPartner(() => `💌 ${T(g(v, "{0} قرا الشكر ديالك", "{0} قرات الشكر ديالك"), nm(v))}`); } render(); showThanks(x); return; }
  else if (d.topic) { const x = get(d.topic); put('topic', { d: !x.data.d }, { id: x.id }); }
  else if (d.go2) { const [gt, gs] = d.go2.split(':'); S.pick = null; S.tab = gt; if (gt === 'us') S.usSec = gs; else if (gs) S.remTab = gs; scrollTo(0, 0); }
  else if (d.task) { const x = get(d.task); if (!x) return; const id = `td:${x.id}:${periodKey(x.data.rep)}`;
    if (get(id)) del(id); else { put('tdone', { ref: x.id }, { id }); notifyPartner(() => `✅ ${T(g(v, "{0} دار: {1}", "{0} دارت: {1}"), nm(v), x.data.t)}${x.data.why ? ' ❤' : ''}`); toast(T("وصل إشعار ل{0}", nm(o))); } }
  else if (d.habit) { const h = get(d.habit); if (!h) return; const id = `hd:${h.id}:${v}:${periodKey(h.data.rep)}`;
    if (get(id)) del(id); else { put('hdone', { ref: h.id }, { id }); const bothDone = habitDone(h, o); notifyPartner(() => bothDone ? `🔥 ${T("درتوها بجوج: {0}", T(h.data.t))}` : `${h.data.ic || '⭐'} ${T(g(v, "{0} دار: {1}", "{0} دارت: {1}"), nm(v), T(h.data.t))}`); if (bothDone) toast('🔥 ' + T("درتوها بجوج!")); } }
  else if (d.addhabit) { const [ic, t] = d.addhabit.split('|'); addHabit(ic, t); }
  else if (d.adddeal) { addDeal(d.adddeal); }
  else if (d.deal) { put('deal', { ok: true }, { id: d.deal }); const x = get(d.deal); notifyPartner(() => `🤝 ${T(g(v, "{0} وافق: {1}", "{0} وافقات: {1}"), nm(v), T(x.data.t))}`); }
  else if (d.li) { const x = get(d.li); put('li', { d: !x.data.d }, { id: x.id }); }
  else if (d.debt) { const x = get(d.debt), nowPaid = !x.data.paid; put('debt', { paid: nowPaid }, { id: x.id }); if (nowPaid) notifyPartner(() => `✅ ${nm(v)} ${T("علم بلي تخلص:")} ${x.data.n}`); }
  else if (d.act === 'adddebt') { openDebt(); return; }
  else if (d.act === 'addgoal') { sheet(`<h2>${T("هدف جديد")}</h2><label>${T("شنو الهدف؟")}<input id="f-gt" name="t" required placeholder="${T("مثلا: فلوس السفر")}"></label><label>${T("شحال خاصنا (درهم)")}<input id="f-gn" name="need" type="number" inputmode="numeric" required></label><label>${T("شحال عندنا دابا")}<input id="f-gh" name="have" type="number" inputmode="numeric" value="0"></label>`, f => { put('goal', { t: f.t, need: +f.need, have: +f.have || 0 }); }); return; }
  else if (d.goaladd) { const gl = get(d.goaladd); sheet(`<h2>${T("زيد ل\"{0}\"", esc(gl.data.t))}</h2><label>${T("شحال (درهم)")}<input id="f-ga" name="a" type="number" inputmode="numeric" required></label>`, f => { put('goal', { have: Math.max(0, gl.data.have + +f.a) }, { id: gl.id }); if (o) notifyPartner(() => '🎯 ' + T("{0} زاد {1} درهم ل\"{2}\"", nm(v), f.a, gl.data.t)); }); return; }
  else if (d.act === 'idea') { let n; do { n = IDEAS[Math.floor(Math.random() * IDEAS.length)]; } while (n === S.idea); S.idea = n; }
  else if (d.pick !== undefined) { S.pick = +d.pick; }
  else if (d.goplay) { S.pick = null; S.tab = 'play'; scrollTo(0, 0); }
  else if (d.act === 'askq') {
    sheet(`<h2>💭 ${T("سؤال ل{0}", esc(nm(o)))}</h2><label>${T("السؤال")}<input name="q" required placeholder="${T("مثلا: شنو أكثر حاجة كتخوفك؟")}"></label>
      <p class="muted" style="margin:0;font-size:13px">${T("اختيارات (اختياري). إلا خليتيهم خاويين كتجاوب بالكتابة.")}</p>
      <div class="grid2">${[1, 2, 3, 4].map(i => `<input name="o${i}" placeholder="${i}">`).join('')}</div>`,
      f => { const opts = [f.o1, f.o2, f.o3, f.o4].map(x => (x || '').trim()).filter(Boolean); put('cq', { q: f.q.trim(), to: o, at: Date.now(), ...(opts.length >= 2 ? { opts } : {}) });
        notifyPartner(() => `💭 ${T(g(v, "{0} سولك: {1}", "{0} سولاتك: {1}"), nm(v), f.q.trim())}`); toast(T("وصل إشعار ل{0}", nm(o))); });
    return;
  }
  else if (d.cqans) { const x = get(d.cqans); if (!x) return; let ans;
    if (x.data.opts) { if (S.pick === null || S.pick === undefined) return; ans = x.data.opts[S.pick]; } else { ans = (($('cq-ans') || {}).value || '').trim(); if (!ans) { toast(T("كتب الجواب ديالك")); return; } }
    S.pick = null; put('cq', { ans, ansAt: Date.now() }, { id: x.id }); notifyPartner(() => `💭 ${T(g(v, "{0} جاوب على السؤال ديالك: {1}", "{0} جاوبات على السؤال ديالك: {1}"), nm(v), x.data.q)}`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.qsubmit) { const [kind, qid] = d.qsubmit.split('|'), a = S.pick; if (a === null || a === undefined) return; S.pick = null;
    if (kind === 'about') {
      const q = QUIZ.find(x => x.id === qid); let data = { qid, a, day: todayISO() };
      if (a === -1) { const t = ($('qz-other') || {}).value; if (!t || !t.trim()) { S.pick = -1; toast(T("كتب الجواب ديالك")); return; }
        const opts = q.a.slice(0, 3), at = Math.floor(Math.random() * 4); opts.splice(at, 0, t.trim()); data = { qid, a: at, opts, day: todayISO() }; }
      put('about', data, { id: `about:${qid}:${v}` });
      if (o) { notifyPartner(() => '🎯 ' + T(g(v, "{0} جاوب على سؤال جديد على راسو. خمن الجواب!", "{0} جاوبات على سؤال جديد على راسها. خمن الجواب!"), nm(v))); setTimeout(() => sent(T("الجواب تحفظ!"), T(g(o, "دابا {0} غادي يخمن", "دابا {0} غادي تخمن"), nm(o)) + ' 🎯'), 50); }
    } else { put('guess', { qid, a }, { id: `guess:${qid}:${v}` }); S.lastGuess = { qid, a }; } }
  else if (d.act === 'nextq') { S.lastGuess = null; }
  else if (d.qskip) { put('skip', { q: d.qskip }, { id: `skip:${d.qskip}:${v}`, private: true }); }
  else if (d.act === 'unskip') { all('skip').filter(x => x.owner === v).forEach(x => del(x.id)); }
  else if (d.adh) { const ad = Object.assign({}, profile(v).adhkar); ad[d.adh] = !ad[d.adh]; setProfile({ adhkar: ad }); if (ad[d.adh]) toast(CLOUD ? T("غادي يوصلك التذكير فالوقت") : T("فالنسخة الحقيقية كيوصلك إشعار فالوقت")); }
  else if (d.act === 'lock') { if (DB.meta.pin) { DB.meta.pin = null; save(); toast(T("القفل طافي")); } else { lockScreen('set'); return; } }
  else if (d.act === 'push') { await enablePush(); }
  else if (d.act === 'testpush') { await testPush(); return; }
  else if (d.act === 'reset') { seedDemo(); S.demoMe = 'A'; }
  else if (d.act === 'signin') { if (!sb) return; const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) { S.err = error.message; } }
  else if (d.act === 'signout') { await sb.auth.signOut().catch(() => {}); DB = blank(); save(); S.user = null; S.gate = true; }
  else if (d.act === 'create' || d.act === 'join') { await pair(d.act); }
  else if (d.act === 'copycode') { try { await navigator.clipboard.writeText(DB.meta.code); toast(T("تنسخ")); } catch (err) { toast(DB.meta.code); } return; }
  else if (d.act === 'syncnow') { sync(); }
  else if (d.act === 'dates') { S.tab = 'us'; S.usSec = 'set'; }
  else return;
  render();
});
document.addEventListener('change', e => {
  const t = e.target, v = ME();
  if (t.id === 's-ram') { put('settings', { ramadan: t.value }, { id: 'settings' }); render(); }
  else if (t.id === 's-goal') { put('settings', { goal: +t.value }, { id: 'settings' }); render(); }
  else if (t.id === 's-sess' || t.id === 's-out') { put('settings', { [t.id === 's-sess' ? 'sessDay' : 'outDay']: +t.value }, { id: 'settings' }); render(); }
  else if (t.id === 's-start' || t.id === 's-khetba' || t.id === 's-wedding' || t.id === 's-fmt') put('settings', { [t.id.slice(2)]: t.value }, { id: 'settings' });
  else if (t.id === 's-startY') { const y = +t.value; if (y >= 1950 && y <= today().getFullYear()) put('settings', { start: String(y) }, { id: 'settings' }); }
  else if (t.id === 's-yronly') { const cur = settings().start || ''; put('settings', { start: t.checked ? (cur.slice(0, 4) || String(today().getFullYear())) : '' }, { id: 'settings' }); render(); }
  else if (t.id === 's-bday') setProfile({ bday: t.value });
  else if (t.id === 's-name' || t.id === 's-gender') {
    const m = DB.members.find(x => x.user_id === v); if (!m) return;
    m[t.id === 's-name' ? 'name' : 'gender'] = t.value.trim() || m.name; save();
    if (sb) sb.from('members').update({ name: m.name, gender: m.gender }).eq('user_id', v).then(({ error }) => error && toast(T("ما تبدلش: ") + error.message));
  } else return;
  toast(T("تحفظ"));
});
$('fab').addEventListener('click', () => S.tab === 'rem' ? addTodo() : addFor());
addEventListener('resize', () => S.tab === 'home' && drawHearts());

// ---------- cloud: auth, pairing, sync, realtime, push ----------
let syncTimer = null, syncing = false, again = false, channel = null;
function scheduleSync() { if (!sb || !S.user || !DB.meta.couple) return; clearTimeout(syncTimer); syncTimer = setTimeout(sync, 600); }
function setSync(s) { S.sync = s; const el = document.querySelector('.top .sync'); if (el && !sheetOpen) render(); }
function applyRemote(row) {
  const cur = DB.items[row.id];
  if (!cur || row.updated_at > (cur.updated_at || 0) || (cur.updated_at === row.updated_at && !DB.meta.dirty[row.id])) {
    DB.items[row.id] = { id: row.id, kind: row.kind, owner: row.owner, private: row.private, data: row.data, deleted: row.deleted, updated_at: row.updated_at };
    delete DB.meta.dirty[row.id];
    return true;
  }
  return false;
}
async function loadMembers() {
  const { data, error } = await sb.from('members').select('user_id,couple_id,name,gender');
  if (error) throw error;
  DB.members = data;
  const me = data.find(m => m.user_id === S.user.id);
  DB.meta.couple = me ? me.couple_id : null;
  if (me) { const { data: c } = await sb.from('couples').select('code').eq('id', me.couple_id).single(); if (c) DB.meta.code = c.code; }
  save();
}
async function sync() {
  if (!sb || !S.user || !DB.meta.couple) return;
  if (syncing) { again = true; return; }
  if (!navigator.onLine) { setSync('off'); return; }
  syncing = true; setSync('busy');
  try {
    let from = 0, maxTs = DB.meta.lastPull;
    for (;;) {
      let q = sb.from('items').select('id,kind,owner,private,data,updated_at,deleted,server_ts').eq('couple_id', DB.meta.couple).order('server_ts', { ascending: true }).range(from, from + 999);
      if (DB.meta.lastPull) q = q.gt('server_ts', DB.meta.lastPull);
      const { data, error } = await q; if (error) throw error;
      data.forEach(r => { applyRemote(r); maxTs = r.server_ts; });
      if (data.length < 1000) break; from += 1000;
    }
    const ids = Object.keys(DB.meta.dirty);
    for (let i = 0; i < ids.length; i += 300) {
      const rows = ids.slice(i, i + 300).map(id => DB.items[id]).filter(Boolean).map(it => ({ id: it.id, kind: it.kind, private: it.private, data: it.data, updated_at: it.updated_at, deleted: it.deleted }));
      if (!rows.length) continue;
      const { error } = await sb.rpc('save_items', { p_rows: rows }); if (error) throw error;
      rows.forEach(r => { if (DB.items[r.id] && DB.items[r.id].updated_at === r.updated_at) delete DB.meta.dirty[r.id]; });
    }
    DB.meta.lastPull = maxTs; save(); S.sync = 'ok';
  } catch (e) { console.error('sync', e); S.sync = 'err'; }
  finally { syncing = false; if (!sheetOpen) render(); if (again) { again = false; scheduleSync(); } }
}
function listen() {
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('items-' + DB.meta.couple)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: 'couple_id=eq.' + DB.meta.couple }, p => {
      const row = p.new; if (!row || !row.id) return;
      if (applyRemote(row)) {
        save();
        if (row.kind === 'event' && row.data.to === ME() && !row.deleted) { setTimeout(popNewest, 300); }
        if (!sheetOpen) render();
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, () => loadMembers().then(() => { if (!sheetOpen) render(); }))
    .subscribe();
}
async function afterLogin() {
  try {
    await loadMembers();
    if (!DB.meta.couple) { S.gate = true; render(); return; }
    S.gate = false; render(); await sync(); listen(); checkPush(); setTimeout(popNewest, 600);
  } catch (e) { S.err = T("ما قدرتش نتصل: ") + (e.message || e); S.gate = true; render(); }
}
async function pair(kind) {
  const name = ($('g-name').value || '').trim(), gender = $('g-gender').value;
  if (!name) { S.err = T("كتب السمية ديالك"); return; }
  S.err = '';
  if (kind === 'create') {
    const { data, error } = await sb.rpc('create_couple', { p_name: name, p_gender: gender });
    if (error) { S.err = error.message; return; }
    DB.meta.code = data;
  } else {
    const code = ($('g-code').value || '').trim();
    const { error } = await sb.rpc('join_couple', { p_code: code, p_name: name, p_gender: gender });
    if (error && /already in a couple/.test(error.message)) { await afterLogin(); return; }
    if (error) { S.err = /not found/.test(error.message) ? T("الكود ما كاينش، تأكد منو") : /full/.test(error.message) ? T("هاد الكود عندو جوج ديجا. ممكن دخلتي بحساب Google آخر ({0})؟ خرج ودخل بالحساب اللي كنتي داخل بيه.", S.user.email || '') : error.message; return; }
  }
  await afterLogin();
  if (kind === 'join') notifyPartner(() => '🎉 ' + T(gender === 'f' ? "{0} دخلات لـ Your Love" : "{0} دخل لـ Your Love", name));
}
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function checkPush() {
  try { const reg = await navigator.serviceWorker.ready; const s = await reg.pushManager.getSubscription(); S.pushOn = !!s && Notification.permission === 'granted'; } catch (e) { S.pushOn = false; }
}
async function testPush() {
  toast('…');
  try {
    const { data, error } = await sb.functions.invoke('notify', { body: { text: '🔔 ' + T("تجربة: {0} كيسلم عليك ❤", nm(ME())) } });
    if (error) {
      let msg = error.message || String(error);
      try { if (error.context && error.context.text) msg += ' · ' + (await error.context.text()).slice(0, 160); } catch (e) { /* ignore */ }
      toast(T("الإشعار ما خرجش: ") + msg, 9000); return;
    }
    const n = (data && data.sent) || 0;
    toast(n ? T("تصيفط ✓ ({0})", n) : T("{0} مازال ما شعل الإشعارات فالتيليفون", nm(PARTNER())), 7000);
  } catch (e) { toast(T("الإشعار ما خرجش: ") + (e.message || e), 9000); }
}
async function enablePush() {
  if (!CLOUD) { toast(T("خدامة غير فالنسخة الحقيقية")); return; }
  if (!('PushManager' in window) || !CFG.VAPID_PUBLIC_KEY) { toast(T("هاد المتصفح ما كيدعمش الإشعارات")); return; }
  const perm = await Notification.requestPermission().catch(() => 'denied');
  if (perm !== 'granted') { toast(T("خاصك تقبل الإشعارات من الإعدادات ديال التيليفون")); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.VAPID_PUBLIC_KEY) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, user_id: S.user.id, sub: j }, { onConflict: 'endpoint' });
    if (error) throw error;
    S.pushOn = true; toast(T("الإشعارات خدامين ✓"));
  } catch (e) { toast(T("ما خدماتش: ") + (e.message || e)); }
}

// ---------- start ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:' && CLOUD) navigator.serviceWorker.register('sw.js').catch(() => {});
if (sb) {
  sb.auth.onAuthStateChange((ev, session) => {
    const prev = S.user && S.user.id;
    S.user = session ? session.user : null;
    if (S.user && prev !== S.user.id) {
      if (DB.meta.owner && DB.meta.owner !== S.user.id) DB = blank();
      DB.meta.owner = S.user.id; save();
      setTimeout(afterLogin, 0);
    }
    if (!S.user) { S.gate = true; }
    render();
  });
  addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { sync(); setTimeout(popNewest, 1200); if (DB.meta.pin && !document.querySelector('.lock')) lockScreen('check'); } });
  if (DB.meta.couple && DB.members.length) S.gate = false;   // open instantly with saved data, then refresh
}
const startTab = (location.hash || '').slice(1);
if (['home', 'love', 'rem', 'play', 'gift', 'mem', 'us'].includes(startTab)) S.tab = startTab;
render();
if (DB.meta.pin) lockScreen('check');
})();
