/* حْنا – private app for a couple. Local-first: every change is saved on the phone right away,
   then synced through Supabase so both partners see it live. Without config.js values it runs
   in demo mode (one phone, a switch to see both sides). */
(() => {
'use strict';

// ---------- language ----------
// Darija is the source text; window.HNA_I18N holds the Arabic (ar) and English (en) versions keyed by the Darija string.
const LANGS = [['dar', 'الدارجة'], ['ar', 'العربية'], ['fr', 'Français'], ['en', 'English']];
const LTR = () => LANG === 'en' || LANG === 'fr';
let LANG = 'dar';
try { LANG = localStorage.getItem('hna.lang') || 'dar'; } catch (e) { /* default */ }
const I18N = window.HNA_I18N || {};
const T = (s, ...a) => { let r = LANG !== 'dar' && I18N[LANG] ? I18N[LANG][s] : null; if (r == null) r = s; return a.length ? r.replace(/\{(\d)\}/g, (_, i) => a[i]) : r; };
const LOC = () => LANG === 'en' ? 'en-GB' : LANG === 'fr' ? 'fr-FR' : 'ar-MA';
function applyLang() { document.documentElement.lang = LTR() ? LANG : 'ar'; document.documentElement.dir = LTR() ? 'ltr' : 'rtl'; }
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
// moods are stored in the masculine form; shown in the feminine form for her
const MFEM = { 'فرحان': 'فرحانة', 'مزيان': 'مزيانة', 'متحمس': 'متحمسة', 'عيان': 'عيانة', 'حزين': 'حزينة', 'مقلق': 'مقلقة', 'مشتاق ليك': 'مشتاقة ليك', 'مريض شوية': 'مريضة شوية', 'مشغول فالخدمة': 'مشغولة فالخدمة', 'ناعس': 'ناعسة' };
const moodT = (u, m) => T(u && fem(u) && MFEM[m] ? MFEM[m] : m);
const mi = (m, u = ME()) => m ? (MIC[m] || '💬') + ' ' + moodT(u, m) : '—';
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
const nm = id => String(member(id).name || '').replace(/[<>&"]/g, ''); // names show inside HTML: no markup characters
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
function notifyPartner(text, extra = {}) {
  const to = PARTNER(); if (!to) return;
  if (typeof text === 'function') text = withLang(profile(to).lang, text);
  put('event', Object.assign({ to, text, at: Date.now() }, extra));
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
  { const d = new Date(); d.setDate(d.getDate() - 1); add('B', 'per', { start: isoDay(d) }, { id: 'per:demo1' }); const d0 = new Date(d); d0.setDate(d0.getDate() - 28); add('B', 'per', { start: isoDay(d0), end: isoDay(new Date(d0.getTime() + 4 * 864e5)) }, { id: 'per:demo0' }); }
  add('A', 'pet', { name: 'Mishmish', sp: 'cat', born: '2024-03-10', got: '2024-08', off: [], carer: 'B' }, { id: 'pet:mish' }); add('B', 'pet', { name: 'Snowy', sp: 'cat', got: '2026-10', off: [], carer: 'B' }, { id: 'pet:snowy' });
  add('B', 'perreq', { t: 'بوطة ديال الما السخون', at: Date.now() - 6e5, day: isoDay(new Date()) }, { id: 'perreq:demo' });
  add('A', 'sdq', { a: 3000, date: '2025-03-12', st: 'ok', at: 1 }, { id: 'sdq:1' }); add('A', 'sdq', { a: 1500, date: '2026-11-03', st: 'ok', at: 2 }, { id: 'sdq:2' }); add('A', 'sdq', { a: 500, date: '2026-11-20', st: 'gift', at: 3 }, { id: 'sdq:3' }); add('A', 'sdq', { a: 1000, date: isoDay(new Date()), st: 'wait', at: Date.now() }, { id: 'sdq:4' });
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
  home: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5"/>',
  love: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  rem: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
  mem: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  play: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  house: '<path d="M3 11l9-7 9 7"/><path d="M5 10v9h14v-9"/><path d="M10 19v-5h4v5"/>',
  story: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M9 8h6"/>',
  us: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'
};

// ---------- line icons (same stroke style as the tab bar), used instead of emoji in the UI ----------
const EI_P = {
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  paw: '<circle cx="5.5" cy="10" r="2"/><circle cx="9.5" cy="5.5" r="2"/><circle cx="14.5" cy="5.5" r="2"/><circle cx="18.5" cy="10" r="2"/><path d="M12 12c-3 0-6 4.5-6 6.5S8 21 12 19.5 18 20.5 18 18.5 15 12 12 12z"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.3A8.4 8.4 0 1 1 21 11.5z"/>',
  jar: '<path d="M7 3h10v3H7z"/><path d="M6 6h12v3a3 3 0 0 1 1 2.2V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7.8A3 3 0 0 1 6 9z"/><path d="M12 12.5c-1-1.2-3-.6-3 1 0 1.7 3 3.3 3 3.3s3-1.6 3-3.3c0-1.6-2-2.2-3-1z"/>',
  wallet: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
  dua: '<path d="M7 21v-6.5L4.5 9.8a1.6 1.6 0 0 1 2.8-1.5L9.5 12V4.5a1.5 1.5 0 0 1 3 0V12M17 21v-6.5l2.5-4.7a1.6 1.6 0 0 0-2.8-1.5L14.5 12V6.5a1.5 1.5 0 0 0-2-1.4"/>',
  couple: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M3 20c0-3 2.2-5.5 5-5.5s5 2.5 5 5.5M13.5 15c.9-.6 1.9-1 3-1 2.5 0 4.5 2.2 4.5 5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  check: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  party: '<path d="M4 20l4.5-12L16 15.5z"/><path d="M14 4v2M19 6l-1.5 1.5M20 11h-2M11 5l.5 1.5M17 10l1-.5"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  hearts: '<path d="M9.5 18S3 14.2 3 9.3a3.5 3.5 0 0 1 6.5-1.8 3.5 3.5 0 0 1 6.5 1.8"/><path d="M15.5 21s-5-3-5-6.7a2.6 2.6 0 0 1 5-1.2 2.6 2.6 0 0 1 5 1.2c0 3.7-5 6.7-5 6.7z"/>',
  cart: '<path d="M3 4h2.5l2.2 10.5h10.6L20.5 7H6.4"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  pot: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 10h20M9 6.5c0-1 1-1 1-2M14 6.5c0-1 1-1 1-2"/>',
  letter: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  flower: '<circle cx="12" cy="10" r="2.2"/><path d="M12 7.8c-1.5-3.8 3.6-3.8 2.1 0M14.2 9.3c3.6-1.6 4.4 3.3.5 2.6M13.6 12c1.6 3.4-2.9 4.5-2.3.6M10.4 12.3c-2.9 2.4-5.2-1.9-1.4-2.6M9.8 9.4C6.2 8 8.4 3.6 10.5 7.6"/><path d="M12 12.5V21M12 17c1.6-2 3.5-2 4.5-1.5"/>',
  ring: '<circle cx="12" cy="14.5" r="6"/><path d="M9.5 5.5 12 3l2.5 2.5L12 8.3z"/>',
  alarm: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 4.5 6.5 2.5M20 4.5 17.5 2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.6 0-.9.7-1.7 1.7-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  lang: '<path d="M4 5h9M8.5 3v2M6 5c.8 3.5 3.2 6 6 7.5M11 5c-.8 3.5-3.5 6.5-7 8"/><path d="m13 21 4-9 4 9M14.5 18h5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5V20"/>',
  spark: '<path d="M12 3c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7z"/><path d="M19 16c.2 1.6 1 2.4 2.5 2.5-1.6.2-2.3 1-2.5 2.5-.2-1.6-1-2.3-2.5-2.5 1.6-.2 2.3-1 2.5-2.5z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8 21h8M9.5 21l.5-3.5h4l.5 3.5"/>',
  thanks: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M9 11.5h2.5l1.5-2 1.5 2"/>',
  zap: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
  note: '<path d="M14.5 3.5H6.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8.5z"/><path d="M14.5 3.5v5h5M8.5 13h7M8.5 16.5h4.5"/>',
  bowl: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M8 20.5h8M9 7.5c0-1.5 1.5-1.5 1.5-3M13.5 7.5c0-1.5 1.5-1.5 1.5-3"/>',
  meat: '<path d="M15.5 4.5a5 5 0 0 1 2.8 8.5c-2 2-5 1.5-6.5 3l-2 2"/><path d="M15.5 4.5a5 5 0 0 0-5.7 6.4c.4 1.4-.5 2.6-1.5 3.6"/><path d="m6 16 2 2M4.5 19.5a1.6 1.6 0 1 0 2.3-2.3 1.6 1.6 0 1 0-2.3 2.3z"/>',
  drop: '<path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z"/>',
  litter: '<path d="M4 10h16l-1.5 9.5a1.5 1.5 0 0 1-1.5 1.3H7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M8 10 9.5 4h5L16 10M9.5 14.5h5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  house: '<path d="M3 11l9-7 9 7"/><path d="M5 10v9h14v-9"/><path d="M10 19v-5h4v5"/>',
  basket: '<path d="M3 10h18l-2 9.5a1.5 1.5 0 0 1-1.5 1.2h-11A1.5 1.5 0 0 1 5 19.5z"/><path d="M7.5 10 11 4M16.5 10 13 4M9 14v3M12 14v3M15 14v3"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2 0 2.8 5 1.5 5 4.3 0 1.2-1 2.2-2.5 2.2-1.2 0-2.2-.6-2.6-1.6M12 6v1.5M12 16.5V18"/>'
};
const EI_MAP = { '🌙': 'moon', '🐾': 'paw', '🗣️': 'chat', '🫙': 'jar', '💰': 'wallet', '🗺️': 'map', '📅': 'cal', '🎯': 'target', '📸': 'camera', '🎁': 'gift', '🤲': 'dua',
  '💑': 'couple', '⚙️': 'gear', '✅': 'check', '🎉': 'party', '❤️': 'heart', '❤': 'heart', '💞': 'hearts', '💘': 'heart', '💐': 'flower', '🤝': 'couple', '🛒': 'cart', '🍲': 'pot', '📮': 'letter', '🌸': 'flower', '💍': 'ring',
  '⏰': 'alarm', '👤': 'user', '🔒': 'lock', '🎨': 'palette', '🌗': 'theme', '🔤': 'lang', '🔔': 'bell', '📖': 'book', '✨': 'spark', '💬': 'chat', 'ℹ️': 'info', '🏆': 'trophy',
  '🙏': 'thanks', '⚡': 'zap', '📝': 'note', '🍽️': 'bowl', '🍗': 'meat', '💧': 'drop', '💩': 'litter', '💡': 'bulb', '🏠': 'house', '🧺': 'basket', '📊': 'chart', '📱': 'phone', '💸': 'coin' };
const eiHead = h => h.replace(/(<h[23][^>]*>|<span class="h2-bl">)\s*([\p{Extended_Pictographic}][\uFE0F\u200D\p{Extended_Pictographic}]*)\s*/gu, (m, t, e) => EI_MAP[e] || EI_MAP[e.replace(/\uFE0F/g, '')] ? t + ei(EI_MAP[e] ? e : e.replace(/\uFE0F/g, '')) + ' ' : m);
const ei = e => { const k = EI_MAP[String(e || '').trim()]; return k ? `<svg class="li" viewBox="0 0 24 24" aria-hidden="true">${EI_P[k]}</svg>` : e; };
const GLOGO = '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const IMG = window.HNA_IMG || { him: 'img/him.webp', her: 'img/her.webp', himFace: 'img/him-face.webp', herFace: 'img/her-face.webp', us: 'img/us.webp', herPets: 'img/her-pets.webp', himPets: 'img/him-pets.webp' };
const face = id => fem(id) ? IMG.herFace : IMG.himFace;
const body = id => fem(id) ? IMG.her : IMG.him;
const plT = (n, one, few) => (LANG === 'en' ? n !== 1 : LANG === 'fr' ? n > 1 : n > 1 && n < 11) ? T(few, n) : T(one, n);
const ONE = { y: ['عام', 'سنة', '1 year', '1 an'], m: ['شهر', 'شهر', '1 month', '1 mois'], d: ['نهار', 'يوم', '1 day', '1 jour'] }, one = k => ONE[k][LANG === 'ar' ? 1 : LANG === 'en' ? 2 : LANG === 'fr' ? 3 : 0];
const yrsT = n => n === 1 ? one('y') : n === 2 ? T("عامين") : plT(n, "{0} عام", "{0} سنين"), mosT = n => n === 1 ? one('m') : n === 2 ? T("شهرين") : plT(n, "{0} شهر", "{0} شهور"), dysT = n => n === 1 ? one('d') : n === 2 ? T("يومين") : plT(n, "{0} يوم", "{0} يام");
// how long since a date, as years / months / days depending on the chosen format
function durText(date, fmt) {
  const s = since(date), f = s.yo ? 'y' : (fmt || 'ym'), p = [];
  if (s.y) p.push(yrsT(s.y));
  if (s.m && (f !== 'y' || !s.y)) p.push(mosT(s.m));
  if (s.d && (f === 'ymd' || (!s.y && !s.m))) p.push(dysT(s.d));
  if (!p.length) return s.yo ? T("هاد العام") : T("اليوم");
  return p.join(LTR() ? ', ' : ' و');
}
const counters = st => [[T("من التعارف"), st.start, '🤝'], [T("من الخطبة"), st.khetba, '💍'], [T("من الزواج"), st.wedding, '❤️']].filter(c => c[1]);
function togetherText(st) {
  const cs = counters(st);
  if (!cs.length) return T("زيد التاريخ ديالكم");
  const c = cs[cs.length - 1];
  return durText(c[1], 'ym');   // years + months, details in the pop-up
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
    ${ev.data.deed && get(ev.data.deed) && get(ev.data.deed).data.ok === undefined ? `<div class="row" style="gap:8px;margin:10px 0"><button type="button" class="btn" style="flex:1" data-pdeed="${ev.data.deed}|1">❤ ${T("عجبني، شكرا")}</button><button type="button" class="btn ghost" style="flex:1" data-pdeed="${ev.data.deed}|0">${T("ما عجبنيش")}</button></div>` : ''}
    <div class="pop-reply">${['❤', '🫂', '😘', '🥰'].map(r => `<button type="button" data-rep="${r}">${r}</button>`).join('')}</div>
    <button type="button" class="btn ghost full" data-close>${T("سد")}</button>`, { emo });
  bg.querySelectorAll('[data-pdeed]').forEach(b => b.onclick = () => { close(); deedOk(b.dataset.pdeed); render(); });
  bg.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => { const r = b.dataset.rep; notifyPartner(() => `${r} ${T(g(ME(), "{0} رد عليك", "{0} ردات عليك"), nm(ME()))}`); close(); toast(T("تصيفط ✓")); });
  DB.meta.popSeen = Math.max(DB.meta.popSeen || 0, ev.data.at); save();
}
// partner said "I did X for you": the recipient accepts (counts in love points) or refuses
function deedOk(arg) {
  const [id, ok] = arg.split('|'), x = get(id), v = ME(), o2 = PARTNER(); if (!x) return;
  put('deed', { ok: ok === '1', okAt: Date.now(), loved: ok === '1' ? true : x.data.loved }, { id });
  notifyPartner(() => ok === '1' ? `❤️ ${T(g(v, "{0} عجبو: {1}", "{0} عجبها: {1}"), nm(v), T(x.data.t))}` : `🤔 ${T(g(v, "{0} ما عجبوش: {1}", "{0} ما عجبهاش: {1}"), nm(v), T(x.data.t))}`);
  toast(ok === '1' ? T("تحسبات فحبنا ❤") : T(g(o2, "وصلو الخبر", "وصلها الخبر")));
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
const TABS = [['house', 'دارنا'], ['love', 'حبنا'], ['home', 'اليوم'], ['play', 'نلعبو'], ['story', 'قصتنا']];
const HUB = { love: ['period', 'jar', 'gift'], house: ['shop', 'menu', 'rem', 'pets', 'cal', 'money', 'sadaq', 'plan', 'deen', 'set'], story: ['mem', 'map', 'caps', 'occ', 'sunday', 'ramadan', 'dates', 'rel'], me: ['set', 'rel', 'deen'] };
const HUB_T = { love: ['💞', 'حبنا', ''], house: ['🏠', 'دارنا', 'شنو خاصنا نديرو؟'], story: ['📖', 'قصتنا', 'شنو عشنا مع بعض'], me: ['👤', 'أنا', 'الإعدادات والأذكار'] };
const tabOf = () => S.tab === 'rem' ? 'house' : S.tab === 'mem' ? 'story' : S.tab === 'gift' ? 'love' : S.tab === 'us' ? (Object.keys(HUB).find(h => HUB[h].includes(S.usSec)) || S.hub || 'house') : S.tab;

// ---------- screens ----------
function home() {
  const v = ME(), o = PARTNER(), st = settings(), pv = profile(v), po = o ? profile(o) : {};
  const arr = LTR() ? '›' : '‹';
  const card = (ic, title, sub, attrs, extra = '') => `<button class="card playbtn" ${attrs}><span class="pi">${ei(ic)}</span><span class="pt"><b>${title}</b>${sub ? `<span class="muted">${sub}</span>` : ''}</span>${extra}<span class="pa">${arr}</span></button>`;
  let hero = '';
  // hero: partner's note + mood, partner chibi with the pets at the feet, love bar at the bottom
  if (o) {
    const pm = points(v), gl = goalOf(), owe = rewardsOwed(), ps = pets();
    const hearts = Array.from({ length: 9 }, (_, i) => `<span style="left:${(i * 23 + 5) % 96}%;animation-delay:${(i * 0.9) % 6}s;font-size:${12 + (i * 7) % 12}px">${i % 3 ? '♥' : '✦'}</span>`).join('');
    const newMsg = inbox().filter(e => !e.deleted && e.data.at > (DB.meta.heroRead || 0) && Date.now() - e.data.at < 2 * 864e5);
    const withPets = ps.length >= 2 && ps.filter(p => /mishmish|snowy/i.test(p.data.name)).length >= 2 && IMG.herPets;
    const petFig = ps.slice(0, 3).map(p => { const im = petImg(p), small = /snowy|سنوي/i.test(p.data.name); return im ? `<img class="hpet ${small ? 'sm' : ''}" src="${esc(im)}" alt="${esc(p.data.name)}">` : `<span class="hpet emo">${petEmo(p)}</span>`; }).join('');
    const th = heroTheme(), fx = th ? Array.from({ length: 9 }, (_, i) => `<span style="left:${(i * 23 + 5) % 96}%;animation-delay:${(i * 0.9) % 6}s;font-size:${13 + (i * 7) % 12}px">${th[1][i % 3]}</span>`).join('') : hearts;
    const figSrc = withPets ? (fem(o) ? IMG.herPets : IMG.himPets) : body(o), E = EYES[fem(o) ? 'her' : 'him'];
    const perOn = !fem(v) && (P2 => P2 && P2.on && perCfg(o).show.card)(perNow(o));
    hero = `<div class="card hero2 ${th ? 'th-' + th[0] : ''} ${perOn ? 'th-per' : ''}"><div class="h2-fx" aria-hidden="true">${fx}</div>${th ? `<span class="h2-deco" aria-hidden="true">${th[2]}</span>` : ''}
      <div class="h2-top"><span class="h2-tag">${th ? th[2] : '💌'} ${T("كلمة من {0}", dear(o))}</span>${th && !newMsg.length ? `<span class="h2-occ">${th[3]}</span>` : ''}${newMsg.length ? `<button class="h2-msg" data-act="heromsg"><span class="h2-dot"></span>💌 ${newMsg.length > 1 ? T("{0} رسائل جداد", newMsg.length) : T(g(o, "صيفط ليك رسالة", "صيفطات ليك رسالة"))}</button>` : ''}</div>
      <div class="h2-main"><div class="h2-txt"><p class="h2-note ${(po.note || '').length > 38 ? 'long' : ''}">${po.note ? esc(po.note) : T("مازال ما كتب والو اليوم")}</p>
        ${perOn ? `<div class="h2-per">🌸 ${T("محتاجة حنان هاد الأيام")}</div>` : ''}<div class="h2-moods"><span><i>${MIC[po.mood] || '💬'}</i>${esc(po.mood ? moodT(o, po.mood) : '—')}</span><span><i>${MIC[po.now] || '💬'}</i>${esc(po.now ? moodT(o, po.now) : '—')}</span></div></div>
        <div class="h2-fig ${withPets ? 'wp' : ''}">${withPets ? `<span class="h2-figw" style="aspect-ratio:${E[0]}/${E[1]}"><img class="h2-who" src="${figSrc}" alt="">${heroLids(figSrc, fem(o) ? 'her' : 'him')}</span>` : `<img class="h2-who" src="${figSrc}" alt="">`}${withPets ? '' : `<div class="h2-pets">${petFig}</div>`}</div></div>
      <button class="h2-bar" data-tab="love">${owe.length ? `<span>🎁 ${T("عليك تعطي ل{0}: {1}", esc(nm(o)), esc(T(owe[0].data.choice)))}</span>` : `<span class="h2-bl">💞 ${T("حبنا")}</span><span class="lbar"><i style="width:${Math.min(100, pm / gl * 100)}%"></i></span><b class="num">${pm}/${gl}</b>`}</button></div>`;
  }
  const parts = [];
  if (o) {
    const pc = peaceCard(); if (pc.includes('incoming')) parts.push(pc);
    ciFor(v).slice(0, 2).forEach(x => parts.push(ciCard(x)));
    const fresh = jarFor(v).filter(x => !x.data.drawn);
    if (fresh.length) parts.push(`<button class="card thx-in" data-act="draw"><span class="thx-env">💌</span><span class="pt"><b>${T(g(o, "{0} بغا يقولك شي حاجة", "{0} بغات تقولك شي حاجة"), esc(nm(o)))}</b><span class="muted">${T("ضغط باش تحلها")}</span></span>${fresh.length > 1 ? `<span class="pn num">${fresh.length}</span>` : ''}</button>`);
    // deeds my partner says they did for me, waiting for my ok
    all('deed').filter(x => x.owner === o && x.data.ok === undefined && Date.now() - (x.data.at || 0) < 3 * 864e5).slice(0, 2).forEach(x => parts.push(deedReview(x)));
    capReady().forEach(x => parts.unshift(`<button class="card cap ready" data-capopen="${x.id}"><span class="cap-ic">📬</span><span class="pt"><b>${T(g(x.owner, "{0} خلا ليك رسالة… تحلات اليوم!", "{0} خلات ليك رسالة… تحلات اليوم!"), esc(nm(x.owner)))}</b><span class="muted">${T("ضغط باش تقراها")}</span></span></button>`));
    const soon = capsFor(v).filter(x => { const n = daysUntil(x.data.open); return n > 0 && n <= 3; })[0];
    if (soon) parts.push(card('🔒', T("رسالة من {0} كتتحل {1}", esc(nm(o)), daysUntil(soon.data.open) === 1 ? T("غدا") : T("بعد {0}", dysT(daysUntil(soon.data.open)))), T("صبر شوية ❤"), 'data-go2="us:caps"'));
    const gp = gPrizeState(); if (gp && gp.pr && gp.lose === v) parts.push(card('🎁', T("عليك ل{0}: {1}", esc(nm(o)), esc(gp.pr.data.choice)), T(g(o, "{0} ربح {1} فالألعاب", "{0} ربحات {1} فالألعاب"), esc(nm(o)), monthName(gp.pm)), 'data-tab="play"'));
    else if (gp && !gp.pr && gp.win === v) parts.push(card('🏆', T("ربحتي {0} فالألعاب!", monthName(gp.pm)), T(g(o, "ختار شنو غادي يدير ليك {0}", "ختار شنو غادي تدير ليك {0}"), esc(nm(o))), 'data-tab="play"'));
    if (fem(v)) all('sdq').filter(x => x.data.st === 'wait').forEach(x => parts.unshift(card('💍', T(g(o, "{0} عطاك {1} درهم", "{0} عطاتك {1} درهم"), esc(nm(o)), fmtN(x.data.a)), T("واش تحسبيها من الصداق؟"), 'data-go2="us:sadaq"')));
    else { const h = herId(), P = h && perNow(h), c = h && perCfg(h);
      all('perreq').filter(x => x.owner === o && !x.data.done).forEach(x => parts.unshift(perReqCard(x)));
      if (P && P.on && c.show.card) parts.push(card('🌸', T("{0} محتاجة شوية حنان هاد الأيام", esc(nm(o))), T("شوف أفكار ديال شنو تدير ليها"), 'data-go2="us:period"'));
      else if (P && c.show.pre && P.inDays >= 0 && P.inDays <= 2) parts.push(card('🌸', T("الدورة ديال {0} قربات", esc(nm(o))), T("كون حنين وجهز شي حاجة حلوة 🍫"), 'data-go2="us:period"')); }
    const gn = gNightCard(true); if (gn) parts.push(gn);
    // weekly session / outing: only today or tomorrow
    const sx = (k) => get(`sx:${k}:${todayISO()}`);
    [['sess', wdOf(st, 'sessDay', 0), '🗣️', sessName()], ['out', wdOf(st, 'outDay', 5), '🚶', T("الخرجة")]].forEach(([k, wd, ic, name]) => {
      if (wd < 0) return; const n = daysToWd(wd);
      if (n === 1) parts.push(card(ic, `${esc(name)} · ${T("غدا")}`, k === 'sess' ? T("{0} مواضيع مقيدين · التقرير واجد", all('topic').filter(x => x.data.sess >= sessDate() && !x.data.d).length) : T("فكرو فين غادي تمشيو"), 'data-go2="us:sunday"'));
      else if (n === 0) { const d = sx(k);
        parts.push(d ? `<div class="card sxdone">${ic} ${esc(name)} · ${d.data.st === 'done' ? T("درناها ✓") : T("لغيناها")}</div>` :
          `<div class="card sxcard"><div class="row" style="gap:10px"><span class="pi">${ei(ic)}</span><div style="flex:1"><b>${esc(name)} · ${T("اليوم")}</b><div class="muted" style="font-size:13px">${T("قولو ليا واش درتوها")}</div></div><button class="iconb" data-go2="us:sunday" aria-label="›">${arr}</button></div>
          <div class="row" style="gap:8px;margin-top:10px"><button class="btn" style="flex:1" data-sx="${k}|done">✓ ${T("درناها")}</button><button class="btn ghost" style="flex:1" data-sx="${k}|off">✕ ${T("لغيناها")}</button></div></div>`); }
    });
    const did = partnerDidToday();
    if (!thankedToday() && did.length) parts.push(card('🙏', T(g(o, "{0} دار اليوم: {1}", "{0} دارت اليوم: {1}"), esc(nm(o)), esc(T(did[0]))), T(g(o, "شكرو دابا ❤", "شكرها دابا ❤")), 'data-act="addthank"'));
  } else parts.push(pairWaiting());
  // occasions close by (≤ 7 days): anniversaries, birthdays, pets' birthdays
  const occ = upcomingOcc().filter(x => x[1] <= 7);
  occ.forEach(([t, n, ic]) => parts.push(`<button class="card occ2 ${n === 0 ? 'today' : ''}" data-go2="us:occ"><span class="occ-ic">${ic}</span><span class="pt"><b>${esc(t)}</b><span class="muted">${n === 0 ? T("اليوم! 🎉") : n === 1 ? T("غدا") : T("بعد {0}", dysT(n))}</span></span>${n ? `<span class="occ-n num">${n}</span>` : ''}</button>`));
  // ramadan: during it, or when it's ≤ 10 days away
  if (ramOn()) { const y = ramKey(), dn = Array.from({ length: 30 }, (_, i) => get(`juz:${y}:${i + 1}`)).filter(Boolean).length, rd = ramDay();
    parts.push(`<button class="card playbtn" data-go2="us:ramadan"><span class="pi">🌙</span><span class="pt"><b>${T("رمضان مبارك")}${rd ? ' · ' + T("النهار {0}", rd) : ''}</b><span class="lbar"><i style="width:${dn / 30 * 100}%"></i></span><span class="muted" style="font-size:12.5px">${T("الختمة {0}/30", dn)}</span></span><span class="pa">${arr}</span></button>`); }
  else { const nx = RAMADAN.map(r => daysUntil(r[0])).find(n => n > 0); if (nx && nx <= 10) parts.push(card('🌙', T("رمضان بعد {0}", dysT(nx)), T("وجدو راسكم: الختمة والنية"), 'data-go2="us:ramadan"')); }
  const mt = o ? myTasks() : [];
  if (mt.length) parts.push(card('✅', T("عندك {0} مهام", mt.length), esc(mt.slice(0, 2).map(x => x.data.t).join('، ')), 'data-go2="rem:tasks"', `<span class="pn num">${mt.length}</span>`));
  { const pp = pets().map(p => [p, petPending(p)]).filter(x => x[1].length);
    const pl = pp.map(([p, t]) => esc(p.data.name) + ' ' + t.map(x => ei(x[1])).join('')).join(' · ');
    if (pp.length && petMine()) parts.push(card('🐾', T("الحيوانات محتاجين"), pl, 'data-go2="us:pets"'));
    else if (pp.length && petOn() && DB.meta.petSug !== todayISO() && new Date().getHours() >= 12) { const w = petWho();
      parts.push(`<div class="card petsug row" style="gap:10px"><span style="font-size:24px">💡</span><div style="flex:1;min-width:0"><b>${T(g(ME(), "بغيتي تعاون {0} اليوم؟", "بغيتي تعاوني {0} اليوم؟"), esc(nm(w)))}</b><div class="muted" style="font-size:12.5px">${T(g(ME(), "الحيوانات مكلفة بيهم {0}، ولكن تقدر تتهلا فيهم نتا اليوم", "الحيوانات مكلفة بيهم {0}، ولكن تقدري تتهلاي فيهم نتي اليوم"), esc(nm(w)))}: ${pl}</div>
        <div class="row" style="gap:8px;margin-top:8px"><button class="btn" style="padding:7px 14px" data-go2="us:pets">🐾 ${T("غادي نتهلا فيهم")}</button><button class="btn ghost" style="padding:7px 14px" data-petsug="1">${T("ماشي اليوم")}</button></div></div></div>`); } }
  if (o && !touchDoneToday()) parts.push(card('💡', T("عندك لمسة اليوم ل{0}", esc(nm(o))), T(g(o, "فكرة صغيرة تفرحو بيها", "فكرة صغيرة تفرحها بيها")), 'data-tab="love"'));
  if (!counters(st).length) parts.push(`<div class="card glow row between"><span>${T("زيد التاريخ اللي تلاقيتو فيه باش يبان شحال وانتوما مع بعض")}</span><button class="btn" data-act="dates">${T("زيد")}</button></div>`);
  const mine = `<div class="card mine"><h2>${T("أنا اليوم")}</h2>
    <div class="moodrow me"><button type="button" data-act="mymood"><span class="e">${MIC[pv.mood] || '💬'}</span><span>${T("النهار")}<b>${esc(pv.mood ? moodT(v, pv.mood) : T("اختار"))}</b></span></button>
      <button type="button" data-act="mymood"><span class="e">${MIC[pv.now] || '💬'}</span><span>${T("دابا")}<b>${esc(pv.now ? moodT(v, pv.now) : T("اختار"))}</b></span></button></div>
    ${o ? `<button class="btn full" style="margin-top:12px" data-act="note">${T("✎ كتب كلمة ل{0}", dear(o))}</button>` : ''}</div>`;
  const di = Math.floor(today() / 864e5) % QUESTIONS.length, q = QUESTIONS[di];
  const mineA = get(`qa:${todayISO()}:${v}`), theirA = o ? get(`qa:${todayISO()}:${o}`) : null;
  const qd = `<div class="card glow q"><span class="tag">${T("❓ سؤال اليوم")}</span><h2 style="margin-top:12px;font-size:21px">${T(q)}</h2>
    <div class="ans"><div class="a"><b>${esc(nm(v))}</b><br>${mineA ? esc(mineA.data.a) : T("<button class=\"btn\" data-act=\"answer\" style=\"padding:7px 16px;margin-top:6px\">جاوب</button>")}</div>
    <div class="a ${mineA ? '' : 'blur'}"><b>${o ? esc(nm(o)) : T("الشريك")}</b><br>${theirA ? (mineA ? esc(theirA.data.a) : T("مخبي حتى تجاوب")) : T("مازال ما جاوب")}</div></div>
    ${!mineA && theirA ? T("<p class=\"muted\" style=\"margin:8px 0 0\">الجواب ديال الشريك كيبان غير ملي تجاوب نتا.</p>") : ''}</div>`;
  const qa = `<div class="qa4">${[['sig', '⚡', 'إشارة'], ['thank', '🙏', 'شكر'], ['req', '📝', 'طلب'], ['mem', '📸', 'ذكرى']].map(([k, ic, l]) => `<button data-qa="${k}"><i>${ei(ic)}</i>${T(l)}</button>`).join('')}</div>`;
  const shown = S.homeAll ? parts : parts.slice(0, 3), hid = parts.length - 3;
  return hero + qa + nasCard('home') + shown.join('') + (hid > 0 ? `<button class="morebtn" data-act="homeall">${S.homeAll ? T("خبي") + ' ⌃' : T("+{0} حوايج أخرى", hid) + ' ⌄'}</button>` : '') + mine + qd;
}
// all yearly occasions with days left: [title, days, icon]
function upcomingOcc() {
  const v = ME(), o = PARTNER(), st = settings(), out = [];
  const yrs = s => { const d = dayStart(s), n = nextYearly(s), t = today(); return t.getFullYear() + (n > 0 && new Date(t.getFullYear(), d.getMonth(), d.getDate()) < t ? 1 : 0) - d.getFullYear(); };
  if (st.wedding) out.push([T("ذكرى الزواج ({0})", yrsT(yrs(st.wedding))), nextYearly(st.wedding), '💍', st.wedding]);
  if (st.khetba) out.push([T("ذكرى الخطبة"), nextYearly(st.khetba), '💐', st.khetba]);
  if (st.start && !isYr(st.start)) out.push([T("ذكرى التعارف"), nextYearly(st.start), '🤝', st.start]);
  const pv = profile(v), po = o ? profile(o) : {};
  if (pv.bday) out.push([T("عيد ميلادك"), nextYearly(pv.bday), '🎂', pv.bday]);
  if (o && po.bday) out.push([T("عيد ميلاد {0}", nm(o)), nextYearly(po.bday), '🎂', po.bday]);
  pets().forEach(p => { const n = petBdayIn(p); if (n >= 0) out.push([T("عيد ميلاد {0}", p.data.name), n, '🐱', p.data.born]); });
  all('occ').forEach(x => x.data.date && out.push([x.data.t, nextYearly(x.data.date), x.data.ic || '⭐', x.data.date, x.id]));
  return out.filter(x => x[1] !== null).sort((a, b) => a[1] - b[1]);
}
function occScr() {
  const L = upcomingOcc();
  return `${L.length ? `<div class="list">${L.map(([t, n, ic, d, id]) => `<div class="card occ2 ${n === 0 ? 'today' : ''}"><span class="occ-ic">${ic}</span><span class="pt"><b>${esc(t)}</b><span class="muted">${fmtDate(d)} · ${n === 0 ? T("اليوم! 🎉") : T("بعد {0}", dysT(n))}</span></span>${id ? `<button class="iconb" data-occdel="${id}" aria-label="✕">✕</button>` : `<span class="occ-n num">${n}</span>`}</div>`).join('')}</div>` : `<p class="muted">${T("زيدو التواريخ ديالكم باش يبانو هنا")}</p>`}
    <div class="row" style="gap:8px"><button class="btn ghost" style="flex:1" data-act="dates">📅 ${T("تواريخنا")}</button><button class="btn" style="flex:1" data-act="addocc">+ ${T("مناسبة")}</button></div>`;
}
function deedReview(x) {
  const o = PARTNER();
  return `<div class="card deedrev"><div class="row" style="gap:10px"><img class="dface" src="${face(o)}" alt=""><div style="flex:1"><b>${T(g(o, "{0} كيقول دار ليك:", "{0} كتقول دارت ليك:"), esc(nm(o)))}</b><div>${esc(T(x.data.t))}</div></div></div>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn" style="flex:1" data-deedok="${x.id}|1">❤ ${T("عجبني، شكرا")}</button><button class="btn ghost" style="flex:1" data-deedok="${x.id}|0">${T("ما عجبنيش")}</button></div></div>`;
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
const PET_LAT = { 'مشمش': 'Mishmish', 'سنوي': 'Snowy' };   // keep the names as they are, never translated
const pets = () => { all('pet').forEach(p => PET_LAT[String(p.data.name).trim()] && put('pet', { name: PET_LAT[String(p.data.name).trim()] }, { id: p.id })); return all('pet').sort((a, b) => String(a.data.got || '').localeCompare(String(b.data.got || ''))); }
const petEmo = p => (PET_SP.find(x => x[0] === p.data.sp) || PET_SP[5])[1];
const PET_IMG = window.HNA_PETS || { 'مشمش': 'img/pet-mishmish.webp', mishmish: 'img/pet-mishmish.webp', snowy: 'img/pet-snowy.webp', 'سنوي': 'img/pet-snowy.webp', 'face:مشمش': 'img/pet-mishmish-face.webp', 'face:mishmish': 'img/pet-mishmish-face.webp', 'face:snowy': 'img/pet-snowy-face.webp', 'face:سنوي': 'img/pet-snowy-face.webp' };
const petFace = p => PET_IMG['face:' + String(p.data.name || '').trim().toLowerCase()] || '';
const petImg = p => PET_IMG[String(p.data.name || '').trim().toLowerCase()] || p.data.img || '';
const pcId = (pid, k, day = todayISO()) => `pcare:${pid}:${day}:${k}`;
const petTasks = p => PCARE.filter(([k]) => !(p.data.off || []).includes(k));
const petPending = p => petTasks(p).filter(([k]) => !get(pcId(p.id, k)) && (k !== 'pm' || new Date().getHours() >= 15));
const petWho = () => settings().petWho || ((all('pet')[0] || { data: {} }).data.carer) || herId() || 'both';
const petOn = () => settings().petOn !== false;
const petMine = () => petOn() && (petWho() === 'both' || petWho() === ME());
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
  const quick = [['Mishmish', 'cat', st.wedding || '', '2025-06'], ['Snowy', 'cat', '2026-10-23', '2026-11']].filter(q => !ps.some(p => String(p.data.name).toLowerCase() === q[0].toLowerCase()));
  const w = petWho(), who = [v, o].filter(Boolean);
  const assign = ps.length ? `<div class="card petwho"><div class="row between"><h3>${ei('🧺')} ${T("شكون كيتهلا فيهم؟")}</h3><button class="tog ${petOn() ? 'on' : ''}" data-petontog="1" aria-label="${T("تذكيرات الحيوانات")}"><i></i></button></div>
    <div class="seg" style="margin-top:8px">${[...who.map(u => [u, esc(nm(u))]), ['both', T("بجوج")]].map(([k, l]) => `<button type="button" class="${w === k ? 'on' : ''}" data-petwho="${k}">${l}</button>`).join('')}</div>
    <p class="muted" style="margin:8px 0 0;font-size:12.5px">${!petOn() ? T("التذكيرات ديال الحيوانات طافيين.") : w === 'both' ? T("بجوج كيوصلكم التذكير ديال الماكلة.") : T(g(w, "{0} هو اللي كيوصلو التذكير، والآخر كيجيه غير اقتراح خفيف إلا بغا يعاون.", "{0} هي اللي كيوصلها التذكير، والآخر كيجيه غير اقتراح خفيف إلا بغا يعاون."), esc(nm(w)))}</p></div>` : '';
  return `${assign}<div class="pet-grid">${ps.map(p => { const bd = petBdayIn(p), img = petImg(p), pend = petPending(p);
    const open = false;
    return `<div class="card pet ${open ? 'open' : ''}">
      <button type="button" class="row pet-head" data-petopen="${p.id}">${img ? `<img class="pet-img" src="${esc(img)}" alt="">` : `<span class="pet-emo">${petEmo(p)}</span>`}
        <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(p.data.name)}</h3>
          <div class="pet-stats">${p.data.born ? `<div class="ps age"><span>🎂 ${T("العمر")}</span><b>${petAge(p)}</b></div>` : ''}${p.data.got ? `<div class="ps with"><span>🏡 ${T("معانا")}</span><b>${durText(p.data.got.length === 7 ? p.data.got + '-01' : p.data.got, 'ym')}</b></div>` : ''}</div>
          ${bd === 0 ? `<span class="pill gold">🎂 ${T("عيد ميلادو اليوم!")}</span>` : bd > 0 && bd <= 30 ? `<span class="pill">🎂 ${T("عيد ميلادو بعد {0}", dysT(bd))}</span>` : ''}</div>
        <span class="pet-need">${pend.length ? pend.map(x => ei(x[1])).join('') : '✨'}<i>${open ? '⌃' : '⌄'}</i></span></button>
    </div>`; }).join('')}</div>
    ${quick.length ? `<div class="card"><h3>🐾 ${T("زيد الحيوانات ديالكم")}</h3><div class="chips" style="margin-top:8px">${quick.map(q => `<button class="chip" data-petquick="${esc(q.join('|'))}">${q[1] === 'cat' ? '🐱' : '🐾'} ${esc(q[0])}</button>`).join('')}</div></div>` : ''}
    <button class="btn ghost full" data-act="addpet">${T("+ زيد حيوان")}</button>
    ${ps.length && o ? `<div class="card"><h3>${ei('📊')} ${T("شكون تهلا فيهم هاد السيمانة")}</h3><div class="row between" style="margin-top:8px"><span>${esc(nm(v))}</span><b class="num">${count(v)}</b></div><div class="row between"><span>${esc(nm(o))}</span><b class="num">${count(o)}</b></div></div>` : ''}`;
}
function petPopHtml(p) {
  const img = petImg(p), pend = petPending(p), bd = petBdayIn(p);
  return `${img ? `<img class="pp-img" src="${esc(img)}" alt="">` : `<div class="pop-big">${petEmo(p)}</div>`}<h2 style="margin:6px 0 2px;text-align:center">${esc(p.data.name)}</h2>
    <div class="pet-stats" style="justify-content:center">${p.data.born ? `<div class="ps age"><span>🎂 ${T("العمر")}</span><b>${petAge(p)}</b></div>` : ''}${p.data.got ? `<div class="ps with"><span>🏡 ${T("معانا")}</span><b>${durText(p.data.got.length === 7 ? p.data.got + '-01' : p.data.got, 'ym')}</b></div>` : ''}</div>
    ${bd === 0 ? `<div style="text-align:center;margin-top:6px"><span class="pill gold">🎂 ${T("عيد ميلادو اليوم!")}</span></div>` : ''}
<div class="pc-grid">${petTasks(p).map(([k, ic, l]) => { const d = get(pcId(p.id, k)); return `<button class="pc ${d ? 'on' : ''}" data-pc="${p.id}|${k}"><span class="pc-ic">${ei(ic)}</span><span class="pc-l">${T(l)}</span>${d ? `<span class="pc-by">${esc(nm(d.data.by))} · ${new Date(d.data.at).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' })}</span>` : `<span class="pc-by">${T("مازال")}</span>`}</button>`; }).join('')}</div>
      ${pend.length ? '' : `<div class="muted" style="text-align:center;margin-top:8px">✨ ${T("{0} مهني اليوم", esc(p.data.name))}</div>`}
      <button class="btn ghost full" style="margin-top:10px" data-petedit="${p.id}">✎ ${T("بدل المعلومات")}</button>
    <button type="button" class="btn ghost full" style="margin-top:8px" data-close>${T("سد")}</button>`;
}
function petPop(id) { const p = get(id); if (!p) return; S.petPop = id; popup(petPopHtml(p), { emo: '🐾', tone: 'warm', onClose: () => { S.petPop = null; } }); }
// ---------- shared shopping list (التقضية) ----------
const SHOP_DEF = ['حليب', 'خبز', 'بيض', 'ماطيشة', 'بصلة', 'زيت', 'أتاي', 'سكر', 'فرماج', 'ما', 'دجاج', 'بنان'];
const shopAll = () => all('shop').sort((a, b) => (a.data.d - b.data.d) || (b.data.at - a.data.at));
function shopScr() {
  const v = ME(), L = shopAll(), open = L.filter(x => !x.data.d), got = L.filter(x => x.data.d);
  const cnt = {}; L.forEach(x => { const k = x.data.t.trim(); cnt[k] = (cnt[k] || 0) + 1; });
  const sug = [...new Set([...Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]), ...SHOP_DEF.map(T)])].filter(t => !open.some(x => x.data.t.trim() === t)).slice(0, 10);
  const row = x => `<div class="row shop-i ${x.data.d ? 'muted' : ''}"><button class="check ${x.data.d ? 'on' : ''}" data-shop="${x.id}" aria-label="${T("تشرات")}">${x.data.d ? '✓' : ''}</button>
    <span style="flex:1;min-width:0;${x.data.d ? 'text-decoration:line-through' : ''}">${esc(x.data.t)}</span><img class="shop-by" src="${face(x.owner)}" alt="${esc(nm(x.owner))}"><button class="del" data-del="${x.id}">✕</button></div>`;
  return `<div class="card"><div class="row" style="gap:8px"><input id="shop-in" placeholder="${T("شنو خاصنا؟ مثلا: حليب")}" style="flex:1" enterkeyhint="done"><button class="btn" data-act="shopadd">${T("+ زيد")}</button></div>
    <div class="chips" style="margin-top:8px">${sug.map(t => `<button class="chip" data-shopq="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div></div>
    <div class="card"><div class="row between"><h3>🛒 ${T("خاصنا")}</h3><span class="pill num">${open.length}</span></div>
    <div class="list" style="gap:6px;margin-top:8px">${open.length ? open.map(row).join('') : `<p class="muted" style="margin:0">${T("ما خاصنا والو دابا ✨")}</p>`}</div></div>
    ${got.length ? `<div class="card"><div class="row between"><h3>✓ ${T("تشراو")}</h3><button class="btn ghost" style="padding:5px 10px;font-size:13px" data-act="shopclear">${T("مسحهم ({0})", got.length)}</button></div><div class="list" style="gap:6px;margin-top:8px">${got.slice(0, 15).map(row).join('')}</div></div>` : ''}
    <p class="muted">${T("أي حاجة كتزيدها كتبان دغيا عند {0}، وملي يشريها كيعلم عليها ✓.", esc(nm(PARTNER()) || ''))}</p>`;
}
function shopAdd(t) {
  t = String(t || '').trim(); if (!t) return; const v = ME();
  if (shopAll().some(x => !x.data.d && x.data.t.trim() === t)) { toast(T("ديجا كاينة فالليستة")); return; }
  put('shop', { t, d: false, at: Date.now() });
  // one notification per 15 min, not one per item
  const last = DB.meta.shopNt || 0; DB.meta.shopNt = Date.now(); save();
  if (Date.now() - last > 15 * 6e4) notifyPartner(() => `🛒 ${T(g(v, "{0} زاد للتقضية: {1}", "{0} زادت للتقضية: {1}"), nm(v), t)}`);
}
function shopBind() {
  const i = $('shop-in'); if (!i || i.dataset.b) return; i.dataset.b = 1;
  i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); shopAdd(i.value); render(); setTimeout(() => { const j = $('shop-in'); if (j) j.focus(); }, 30); } });
}

// ---------- weekly menu (منيو السيمانة) ----------
const DISHES = ['طاجين بالدجاج والزيتون', 'كسكس', 'حريرة', 'رفيسة', 'بسطيلة', 'لوبيا', 'عدس', 'طاجين الكفتة بالبيض', 'تريد', 'بيصارة', 'طاجين الحوت', 'مقلوبة', 'سلطة مغربية', 'معقودة', 'طاجين اللحم بالبرقوق', 'بطاطا فالفور', 'بيتزا ديال الدار', 'شوربة الخضرة', 'دجاج محمر', 'مسمن وأتاي'];
const mealOf = day => get(`meal:${day}`);
function mealSug(n = 6) {
  const used = new Set(), sc = {}, now = today();
  all('meal').forEach(x => { const k = x.data.t.trim(), ago = Math.round((now - dayStart(x.data.day)) / 864e5); if (ago < 7 && ago > -7) used.add(k);
    sc[k] = (sc[k] || 0) + 1 + 3 * Object.values(x.data.likes || {}).filter(Boolean).length; });
  const liked = Object.keys(sc).sort((a, b) => sc[b] - sc[a]);
  return [...new Set([...liked, ...DISHES.map(T)])].filter(k => !used.has(k)).slice(0, n);
}
function menuScr() {
  const v = ME(), t = today();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(t); d.setDate(d.getDate() + i); return d; });
  const past = all('meal').filter(x => x.data.day < todayISO()).sort((a, b) => b.data.day.localeCompare(a.data.day)).slice(0, 8);
  const like = x => { const L = x.data.likes || {}, n = Object.values(L).filter(Boolean).length; return `<button class="mlike ${L[v] ? 'on' : ''}" data-mlike="${x.id}" aria-label="${T("عجبني")}">${L[v] ? '❤' : '♡'}${n ? `<b class="num">${n}</b>` : ''}</button>`; };
  const tm = mealOf(todayISO()), sug = mealSug(4);
  return `${!tm ? `<div class="card glow"><h3>🍲 ${T("شنو نطيبو اليوم؟")}</h3><div class="chips" style="margin-top:8px">${sug.map(s => `<button class="chip" data-mealq="${todayISO()}|${esc(s)}">${esc(s)}</button>`).join('')}</div></div>` : ''}
    <div class="card"><h3>📅 ${T("منيو السيمانة")}</h3><div class="list" style="gap:6px;margin-top:8px">${days.map((d, i) => { const iso = isoDay(d), m = mealOf(iso);
      return `<div class="row menu-r ${i === 0 ? 'td' : ''}"><span class="menu-d">${i === 0 ? T("اليوم") : i === 1 ? T("غدا") : d.toLocaleDateString(LOC(), { weekday: 'long' })}</span>
        <button class="menu-m ${m ? '' : 'empty'}" data-meal="${iso}">${m ? esc(m.data.t) : T("+ ختار")}</button>${m ? like(m) : ''}</div>`; }).join('')}</div>
    <p class="muted" style="margin:8px 0 0">${T("علمو ❤ على الطباسل اللي عجبوكم، والتطبيق كيعاود يقترحهم.")}</p></div>
    ${past.length ? `<div class="card"><h3>🍽️ ${T("اللي طيبنا")}</h3><div class="list" style="gap:6px;margin-top:8px">${past.map(x => `<div class="row between"><span>${esc(x.data.t)} <span class="muted" style="font-size:12px">· ${fmtDate(x.data.day)}</span></span>${like(x)}</div>`).join('')}</div></div>` : ''}`;
}
function mealForm(day) {
  const m = mealOf(day), sug = mealSug(10);
  const bg = sheet(`<h2>🍲 ${day === todayISO() ? T("اليوم") : fmtDate(day, true)}</h2>
    <label>${T("شنو غادي نطيبو؟")}<input id="meal-t" name="t" required value="${m ? esc(m.data.t) : ''}"></label>
    <div class="chips">${sug.map(s => `<button type="button" class="chip" data-fill="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    ${m ? `<button type="button" class="btn ghost full" data-mealdel="${m.id}">✕ ${T("مسح")}</button>` : ''}`,
    f => { mealSet(day, f.t); }, T("حفظ"));
  bg.addEventListener('click', e => { const c = e.target.closest('[data-fill]'); if (c) bg.querySelector('#meal-t').value = c.dataset.fill;
    const dl = e.target.closest('[data-mealdel]'); if (dl) { del(dl.dataset.mealdel); close(); render(); } });
}
function mealSet(day, t) { t = String(t || '').trim(); if (!t) return; const m = mealOf(day); put('meal', { day, t, likes: m && m.data.t === t ? m.data.likes || {} : {}, at: Date.now() }, { id: `meal:${day}` }); }

// ---------- letters to the future: locked until a chosen day ----------
const capOpenable = x => x.data.open <= todayISO();
const capsFor = u => all('cap').filter(x => x.data.to === u).sort((a, b) => a.data.open.localeCompare(b.data.open));
const capReady = () => capsFor(ME()).filter(x => capOpenable(x) && !x.data.openedAt);
function capsScr() {
  const v = ME(), o = PARTNER(); if (!o) return pairWaiting();
  const inc = capsFor(v), mine = all('cap').filter(x => x.owner === v).sort((a, b) => a.data.open.localeCompare(b.data.open));
  const row = (x, sent) => { const n = daysUntil(x.data.open), ok = n <= 0;
    return `<button class="card cap ${ok ? 'ready' : ''} ${x.data.openedAt ? 'seen' : ''}" ${sent ? '' : ok ? `data-capopen="${x.id}"` : 'data-caplocked="1"'}>
      <span class="cap-ic">${ok ? (x.data.openedAt ? '💌' : '📬') : '🔒'}</span>
      <span class="pt"><b>${esc(x.data.title || (sent ? T("رسالة ل{0}", nm(o)) : T("رسالة من {0}", nm(o))))}</b>
      <span class="muted">${ok ? (sent ? (x.data.openedAt ? T(g(o, "قراها ✓", "قراتها ✓")) : T("تحلات، مازال ما تقرات")) : x.data.openedAt ? fmtDate(x.data.open, true) : T("تحلات! ضغط باش تقراها")) : T("كتتحل {0} · {1}", n === 1 ? T("غدا") : T("بعد {0}", dysT(n)), fmtDate(x.data.open, true))}</span></span>
      ${!ok ? `<span class="cap-n num">${n}</span>` : ''}</button>`; };
  return `<p class="muted" style="margin-top:-4px">${T("كتب رسالة ولا حط تصويرة، وما تتحلش حتى للنهار اللي بغيتي.")}</p>
    <button class="btn full" data-act="capnew">📮 ${T("رسالة جديدة ل{0}", esc(nm(o)))}</button>
    ${inc.length ? `<div class="muted nh">${T("جاوني")}</div><div class="list">${inc.map(x => row(x, false)).join('')}</div>` : ''}
    ${mine.length ? `<div class="muted nh">${T("صيفطت")}</div><div class="list">${mine.map(x => row(x, true)).join('')}</div>` : ''}`;
}
async function photoOf(file) {
  if (!file) return {};
  toast(T("كنحمل التصويرة..."));
  const blob = await shrink(file, CLOUD ? 1400 : 700);
  if (sb && DB.meta.couple) { const path = `${DB.meta.couple}/${uuid()}.jpg`; const { error } = await sb.storage.from('memories').upload(path, blob, { contentType: 'image/jpeg' }); if (error) { toast(T("ما تحملاتش التصويرة: ") + error.message); return null; } return { photo: path }; }
  return { photoData: await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }) };
}
function capForm() {
  const v = ME(), o = PARTNER(), st = settings(), po = profile(o), t = today();
  const nextOn = s => { if (!s || String(s).length < 10) return null; const n = nextYearly(s); if (n === null) return null; const d = today(); d.setDate(d.getDate() + (n || 365)); return isoDay(d); };
  const plus = m => { const d = new Date(t); d.setMonth(d.getMonth() + m); return isoDay(d); };
  const quick = [[nextOn(st.wedding), '💍 ' + T("ذكرى الزواج")], [nextOn(po.bday), '🎂 ' + T("عيد ميلاد {0}", nm(o))], [plus(1), T("من هنا شهر")], [plus(6), T("من هنا 6 شهور")], [plus(12), T("من هنا عام")]].filter(x => x[0]);
  const bg = sheet(`<h2>📮 ${T("رسالة ل{0} فالمستقبل", esc(nm(o)))}</h2>
    <label>${T("عنوان صغير (اختياري)")}<input name="title" placeholder="${T("مثلا: ل3 سنين ديال الزواج")}"></label>
    <label>${T("الرسالة")}<textarea name="text" rows="5" required></textarea></label>
    <label>${T("تصويرة (اختيارية)")}<input id="cap-ph" type="file" accept="image/*"></label>
    <label>${T("كتتحل نهار")}<input id="cap-d" type="date" name="open" required min="${isoDay(new Date(t.getTime() + 864e5))}"></label>
    <div class="chips">${quick.map(([d, l]) => `<button type="button" class="chip" data-capd="${d}">${esc(l)}</button>`).join('')}</div>`,
    async (f, form) => {
      if (f.open <= todayISO()) { toast(T("ختار نهار من غدا ولقدام")); return false; }
      const ph = await photoOf(form.querySelector('#cap-ph').files[0]); if (ph === null) return false;
      put('cap', Object.assign({ to: o, title: f.title, text: f.text, open: f.open, at: Date.now() }, ph));
      notifyPartner(() => `📮 ${T(g(v, "{0} خلا ليك رسالة مقفولة، كتتحل نهار {1} 🔒", "{0} خلات ليك رسالة مقفولة، كتتحل نهار {1} 🔒"), nm(v), fmtDate(f.open, true))}`);
      toast(T("تقفلات 🔒 وغادي تتحل فوقتها"));
    }, T("قفلها 🔒"));
  bg.addEventListener('click', e => { const c = e.target.closest('[data-capd]'); if (c) bg.querySelector('#cap-d').value = c.dataset.capd; });
}
function capShow(id) {
  const x = get(id), v = ME(); if (!x || !capOpenable(x)) return;
  if (!x.data.openedAt) { put('cap', { openedAt: Date.now() }, { id }); notifyPartner(() => `💌 ${T(g(v, "{0} حل الرسالة ديالك وقراها", "{0} حلات الرسالة ديالك وقراتها"), nm(v))}`); }
  popup(`<div class="pop-big">💌</div><div class="pop-from">${esc(nm(x.owner))} · ${fmtDate(isoDay(new Date(x.data.at)), true)}</div>${x.data.title ? `<h2 style="text-align:center;margin:4px 0">${esc(x.data.title)}</h2>` : ''}
    ${x.data.photo || x.data.photoData ? `<div class="ph" data-pid="${x.id}" style="height:220px;margin:8px 0;border-radius:18px;overflow:hidden"></div>` : ''}
    <p class="pop-txt" style="white-space:pre-wrap">${esc(x.data.text)}</p><button type="button" class="btn ghost full" data-close>${T("سد")}</button>`, { emo: '💌', tone: 'love' });
  loadPhotos();
}

// ---------- our map (الخريطة ديالنا) ----------
const CITIES = [['الدار البيضاء', 33.5731, -7.5898], ['الرباط', 34.0209, -6.8416], ['مراكش', 31.6295, -7.9811], ['فاس', 34.0181, -5.0078], ['طنجة', 35.7595, -5.834], ['أكادير', 30.4278, -9.5981], ['شفشاون', 35.1688, -5.2636], ['الصويرة', 31.5085, -9.7595], ['مكناس', 33.8935, -5.5473], ['ورزازات', 30.9189, -6.8934], ['مرزوكة', 31.0802, -4.0133], ['إفران', 33.5228, -5.1106], ['تطوان', 35.5889, -5.3626], ['الجديدة', 33.2316, -8.5007], ['الداخلة', 23.6848, -15.958], ['الحسيمة', 35.2517, -3.9372], ['أصيلة', 35.4652, -6.0341], ['وجدة', 34.6814, -1.9086], ['القنيطرة', 34.261, -6.5802], ['المحمدية', 33.6866, -7.383], ['تغازوت', 30.5427, -9.7089], ['أوزود', 32.0144, -6.7194]];
const places = () => all('place').sort((a, b) => String(b.data.date || '').localeCompare(String(a.data.date || '')));
let LEAF = null;
function leafLoad() {
  if (window.L && window.L.map) return Promise.resolve(window.L);
  if (LEAF) return LEAF;
  LEAF = new Promise((res, rej) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(c);
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload = () => res(window.L); s.onerror = () => { LEAF = null; rej(); }; document.head.appendChild(s);
  });
  return LEAF;
}
function mapScr() {
  const P = places(), cities = new Set(P.map(x => x.data.city || x.data.name)).size;
  return `<div class="card map-card"><div id="ourmap" class="ourmap"><div class="map-load">🗺️ ${T("كنحمل الخريطة...")}</div></div>
    <div class="map-stat"><span>📍 <b class="num">${P.length}</b> ${T("بلايص")}</span><span>🏙️ <b class="num">${cities}</b> ${T("مدن")}</span></div></div>
    <button class="btn full" data-act="placenew">📍 ${T("زيد بلاصة مشينا ليها")}</button>
    <p class="muted" style="margin:0">${T("ولا ضغط على الخريطة فالبلاصة نيشان.")}</p>
    <div class="list">${P.map(x => `<button class="card place" data-place="${x.id}">${x.data.photo || x.data.photoData ? `<span class="ph place-ph" data-pid="${x.id}"></span>` : '<span class="place-ph emo">📍</span>'}
      <span class="pt"><b>${esc(x.data.name)}</b><span class="muted">${x.data.date ? fmtDate(x.data.date, true) : ''}${x.data.note ? ' · ' + esc(x.data.note) : ''}</span></span></button>`).join('')}</div>`;
}
function mapBind() {
  const el = $('ourmap'); if (!el || el.dataset.b) return; el.dataset.b = 1;
  leafLoad().then(L => {
    if (!document.body.contains(el)) return;
    el.innerHTML = '';
    const P = places().filter(x => isFinite(x.data.lat) && isFinite(x.data.lng));
    const m = L.map(el, { zoomControl: false, attributionControl: true }).setView([31.8, -7.1], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m);
    const ic = L.divIcon({ className: 'pin', html: '<span><b>❤</b></span>', iconSize: [30, 30], iconAnchor: [15, 28] });
    P.forEach(x => L.marker([x.data.lat, x.data.lng], { icon: ic }).addTo(m).on('click', () => placeShow(x.id)));
    if (P.length > 1) m.fitBounds(P.map(x => [x.data.lat, x.data.lng]), { padding: [30, 30], maxZoom: 10 });
    else if (P.length === 1) m.setView([P[0].data.lat, P[0].data.lng], 9);
    m.on('click', e => placeForm(null, { lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.lng.toFixed(5) }));
  }).catch(() => { el.innerHTML = `<div class="map-load">📡 ${T("الخريطة خاصها الانترنت")}</div>`; });
}
function placeForm(p, at) {
  const d = (p && p.data) || {}, pos = at || (d.lat ? { lat: d.lat, lng: d.lng } : null);
  const bg = sheet(`<h2>📍 ${p ? esc(d.name) : T("بلاصة جديدة")}</h2>
    <label>${T("فين؟")}<input id="pl-n" name="name" required value="${esc(d.name || '')}" placeholder="${T("مثلا: البحر ديال أصيلة")}"></label>
    ${pos ? '' : `<div class="muted" style="font-size:13px">${T("ختار المدينة باش تبان فالخريطة:")}</div><div class="chips">${CITIES.map(([n, la, ln]) => `<button type="button" class="chip" data-city="${la},${ln}" data-cn="${esc(T(n))}">${esc(T(n))}</button>`).join('')}<button type="button" class="chip" data-gps="1">📡 ${T("فين أنا دابا")}</button></div>`}
    <input type="hidden" id="pl-ll" name="ll" value="${pos ? pos.lat + ',' + pos.lng : ''}"><input type="hidden" id="pl-c" name="city" value="${esc(d.city || '')}">
    <label>${T("إمتى؟")}<input type="date" name="date" value="${esc(d.date || todayISO())}"></label>
    <label>${T("كلمة صغيرة (اختيارية)")}<input name="note" value="${esc(d.note || '')}"></label>
    <label>${T("تصويرة")}<input id="pl-ph" type="file" accept="image/*"></label>
    ${p ? `<button type="button" class="btn ghost full" data-pldel="${p.id}">✕ ${T("مسح هاد البلاصة")}</button>` : ''}`,
    async (f, form) => {
      const [lat, lng] = (f.ll || '').split(',').map(Number);
      if (!isFinite(lat) || !f.ll) { toast(T("ختار المدينة ولا ضغط على الخريطة")); return false; }
      const ph = await photoOf(form.querySelector('#pl-ph').files[0]); if (ph === null) return false;
      put('place', Object.assign({ name: f.name, city: f.city || d.city || '', lat, lng, date: f.date, note: f.note, at: d.at || Date.now() }, ph), p ? { id: p.id } : {});
      if (!p) { const v = ME(); notifyPartner(() => `📍 ${T(g(v, "{0} زاد بلاصة للخريطة ديالكم: {1}", "{0} زادت بلاصة للخريطة ديالكم: {1}"), nm(v), f.name)}`); }
    }, T("حفظ"));
  bg.addEventListener('click', e => {
    const c = e.target.closest('[data-city]'); if (c) { bg.querySelectorAll('[data-city]').forEach(x => x.classList.toggle('on', x === c)); bg.querySelector('#pl-ll').value = c.dataset.city; bg.querySelector('#pl-c').value = c.dataset.cn; const n = bg.querySelector('#pl-n'); if (!n.value) n.value = c.dataset.cn; }
    if (e.target.closest('[data-gps]')) navigator.geolocation && navigator.geolocation.getCurrentPosition(p2 => { bg.querySelector('#pl-ll').value = p2.coords.latitude.toFixed(5) + ',' + p2.coords.longitude.toFixed(5); toast(T("لقيت البلاصة ✓")); }, () => toast(T("ما قدرتش نعرف فين نتا")));
    const dl = e.target.closest('[data-pldel]'); if (dl) { del(dl.dataset.pldel); close(); render(); }
  });
}
function placeShow(id) {
  const x = get(id); if (!x) return;
  popup(`${x.data.photo || x.data.photoData ? `<div class="ph" data-pid="${x.id}" style="height:220px;margin:0 0 8px;border-radius:18px;overflow:hidden"></div>` : '<div class="pop-big">📍</div>'}
    <h2 style="text-align:center;margin:4px 0">${esc(x.data.name)}</h2><div class="pop-from">${x.data.date ? fmtDate(x.data.date, true) : ''}${x.data.city && x.data.city !== x.data.name ? ' · ' + esc(x.data.city) : ''}</div>
    ${x.data.note ? `<p class="pop-txt">${esc(x.data.note)}</p>` : ''}
    <button type="button" class="btn ghost full" data-pledit="${x.id}">✎ ${T("بدل")}</button><button type="button" class="btn ghost full" style="margin-top:8px" data-close>${T("سد")}</button>`, { emo: '📍', tone: 'warm' });
  const pe = document.querySelector('.pop [data-pledit]'); if (pe) pe.onclick = () => { const b = document.querySelector('.pop [data-close]'); if (b) b.click(); setTimeout(() => placeForm(x), 150); };
  loadPhotos();
}

// ---------- monthly scoreboard (لوحة النتائج) ----------
const ymOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const tsOf = x => x.data.at || x.data.solvedAt || +new Date(x.updated_at) || 0;
function gScore(u, ym) {
  const o = u === ME() ? PARTNER() : ME(), inM = x => ymOf(tsOf(x)) === ym;
  let s = 0;
  all('guess').filter(x => x.owner === u && inM(x)).forEach(x => { const ab = get(`about:${x.data.qid}:${o}`); if (ab && ab.data.a === x.data.a) s += 1; });
  all('gans').filter(x => x.owner === u && inM(x) && (x.data.g === 'memq' || x.data.g === 'emo')).forEach(() => s += 1);
  all('emo').filter(x => x.data.to === u && x.data.solved && ymOf(x.data.solvedAt || 0) === ym).forEach(() => s += 2);
  all('gdone').filter(x => x.owner === u && inM(x)).forEach(() => s += 1);
  all('ghead').filter(x => x.owner === u && inM(x)).forEach(x => s += Math.ceil((x.data.score || 0) / 3));
  return s;
}
const PRIZES = ['ماساج 15 دقيقة', 'الطبسيل اللي بغيت', 'شي حلوة', 'المواعن سيمانة', 'خرجة على حسابو', 'قهوة الصباح سيمانة'];
const monthName = ym => new Date(ym + '-15').toLocaleDateString(LOC(), { month: 'long' });
function prevYm() { const d = today(); d.setDate(1); d.setMonth(d.getMonth() - 1); return ymOf(d); }
function gPrizeState() {
  const v = ME(), o = PARTNER(); if (!o) return null;
  const pm = prevYm(), a = gScore(v, pm), b = gScore(o, pm); if (a === b) return null;
  const win = a > b ? v : o, lose = win === v ? o : v, pr = get(`gprize:${pm}`);
  if (pr && pr.data.done) return null;
  if (!pr && today().getDate() > 20) return null;
  return { pm, win, lose, pr, a, b };
}
function scoreCard() {
  const v = ME(), o = PARTNER(); if (!o) return '';
  const ym = ymOf(Date.now()), a = gScore(v, ym), b = gScore(o, ym), lead = a === b ? '' : a > b ? v : o, P = gPrizeState();
  let prize = '';
  if (P) {
    const lname = esc(nm(P.lose)), wname = esc(nm(P.win));
    if (!P.pr) prize = P.win === v ? `<div class="sc-prize"><b>🏆 ${T("ربحتي {0}!", monthName(P.pm))} ${T(g(P.lose, "ختار شنو غادي يدير ليك {0}:", "ختار شنو غادي تدير ليك {0}:"), lname)}</b>
        <div class="chips" style="margin-top:6px">${PRIZES.map(p => { const t = T(p === 'خرجة على حسابو' && fem(P.lose) ? 'خرجة على حسابها' : p); return `<button class="chip" data-gprize="${esc(t)}">${esc(t)}</button>`; }).join('')}<button class="chip" data-gprize="">✍️ ${T("حاجة أخرى")}</button></div></div>`
      : `<div class="sc-prize">😅 ${T(g(P.win, "{0} ربح {1}، كيتسنى يختار شنو تدير ليه", "{0} ربحات {1}، كتسنى تختار شنو تدير ليها"), wname, monthName(P.pm))}</div>`;
    else prize = P.lose === v ? `<div class="sc-prize"><b>🎁 ${T("عليك ل{0}: {1}", wname, esc(P.pr.data.choice))}</b><button class="btn" style="margin-top:6px;padding:7px 12px;font-size:13px" data-act="gprizedone">✓ ${T("درتها")}</button></div>`
      : `<div class="sc-prize">🎁 ${T(g(P.lose, "{0} عليه ليك: {1}", "{0} عليها ليك: {1}"), lname, esc(P.pr.data.choice))}</div>`;
  }
  return `<div class="card score"><div class="row between"><b>🏆 ${T("نتيجة {0}", monthName(ym))}</b><span class="muted" style="font-size:12px">${T("الخاسر كيدير شي حاجة للرابح")}</span></div>
    <div class="sc-row"><div class="sc-p ${lead === v ? 'lead' : ''}"><img src="${face(v)}" alt="">${lead === v ? '<i>👑</i>' : ''}<b class="num">${a}</b><span>${esc(nm(v))}</span></div><span class="sc-vs">${T("ضد")}</span>
      <div class="sc-p ${lead === o ? 'lead' : ''}"><img src="${face(o)}" alt="">${lead === o ? '<i>👑</i>' : ''}<b class="num">${b}</b><span>${esc(nm(o))}</span></div></div>${prize}</div>`;
}
function gPrizePick(choice) {
  const P = gPrizeState(); if (!P || P.win !== ME()) return;
  const done = t => { put('gprize', { month: P.pm, win: P.win, lose: P.lose, choice: t, done: false, at: Date.now() }, { id: `gprize:${P.pm}` });
    const v = ME(); notifyPartner(() => `🏆 ${T(g(v, "{0} ربح الشهر فالألعاب! عليك ليه: {1}", "{0} ربحات الشهر فالألعاب! عليك ليها: {1}"), nm(v), t)}`); render(); };
  if (choice) return done(choice);
  sheet(`<h2>🏆 ${T("شنو بغيتي؟")}</h2><label>${T("الحاجة")}<input name="t" required></label>`, f => done(f.t), T("صيفط"));
}

// ---------- the red card: occasion themes + little life ----------
const EID = [['2027-03-10', 'fitr'], ['2027-05-16', 'adha'], ['2028-02-27', 'fitr'], ['2028-05-05', 'adha'], ['2029-02-15', 'fitr'], ['2029-04-24', 'adha']];
function heroTheme() {
  const st = settings(), t = todayISO(), md = s => String(s || '').length >= 10 && s.slice(5) === t.slice(5);
  const v = ME(), o = PARTNER();
  if (EID.some(([d]) => { const n = daysUntil(d); return n <= 0 && n >= -2; })) return ['eid', ['🏮', '✨', '🌟'], '🏮', T("عيدكم مبارك")];
  if (ramOn()) return ['ram', ['🌙', '✨', '🏮'], '🌙', T("رمضان مبارك")];
  if (md(st.wedding)) return ['anniv', ['🌹', '❤', '🌸'], '🌹', T("ذكرى الزواج مبروكة")];
  if (md(st.khetba) || md(st.start)) return ['anniv', ['🌹', '❤', '🌸'], '🌹', T("ذكرى مبروكة")];
  if ([v, o].some(u => u && md(profile(u).bday))) return ['bday', ['🎈', '🎉', '✨'], '🎂', T("عيد ميلاد سعيد")];
  return null;
}
// eyes of the two cats in the "chibi + pets" pictures: [x, y, w, h, cat] in image pixels
const EYES = { her: [281, 406, [[185, 262, 10, 8, 0], [206, 262, 10, 8, 0], [237, 322, 9, 8, 1], [257, 322, 9, 8, 1]]], him: [253, 406, [[157, 262, 10, 8, 0], [177, 262, 10, 8, 0], [209, 322, 9, 8, 1], [229, 322, 9, 8, 1]]] };
function heroLids(src, who) {
  const E = EYES[who]; if (!E) return ''; const [W, H, L] = E;
  return L.map(([x, y, w, h, c]) => `<i class="lid c${c}" style="left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%;background-image:url('${src}');background-size:${W / w * 100}% ${H / h * 100}%;background-position:${x / (W - w) * 100}% ${(y - h) / (H - h) * 100}%"></i>`).join('');
}
function heroBind() {
  const f = document.querySelector('.hero2 .h2-fig'); if (!f || f.dataset.b) return; f.dataset.b = 1;
  f.addEventListener('pointerdown', e => {
    const card = f.closest('.hero2'), r = card.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    for (let i = 0; i < 8; i++) { const h = document.createElement('span'); h.className = 'tapheart'; h.textContent = i % 3 ? '❤' : '💕';
      h.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.random() * 120 - 60).toFixed(0)}px;--dy:${(-60 - Math.random() * 90).toFixed(0)}px;--r:${(Math.random() * 60 - 30).toFixed(0)}deg;animation-delay:${i * 40}ms;font-size:${14 + Math.random() * 12}px`;
      card.appendChild(h); setTimeout(() => h.remove(), 1400); }
    f.classList.remove('boop'); void f.offsetWidth; f.classList.add('boop');
  });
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
    f => { const off = PCARE.map(x => x[0]).filter(k => !f['t_' + k]); put('pet', { ...d, name: f.name.trim(), sp: f.sp, born: f.born, got: f.got, off, carer: (p && p.data.carer) || petWho() }, p ? { id: p.id } : {}); }, p ? T("حفظ") : T("زيد"));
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
  const own = ['thank', 'deed', 'tdone', 'hdone', 'about', 'guess', 'gans', 'gdone'].reduce((n, k) => n + all(k).filter(x => x.owner === u && t(x) > since && x.data.ok !== false).length, 0);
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
  <div class="card"><h3>⚡ ${T("إشارات سريعة")}</h3><div class="sig" style="margin-top:8px">${[...SIGNALS.map(x => T(x)), ...mine].map(x => `<button data-sig="${esc(x)}">${esc(x)}</button>`).join('')}<button data-act="customsig" class="add">${T("+ ديالك")}</button></div></div>
  ${swipeCard()}
  ${tt ? `<div class="card touch"><div class="muted" style="font-size:12.5px">${T("لمسة اليوم ل{0}", esc(nm(o)))}</div><b>${tt[0] === 'say' ? '💐 “' + esc(T(tt[1])) + '”' : '💡 ' + esc(T(tt[1]))}</b>
    <div class="row" style="gap:8px;margin-top:10px">${tt[0] === 'say' ? `<button class="btn" style="padding:7px 14px;font-size:13px" data-say="${esc(T(tt[1]))}">${T("شوف وصيفط ❤")}</button>` : `<button class="btn" style="padding:7px 14px;font-size:13px" data-dodid="${esc(tt[1])}">${T("درتها ✓")}</button>`}<button class="btn ghost" style="padding:7px 12px;font-size:13px" data-act="touchnext">↻ ${T("فكرة أخرى")}</button></div></div>` : ''}
  <div class="card"><h3>💐 ${T("كلام تقولو ل{0}", esc(nm(o)))}</h3><div class="chips" style="margin-top:8px">${L.filter(x => x[0] === 'say').map(x => `<button class="chip" data-say="${esc(T(x[1]))}">${esc(T(x[1]))}</button>`).join('')}<button class="chip" data-say="">✍️ ${T("كلام ديالك")}</button></div></div>
  <div class="card doslide"><div class="row between"><h3>💡 ${T("حوايج تديرها ل{0}", esc(nm(o)))}</h3><span class="muted" style="font-size:12px">${LTR() ? '→' : '←'} ${T("دوز")}</span></div>
    <div class="ll-rem">${llOf(o).length ? `💘 ${T(g(o, "كيحس بالحب كثر ب:", "كتحس بالحب كثر ب:"))} <b>${llOf(o).map(k => { const x = LL.find(l => l[0] === k); return x ? x[2] + ' ' + T(x[1]) : ''; }).join(' · ')}</b>` : `💘 ${T(g(o, "{0} مازال ما ختار لغة الحب ديالو", "{0} مازال ما ختارات لغة الحب ديالها"), esc(nm(o)))}`}</div>
    <div class="dsl">${doIdeas(o).map(([t, r], i) => `<div class="dsl-it ${r ? 'liked' : ''}"><span class="dsl-n num">${r === 'super' ? '⭐ ' + T(g(o, "بغاها بزاف", "بغاتها بزاف")) : r === 'yes' ? '❤ ' + T(g(o, "عجباتو", "عجباتها")) : i + 1}</span><p>${esc(T(t))}</p><button class="btn" data-dodid="${esc(t)}">${T("درتها ✓")}</button></div>`).join('')}</div></div>
  <div class="card"><h3>💬 ${T("سول {0}", esc(nm(o)))}</h3><div class="chips" style="margin-top:8px">${CHECKINS.map(c => `<button class="chip" data-ciask="${c.k}">${esc(T(c.q[fem(o) ? 1 : 0]))}</button>`).join('')}</div>
    ${(() => { const last = all('ci').filter(x => x.owner === v).sort((a, b) => b.data.at - a.data.at).slice(0, 3); return last.length ? `<div class="list" style="gap:6px;margin-top:10px">${last.map(x => `<div class="row between" style="font-size:14px"><span>${esc(T(x.data.q))}</span><b style="color:var(--accent)">${x.data.ans !== undefined ? esc(T(x.data.ans)) : '⏳'}</b></div>`).join('')}</div>` : ''; })()}</div>
  <div class="card"><h3>🤝 ${T("درنا مع بعض")}</h3><p class="muted" style="margin:4px 0 8px;font-size:13px">${T("سجل حاجة درتوها بجوج، والآخر يأكد. +1 لكل واحد فيكم.")}</p>
    <div class="chips">${TOG_IDEAS.map(t => `<button class="chip" data-tog="${esc(t)}">${esc(T(t))}</button>`).join('')}</div>
    ${(() => { const ts = all('tog').filter(x => !x.data.ok || Date.now() - (x.data.okAt || 0) < 7 * 864e5).sort((a, b) => b.data.at - a.data.at); return ts.length ? `<div class="list" style="gap:6px;margin-top:10px">${ts.map(x => `<div class="row between" style="font-size:14px"><span>${esc(T(x.data.t))}</span>${x.data.ok ? '<span class="pill ok">✓ +1</span>' : x.owner === v ? `<span class="pill gold">${T("كنتسناو التأكيد")}</span>` : `<button class="btn" style="padding:5px 12px;font-size:12.5px" data-togok="${x.id}">${T("إيه ✓")}</button>`}</div>`).join('')}</div>` : ''; })()}</div>
  <div class="grid2"><button class="card bigact" data-sig="${esc(T("🎯 يلاه نلعبو!"))}"><span>🎯</span><b>${T("يلاه نلعبو")}</b></button><button class="card bigact" data-act="peacenew"><span>🕊️</span><b>${T("طلب الصلح")}</b></button></div>
  ${pc && !pc.includes('incoming') ? pc : ''}
`;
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
      + block(T("اللي محتاج من {0}", esc(nm(o))), forO, T(g(o, "ضغط + وكتب ليه شنو محتاج وعلاش", "ضغط + وكتب ليها شنو محتاج وعلاش")))
      + `<div class="muted nh" style="margin-top:6px">💪 ${T("درنا لبعضياتنا")}</div>
      <button class="btn ghost full" data-act="deed">💪 ${T("درت شي حاجة بلا ما تطلبها")}</button>
      <div class="list">${deeds.map(x => `<div class="item"><img class="dface" src="${face(x.owner)}" alt=""><div class="body"><div class="t">${esc(T(x.data.t))}</div><div class="muted" style="font-size:12.5px">${esc(nm(x.owner))} · ${relDay(daysUntil(new Date(x.data.at).toISOString().slice(0, 10)))}</div></div>${x.data.ok === false ? '<span title="✕">🤔</span>' : x.owner !== v ? (x.data.ok === undefined ? `<span class="row" style="gap:4px"><button class="iconb" data-deedok="${x.id}|1" aria-label="✓">❤️</button><button class="iconb" data-deedok="${x.id}|0" aria-label="✕">✕</button></span>` : `<button class="iconb ${x.data.loved ? 'on' : ''}" data-deedlove="${x.id}" aria-label="❤">${x.data.loved ? '❤️' : '🤍'}</button>`) : x.data.ok ? '<span>❤️</span>' : `<span class="muted" style="font-size:12px">${T("كتسنى")}</span>`}</div>`).join('')}</div>`;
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
   <div class="cal">${(LANG === 'en' ? ['S', 'S', 'M', 'T', 'W', 'T', 'F'] : LANG === 'fr' ? ['S', 'D', 'L', 'M', 'M', 'J', 'V'] : ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج']).map(d => `<b>${d}</b>`).join('')}${cells.map(d => d === '' ? '<span></span>' : `<button class="${d === t.getDate() ? 'today' : ''} ${marks[d] ? 'has' : ''}" data-cal="${d}">${d}</button>`).join('')}</div>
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
const giftHead = () => `<div class="row" style="gap:8px"><button class="iconb" data-tab="us" aria-label="${T("رجوع")}">${LTR() ? '←' : '→'}</button><h2>🎁 ${T("الهدايا")}</h2></div>`;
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
  return `<div class="row" style="gap:8px"><button class="iconb" data-tab="us" aria-label="${T("رجوع")}">${LTR() ? '←' : '→'}</button><div><div class="muted">${T("لحظات ديالنا")}</div><h1 style="font-size:24px">${T("الذكريات")}</h1></div></div>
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
// ---------- "wach bghiti...?" swipe cards: what I'd love my partner to do for me ----------
// key = recipient gender. [what the recipient reads, what the partner is told to do]
const SWP = {
  f: [['يجيب ليك وردة ولا شوكولا فالطريق', 'جيب ليها وردة ولا شوكولا فالطريق'], ['يعاونك فالكوزينة بلا ما تطلبي', 'عاونها فالكوزينة بلا ما تطلب'], ['يصاوب ليك أتاي ولا قهوة', 'صاوب ليها أتاي ولا قهوة'],
    ['يديك لشي بلاصة كتبغيها', 'ديها لشي بلاصة كتبغيها'], ['يعنقك مزيان ملي ترجعي للدار', 'عنقها مزيان ملي ترجع للدار'], ['يشد ليك يدك فالطريق', 'شد ليها يدها فالطريق'],
    ['يكتب ليك رسالة صغيرة ويخبيها', 'كتب ليها رسالة صغيرة وخبيها فشي بلاصة'], ['يطيب ليك العشا هاد الليلة', 'طيب ليها العشا هاد الليلة'], ['يدير ليك مساج فرجليك', 'دير ليها مساج فرجليها'],
    ['يخرجك لعشا رومانسي', 'خرجها لعشا رومانسي'], ['يتصور معاك بزاف ديال التصاور', 'تصور معاها بزاف ديال التصاور'], ['يقرا معاك سورة قبل النعاس', 'قراو سورة مع بعض قبل النعاس'],
    ['يجيب ليك فطور للفراش', 'جيب ليها الفطور للفراش'], ['يسمع ليك بلا ما يعطيك حلول', 'سمع ليها بلا ما تعطيها حلول'], ['يقول ليك "كنبغيك" قدام الناس', 'قول ليها "كنبغيك" قدام الناس'],
    ['يشري ليك شي حاجة كنتي باغياها', 'شري ليها شي حاجة كانت باغياها'], ['يتفرج معاك فالفيلم اللي بغيتي', 'تفرج معاها فالفيلم اللي بغات'], ['يمشط ليك شعرك', 'مشط ليها شعرها'],
    ['يصيفط ليك ميساج زوين وسط النهار', 'صيفط ليها ميساج زوين وسط النهار'], ['ينقي الدار معاك مع شي موسيقى', 'نقيو الدار مع بعض مع شي موسيقى'], ['يتمشى معاك فالليل', 'تمشاو مع بعض فالليل'],
    ['يتهلا فمشمش وSnowy النهار كامل', 'تهلا فMishmish وSnowy النهار كامل'], ['يفاجئك بشي سفر صغير', 'فاجئها بشي سفر صغير'], ['يحكي ليك على نهارو بالتفصيل', 'حكي ليها على نهارك بالتفصيل']],
  m: [['تطيب ليك الماكلة اللي كتبغي', 'طيبي ليه الماكلة اللي كيبغي'], ['تسولك على نهارك وتسمع ليك مزيان', 'سوليه على نهارو وسمعي ليه مزيان'], ['تدلك ليك كتافك ملي ترجع عيان', 'دلكي ليه كتافو ملي يرجع عيان'],
    ['تخليك ترتاح شوية بوحدك ملي ترجع', 'خليه يرتاح شوية بوحدو ملي يرجع'], ['تشجعك على شي حاجة كتخدم عليها', 'شجعيه على شي حاجة كيخدم عليها'], ['تعنقك مزيان ملي ترجع للدار', 'عنقيه مزيان ملي يرجع للدار'],
    ['تشري ليك شي حاجة صغيرة كتبغيها', 'شري ليه شي حاجة صغيرة كيبغيها'], ['تخرج تتمشى معاك شوية', 'خرجو تتمشاو شوية مع بعض'], ['توجد ليك حوايجك للغد', 'وجدي ليه حوايجو للغد'],
    ['تكتب ليك رسالة صغيرة وتخبيها', 'كتبي ليه رسالة صغيرة وخبيها'], ['تصاوب ليك قهوة الصباح', 'صاوبي ليه قهوة الصباح'], ['تقول ليك "فخورة بيك"', 'قولي ليه "فخورة بيك"'],
    ['تتفرج معاك فماتش', 'تفرجي معاه فماتش'], ['تجيب ليك فطور للفراش', 'جيبي ليه الفطور للفراش'], ['تلعب معاك شي لعبة', 'لعبي معاه شي لعبة'],
    ['تدير ليك مساج فراسك', 'ديري ليه مساج فراسو'], ['تصيفط ليك ميساج زوين وسط النهار', 'صيفطي ليه ميساج زوين وسط النهار'], ['تقرا معاك سورة قبل النعاس', 'قراو سورة مع بعض قبل النعاس'],
    ['تفاجئك بشي عشا رومانسي', 'فاجئيه بشي عشا رومانسي'], ['تخليك تختار الفيلم', 'خليه يختار الفيلم'], ['تتصور معاك بزاف ديال التصاور', 'تصوري معاه بزاف ديال التصاور'],
    ['تحكي ليك على نهارها', 'حكي ليه على نهارك'], ['تتهلا فMishmish وSnowy النهار كامل', 'تهلاي فMishmish وSnowy النهار كامل'], ['تدعي ليك قدامك', 'دعي ليه قدامو']]
};
const swpId = (u, t) => `swp:${u}:${gKey(t)}`;
const swpTodo = u => SWP[fem(u) ? 'f' : 'm'].filter(x => !get(swpId(u, x[0])));
// ideas for the partner, liked ones first; the ones they swiped away are dropped
function doIdeas(o) {
  const sw = SWP[fem(o) ? 'f' : 'm'], r = x => (get(swpId(o, x[0])) || { data: {} }).data.r;
  const liked = sw.filter(x => r(x) === 'super').concat(sw.filter(x => r(x) === 'yes')).map(x => [x[1], r(x)]);
  const ll = llOf(o), tl = TOUCH[fem(o) ? 'f' : 'm'].filter(x => x[0] === 'do');
  const base = tl.filter(x => ll.includes(x[2])).concat(tl.filter(x => !ll.includes(x[2]))).map(x => [x[1], null]).filter(x => !sw.some(y => y[1] === x[0] && r(y) === 'no') && !liked.some(l => l[0] === x[0]));
  return liked.concat(base);
}
function swipeCard() {
  const v = ME(), o = PARTNER(); if (!o) return '';
  const todo = swpTodo(v), x = todo[0], tot = SWP[fem(v) ? 'f' : 'm'].length;
  if (!x) return `<div class="card swp-done"><b>💘 ${T("كملتي كاع الكارطات!")}</b><div class="muted" style="font-size:13px">${T(g(o, "{0} كيشوف دابا شنو عجبك فالأفكار ديالو.", "{0} كتشوف دابا شنو عجبك فالأفكار ديالها."), esc(nm(o)))}</div><button class="btn ghost" style="margin-top:8px;padding:6px 12px;font-size:13px" data-act="swpreset">↻ ${T("عاود")}</button></div>`;
  return `<div class="card swp-wrap"><div class="row between"><h3>💘 ${T(g(o, "واش بغيتي {0} يدير ليك هادي؟", "واش بغيتي {0} تدير ليك هادي؟"), esc(nm(o)))}</h3><span class="num muted" style="font-size:12px">${tot - todo.length + 1}/${tot}</span></div>
    <div class="swp-stack">${todo[1] ? `<div class="swp-card back"></div>` : ''}<div class="swp-card" id="swp-card" data-t="${esc(x[0])}"><img src="${face(o)}" alt=""><p>${esc(nm(o))} ${esc(T(x[0]))}</p>
      <i class="swp-tag yes">❤</i><i class="swp-tag no">✕</i><i class="swp-tag super">⭐</i></div></div>
    <div class="swp-btns"><button data-swp="no" aria-label="✕">✕</button><button data-swp="super" aria-label="⭐">⭐</button><button data-swp="yes" aria-label="❤">❤</button></div>
    <p class="muted" style="text-align:center;margin:4px 0 0;font-size:12px">${T("لليمين: عجبني · لليسار: لا · للفوق: بزاف!")}</p></div>`;
}
function swpSave(r) {
  const v = ME(), o = PARTNER(), c = $('swp-card'); if (!c) return; const t = c.dataset.t;
  put('swp', { t, r, at: Date.now() }, { id: swpId(v, t) });
  if (r === 'super') notifyPartner(() => `⭐ ${T(g(v, "{0} بغاك تدير ليه شي حاجة، شوف الأفكار ديالك", "{0} بغاتك تدير ليها شي حاجة، شوف الأفكار ديالك"), nm(v))}`);
}
// drag to swipe (right = yes, left = no, up = super)
function swpBind() {
  const c = $('swp-card'); if (!c) return; let sx = 0, sy = 0, dx = 0, dy = 0, on = false;
  const rtl = document.documentElement.dir === 'rtl';
  c.onpointerdown = e => { on = true; sx = e.clientX; sy = e.clientY; c.setPointerCapture(e.pointerId); c.style.transition = 'none'; };
  c.onpointermove = e => { if (!on) return; dx = e.clientX - sx; dy = e.clientY - sy; c.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 18}deg)`;
    c.classList.toggle('y', dx > 60); c.classList.toggle('n', dx < -60); c.classList.toggle('s', dy < -70 && Math.abs(dx) < 60); };
  c.onpointerup = () => { if (!on) return; on = false; c.style.transition = '';
    const r = dy < -90 && Math.abs(dx) < 80 ? 'super' : dx > 90 ? 'yes' : dx < -90 ? 'no' : null;
    if (!r) { c.style.transform = ''; c.classList.remove('y', 'n', 's'); return; }
    swpFly(r); };
  void rtl;
}
function swpFly(r) {
  const c = $('swp-card'); if (!c) return;
  c.style.transform = r === 'super' ? 'translateY(-130%) scale(.9)' : `translateX(${r === 'yes' ? 140 : -140}%) rotate(${r === 'yes' ? 18 : -18}deg)`; c.style.opacity = '0';
  swpSave(r); setTimeout(render, 260);
}
// ---------- mini games (نلعبو) ----------
const GAMES = [
  ['know', '🎯', 'شكون كيعرف الآخر؟'], ['who', '🙋', 'شكون فينا كثر؟'], ['wyr', '⚖️', 'هادا ولا هادا'],
  ['fin', '✍️', 'كمل الجملة'], ['memq', '🧠', 'فكرني فشي ذكرى'], ['chal', '🏆', 'تحدي السيمانة'], ['emo', '🎬', 'خمن بالإيموجي'], ['head', '🤳', 'التيليفون فوق راسك']
];
const G_WHO = ['شكون فينا كيتأخر كثر؟', 'شكون فينا كيضحك بزربة؟', 'شكون فينا كيصرف كثر؟', 'شكون فينا كينعس الأول؟', 'شكون فينا كيتغشش بزربة؟', 'شكون فينا كيطيب مزيان؟', 'شكون فينا كيتسامح الأول؟', 'شكون فينا كينسى كثر؟', 'شكون فينا كيبقى فالتيليفون كثر؟', 'شكون فينا رومانسي كثر؟', 'شكون فينا كيغير بزاف؟', 'شكون فينا كيفيق بكري؟', 'شكون فينا كيحب الماكلة كثر؟', 'شكون فينا كيبكي فالأفلام؟', 'شكون فينا كيقرر فين نخرجو؟', 'شكون فينا كيقول "سمحلي" الأول؟', 'شكون فينا كيدير الفوضى فالدار؟', 'شكون فينا كيتصور كثر؟', 'شكون فينا كيخاف كثر؟', 'شكون فينا كيعرف يقاد كلشي؟'];
const G_WYR = [['أتاي', 'قهوة'], ['البحر', 'الجبل'], ['سفر بعيد', 'ويكاند قريب'], ['ماكلة دار', 'ريسطو'], ['فيلم فالدار', 'خرجة فالليل'], ['الصيف', 'الشتا'], ['مسمن', 'بغرير'], ['شفشاون', 'مراكش'], ['هدية', 'رسالة مكتوبة'], ['الصباح بكري', 'السهر'], ['قطة', 'كلب'], ['طاجين', 'كسكس'], ['نتمشاو', 'نركبو الطوموبيل'], ['ضحك', 'هضرة جدية'], ['حلوى', 'ملحة'], ['رحلة بالطيارة', 'رحلة بالتران'], ['دار فالمدينة', 'دار فالعروبية'], ['صباح هادئ', 'صباح فيه موسيقى'], ['عشا رومانسي', 'بيكنيك'], ['فيلم ديال الضحك', 'فيلم ديال الخلعة']];
const G_FIN = ['أحسن نهار عشناه مع بعض كان…', 'أول حاجة عجبتني فيك كانت…', 'كنحس براسي مرتاح ملي…', 'بلاصة بغيت نمشيو ليها بجوج هي…', 'حاجة صغيرة كديرها وكتفرحني هي…', 'ملي كنتوحشك كندير…', 'أكثر حاجة كنضحك عليها معاك هي…', 'حلم بغيت نحققوه بجوج هو…', 'نهار عرفت بلي بغيتك كان…', 'حاجة بغيت نتعلمها منك هي…', 'أحسن هدية جات ليا منك هي…', 'إلى كان عندنا نهار كامل بلا خدمة، غادي…', 'أغنية كتفكرني فيك هي…', 'حاجة ما عمري قلتها ليك هي…', 'كنتخيلنا من هنا 10 سنين…'];
const G_CHAL = ['طيبو طبسيل جديد عمركم ما طيبتوه', 'ساعة كاملة بلا تيليفونات', 'كتبو لبعضياتكم رسالة بخط اليد', 'تمشاو 30 دقيقة مع بعض', 'شوفو فيلم من اختيار الآخر بلا تعليق', 'ديرو تصويرة فنفس البلاصة ديال أول تصويرة ديالكم', 'كل واحد يقول 5 حوايج عاجبينو فالآخر', 'نقيو الدار بجوج مع موسيقى', 'فطور فالفراش للآخر', 'جربو كافي ولا ريسطو جديد', 'صليو مع بعض وديرو الدعاء', 'ديرو بيكنيك صغير ولو فالسطح', 'تعلمو حاجة جديدة بجوج (رقصة، كلمة بلغة، لعبة)', 'رتبو تصاور ديالكم وختارو أحسن 10', 'نهار بلا شكوى: غير كلام زوين'];
const G_EMO = [['🦁👑', 'الأسد الملك|lion king'], ['🚢🧊💔', 'تايتانيك|titanic'], ['❄️👸⛄', 'فروزن|frozen'], ['🐠🔍', 'نيمو|nemo|finding nemo'], ['🏠🎈👴', 'up|أب'], ['🐀👨‍🍳', 'راتاتوي|ratatouille'], ['🦖🏝️', 'جوراسيك بارك|jurassic park'], ['🕷️🧑', 'سبايدرمان|spiderman|spider-man'], ['🧞‍♂️🪔', 'علاء الدين|aladdin'], ['🌹👸🐻', 'الجميلة والوحش|beauty and the beast'], ['🧸🤠🚀', 'توي ستوري|toy story'], ['🐼🥋', 'كونغ فو باندا|kung fu panda'], ['🏜️🐪🕌', 'مراكش|marrakech|merzouga|مرزوكة'], ['💙🏘️⛰️', 'شفشاون|chefchaouen'], ['🌊🏰🎺', 'الصويرة|essaouira']];
const gKey = t => { let h = 0; for (const c of String(t)) h = (h * 31 + c.codePointAt(0)) | 0; return (h >>> 0).toString(36); };
const gNorm = t => String(t).toLowerCase().replace(/[\s\-ـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const gDay = () => Math.floor(today() / 864e5);
const gWeek = () => { const d = today(); d.setDate(d.getDate() - d.getDay()); return isoDay(d); };
function gPool(g) {
  const base = { who: G_WHO.map(t => ({ t })), wyr: G_WYR.map(([a, b]) => ({ a, b })), fin: G_FIN.map(t => ({ t })), chal: G_CHAL.map(t => ({ t })), emo: G_EMO.map(([e, ans]) => ({ e, ans })) }[g] || [];
  const mine = all('gitem').filter(x => x.data.g === g).sort((a, b) => (a.data.at || 0) - (b.data.at || 0)).map(x => Object.assign({ own: x.id }, x.data));
  return [...mine.reverse(), ...base].map(x => Object.assign(x, { k: gKey(x.t || x.e || (x.a + '|' + x.b)) }));
}
const gCur = (g, n) => { const P = gPool(g), off = (S.gOff || {})[g] || 0; return P.length ? P[((n === undefined ? gDay() : n) + off) % P.length] : null; };
const gAns = (g, k, u) => get(`ga:${g}:${k}:${u}`);
const gNext = g => `<button class="btn ghost" style="padding:7px 12px;font-size:13px" data-gnext="${g}">↻ ${T("سؤال آخر")}</button>`;
const gAdd = (g, l) => `<button class="btn ghost" style="padding:7px 12px;font-size:13px" data-gadd="${g}">+ ${T(l)}</button>`;
const gBoth = (g, x, v, o, show) => { const a = gAns(g, x.k, v), b = gAns(g, x.k, o); return `<div class="ans"><div class="a"><b>${esc(nm(v))}</b><br>${a ? show(a.data.a) : '—'}</div><div class="a ${a ? '' : 'blur'}"><b>${esc(nm(o))}</b><br>${b ? (a ? show(b.data.a) : T("مخبي حتى تجاوب")) : T(g2(o, "مازال ما جاوب", "مازال ما جاوبات"))}</div></div>`; };
const g2 = (id, m, f) => g(id, m, f);
// short line on each tile + how to play (shown on the game page, and on a long press of the tile)
const GDESC = {
  know: ['خمن الأجوبة ديال الآخر', 'كل واحد كيجاوب على أسئلة على راسو، والآخر كيخمن شنو جاوب. كل تخمين صحيح +1 فالنتيجة.'],
  who: ['واش كتفقو على بعضياتكم؟', 'كيبان سؤال بحال "شكون فينا كيتأخر كثر؟". كل واحد كيختار بوحدو، ومن بعد كتشوفو واش تفقتو.'],
  wyr: ['واش عندكم نفس الذوق؟', 'جوج اختيارات، كل واحد كيختار اللي عجبو، والجواب ديال الآخر كيبان غير ملي تجاوب.'],
  fin: ['كملو الجملة بطريقتكم', 'كتبان بداية جملة، كل واحد كيكملها بطريقتو، ومن بعد تقدرو تحفظوها كذكرى فقصتنا.'],
  memq: ['واش عاقلين على ذكرياتكم؟', 'التطبيق كيسولك على نهار من الذكريات ديالكم، وختار شنو وقع داك النهار. الجواب الصحيح +1.'],
  chal: ['تحدي جديد كل سيمانة', 'كل سيمانة كاين تحدي ديروه بجوج. ملي تكملوه علمو ✓، وكل واحد كياخد +1.'],
  emo: ['الأفلام والبلايص بالإيموجي', 'خمن الفيلم ولا البلاصة من الإيموجي، ولا صيفط لغز من عندك للآخر. اللغز اللي تعرفو كيعطيك +2.'],
  head: ['وصف ليا الكلمة فـ60 ثانية', 'حط التيليفون فوق راسك، والآخر كيوصف ليك الكلمة بلا ما يقولها. عندك 60 ثانية باش تعرف أكثر من كلمة.']
};
function gInfo(k) {
  const G = GAMES.find(x => x[0] === k); if (!G) return;
  popup(`<div class="pop-big">${G[1]}</div><h2 style="text-align:center;margin:4px 0">${T(G[2])}</h2><p class="pop-txt">${T(GDESC[k][1])}</p>
    <button type="button" class="btn full" data-gopen="${k}">▶ ${T("يلاه نلعبو")}</button><button type="button" class="btn ghost full" style="margin-top:8px" data-close>${T("سد")}</button>`, { emo: G[1], tone: 'warm' });
  const b = document.querySelector('.pop [data-gopen]'); if (b) b.onclick = () => { const c = document.querySelector('.pop [data-close]'); if (c) c.click(); gOpen(k); };
}
function gOpen(k) {
  S.game = k; S.lastGuess = null; S.memPick = null; S.tab = 'play'; scrollTo(0, 0); render();
}
function gTileBind() {
  document.querySelectorAll('#app .gcard2').forEach(el => { if (el.dataset.b) return; el.dataset.b = 1; let tm = null;
    el.addEventListener('pointerdown', () => { tm = setTimeout(() => { tm = 'long'; gInfo(el.dataset.gopen); }, 500); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => { if (tm && tm !== 'long') clearTimeout(tm); }));
    el.addEventListener('click', e => { e.stopPropagation(); if (tm === 'long') { tm = null; return; } tm = null; gOpen(el.dataset.gopen); });
    el.addEventListener('contextmenu', e => e.preventDefault()); });
}
function gamesScr() {
  const o = PARTNER(), cur = S.game;
  if (!cur) return `<h2>🎯 ${T("نلعبو")}</h2>${o ? scoreCard() + gNightCard() : ''}
    <div class="ggrid">${GAMES.map(([k, ic, l]) => `<div class="gcard2" role="button" tabindex="0" data-gopen="${k}"><span class="gc-ic">${ic}</span><b>${T(l)}</b><span class="muted">${T(GDESC[k][0])}</span></div>`).join('')}</div>
    <p class="muted" style="text-align:center;margin:0;font-size:12.5px">${T("ضغط مطول على شي لعبة باش تشوف كيفاش كتلعب")}</p>`;
  const G = GAMES.find(x => x[0] === cur) || GAMES[0];
  const head = `<div class="row" style="gap:8px"><button class="iconb" data-game="" aria-label="${T("رجوع")}">${LTR() ? '←' : '→'}</button><h2>${G[1]} ${T(G[2])}</h2></div>
    <details class="card ghow"><summary>💡 ${T("كيفاش كنلعبو؟")}</summary><p>${T(GDESC[G[0]][1])}</p></details>`;
  if (!o && cur !== 'emo') return head + pairWaiting();
  const body = { know: () => quizCard() + myCqList(), who: gWho, wyr: gWyr, fin: gFin, memq: gMemq, chal: gChal, emo: gEmo, head: gHead }[G[0]]();
  return head + body;
}
function gWho() {
  const v = ME(), o = PARTNER(), x = gCur('who'), a = gAns('who', x.k, v), b = gAns('who', x.k, o);
  const show = u => u === v ? esc(nm(v)) : esc(nm(o));
  const res = a && b ? `<div class="gres ${a.data.a === b.data.a ? 'ok' : ''}">${a.data.a === b.data.a ? '🤝 ' + T("تفقتو! +1") : '😂 ' + T("ما تفقتوش!")}</div>` : '';
  return `<div class="card glow gcard"><div class="tag">🙋 ${T("شكون فينا كثر؟")}</div><h2 class="qz-q">${esc(T(x.t))}</h2>
    ${a ? '' : `<div class="gchoice"><button class="btn" data-gans="who|${x.k}|${v}"><img src="${face(v)}" alt="">${T("أنا")}</button><button class="btn" data-gans="who|${x.k}|${o}"><img src="${face(o)}" alt="">${esc(nm(o))}</button></div>`}
    ${gBoth('who', x, v, o, show)}${res}<div class="row" style="gap:8px;margin-top:10px">${gNext('who')}${gAdd('who', 'سؤال ديالك')}</div></div>`;
}
function gWyr() {
  const v = ME(), o = PARTNER(), x = gCur('wyr'), a = gAns('wyr', x.k, v), b = gAns('wyr', x.k, o);
  const show = c => esc(T(c === 'a' ? x.a : x.b));
  const res = a && b ? `<div class="gres ${a.data.a === b.data.a ? 'ok' : ''}">${a.data.a === b.data.a ? '💞 ' + T("نفس الذوق! +1") : '🙃 ' + T("كل واحد وذوقو")}</div>` : '';
  return `<div class="card glow gcard"><div class="tag">⚖️ ${T("هادا ولا هادا")}</div>
    <div class="wyr">${['a', 'b'].map(c => `<button class="wyr-o ${a && a.data.a === c ? 'on' : ''}" ${a ? 'disabled' : `data-gans="wyr|${x.k}|${c}"`}>${esc(T(x[c]))}</button>`).join(`<span class="wyr-or">${T("ولا")}</span>`)}</div>
    ${gBoth('wyr', x, v, o, show)}${res}<div class="row" style="gap:8px;margin-top:10px">${gNext('wyr')}${gAdd('wyr', 'زوج ديالك')}</div></div>`;
}
function gFin() {
  const v = ME(), o = PARTNER(), x = gCur('fin'), a = gAns('fin', x.k, v), b = gAns('fin', x.k, o);
  return `<div class="card glow gcard"><div class="tag">✍️ ${T("كمل الجملة")}</div><h2 class="qz-q">${esc(T(x.t))}</h2>
    ${a ? '' : `<button class="btn full" data-gfin="${x.k}">✍️ ${T("كمل")}</button>`}
    ${gBoth('fin', x, v, o, t => esc(t))}
    ${a && b && !get(`gmem:${x.k}`) ? `<button class="btn ghost full" style="margin-top:8px" data-gmem="${x.k}">📸 ${T("حفظها كذكرى فقصتنا")}</button>` : ''}
    <div class="row" style="gap:8px;margin-top:10px">${gNext('fin')}${gAdd('fin', 'جملة ديالك')}</div></div>`;
}
function gMemq() {
  const ms = all('mem').filter(x => x.data.date && x.data.t);
  if (ms.length < 3) return `<div class="card gcard" style="text-align:center"><div class="qz-ic">🧠</div><h2 class="qz-q">${T("خاصكم 3 ذكريات بالتاريخ")}</h2><p class="muted">${T("زيدو ذكرياتكم فقصتنا، ومن بعد كنسولكم عليهم.")}</p><button class="btn" data-tab="mem">📸 ${T("الذكريات")}</button></div>`;
  const n = gDay() + ((S.gOff || {}).memq || 0), q = ms[n % ms.length];
  const others = ms.filter(x => x.id !== q.id), opts = [q, others[n % others.length], others[(n + 1) % others.length]].filter((x, i, A) => A.indexOf(x) === i);
  opts.sort((a, b) => gKey(a.id + n).localeCompare(gKey(b.id + n)));
  const pick = S.memPick;
  return `<div class="card glow gcard"><div class="tag">🧠 ${T("فكرني فشي ذكرى")}</div><h2 class="qz-q">${T("شنو وقع نهار {0}؟", fmtDate(q.data.date, true))}</h2>
    <div class="list" style="gap:8px">${opts.map(x => `<button class="wyr-o ${pick ? (x.id === q.id ? 'good' : x.id === pick ? 'bad' : '') : ''}" ${pick ? 'disabled' : `data-gmemq="${x.id}|${q.id}"`}>${esc(x.data.t)}</button>`).join('')}</div>
    ${pick ? `<div class="gres ${pick === q.id ? 'ok' : ''}">${pick === q.id ? '🥳 ' + T("عاقل مزيان!") : '🙈 ' + T("نسيتيها!")}</div>${q.data.n ? `<p class="muted" style="text-align:center">${esc(q.data.n)}</p>` : ''}` : ''}
    <div class="row" style="gap:8px;margin-top:10px">${gNext('memq')}</div></div>`;
}
function gChal() {
  const v = ME(), o = PARTNER(), wk = gWeek(), P = gPool('chal'), n = Math.floor(gDay() / 7) + ((S.gOff || {}).chal || 0), x = P[n % P.length];
  const me = get(`gdone:${wk}:${v}`), him = get(`gdone:${wk}:${o}`);
  return `<div class="card glow gcard"><div class="tag">🏆 ${T("تحدي هاد السيمانة")}</div><h2 class="qz-q">${esc(T(x.t))}</h2>
    <div class="ans"><div class="a"><b>${esc(nm(v))}</b><br>${me ? '✅' : '⏳'}</div><div class="a"><b>${esc(nm(o))}</b><br>${him ? '✅' : '⏳'}</div></div>
    ${me ? (him ? `<div class="gres ok">🎉 ${T("كملتوه بجوج! +1 لكل واحد")}</div>` : `<p class="muted" style="text-align:center">${T(g(o, "كنتسناو {0} يأكد", "كنتسناو {0} تأكد"), esc(nm(o)))}</p>`) : `<button class="btn full" data-gchal="${esc(x.t)}">✓ ${T("كملناه")}</button>`}
    <div class="row" style="gap:8px;margin-top:10px">${me ? '' : `<button class="btn ghost" style="padding:7px 12px;font-size:13px" data-gnext="chal">↻ ${T("تحدي آخر")}</button>`}${gAdd('chal', 'تحدي ديالكم')}</div></div>`;
}
function gEmo() {
  const v = ME(), o = PARTNER();
  const inc = all('emo').filter(x => x.data.to === v && !x.data.solved && !x.data.gaveUp).sort((a, b) => b.data.at - a.data.at)[0];
  const sent = all('emo').filter(x => x.owner === v).sort((a, b) => b.data.at - a.data.at).slice(0, 3);
  const x = inc ? { e: inc.data.e, ans: inc.data.ans, id: inc.id } : gCur('emo'), solo = !inc && (S.emoSolved || {})[x.k];
  return `<div class="card glow gcard"><div class="tag">🎬 ${inc ? T(g(o, "{0} صيفط ليك لغز", "{0} صيفطات ليك لغز"), esc(nm(o))) : T("خمن الفيلم ولا البلاصة")}</div>
    <div class="emo-big">${esc(x.e)}</div>
    ${solo ? `<div class="gres ok">🥳 ${esc(x.ans.split('|')[0])}</div>` : `<div class="row" style="gap:8px"><input id="emo-g" placeholder="${T("شنو هو؟")}" style="flex:1"><button class="btn" data-gemo="${inc ? inc.id : 'b:' + x.k}">${T("خمن")}</button></div>
    <button class="btn ghost" style="margin-top:8px;padding:6px 12px;font-size:12.5px" data-gemogive="${inc ? inc.id : 'b:' + x.k}">🏳️ ${T("عطيني الجواب")}</button>`}
    <div class="row" style="gap:8px;margin-top:10px">${inc ? '' : gNext('emo')}${o ? `<button class="btn" style="padding:7px 12px;font-size:13px" data-gadd="emo">🎬 ${T(g(o, "صيفط ليه لغز", "صيفط ليها لغز"))}</button>` : ''}</div>
    ${sent.length ? `<div class="list" style="gap:4px;margin-top:10px;font-size:13.5px">${sent.map(s => `<div class="row between"><span>${esc(s.data.e)} · ${esc(s.data.ans.split('|')[0])}</span><span>${s.data.solved ? '✅' : s.data.gaveUp ? '🏳️' : '⏳'}</span></div>`).join('')}</div>` : ''}</div>`;
}
function gAddSheet(g) {
  const o = PARTNER();
  const f = { who: `<label>${T("السؤال")}<input name="t" required placeholder="${T("شكون فينا…؟")}"></label>`,
    wyr: `<div class="grid2"><label>${T("هادا")}<input name="a" required></label><label>${T("ولا هادا")}<input name="b" required></label></div>`,
    fin: `<label>${T("بداية الجملة")}<input name="t" required placeholder="${T("مثلا: أحسن سفر…")}"></label>`,
    chal: `<label>${T("التحدي")}<input name="t" required></label>`,
    emo: `<label>${T("الإيموجيات")}<input name="e" required placeholder="🦁👑"></label><label>${T("الجواب")}<input name="ans" required></label>` }[g];
  sheet(`<h2>${T(g === 'emo' ? 'لغز جديد' : 'زيد ديالكم')}</h2>${f}`, x => {
    if (g === 'emo') { put('emo', { e: x.e, ans: x.ans, to: o, at: Date.now() }); notifyPartner(() => `🎬 ${T(g2(ME(), "{0} صيفط ليك لغز: {1}", "{0} صيفطات ليك لغز: {1}"), nm(ME()), x.e)}`); toast(T("تصيفط ✓")); return; }
    put('gitem', Object.assign({ g, at: Date.now() }, x)); S.gOff = Object.assign({}, S.gOff, { [g]: 0 });
    toast(T("تزاد ✓"));
  });
}
function gHandle(d, t) {
  const v = ME(), o = PARTNER();
  if (d.game !== undefined) { S.game = d.game || null; S.lastGuess = null; S.memPick = null; scrollTo(0, 0); return true; }
  if (d.gnext) { S.gOff = Object.assign({}, S.gOff, { [d.gnext]: ((S.gOff || {})[d.gnext] || 0) + 1 }); S.memPick = null; return true; }
  if (d.ghead) { headPlay(d.ghead); return 'stop'; }
  if (d.act === 'gpicksheet') { popup(`<div class="pop-big">🎮</div><h2 style="text-align:center;margin:4px 0 10px">${T("شنو غادي نلعبو الليلة؟")}</h2><div class="ggrid">${GAMES.map(([k, ic, l]) => `<button type="button" class="gcard2" data-gpick="${k}"><span class="gc-ic">${ic}</span><b>${T(l)}</b></button>`).join('')}</div><button type="button" class="btn ghost full" style="margin-top:10px" data-close>${T("لغي")}</button>`, { emo: '🎮', tone: 'warm' }); return 'stop'; }
  if (d.gpick) { close(); put('gnight', { game: d.gpick, by: v, at: Date.now(), day: todayISO() }); S.tab = 'play'; S.game = d.gpick; scrollTo(0, 0);
    const G = GAMES.find(y => y[0] === d.gpick); notifyPartner(() => `🎮 ${T(g2(v, "{0} اختار نلعبو: {1}", "{0} اختارت نلعبو: {1}"), nm(v), T(G[2]))}`); return true; }
  if (d.gadd) { gAddSheet(d.gadd); return 'stop'; }
  if (d.gans) { const [g, k, a] = d.gans.split('|'); put('gans', { g, k, a, at: Date.now() }, { id: `ga:${g}:${k}:${v}` });
    if (!gAns(g, k, o)) notifyPartner(() => `${g === 'who' ? '🙋' : '⚖️'} ${T(g2(v, "{0} جاوب فـ\"{1}\"، دورك!", "{0} جاوبات فـ\"{1}\"، دورك!"), nm(v), T(g === 'who' ? 'شكون فينا كثر؟' : 'هادا ولا هادا'))}`);
    return true; }
  if (d.gfin) { sheet(`<h2>✍️ ${esc(T(gCur('fin').t))}</h2><label><textarea name="a" rows="3" required></textarea></label>`, f => {
      put('gans', { g: 'fin', k: d.gfin, a: f.a, at: Date.now() }, { id: `ga:fin:${d.gfin}:${v}` });
      if (!gAns('fin', d.gfin, o)) notifyPartner(() => `✍️ ${T(g2(v, "{0} كمل جملة، دورك!", "{0} كملات جملة، دورك!"), nm(v))}`);
    }); return 'stop'; }
  if (d.gmem) { const x = gPool('fin').find(y => y.k === d.gmem); if (x) { put('mem', { t: T(x.t), date: todayISO(), n: `${nm(v)}: ${gAns('fin', x.k, v).data.a}\n${nm(o)}: ${gAns('fin', x.k, o).data.a}` }); put('gm', { k: x.k }, { id: `gmem:${x.k}` }); toast(T("تحفظات فقصتنا 📸")); } return true; }
  if (d.gmemq) { const [p, q] = d.gmemq.split('|'); S.memPick = p; if (p === q) put('gans', { g: 'memq', k: q, a: 1, at: Date.now() }, { id: `ga:memq:${q}:${v}` }); return true; }
  if (d.gchal) { put('gdone', { t: d.gchal, at: Date.now() }, { id: `gdone:${gWeek()}:${v}` }); if (!get(`gdone:${gWeek()}:${o}`)) notifyPartner(() => `🏆 ${T(g2(v, "{0} قال كملنا التحدي، أكد!", "{0} قالت كملنا التحدي، أكد!"), nm(v))}`); else toast(T("كملتوه بجوج! 🎉")); return true; }
  if (d.gemo || d.gemogive) {
    const id = d.gemo || d.gemogive, give = !!d.gemogive, inc = !id.startsWith('b:') && get(id), x = inc ? inc.data : gPool('emo').find(y => y.k === id.slice(2));
    if (!x) return true;
    const guess = gNorm(($('emo-g') || {}).value || ''), ok = !give && guess && x.ans.split('|').some(a => { const n = gNorm(a); return guess === n || (n.length > 3 && guess.includes(n)); });
    if (!give && !ok) { toast(T("لا، عاود جرب 🤔")); return 'stop'; }
    if (inc) { put('emo', give ? { gaveUp: true } : { solved: true, solvedAt: Date.now() }, { id: inc.id }); notifyPartner(() => give ? `🏳️ ${T(g2(v, "{0} ما عرفش اللغز ديالك: {1}", "{0} ما عرفاتش اللغز ديالك: {1}"), nm(v), x.e)}` : `🥳 ${T(g2(v, "{0} عرف اللغز ديالك: {1}", "{0} عرفات اللغز ديالك: {1}"), nm(v), x.e)}`); }
    if (!inc) S.emoSolved = Object.assign({}, S.emoSolved, { [id.slice(2)]: 1 });
    if (ok) { put('gans', { g: 'emo', k: id, a: 1, at: Date.now() }, { id: `ga:emo:${id}:${v}` }); toast(T("صحيح! 🥳")); } else toast(x.ans.split('|')[0]);
    return true;
  }
  return false;
}
// ---- "on your head": phone on the forehead, the other one describes ----
const G_HEAD = {
  'ماكلة': ['طاجين', 'كسكس', 'حريرة', 'بسطيلة', 'رفيسة', 'مسمن', 'بغرير', 'سفة', 'شباكية', 'بيصارة', 'طنجية', 'كفتة', 'بريوات', 'سلو', 'بيتزا', 'شاورما', 'سردين', 'زعلوك', 'لوبيا', 'عدس'],
  'بلايص': ['شفشاون', 'مراكش', 'الصويرة', 'مرزوكة', 'فاس', 'طنجة', 'إفران', 'أكادير', 'الداخلة', 'ورزازات', 'الحمام', 'السوق', 'البحر', 'الطيارة', 'السبيطار', 'المدرسة', 'الحانوت', 'الجامع', 'الملعب', 'الحديقة'],
  'حيوانات': ['قط', 'جمل', 'فيل', 'زرافة', 'قرد', 'أرنب', 'دجاجة', 'حمار', 'سلحفاة', 'نحلة', 'فكرون', 'بطريق', 'دلفين', 'أسد', 'ضفدع', 'بقرة', 'خروف', 'حلزون', 'فراشة', 'بومة'],
  'فالدار': ['تلاجة', 'مخدة', 'كاشة', 'صينية', 'براد', 'مكنسة', 'تلفازة', 'مراية', 'ساروت', 'شرجم', 'كاس', 'طابلة', 'سرير', 'ريموت', 'شارجور', 'صابون', 'فوطة', 'مقص', 'ريدو', 'كوزينة'],
  'ديالنا': ['نهار العرس', 'مشمش', 'Snowy', 'أول خرجة', 'الخطبة', 'شهر العسل', 'الدار ديالنا', 'الجلسة ديال السيمانة', 'العشا الرومانسي', 'الصلح', 'التحدي', 'لغة الحب', 'الهدية', 'الطوموبيل', 'رمضان', 'العيد', 'الماما', 'الويكاند', 'القهوة ديال الصباح', 'التيليفون']
};
function gHead() {
  const best = Math.max(0, ...all('ghead').map(x => x.data.score || 0));
  return `<div class="card glow gcard" style="text-align:center"><div class="tag">🤳 ${T("التيليفون فوق راسك")}</div>
    <p class="muted" style="margin:10px 0">${T("حط التيليفون فوق راسك والآخر يوصف ليك الكلمة بلا ما يقولها. ضغط على اليمين إلى عرفتيها، وعلى اليسار باش تدوز. عندك 60 ثانية!")}</p>
    <div class="chips" style="justify-content:center">${Object.keys(G_HEAD).map(c => `<button class="chip" data-ghead="${esc(c)}">${T(c)}</button>`).join('')}</div>
    ${best ? `<p class="muted" style="margin:10px 0 0">🏅 ${T("أحسن نتيجة: {0}", best)}</p>` : ''}</div>`;
}
function headPlay(cat) {
  const words = [...G_HEAD[cat]].sort(() => Math.random() - .5), L = document.createElement('div');
  let i = 0, score = 0, left = 60, done = false; const got = [];
  L.className = 'headup'; document.body.appendChild(L);
  const paint = () => { L.innerHTML = done ? `<div class="hu-end"><div style="font-size:60px">🎉</div><h2>${T("{0} كلمات!", score)}</h2><p>${got.map(esc).join(' · ')}</p><button class="btn" data-hu="close">${T("سالينا")}</button></div>`
    : `<button class="hu-x" data-hu="quit" aria-label="✕">✕</button><div class="hu-time num">${left}</div><div class="hu-word">${esc(words[i % words.length])}</div><div class="hu-hint"><span>⏭ ${T("دوز")}</span><span>✓ ${T("عرفتها")}</span></div>`; };
  const end = () => { if (done) return; done = true; clearInterval(tm); put('ghead', { cat, score, at: Date.now() }); paint(); };
  const tm = setInterval(() => { left--; if (left <= 0) end(); else { const e = L.querySelector('.hu-time'); if (e) e.textContent = left; } }, 1000);
  L.onclick = e => { if (done) { if (e.target.closest('[data-hu]')) { L.remove(); render(); } return; }
    if (e.target.closest('[data-hu=quit]')) { end(); return; }
    const right = e.clientX > innerWidth / 2; if (right) { score++; got.push(words[i % words.length]); L.classList.add('ok'); } else L.classList.add('skip');
    setTimeout(() => L.classList.remove('ok', 'skip'), 250); i++; paint(); };
  paint();
}
// ---- game night: every N days, one of us picks the game (taking turns) ----
const gEvery = () => { const n = settings().gameEvery; return n === undefined || n === '' ? 3 : +n; };
function gNight() {
  const v = ME(), o = PARTNER(), N = gEvery(); if (!o || !N) return null;
  const L = all('gnight').sort((a, b) => b.data.at - a.data.at), last = L[0];
  const due = !last || daysUntil(last.data.day) <= -N, picker = last ? (last.data.by === v ? o : v) : (DB.members[0] || {}).user_id || v;
  return { due, picker, last, list: L, nextIn: last ? N + daysUntil(last.data.day) : 0 };
}
function gNightCard(home) {
  const n = gNight(); if (!n) return ''; const v = ME(), o = PARTNER();
  if (!n.due) return home ? '' : `<div class="card gnight"><b>🎮 ${T("اللعبة الجاية")}</b><div class="muted" style="font-size:13px">${n.nextIn <= 1 ? T("غدا") : T("بعد {0}", dysT(n.nextIn))} · ${n.picker === v ? T("الدور عليك تختار") : T(g(o, "الدور على {0} يختار", "الدور على {0} تختار"), esc(nm(o)))}</div>
    ${n.list.length ? `<div class="list" style="gap:4px;margin-top:8px;font-size:13.5px">${n.list.slice(0, 4).map(x => { const G = GAMES.find(y => y[0] === x.data.game) || GAMES[0]; return `<div class="row between"><span>✓ ${G[1]} ${T(G[2])}</span><span class="muted">${esc(nm(x.data.by))} · ${fmtDate(x.data.day)}</span></div>`; }).join('')}</div>` : ''}</div>`;
  if (n.picker === v) return `<div class="card gnight due"><b>🎮 ${T("وقت اللعب! الدور عليك تختار")}</b><div class="muted" style="font-size:13px">${T("ختار اللعبة اللي غادي تلعبو الليلة")}</div><button class="btn" style="margin-top:8px;padding:8px 14px;font-size:13.5px" data-act="gpicksheet">🎮 ${T("ختار اللعبة")}</button></div>`;
  return `<div class="card gnight due"><b>🎮 ${T("وقت اللعب!")}</b><div class="muted" style="font-size:13px">${T(g(o, "الدور على {0} يختار اللعبة", "الدور على {0} تختار اللعبة"), esc(nm(o)))}</div><button class="btn ghost" style="margin-top:8px;padding:7px 12px;font-size:13px" data-sig="${esc('🎮 ' + T("يلاه نلعبو! ختار اللعبة"))}">🔔 ${T("فكرو")}</button></div>`;
}
const HEADG = ['head', '🤳', 'التيليفون فوق راسك'];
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
function us(hub) {
  const v = ME(), o = PARTNER(), pv = profile(v), st = settings();
  const debts = all('debt'), open = debts.filter(x => !x.data.paid);
  const bal = open.reduce((t, x) => t + (x.data.from === v ? +x.data.amt : -x.data.amt), 0);
  const balTxt = !o ? '' : bal === 0 ? T("ما كاين حتى دين بيناتكم") : bal > 0 ? T(g(o, "{0} عندو ليك", "{0} عندها ليك"), esc(nm(o))) : T("عندك ل{0}", esc(nm(o)));
  const goals = all('goal');
  const lists = [...new Set([...LISTS, ...all('li').map(x => x.data.list)])];
  const sec = {
    ramadan: { ic: '🌙', t: T("رمضان"), sub: ramOn() ? T("الختمة {0}/30", Array.from({ length: 30 }, (_, i) => get(`juz:${ramKey()}:${i + 1}`)).filter(Boolean).length) : T("كيتشعل بوحدو فرمضان"), html: () => ramadanScr() },
    pets: { ic: '🐾', t: T("الحيوانات ديالنا"), sub: pets().length ? pets().map(p => p.data.name + (petPending(p).length ? ' · ' + petPending(p).map(x => ei(x[1])).join('') : ' ✓')).join(' — ') : T("زيد مشمش و Snowy"), html: () => petsScr() },
    sunday: { ic: '🗣️', t: sessName(), sub: relDay(daysToWd(wdOf(settings(), 'sessDay', 0))) + ' · ' + T("{0} مواضيع", all('topic').filter(x => x.data.sess >= sessDate()).length), html: () => sundayScr() },
    jar: { ic: '🫙', t: T("جرة الشكر"), sub: o ? T("{0} ورقات جداد", jarFor(v).filter(x => !x.data.drawn).length) : '', html: () => jarScr() },
    money: { ic: '💰', t: T("فلوسنا"), sub: !o ? T("الديون والأهداف") : bal === 0 ? T("ما كاين حتى دين") : `${balTxt} ${Math.abs(bal)} ${T("درهم")}`,
      html: () => `${o ? `<div class="card"><div class="row between"><h3>${T("الحساب بيناتنا")}</h3><button class="btn ghost" style="padding:5px 10px;font-size:13px" data-act="adddebt">${T("+ زيد")}</button></div>
        <div style="text-align:center;margin:10px 0"><div class="muted">${balTxt}</div>${bal ? `<div class="num" style="font-size:28px;font-weight:700;color:${bal > 0 ? 'var(--ok)' : 'var(--accent)'}">${Math.abs(bal)} ${T("درهم")}</div>` : ''}</div>
        <div class="list" style="gap:6px">${[...debts].sort((a, b) => a.data.paid - b.data.paid || String(b.data.date).localeCompare(a.data.date)).map(debtRow).join('')}</div>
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
        <p style="margin:8px 0;font-size:16px;line-height:1.9">﴿رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا﴾ <span class="muted">${T("الفرقان 74")}</span></p>${LANG === 'en' ? '<p class="muted" style="margin:0 0 8px;font-size:13px">“Our Lord, grant us from among our spouses and offspring comfort to our eyes, and make us leaders of the righteous.”</p>' : LANG === 'fr' ? '<p class="muted" style="margin:0 0 8px;font-size:13px">« Seigneur, donne-nous, en nos épouses et nos descendants, la joie des yeux, et fais de nous un guide pour les pieux. » (sens)</p>' : ''}
        <div class="list" style="gap:6px">${ADHKAR.map(([k, l, t]) => `<div class="row between"><span>${T(l)} · <span class="num">${t}</span></span><button class="tog ${(pv.adhkar || {})[k] ? 'on' : ''}" data-adh="${k}" aria-label="${T(l)}"><i></i></button></div>`).join('')}</div>
        ${o ? `<button class="btn ghost" style="margin-top:10px" data-sig="${T("🤲 دعي معايا")}">🤲 ${T(g(o, "قول ل{0} يدعي معاك", "قول ل{0} تدعي معاك"), esc(nm(o)))}</button>` : ''}</div>` },
    rel: { ic: '💑', t: T("إعدادات علاقتنا"), sub: T("التواريخ، لغة الحب، النقاط"), html: () => relSettingsScr() },
    set: { ic: '⚙️', t: T("الإعدادات"), sub: T("اللغة، القفل، الإشعارات"),
      html: () => settingsScr() }
  };
  sec.rem = { ic: '✅', t: T("الطلبات والعادات"), sub: T("شنو خاص كل واحد يدير"), tab: 'rem' };
  sec.occ = { ic: '🎉', t: T("المناسبات"), sub: (() => { const u = upcomingOcc()[0]; return u ? `${u[2]} ${esc(u[0])} · ${u[1] === 0 ? T("اليوم") : T("بعد {0}", dysT(u[1]))}` : T("الذكرى، أعياد الميلاد…"); })(), html: occScr };
  sec.dates = { ic: '❤️', t: T("التواريخ ديالنا"), sub: togetherText(settings()), act: 'together' };
  sec.shop = { ic: '🛒', t: T("التقضية"), sub: (n => n ? T("{0} حوايج خاصين", n) : T("ما خاصنا والو"))(all('shop').filter(x => !x.data.d).length), html: shopScr };
  sec.menu = { ic: '🍲', t: T("منيو السيمانة"), sub: (m => m ? T("اليوم: {0}", esc(m.data.t)) : T("شنو نطيبو اليوم؟"))(mealOf(todayISO())), html: menuScr };
  sec.caps = { ic: '📮', t: T("رسائل للمستقبل"), sub: (n => n ? T("{0} رسائل كتسناك", n) : T("رسالة ما تتحلش حتى لنهار معين"))(capsFor(ME()).filter(x => !x.data.openedAt).length), html: capsScr };
  sec.period = fem(ME()) ? { ic: '🌸', t: T("الدورة ديالي"), sub: (P => !P ? T("سجلي أول دورة") : P.on ? T("النهار {0}", P.day) : T("الجاية بعد {0}", dysT(Math.max(0, P.inDays))))(perNow(ME())), html: periodScr }
    : { ic: '🌸', t: T("{0} هاد الأيام", esc(nm(PARTNER()) || '')), sub: T("أفكار وطلبات"), html: periodScr };
  sec.sadaq = { ic: '💍', t: T("الصداق"), sub: T("{0} من {1} درهم", fmtN(sdqGiven()), fmtN(sdqTotal())), html: sadaqScr };
  sec.map = { ic: '🗺️', t: T("الخريطة ديالنا"), sub: T("{0} بلايص مشينا ليهم", places().length), html: mapScr };
  const cur = sec[S.usSec];
  if (cur) return `<div class="row" style="gap:8px"><button class="iconb" data-sec="" aria-label="${T("رجوع")}">${LTR() ? '←' : '→'}</button><h2 class="hh">${ei(cur.ic)} ${cur.t}</h2></div>${['sadaq', 'period', 'money', 'deen', 'shop', 'menu', 'jar', 'sunday', 'caps', 'occ', 'plan'].includes(S.usSec) ? nasCard({ shop: 'house', menu: 'house' }[S.usSec] || S.usSec) : ''}${cur.html()}`;
  const H = HUB_T[hub] || HUB_T.house, keys = HUB[hub] || HUB.house;
  return `<h2 class="hh">${ei(H[0])} ${T(H[1])}</h2><p class="muted" style="margin-top:-6px">${T(H[2])}</p><div class="hub">${keys.filter(k => sec[k]).map(k => [k, sec[k]]).map(([k, x]) => `<button class="tile" ${x.tab ? `data-tab="${x.tab}"` : x.act ? `data-act="${x.act}"` : `data-sec="${k}"`}><span class="ic">${ei(x.ic)}</span><b>${x.t}</b><span class="muted">${x.sub}</span></button>`).join('')}</div>`;
}
const langSeg = () => `<div class="seg lang">${LANGS.map(([k, l]) => `<button type="button" class="${LANG === k ? 'on' : ''}" data-lang="${k}">${l}</button>`).join('')}</div>`;
function settingsScr() {
  const v = ME(), st = settings(), pv = profile(v), me = member(v);
  const pushOk = 'PushManager' in window && CFG.VAPID_PUBLIC_KEY;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const op = S.setSub || '', th = getTheme();
  const C = { me: `<div class="card"><h3>${T("أنا")}</h3>
    <div class="setrow"><span>${T("السمية")}</span><input id="s-name" value="${esc(me.name || '')}"></div>
    <div class="setrow"><span>${T("نتا/نتي")}</span><select id="s-gender"><option value="m" ${me.gender === 'm' ? 'selected' : ''}>${T("راجل")}</option><option value="f" ${me.gender === 'f' ? 'selected' : ''}>${T("مرا")}</option></select></div></div>`, notif: `<div class="card"><div class="row between"><h3>${T("الإشعارات")}</h3><button class="btn ${S.pushOn ? 'ghost' : ''}" data-act="push" style="padding:6px 12px;font-size:13px">${S.pushOn ? T("خدامين ✓") : T("شعل")}</button></div>${CLOUD && PARTNER() ? `<button class="btn ghost full" style="margin-top:10px" data-act="testpush">🔔 ${T("جرّب: صيفط إشعار لـ{0}", nm(PARTNER()))}</button>` : ''}
    <p class="muted" style="margin:6px 0 0">${!CLOUD ? T("فالنسخة التجريبية الإشعارات كتبان غير فالتطبيق.") : !pushOk ? T("هاد المتصفح ما كيدعمش الإشعارات.") : !standalone && /iPhone|iPad/.test(navigator.userAgent) ? T("فالآيفون: زيد التطبيق للشاشة الرئيسية الأول (Partager ← Sur l'écran d'accueil)، ومن تما شعل الإشعارات.") : T("باش توصلك الإشارات والتذكيرات حتى إلا كان التطبيق مسدود.")}</p></div>`, acc: `<div class="card"><h3>${T("الحساب والربط")}</h3>
    ${CLOUD ? `<p class="muted" style="margin:4px 0 8px">${T("داخل ب")} ${esc(S.user && S.user.email || '')}</p>
    <div class="row between"><span>${T("كود الربط")}</span><span class="pill num" style="font-size:15px;letter-spacing:2px">${esc(DB.meta.code || '')}</span></div>
    <div class="row between" style="margin-top:8px"><span class="sync ${S.sync}"><i></i>${S.sync === 'busy' ? T("كنزامن...") : S.sync === 'err' ? T("مشكل فالمزامنة") : T("كلشي محفوظ")}</span><button class="btn ghost" data-act="syncnow" style="padding:5px 10px;font-size:13px">${T("زامن دابا")}</button></div>
    <button class="btn ghost" style="margin-top:10px" data-act="signout">${T("خرج من الحساب")}</button>`
    : `<p class="muted" style="margin:4px 0 8px">${T("هادي نسخة تجريبية فتيليفون واحد. باش تولي مشتركة بين جوج تيليفونات خاص الإعدادات ديال Supabase.")}</p><button class="btn ghost" data-act="reset">${T("رجع المثال للأصل")}</button>`}</div>`,
    icon: iconCard(), lang: langSeg(),
    theme: `<div class="seg">${[['light', 'فاتح'], ['dark', 'غامق'], ['auto', 'تلقائي']].map(([k, l]) => `<button type="button" class="${th === k ? 'on' : ''}" data-thm="${k}">${T(l)}</button>`).join('')}</div>` };
  const R = (k, ic, t, sub) => `<button class="r" data-setsub="${k}"><span class="e">${ei(ic)}</span><span class="t"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="ch ${op === k ? 'open' : ''}">‹</span></button>${op === k ? `<div class="rp">${C[k]}</div>` : ''}`;
  const ini = ((me.name || '').trim()[0] || '♥');
  return `<div class="setp">
  <div class="grp"><button class="r prof" data-setsub="me"><span class="av">${esc(ini)}</span><span class="t"><b>${esc(me.name || '')}</b><small>${CLOUD ? (S.sync === 'err' ? T("مشكل فالمزامنة") : T("متزامن ✓")) : T("نسخة تجريبية")} · ${T("نفس الحساب فكل التطبيقات")}</small></span><span class="ch ${op === 'me' ? 'open' : ''}">‹</span></button>${op === 'me' ? `<div class="rp">${C.me}</div>` : ''}</div>
  <div class="sec">${T("الحساب")}</div><div class="grp">${R('acc', '👤', T("الحساب والمزامنة"), CLOUD ? esc(S.user && S.user.email || '') : T("نسخة تجريبية فتيليفون واحد"))}
    <div class="r"><span class="e">${ei('🔒')}</span><span class="t"><b>${T("قفل التطبيق")}</b><small>${T("كود ديال 4 أرقام")}</small></span><button class="tog ${DB.meta.pin ? 'on' : ''}" data-act="lock" aria-label="${T("قفل")}"><i></i></button></div></div>
  <div class="sec">${T("الشكل")}</div><div class="grp">${R('icon', '🎨', T("الأيقونة"), T("{0} · الشاشة ديال البداية", T(ICON_OPTS[DB.meta.icon || 'r'][0])))}${R('theme', '🌗', T("الوضع"), T("فاتح · غامق · تلقائي"))}${R('lang', '🔤', T("اللغة"), T("الدارجة · العربية · Français · English"))}${R('notif', '🔔', T("الإشعارات"), S.pushOn ? T("خدامين ✓") : T("طافيين"))}</div>
  <div class="sec">${T("خاص بحب")}</div><div class="grp"><button class="r" data-sec="rel"><span class="e">${ei('💑')}</span><span class="t"><b>${T("إعدادات علاقتنا")}</b><small>${fem(v) ? T("التواريخ، الدورة، الصداق، لغة الحب") : T("التواريخ، الصداق، لغة الحب")}</small></span><span class="ch">‹</span></button>
    <div class="r"><span class="e">${ei('📖')}</span><span class="t"><b>${T("تذكيرات من القرآن والسنة")}</b><small>${T("آية ولا حديث صحيح فالبلايص المناسبة")}</small></span><button class="tog ${nasOn() ? 'on' : ''}" data-nastog="nasiha" aria-label="${T("تذكيرات")}"><i></i></button></div>
    <div class="r"><span class="e">${ei('✨')}</span><span class="t"><b>${T("الآية فشاشة البداية")}</b><small>${T("وجعل بينكم مودة ورحمة")}</small></span><button class="tog ${slogOn() ? 'on' : ''}" data-nastog="slogan" aria-label="${T("الآية")}"><i></i></button></div></div>
  <div class="sec">${T("تطبيقاتي")}</div><div class="apps">
    <a href="https://mouadb10.github.io/miqat/" target="_blank" rel="noopener"><svg viewBox="0 0 100 100">${BRAND.miqat}</svg><b>${T("ميقات")}</b><small>${T("حلّ")}</small></a>
    <a href="https://mouadb10.github.io/kunnash/" target="_blank" rel="noopener"><svg viewBox="0 0 100 100">${BRAND.dayn}</svg><b>${T("دين")}</b><small>${T("حلّ")}</small></a>
    <span class="here">${iconSvg(DB.meta.icon || 'r')}<b>${T("حب")}</b><small>${T("مفتوح")}</small></span></div>
  <button class="don" data-act="donate"><span style="font-size:24px">🤲</span><span class="t"><b>${T("ساهم فاستمرار التطبيقات")}</b><small>${T("بلا إشهارات، بفضل دعمكم")}</small></span><span class="dbtn">${T("تبرّع")}</span></button>
  <div class="sec">${T("حول")}</div><div class="grp"><div class="r"><span class="e">${ei('💬')}</span><span class="t"><b>${T("عندك فكرة ولا مشكل؟")}</b><small>${T("قولها لمعاد، كنزيدوها")}</small></span></div><div class="r"><span class="e">${ei('ℹ️')}</span><span class="t"><b>${T("الإصدار")}</b></span><span class="muted num">3.0</span></div></div>
  </div>`;
}
const getTheme = () => { try { return localStorage.getItem('hna-theme') || 'auto'; } catch (e) { return 'auto'; } };
const setTheme = k => { try { localStorage.setItem('hna-theme', k); } catch (e) {} if (k === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = k; };
setTheme(getTheme());
// ---------- 🌸 period tracker (hers; he sees only what she shares) ----------
const PER_SYM = ['🤕 وجع الكرش', '😴 عيانة', '😣 وجع الظهر', '🍫 بغيت الحلوة', '😢 حساسة', '🤯 الراس', '😊 مزيانة'];
const PER_WISH = [['🫖', 'أتاي سخون'], ['🍫', 'شوكولا'], ['🔥', 'بوطة ديال الما السخون'], ['💆‍♀️', 'ماساج للظهر'], ['🍲', 'ما نطيبش اليوم'], ['🧹', 'يتهلا فالدار'], ['🎬', 'فيلم وغطا'], ['🤫', 'بغيت نرتاح بوحدي']];
const PER_IDEAS = [['🫖', 'دير ليها أتاي بالنعناع', 'بلا ما تسولك'], ['🍲', 'تكلف بالعشا اليوم', 'ولا جيب شي حاجة من برا'], ['🧹', 'جمع الكوزينة وخوي الزبل', 'باش ترتاح'], ['💬', 'قول ليها كلمة زوينة', '"أنا هنا إلا احتاجيتي شي حاجة"'], ['🤫', 'صبر شوية على المزاج', 'ما ترفدش كلمة بخاطرك']];
const herId = () => [ME(), PARTNER()].find(u => u && fem(u));
const perCfg = u => Object.assign({ len: 28, dur: 5, show: { card: true, pre: true, sym: false, dates: false }, ghusl: true, qada: true }, profile(u || herId()).per || {});
const perList = u => all('per').filter(x => x.owner === (u || herId())).sort((a, b) => a.data.start.localeCompare(b.data.start));
function perNow(u) {
  const L = perList(u), last = L[L.length - 1], c = perCfg(u); if (!last) return null;
  const n = -daysUntil(last.data.start), on = !last.data.end && n >= 0 && n < 10;
  const nextIso = (() => { const d = dayStart(last.data.start); d.setDate(d.getDate() + c.len); return isoDay(d); })();
  return { last, on, day: n + 1, dur: c.dur, next: nextIso, inDays: daysUntil(nextIso), len: c.len };
}
const perSet = patch => { const c = perCfg(ME()); setProfile({ per: Object.assign({}, c, patch, { show: Object.assign({}, c.show, patch.show || {}) }) }); };
function periodScr() {
  const v = ME(), o = PARTNER();
  if (!fem(v)) return perHimScr();
  const P = perNow(v), c = perCfg(v), symDay = get(`persym:${todayISO()}`), sym = (symDay && symDay.data.s) || [];
  const pct = P ? (P.on ? Math.min(1, P.day / P.dur) : Math.max(0, 1 - P.inDays / P.len)) : 0;
  const t = today(), y = t.getFullYear(), m = t.getMonth(), first = new Date(y, m, 1).getDay(), nd = new Date(y, m + 1, 0).getDate();
  const inPer = iso => perList(v).some(x => iso >= x.data.start && iso <= (x.data.end || (() => { const d = dayStart(x.data.start); d.setDate(d.getDate() + c.dur - 1); return isoDay(d); })()));
  const pred = iso => P && iso >= P.next && daysUntil(iso) - P.inDays < c.dur;
  const cal = Array.from({ length: first }, () => '<span></span>').join('') + Array.from({ length: nd }, (_, i) => { const iso = isoDay(new Date(y, m, i + 1)); return `<span class="${inPer(iso) ? 'p' : pred(iso) ? 'f' : ''} ${iso === todayISO() ? 't' : ''}">${i + 1}</span>`; }).join('');
  const reqs = all('perreq').filter(x => x.owner === v && x.data.day === todayISO());
  return `<div class="card per-top"><div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="var(--line)" stroke-width="12"/><circle cx="60" cy="60" r="50" fill="none" stroke="var(--pink)" stroke-width="12" stroke-linecap="round" stroke-dasharray="314" stroke-dashoffset="${314 - 314 * pct}"/></svg>
      <div class="in">${!P ? `<span>${T("سجلي أول دورة")}</span><b>🌸</b>` : P.on ? `<span>${T("النهار")}</span><b class="num">${P.day}</b><span>${T("من {0} تقريبا", P.dur)}</span>` : `<span>${T("الجاية بعد")}</span><b class="num">${Math.max(0, P.inDays)}</b><span>${T("يوم")}</span>`}</div></div>
    <div class="row" style="gap:8px">${P && P.on ? `<button class="btn ghost" style="flex:1" data-per="end">✓ ${T("سالات")}</button>` : `<button class="btn pinkb" style="flex:1" data-per="start">🌸 ${T("بدات اليوم")}</button>`}</div>
    ${P ? `<p class="muted" style="margin:10px 0 0;font-size:13px">${T("الجاية تقريبا نهار {0} · كل {1} يوم", fmtDate(P.next, true), c.len)}</p>` : ''}</div>
  <div class="card"><h3>${new Date(y, m, 1).toLocaleDateString(LOC(), { month: 'long' })}</h3><div class="pdays">${['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'].map(d => `<i>${T(d)}</i>`).join('')}${cal}</div>
    <div class="row muted" style="gap:14px;margin-top:8px;font-size:12.5px"><span><b style="color:var(--pink)">●</b> ${T("الدورة")}</span><span><b style="color:var(--pink)">◌</b> ${T("المتوقعة")}</span></div></div>
  <div class="card"><h3>${T("كيف حاسة اليوم؟")}</h3><div class="chips" style="margin-top:8px">${PER_SYM.map(s => `<button class="chip ${sym.includes(s) ? 'pon' : ''}" data-persym="${esc(s)}">${T(s)}</button>`).join('')}</div></div>
  ${o ? `<div class="card"><div class="row between"><h3>💝 ${T("طلبي من {0}", esc(nm(o)))}</h3><span class="muted" style="font-size:12.5px">${T("ضغطي وكيوصلو")}</span></div>
    <div class="pwish">${PER_WISH.map(([ic, l]) => { const r = reqs.find(x => x.data.t === l); return `<button class="${r ? (r.data.done ? 'done' : 'sent') : ''}" data-perwish="${esc(l)}"><span>${ic}</span>${T(l)}${r ? `<small>${r.data.done ? '✓ ' + T("دارها") : '⏳'}</small>` : ''}</button>`; }).join('')}</div></div>` : ''}
  <button class="card row between per-set" data-go2="us:rel"><span>⚙️ <b>${T("إعدادات الدورة")}</b><span class="muted" style="display:block;font-size:12.5px">${T("فإعدادات علاقتنا: شنو يشوف {0}، التذكيرات، طول الدورة", esc(nm(o) || ''))}</span></span><span class="muted">‹</span></button>`;
}
function perHimScr() {
  const h = herId(), c = perCfg(h), P = perNow(h); if (!h) return pairWaiting();
  const reqs = all('perreq').filter(x => x.owner === h && !x.data.done);
  const sym = c.show.sym && P && P.on ? ((get(`persym:${todayISO()}`) || { data: {} }).data.s || []) : [];
  return `${P && P.on && c.show.card ? `<div class="card per-soft"><b>🌸 ${T("{0} فهاد الأيام محتاجة شوية حنان وراحة", esc(nm(h)))}</b>${sym.length ? `<div class="chips" style="margin-top:8px">${sym.map(s => `<span class="chip">${T(s)}</span>`).join('')}</div>` : ''}</div>` : P && c.show.pre && P.inDays <= 2 && P.inDays >= 0 ? `<div class="card per-soft"><b>🌸 ${T("من هنا {0}، كون حنين مع {1}", P.inDays <= 1 ? T("غدا") : T("يومين"), esc(nm(h)))}</b></div>` : `<div class="card"><p class="muted" style="margin:0">${T("{0} هي اللي كتسجل. ملي تكون محتاجاك كيبان ليك هنا وفالصفحة الرئيسية.", esc(nm(h)))}</p></div>`}
  ${reqs.map(perReqCard).join('')}
  <div class="card"><h3>💡 ${T("أفكار ليك هاد الأيام")}</h3>${PER_IDEAS.map(([ic, t, s]) => `<div class="pidea"><span>${ic}</span><div><b>${T(t)}</b><div class="muted" style="font-size:12.5px">${T(s)}</div></div></div>`).join('')}</div>`;
}
const perReqCard = x => `<div class="card per-req"><div class="row" style="gap:12px"><span style="font-size:28px">${(PER_WISH.find(w => w[1] === x.data.t) || ['💝'])[0]}</span><div style="flex:1"><b>${T("{0} طلبات: {1}", esc(nm(x.owner)), esc(T(x.data.t)))}</b><div class="muted" style="font-size:12.5px">${new Date(x.data.at).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' })}</div></div><button class="btn pinkb" style="padding:7px 12px;font-size:13px" data-perdone="${x.id}">${T("درتها ✓")}</button></div></div>`;
function perSettingsCard() {
  const v = ME(); if (!fem(v)) return '';
  const c = perCfg(v), o = PARTNER(), tg = (k, on, l) => `<div class="setrow"><span>${l}</span><button class="tog ${on ? 'on' : ''}" data-pertog="${k}" aria-label="${l}"><i></i></button></div>`;
  return `<div class="card"><h3>🌸 ${T("الدورة")}</h3>
    <div class="setrow"><span>${T("طول الدورة")}</span><select id="s-perlen">${[21, 24, 26, 28, 30, 32, 35].map(n => `<option value="${n}" ${n === c.len ? 'selected' : ''}>${T("{0} يوم", n)}</option>`).join('')}</select></div>
    <div class="setrow"><span>${T("كم كتدوم")}</span><select id="s-perdur">${[3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${n === c.dur ? 'selected' : ''}>${T("{0} أيام", n)}</option>`).join('')}</select></div>
    ${o ? `<div class="muted" style="margin:12px 0 0;font-weight:600;font-size:13px">🔒 ${T("شنو يشوف {0}", esc(nm(o)))}</div>
    ${tg('show.card', c.show.card, T("بلي أنا فالدورة (كارت حنينة)"))}${tg('show.pre', c.show.pre, T("تذكير قبل بيومين"))}${tg('show.sym', c.show.sym, T("كيف حاسة (الأعراض)"))}${tg('show.dates', c.show.dates, T("التواريخ بالتفصيل"))}` : ''}
    <div class="muted" style="margin:12px 0 0;font-weight:600;font-size:13px">🤲 ${T("التذكيرات")}</div>
    ${tg('ghusl', c.ghusl, T("تذكير الغسل والصلاة ملي نسالي"))}${tg('qada', c.qada, T("حساب قضاء رمضان"))}</div>`;
}
// ---------- 💍 sadaq (only in this app) ----------
const sdqTotal = () => +(settings().sadaq || 20000);
const sdqAll = () => all('sdq').sort((a, b) => (b.data.at || 0) - (a.data.at || 0));
const sdqGiven = () => sdqAll().filter(x => x.data.st === 'ok').reduce((n, x) => n + (+x.data.a || 0), 0);
const fmtN = n => Number(n).toLocaleString('fr-FR').replace(/ |\s/g, '.');
const SDQ_ST = { ok: ['✓ من الصداق', 'ok'], gift: ['🎁 هدية', 'gold'], wait: ['⏳ كتسنى', ''] };
function sadaqScr() {
  const v = ME(), o = PARTNER(), tot = sdqTotal(), gv = sdqGiven(), her = fem(v), wait = sdqAll().filter(x => x.data.st === 'wait');
  return `<div class="card sdq"><div class="row between"><span style="font-weight:600;font-size:13px">💍 ${T("الصداق")}</span><span class="sdq-tag">${T("خاص بحب")}</span></div>
      <div class="sdq-m">${T("تعطى من {0} درهم", fmtN(tot))}</div><div class="sdq-big num">${fmtN(gv)}</div>
      <div class="sdq-bar"><i style="width:${Math.min(100, gv / tot * 100)}%"></i></div>
      <div class="row between" style="font-size:13px"><span class="sdq-m">${T("باقي {0} درهم", `<b>${fmtN(Math.max(0, tot - gv))}</b>`)}</span><span class="sdq-m num">${Math.round(gv / tot * 100)}%</span></div></div>
    ${her ? wait.map(x => `<div class="card sdq-ask"><div class="row" style="gap:12px"><span style="font-size:28px">💌</span><div style="flex:1"><b>${T(g(o, "{0} عطاك {1} درهم", "{0} عطاتك {1} درهم"), esc(nm(o)), fmtN(x.data.a))}</b><div class="muted" style="font-size:13px">${T("واش تحسبيها من الصداق؟")}</div></div></div>
      <div class="row" style="gap:8px;margin-top:10px"><button class="btn" style="flex:1;padding:9px" data-sdq="${x.id}|ok">✓ ${T("إيه، من الصداق")}</button><button class="btn ghost" style="flex:1;padding:9px" data-sdq="${x.id}|gift">🎁 ${T("لا، هادي هدية")}</button></div></div>`).join('')
      : `<button class="btn full" data-act="sdqadd" style="margin-bottom:12px">+ ${T("عطيت جزء من الصداق")}</button>`}
    <div class="card"><h3>${T("الأجزاء")}</h3>${sdqAll().length ? sdqAll().map(x => `<div class="sdq-row"><span class="sdq-ic">💍</span><div style="flex:1;min-width:0"><b class="num">${fmtN(x.data.a)} ${T("درهم")}</b><div class="muted" style="font-size:12.5px">${fmtDate(x.data.date, true)}${x.data.n ? ' · ' + esc(x.data.n) : ''}</div></div><span class="pill ${SDQ_ST[x.data.st][1]}">${T(SDQ_ST[x.data.st][0])}</span></div>`).join('') : `<p class="muted" style="margin:6px 0 0">${T("مازال حتى جزء")}</p>`}
    <p class="muted" style="margin:10px 0 0;font-size:12.5px">${T("كل جزء كيوصل للمرا، وهي اللي كتقول واش تحسبو من الصداق ولا لا. غير اللي قبلات كيتحسب.")}</p></div>`;
}

// ---------- 📖 gentle reminders from Quran + authentic sunnah (can be turned off) ----------
// who: 'b' both, 'm' him, 'f' her. ctx: where it shows. Texts checked against the Shamela library.
const NASIHA = [
  { id: 'rum21', q: 1, who: 'b', ctx: ['home', 'rel'], t: 'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُمْ مِنْ أَنْفُسِكُمْ أَزْوَاجًا لِتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُمْ مَوَدَّةً وَرَحْمَةً', src: 'الروم: 21', tip: 'المودة كتبان فالأفعال الصغيرة. دير شي حاجة زوينة اليوم بلا ما يطلبها.' },
  { id: 'baq187', q: 1, who: 'b', ctx: ['home'], t: 'هُنَّ لِبَاسٌ لَكُمْ وَأَنْتُمْ لِبَاسٌ لَهُنَّ', src: 'البقرة: 187', tip: 'كل واحد ستر وراحة للآخر. ستر عيوبو وما تحكيهاش لحد.' },
  { id: 'baq237', q: 1, who: 'b', ctx: ['home', 'money'], t: 'وَلَا تَنْسَوُا الْفَضْلَ بَيْنَكُمْ', src: 'البقرة: 237', tip: 'عقل على الخير اللي دار معاك، خصوصا ملي كتكونو متقلقين.' },
  { id: 'nisa19', q: 1, who: 'm', ctx: ['home', 'rel'], t: 'وَعَاشِرُوهُنَّ بِالْمَعْرُوفِ', src: 'النساء: 19', tip: 'كلمة حلوة، صبر، ومساعدة فالدار: هادا هو المعروف.' },
  { id: 'nisa4', q: 1, who: 'b', ctx: ['sadaq'], t: 'وَآتُوا النِّسَاءَ صَدُقَاتِهِنَّ نِحْلَةً فَإِنْ طِبْنَ لَكُمْ عَنْ شَيْءٍ مِنْهُ نَفْسًا فَكُلُوهُ هَنِيئًا مَرِيئًا', src: 'النساء: 4', tip: 'الصداق حق ديالها، كيتعطى عن طيب خاطر.' },
  { id: 'khayrukum', who: 'm', ctx: ['home', 'rel'], t: 'خَيْرُكُمْ خَيْرُكُمْ لِأَهْلِهِ، وَأَنَا خَيْرُكُمْ لِأَهْلِي', src: 'رواه الترمذي (3895) وصححه الألباني', tip: 'شنو تقدر دير اليوم باش تكون خير واحد لدارك؟' },
  { id: 'akmal', who: 'm', ctx: ['home'], t: 'أَكْمَلُ الْمُؤْمِنِينَ إِيمَانًا أَحْسَنُهُمْ خُلُقًا، وَخِيَارُكُمْ خِيَارُكُمْ لِنِسَائِهِمْ', src: 'رواه الترمذي (1162) وقال: حسن صحيح', tip: 'الأخلاق كتبان أول حاجة فالدار.' },
  { id: 'yafrak', who: 'm', ctx: ['home'], t: 'لَا يَفْرَكْ مُؤْمِنٌ مُؤْمِنَةً، إِنْ كَرِهَ مِنْهَا خُلُقًا رَضِيَ مِنْهَا آخَرَ', src: 'رواه مسلم (1469)', tip: 'إلا قلقاتك شي حاجة، عقل على جوج حوايج كتعجبك فيها.' },
  { id: 'mihna', who: 'm', ctx: ['home', 'house'], t: 'سُئِلَتْ عَائِشَةُ: مَا كَانَ النَّبِيُّ ﷺ يَصْنَعُ فِي بَيْتِهِ؟ قَالَتْ: كَانَ يَكُونُ فِي مِهْنَةِ أَهْلِهِ', src: 'رواه البخاري (676)', tip: 'عاون فالدار اليوم، ولو بحاجة صغيرة.' },
  { id: 'nafaqa', who: 'm', ctx: ['money', 'sadaq'], t: 'إِنَّكَ لَنْ تُنْفِقَ نَفَقَةً تَبْتَغِي بِهَا وَجْهَ اللَّهِ إِلَّا أُجِرْتَ عَلَيْهَا، حَتَّى مَا تَجْعَلُ فِي فَمِ امْرَأَتِكَ', src: 'رواه البخاري (56) ومسلم (1628)', tip: 'حتى اللقمة اللي كتعطيها ليها فيها أجر. نوي بها وجه الله.' },
  { id: 'haid', who: 'm', ctx: ['period'], t: 'قَالَتْ عَائِشَةُ: كُنْتُ أَشْرَبُ وَأَنَا حَائِضٌ، ثُمَّ أُنَاوِلُهُ النَّبِيَّ ﷺ، فَيَضَعُ فَاهُ عَلَى مَوْضِعِ فِيَّ فَيَشْرَبُ', src: 'رواه مسلم (300)', tip: 'النبي ﷺ كان قريب وحنين مع أهلو فهاد الأيام. قرب منها.' },
  { id: 'tahadu', who: 'b', ctx: ['home', 'gift'], t: 'تَهَادَوْا تَحَابُّوا', src: 'رواه البخاري في الأدب المفرد (594) وحسنه الألباني', tip: 'هدية صغيرة كتكبر المحبة. شوف الليستة ديال الهدايا.' },
  { id: 'qiyam', who: 'b', ctx: ['home', 'deen'], t: 'رَحِمَ اللَّهُ رَجُلًا قَامَ مِنَ اللَّيْلِ فَصَلَّى وَأَيْقَظَ امْرَأَتَهُ، رَحِمَ اللَّهُ امْرَأَةً قَامَتْ مِنَ اللَّيْلِ فَصَلَّتْ وَأَيْقَظَتْ زَوْجَهَا', src: 'رواه أبو داود (1308) وصححه الألباني', tip: 'عاونو بعضياتكم على الطاعة: ركعتين بجوج الليلة.' },
  { id: 'sulh', q: 1, who: 'b', ctx: ['sunday', 'makeup'], t: 'وَالصُّلْحُ خَيْرٌ', src: 'النساء: 128', tip: 'نزلات فالزوج والزوجة. الصلح أحسن من الربح فالنقاش.' },
  { id: 'kazimin', q: 1, who: 'b', ctx: ['sunday', 'makeup'], t: 'وَالْكَاظِمِينَ الْغَيْظَ وَالْعَافِينَ عَنِ النَّاسِ وَاللَّهُ يُحِبُّ الْمُحْسِنِينَ', src: 'آل عمران: 134', tip: 'تكلمو بالهدوء، وسامحو قبل ما تناعسو.' },
  { id: 'shukr', q: 1, who: 'b', ctx: ['jar'], t: 'لَئِنْ شَكَرْتُمْ لَأَزِيدَنَّكُمْ', src: 'إبراهيم: 7', tip: 'الشكر كيزيد النعمة، حتى الشكر بيناتكم.' },
  { id: 'qawam', q: 1, who: 'b', ctx: ['money', 'plan'], t: 'وَالَّذِينَ إِذَا أَنْفَقُوا لَمْ يُسْرِفُوا وَلَمْ يَقْتُرُوا وَكَانَ بَيْنَ ذَلِكَ قَوَامًا', src: 'الفرقان: 67', tip: 'لا تبذير لا تقتير: الوسط هو الزين.' },
  { id: 'taawun', q: 1, who: 'b', ctx: ['rem'], t: 'وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَى', src: 'المائدة: 2', tip: 'كل مهمة كتديرها للآخر فيها أجر.' },
  { id: 'janna', q: 1, who: 'b', ctx: ['caps', 'occ'], t: 'ادْخُلُوا الْجَنَّةَ أَنْتُمْ وَأَزْوَاجُكُمْ تُحْبَرُونَ', src: 'الزخرف: 70', tip: 'الهدف الكبير: نكونو مع بعضياتنا حتى فالجنة.' },
  { id: 'nima', q: 1, who: 'b', ctx: ['mem'], t: 'وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ', src: 'الضحى: 11', tip: 'كل ذكرى زوينة نعمة، حمدو الله عليها.' },
  { id: 'mataa', who: 'f', ctx: ['home'], t: 'الدُّنْيَا مَتَاعٌ، وَخَيْرُ مَتَاعِ الدُّنْيَا الْمَرْأَةُ الصَّالِحَةُ', src: 'رواه مسلم (1467)', tip: 'نتي أحسن حاجة فالدنيا ديالو. الله يجازيك على كل خير.' }
];
const nasOn = () => profile(ME()).nasiha !== false;
const slogOn = () => profile(ME()).slogan !== false;
function nasPick(ctx) {
  const v = ME(); if (!v || !nasOn()) return null;
  const w = fem(v) ? 'f' : 'm', L = NASIHA.filter(n => n.ctx.includes(ctx) && (n.who === 'b' || n.who === w));
  if (!L.length) return null;
  const day = Math.floor(dayStart(todayISO()).getTime() / 864e5);
  return L[day % L.length];
}
function nasCard(ctx) {
  const n = nasPick(ctx); if (!n) return '';
  if (ctx === 'home' && DB.meta.nasHid === todayISO()) return '';
  return `<div class="card nas"><div class="row between"><span class="nas-k">${n.q ? ei('📖') + ' ' + T("آية") : ei('✨') + ' ' + T("من السنة")}</span>${ctx === 'home' ? `<button class="iconb nas-x" data-nashide="1" aria-label="${T("خبي اليوم")}">×</button>` : ''}</div>
    <p class="nas-t" dir="rtl">${n.q ? '﴿' + n.t + '﴾' : '«' + n.t + '»'}</p><div class="nas-s" dir="rtl">${n.src}</div>${n.tip ? `<div class="nas-tip">✦ ${T(n.tip)}</div>` : ''}</div>`;
}
// ---------- 🤲 donate ----------
const DONATE = [['🏦', 'تحويل بنكي', 'RIB: 230590243919721101540043', '230590243919721101540043'], ['🏧', 'عندك CIH؟', 'Num de compte: 2439197211015400', '2439197211015400'], ['💵', 'Cash Plus', '0631519475', '0631519475']];
function donatePop() {
  const cp = (shown, val) => `<div class="cpb"><span dir="ltr">${shown}</span><button type="button" data-cp="${val}">${T("نسخ")}</button></div>`;
  const bg = document.createElement('div'); bg.className = 'dsh-bg';
  bg.innerHTML = `<div class="dsh" role="dialog"><span class="hd"></span><div style="text-align:center;font-size:32px">🤲</div><h3>${T("شكرا على دعمك")}</h3><small class="c">${T("اختار الطريقة اللي ساهلة عليك")}</small>
    <div class="amts">${['20', '50', '100'].map(a => `<button type="button" data-amt="${a}" class="${a === '50' ? 'on' : ''}">${a} ${T("درهم")}</button>`).join('')}<button type="button" data-amt="x">${T("شحال بغيتي")}</button></div>
    <div class="m on"><b>🏦 ${T("تحويل بنكي (RIB)")}</b><small>CIH Bank</small>${cp('230590243919721101540043', '230590243919721101540043')}<small>${T("زبناء CIH: رقم الحساب")} <span dir="ltr">2439197211015400</span> <button type="button" class="lk" data-cp="2439197211015400">${T("نسخ")}</button></small></div>
    <div class="m"><b>💵 Cash Plus</b><small>${T("بالرقم ديال التيليفون")}</small>${cp('0631519475', '0631519475')}</div>
    <details class="oth"><summary>${T("طرق أخرى")} ⌄</summary><div class="m"><b>🅿️ PayPal</b>${cp('Mouadbahiri0@gmail.com', 'Mouadbahiri0@gmail.com')}</div></details>
    <small class="c" style="margin-top:10px">${T("نفس النافذة فميقات، دين، وحب")}</small></div>`;
  document.body.appendChild(bg); requestAnimationFrame(() => bg.classList.add('in'));
  const close = () => { bg.classList.remove('in'); setTimeout(() => bg.remove(), 260); };
  bg.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button');
    if (e.target === bg) return close();
    if (!b) return;
    if (b.dataset.amt) { bg.querySelectorAll('[data-amt]').forEach(x => x.classList.toggle('on', x === b)); }
    if (b.dataset.cp) { try { navigator.clipboard.writeText(b.dataset.cp); } catch (err) {} b.textContent = '✓'; toast(T("تنسخ")); setTimeout(() => { b.textContent = T("نسخ"); }, 1500); } });
}
// ---------- 🎨 icon + splash ----------
const BRAND = {"hob": "<defs><linearGradient id=\"g-hob\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#E4405C\"/><stop offset=\"1\" stop-color=\"#7A0F28\"/></linearGradient>\n<radialGradient id=\"h-hob\" cx=\".25\" cy=\".15\" r=\".8\"><stop offset=\"0\" stop-color=\"#fff\" stop-opacity=\".22\"/><stop offset=\"1\" stop-color=\"#fff\" stop-opacity=\"0\"/></radialGradient>\n<clipPath id=\"cl-hob\"><rect width=\"100\" height=\"100\" rx=\"22.4\"/></clipPath></defs>\n<g clip-path=\"url(#cl-hob)\">\n<rect width=\"100\" height=\"100\" fill=\"url(#g-hob)\"/>\n<rect width=\"100\" height=\"100\" fill=\"url(#h-hob)\"/>\n<path class=\"pat\" d=\"M63.0,65.0h46v46h-46zM86,55.473400000000005L118.5266,88L86,120.5266L53.473400000000005,88z\" fill=\"none\" stroke=\"#E9B949\" stroke-opacity=\".16\" stroke-width=\"1.6\"/>\n<path class=\"pat\" d=\"M71.0,73.0h30v30h-30zM86,66.787L107.213,88L86,109.213L64.787,88z\" fill=\"none\" stroke=\"#E9B949\" stroke-opacity=\".1\" stroke-width=\"1.2\"/>\n<circle class=\"sym2\" cx=\"39\" cy=\"61\" r=\"19\" fill=\"none\" stroke=\"#FBF3E0\" stroke-width=\"6\" opacity=\".55\"/>\n<g class=\"sym\"><circle cx=\"60\" cy=\"59\" r=\"19\" fill=\"none\" stroke=\"#FBF3E0\" stroke-width=\"7\"/>\n<path d=\"M54.5 41.5 57 36h6l2.5 5.5z\" fill=\"#FBF3E0\"/>\n<polygon class=\"gstar\" points=\"60.00,20.00 62.55,22.85 66.36,22.64 66.15,26.45 69.00,29.00 66.15,31.55 66.36,35.36 62.55,35.15 60.00,38.00 57.45,35.15 53.64,35.36 53.85,31.55 51.00,29.00 53.85,26.45 53.64,22.64 57.45,22.85\" fill=\"#E9B949\"/></g>\n</g>", "miqat": "<defs><linearGradient id=\"g-miqat\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#23B07F\"/><stop offset=\"1\" stop-color=\"#0A4A37\"/></linearGradient>\n<radialGradient id=\"h-miqat\" cx=\".25\" cy=\".15\" r=\".8\"><stop offset=\"0\" stop-color=\"#fff\" stop-opacity=\".22\"/><stop offset=\"1\" stop-color=\"#fff\" stop-opacity=\"0\"/></radialGradient>\n<clipPath id=\"cl-miqat\"><rect width=\"100\" height=\"100\" rx=\"22.4\"/></clipPath></defs>\n<g clip-path=\"url(#cl-miqat)\">\n<rect width=\"100\" height=\"100\" fill=\"url(#g-miqat)\"/>\n<rect width=\"100\" height=\"100\" fill=\"url(#h-miqat)\"/>\n<path class=\"pat\" d=\"M63.0,65.0h46v46h-46zM86,55.473400000000005L118.5266,88L86,120.5266L53.473400000000005,88z\" fill=\"none\" stroke=\"#E9B949\" stroke-opacity=\".16\" stroke-width=\"1.6\"/>\n<path class=\"pat\" d=\"M71.0,73.0h30v30h-30zM86,66.787L107.213,88L86,109.213L64.787,88z\" fill=\"none\" stroke=\"#E9B949\" stroke-opacity=\".1\" stroke-width=\"1.2\"/>\n<mask id=\"cm-miqat\"><rect width=\"100\" height=\"100\" fill=\"#fff\"/><circle cx=\"60\" cy=\"43\" r=\"23\" fill=\"#000\"/></mask>\n<circle class=\"sym\" cx=\"47\" cy=\"52\" r=\"30\" fill=\"#FBF3E0\" mask=\"url(#cm-miqat)\"/>\n<polygon class=\"gstar\" points=\"60.00,34.00 62.55,36.85 66.36,36.64 66.15,40.45 69.00,43.00 66.15,45.55 66.36,49.36 62.55,49.15 60.00,52.00 57.45,49.15 53.64,49.36 53.85,45.55 51.00,43.00 53.85,40.45 53.64,36.64 57.45,36.85\" fill=\"#E9B949\"/>\n</g>", "dayn": "<defs><linearGradient id=\"g-dayn\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#3A6FC4\"/><stop offset=\"1\" stop-color=\"#13295C\"/></linearGradient>\n<radialGradient id=\"h-dayn\" cx=\".25\" cy=\".15\" r=\".8\"><stop offset=\"0\" stop-color=\"#fff\" stop-opacity=\".22\"/><stop offset=\"1\" stop-color=\"#fff\" stop-opacity=\"0\"/></radialGradient>\n<clipPath id=\"cl-dayn\"><rect width=\"100\" height=\"100\" rx=\"22.4\"/></clipPath></defs>\n<g clip-path=\"url(#cl-dayn)\">\n<rect width=\"100\" height=\"100\" fill=\"url(#g-dayn)\"/>\n<rect width=\"100\" height=\"100\" fill=\"url(#h-dayn)\"/>\n<path class=\"pat\" d=\"M63.0,65.0h46v46h-46zM86,55.473400000000005L118.5266,88L86,120.5266L53.473400000000005,88z\" fill=\"none\" stroke=\"#E9B949\" stroke-opacity=\".16\" stroke-width=\"1.6\"/>\n<path class=\"pat\" d=\"M71.0,73.0h30v30h-30zM86,66.787L107.213,88L86,109.213L64.787,88z\" fill=\"none\" stroke=\"#E9B949\" stroke-opacity=\".1\" stroke-width=\"1.2\"/>\n<g class=\"sym\"><path d=\"M29 18h42v62l-5.25-4-5.25 4-5.25-4-5.25 4-5.25-4-5.25 4-5.25-4-5.25 4z\" fill=\"#FBF3E0\"/>\n<path d=\"M37 32h26M37 42h26M37 52h16\" stroke=\"#1B3A78\" stroke-width=\"3.6\" stroke-linecap=\"round\"/>\n<path d=\"M37 63h26\" stroke=\"#1B3A78\" stroke-width=\"2\" stroke-dasharray=\"3 3\"/></g>\n<polygon class=\"gstar\" points=\"66.00,56.00 68.83,59.16 73.07,58.93 72.84,63.17 76.00,66.00 72.84,68.83 73.07,73.07 68.83,72.84 66.00,76.00 63.17,72.84 58.93,73.07 59.16,68.83 56.00,66.00 59.16,63.17 58.93,58.93 63.17,59.16\" fill=\"#E9B949\"/>\n</g>"};
const ICON_OPTS = {
  r: ['خواتم', null],
  a: ['قلبين', '<path d="M38 70C22 58 16 49 16 40a11 11 0 0 1 22-3 11 11 0 0 1 22 3c0 9-6 18-22 30z" fill="#fff" opacity=".55"/><path d="M60 76C44 64 38 55 38 46a11 11 0 0 1 22-3 11 11 0 0 1 22 3c0 9-6 18-22 30z" fill="#fff"/><circle cx="76" cy="24" r="4" fill="#F5C45A"/>'],
  b: ['حب', '<text x="50" y="72" text-anchor="middle" font-family="Rubik,sans-serif" font-weight="800" font-size="62" fill="#fff">حب</text><path d="M50 30c-6-5-9-8-9-11a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-3 6-9 11z" fill="#F5C45A"/>'],
  c: ['دار وقلب', '<path d="M22 50 50 26l28 24v26a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M50 70c-10-7-14-12-14-17a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-4 10-14 17z" fill="#fff"/><circle cx="50" cy="16" r="3.5" fill="#F5C45A"/>']
};
const iconSvg = k => k === 'r' || !ICON_OPTS[k] ? `<svg viewBox="0 0 100 100">${BRAND.hob}</svg>` : `<svg viewBox="0 0 100 100"><defs><linearGradient id="gi${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E4405C"/><stop offset="1" stop-color="#7A0F28"/></linearGradient></defs><rect width="100" height="100" rx="24" fill="url(#gi${k})"/>${ICON_OPTS[k][1]}</svg>`;
function iconCard() {
  const cur = DB.meta.icon || 'r';
  return `<div class="card"><h3>🎨 ${T("الأيقونة")}</h3><div class="icopick">${Object.keys(ICON_OPTS).map(k => `<button class="${cur === k ? 'on' : ''}" data-icon="${k}">${iconSvg(k)}<b>${T(ICON_OPTS[k][0])}</b></button>`).join('')}</div>
    <button class="btn ghost full" style="margin-top:10px" data-act="splash">▶ ${T("شوف الشاشة ديال البداية")}</button></div>`;
}
function splash() {
  // same splash as ميقات and دين (brand/splash/shared-splash.css), حب colours + interlocking rings
  const L = document.createElement('div'); L.className = 'hsp'; L.setAttribute('aria-hidden', 'true');
  const verse = !(ME() && !slogOn());
  L.innerHTML = `<svg class="sp-ring" viewBox="0 0 100 100"><path d="M20,20h60v60h-60zM50,7.6L92.4,50L50,92.4L7.6,50z" fill="none" stroke="#E9B949" stroke-opacity=".4" stroke-width=".5"/><path d="M30,30h40v40h-40zM50,21.7L78.3,50L50,78.3L21.7,50z" fill="none" stroke="#E9B949" stroke-opacity=".25" stroke-width=".4"/></svg>
  <div class="sp-in"><svg class="sp-mk" viewBox="0 0 100 100"><circle class="sp-r2" cx="39" cy="61" r="19" fill="none" stroke="#FBF3E0" stroke-width="6" opacity=".55"/><g class="sp-r1"><circle cx="60" cy="59" r="19" fill="none" stroke="#FBF3E0" stroke-width="7"/><path d="M54.5 41.5 57 36h6l2.5 5.5z" fill="#FBF3E0"/></g><polygon class="sp-star" points="60,20 62.55,22.85 66.36,22.64 66.15,26.45 69,29 66.15,31.55 66.36,35.36 62.55,35.15 60,38 57.45,35.15 53.64,35.36 53.85,31.55 51,29 53.85,26.45 53.64,22.64 57.45,22.85" fill="#E9B949"/></svg>
  <b>${T("حب")}</b>${verse ? `<small>﴿وَجَعَلَ بَيْنَكُمْ مَوَدَّةً وَرَحْمَةً﴾</small><em>${T("الروم: 21")}</em>` : `<small>${T("ديالنا بجوج")}</small>`}<span class="sp-dots"><i></i><i></i><i></i></span></div>`;
  document.body.appendChild(L); setTimeout(() => L.classList.add('out'), 2400); setTimeout(() => L.remove(), 2900);
}
// ---------- clicks / changes ----------
function v3Handle(d) {
  const v = ME(), o = PARTNER();
  if (d.per) { const P = perNow(v);
    if (d.per === 'start') { put('per', { start: todayISO() }); if (o && perCfg(v).show.card) notifyPartner(() => `🌸 ${T("{0} محتاجة شوية حنان هاد الأيام ❤", nm(v))}`); toast(T("تسجلات 🌸")); }
    else if (P) { put('per', { end: todayISO() }, { id: P.last.id }); toast(perCfg(v).ghusl ? T("الله يتقبل 🤍 ما تنسايش الغسل والصلاة") : T("تسجلات ✓")); }
    return true; }
  if (d.persym) { const id = `persym:${todayISO()}`, cur = (get(id) || { data: { s: [] } }).data.s || []; put('persym', { day: todayISO(), s: cur.includes(d.persym) ? cur.filter(x => x !== d.persym) : [...cur, d.persym] }, { id, private: !perCfg(v).show.sym }); return true; }
  if (d.perwish) { if (all('perreq').some(x => x.owner === v && x.data.t === d.perwish && x.data.day === todayISO())) return true; put('perreq', { t: d.perwish, at: Date.now(), day: todayISO() }); notifyPartner(() => `💝 ${T("{0} طلبات: {1}", nm(v), T(d.perwish))}`); toast(T("وصل ل{0}", nm(o))); return true; }
  if (d.perdone) { const x = get(d.perdone); put('perreq', { done: true, doneAt: Date.now() }, { id: d.perdone }); notifyPartner(() => `❤ ${T(g(v, "{0} دار ليك: {1}", "{0} دارت ليك: {1}"), nm(v), T(x.data.t))}`); toast(T("برافو ❤")); return true; }
  if (d.pertog) { const c = perCfg(v), [a, b] = d.pertog.split('.'); perSet(b ? { show: { [b]: !c.show[b] } } : { [a]: !c[a] }); return true; }
  if (d.sdq) { const [id, st] = d.sdq.split('|'), x = get(id); put('sdq', { st, okAt: Date.now() }, { id }); notifyPartner(() => st === 'ok' ? `💍 ${T(g(v, "{0} حسب {1} درهم من الصداق ✓", "{0} حسبات {1} درهم من الصداق ✓"), nm(v), fmtN(x.data.a))}` : `🎁 ${T(g(v, "{0} حسب {1} درهم هدية", "{0} حسبات {1} درهم هدية"), nm(v), fmtN(x.data.a))}`); return true; }
  if (d.act === 'sdqadd') { sheet(`<h2>💍 ${T("جزء من الصداق")}</h2><label>${T("شحال (درهم)")}<input name="a" type="number" inputmode="decimal" required></label><label>${T("التاريخ")}<input type="date" name="date" value="${todayISO()}"></label><label>${T("ملاحظة (اختيارية)")}<input name="n"></label>`,
      f => { if (!(+f.a > 0)) return false; put('sdq', { a: +f.a, date: f.date || todayISO(), n: f.n, st: 'wait', at: Date.now() }); notifyPartner(() => `💍 ${T(g(v, "{0} عطاك {1} درهم. واش تحسبيها من الصداق؟", "{0} عطاتك {1} درهم. واش تحسبيها من الصداق؟"), nm(v), fmtN(f.a))}`); toast(T("وصل ل{0}، كتسنى تقبل", nm(o))); }, T("صيفط")); return 'stop'; }
  if (d.act === 'donate') { donatePop(); return 'stop'; }
  if (d.petwho) { put('settings', { petWho: d.petwho }, { id: 'settings' }); all('pet').forEach(p => put('pet', { carer: d.petwho }, { id: p.id })); if (o && d.petwho === o) notifyPartner(() => `🐾 ${T(g(o, "{0} خلاك نتا اللي تتهلا فالحيوانات", "{0} خلاك نتي اللي تتهلاي فالحيوانات"), nm(v))}`); return true; }
  if (d.petontog) { put('settings', { petOn: !petOn() }, { id: 'settings' }); return true; }
  if (d.petsug) { DB.meta.petSug = todayISO(); save(); return true; }
  if (d.nashide) { DB.meta.nasHid = todayISO(); save(); toast(T("ترجع غدا إن شاء الله")); return true; }
  if (d.nastog) { setProfile({ [d.nastog]: d.nastog === 'nasiha' ? !nasOn() : !slogOn() }); return true; }
  if (d.setsub !== undefined) { S.setSub = S.setSub === d.setsub ? '' : d.setsub; return true; }
  if (d.thm) { setTheme(d.thm); return true; }
  if (d.icon) { DB.meta.icon = d.icon; save(); splash(); return true; }
  if (d.act === 'splash') { splash(); return 'stop'; }
  return false;
}
document.addEventListener('change', e => { const t = e.target;
  if (t.id === 's-perlen') perSet({ len: +t.value }); else if (t.id === 's-perdur') perSet({ dur: +t.value }); else if (t.id === 's-sadaq') put('settings', { sadaq: +t.value }, { id: 'settings' }); else return; render(); });

function relSettingsScr() {
  const v = ME(), st = settings(), pv = profile(v), gl = goalOf();
  return `  ${PARTNER() ? llCard() : ''}
  <div class="card"><h3>${T("التواريخ ديالنا")}</h3>
    <div class="setrow"><span>${T("أول نهار تعارفنا")}</span>${isYr(st.start) ? `<input type="number" inputmode="numeric" id="s-startY" min="1950" max="${today().getFullYear()}" placeholder="2020" value="${esc(st.start)}" style="width:110px">` : `<input type="date" id="s-start" value="${esc(st.start || '')}">`}</div>
    <label class="setrow" style="justify-content:flex-start;gap:8px;padding-top:0"><input type="checkbox" id="s-yronly" ${isYr(st.start) ? 'checked' : ''}><span class="muted">${T("ما عاقلش على النهار، غير العام")}</span></label>
    <div class="setrow"><span>${T("نهار الخطبة")}</span><input type="date" id="s-khetba" value="${esc(st.khetba || '')}"></div>
    <div class="setrow"><span>${T("نهار الزواج")}</span><input type="date" id="s-wedding" value="${esc(st.wedding || '')}"></div>
    <div class="setrow"><span>${T("العداد يبين")}</span><select id="s-fmt">${[['y', T("العام فقط")], ['ym', T("العام والشهر")], ['ymd', T("العام والشهر والنهار")]].map(([k, l]) => `<option value="${k}" ${(st.fmt || 'ym') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="setrow"><span>${T("عيد ميلادي")}</span><input type="date" id="s-bday" value="${esc(pv.bday || '')}"></div></div>
  <div class="card"><h3>💞 ${T("حبنا")}</h3><div class="setrow"><span>${T("شحال من نقطة باش يعمر البار")}</span><select id="s-goal">${[10, 15, 20, 30, 50].map(n => `<option ${n === gl ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="setrow"><span>💍 ${T("الصداق")}</span><select id="s-sadaq">${[5000, 10000, 15000, 20000, 30000, 50000].map(n => `<option value="${n}" ${n === sdqTotal() ? 'selected' : ''}>${fmtN(n)}</option>`).join('')}</select></div>
    <div class="setrow"><span>🎮 ${T("فكرنا نلعبو كل")}</span><select id="s-gevery">${[[0, T("بلا تذكير")], [2, T("يومين")], [3, T("3 يام")], [4, T("4 يام")], [7, T("سيمانة")]].map(([n, l]) => `<option value="${n}" ${n === gEvery() ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>${perSettingsCard()}`;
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
    ${bn.week.length ? `<div class="muted nh">${T("هاد السيمانة")}</div><div class="nlist">${bn.week.map(w => `<button type="button" class="nrow go" data-go="${w.go}"><span>${w.ic} ${esc(w.t)}</span><span class="muted">${w.sub} ${LTR() ? '›' : '‹'}</span></button>`).join('')}</div>` : ''}
    ${bn.fresh.length ? `<div class="muted nh">${T("جديد")}</div><div class="nlist">${bn.fresh.map(n => row(n, 1)).join('')}</div>` : ''}
    ${bn.old.length ? `<div class="muted nh">${T("قبل")}</div><div class="nlist">${bn.old.map(n => row(n)).join('')}</div>` : ''}
    ${!bn.week.length && !bn.fresh.length && !bn.old.length ? T("<p class=\"muted\" style=\"text-align:center;padding:24px 0\">ما كاين والو جديد ✨</p>") : ''}`, null);
  bg.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; const [gt, gs] = b.dataset.go.split(':'); S.tab = gt; if (gs) S.remTab = gs; S.pick = null; close(); scrollTo(0, 0); render(); });
  if (bn.fresh.length) { DB.meta.seen = Date.now(); save(); }
}
function moodSheet() {
  const pv = profile(ME());
  const bg = sheet(`<h2>${T("المود ديال النهار")}</h2>
    <div class="moods" style="margin-top:8px">${MOODS.map(m => `<button type="button" class="${pv.mood === m ? 'on' : ''}" data-mood="${m}"><span class="e">${MIC[m]}</span>${moodT(ME(), m)}</button>`).join('')}</div>
    <h2 style="margin-top:14px">${T("دابا أنا...")}</h2>
    <div class="moods" style="margin-top:8px">${NOW.map(m => `<button type="button" class="${pv.now === m ? 'on' : ''}" data-now="${m}"><span class="e">${MIC[m]}</span>${moodT(ME(), m)}</button>`).join('')}</div>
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
  const scr = { home, love: () => loveScr() + `<h3 style="margin:6px 0 -4px">${T("كذلك فحبنا")}</h3>` + us('love').replace(/^<h2>.*?<\/p>/, ''), rem: () => todoScr() + nasCard('rem'), play: gamesScr, gift: () => gifts() + nasCard('gift'), mem: () => memories() + nasCard('mem'), us: () => us(Object.keys(HUB).find(h => HUB[h].includes(S.usSec)) || S.hub), house: () => us('house'), story: () => us('story'), me: () => us('me') }[S.tab]();
  const sw = !CLOUD ? `<div class="who" role="group" aria-label="${T("شوف التطبيق من تيليفون")}">${DB.members.map(m => `<button class="${S.demoMe === m.user_id ? 'on' + (m.gender === 'f' ? ' h' : '') : ''}" data-demo="${m.user_id}">${esc(m.name)}</button>`).join('')}</div>` : `<span class="sync ${S.sync}"><i></i>${S.sync === 'busy' ? T("كنزامن") : S.sync === 'err' ? T("ما تزامنش") : S.sync === 'off' ? T("بلا انترنت") : ''}</span>`;
  const v = ME(), o = PARTNER();
  const pf = pets().filter(petFace), avs = `<div class="avs"><button class="avs-in" data-tab="love" aria-label="${T("حبنا")}">${[v, o].filter(Boolean).map(id => `<img src="${face(id)}" alt="${esc(nm(id))}">`).join('')}</button>${pf.length ? `<button class="avs-in" data-go2="us:pets" aria-label="${T("الحيوانات ديالنا")}">${pf.map(p => `<img class="petav" src="${petFace(p)}" alt="${esc(p.data.name)}">`).join('')}</button>` : ''}</div>`;
  const bn = bellInfo(), badge = bn.fresh.length ? `<span class="badge num">${bn.fresh.length > 9 ? '9+' : bn.fresh.length}</span>` : (bn.week.length ? '<span class="badge dot"></span>' : '');
  app.innerHTML = `<div class="top">${avs}<div class="row" style="gap:8px"><button class="tpill" data-act="together"><span class="fl">${togetherIcon(settings())}</span><span class="tt">${esc(togetherText(settings()))}</span></button><button class="bell" data-act="bell" aria-label="${T("الإشعارات")}"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>${badge}</button></div></div>
    ${!CLOUD ? `<div class="sample"><span>${T("نسخة تجريبية: شوف من تيليفون")}</span>${sw}</div>` : (S.sync === 'err' || S.sync === 'off' ? `<div class="sample">${sw}</div>` : '')}${eiHead(scr)}`;
  swpBind(); shopBind(); mapBind(); heroBind(); gTileBind();
  tabs.innerHTML = TABS.map(([k, l]) => `<button class="${tabOf() === k ? 'on' : ''} ${k === 'home' ? 'hometab' : ''}" data-tab="${k}" aria-label="${T(l)}"><svg viewBox="0 0 24 24">${ICONS[k]}</svg><span>${T(l)}</span></button>`).join('');
  fab.hidden = S.tab === 'home' || S.tab === 'play' || S.tab === 'love' || (S.tab === 'rem' && (S.remTab || 'tasks') !== 'rem' && !PARTNER()) || (['us', 'house', 'story', 'me'].includes(S.tab) && !['plan', 'money', 'sunday'].includes(S.usSec)) || (S.tab === 'gift' && !PARTNER());
}
function gateScreen() {
  if (!S.user) return `<div class="gate">${langSeg()}<img class="hero-img" src="${IMG.us}" alt=""><span class="brand">حب</span><p class="muted">${T("التطبيق الخاص بيكم بجوج: الأيام، التذكيرات، الهدايا، الذكريات...")}</p>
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
  if (['us', 'house', 'story'].includes(S.tab) && S.usSec === 'plan') {
    const lists = [...new Set([...LISTS, ...all('li').map(x => x.data.list)])];
    return sheet(`<h2>${T("زيد فليستة")}</h2><label>${T("الليستة")}<select id="f-l" name="l">${lists.map(k => `<option value="${esc(k)}">${esc(T(k))}</option>`).join('')}<option value="__new">${T("+ ليستة جديدة")}</option></select></label>
      <label>${T("سمية الليستة الجديدة (إلا اخترتي جديدة)")}<input id="f-ln" name="ln"></label><label>${T("الحاجة")}<input id="f-lt" name="t" required></label>`,
      f => { const list = f.l === '__new' ? (f.ln || '').trim() : f.l; if (!list) { toast(T("كتب سمية الليستة")); return false; } put('li', { list, t: f.t, d: false }); });
  }
  if (['us', 'house', 'story'].includes(S.tab) && S.usSec === 'money') return openDebt();
  if (['us', 'house', 'story'].includes(S.tab) && S.usSec === 'sunday') return sheet(`<h2>${T("موضوع ل{0}", esc(sessName()))}</h2><label>${T("شنو بغيتي تهضر عليه ولا تتفكرو؟")}<textarea name="t" rows="3" required></textarea></label>`, f => addTopic(f.t.trim()));
}
// debts: type (loan / bought / bill / other) and partial payments; items written by Kunnash use the same fields
const DT = { loan: '💸', bought: '🛍️', bill: '🧾', work: '🛠️', other: '📌' };
function debtLabel(x) {
  const v = ME(), o = PARTNER(), mine = x.data.from === v, t = x.data.t || 'loan';
  if (t === 'bought') return mine ? T(g(o, "خلصت عليه", "خلصت عليها")) : T(g(o, "خلص عليا", "خلصات عليا"));
  if (t === 'bill') return T("فاتورة مشتركة");
  if (t === 'work') return mine ? T(g(o, "خدمت ليه", "خدمت ليها")) : T(g(o, "خدم ليا", "خدمات ليا"));
  if (t === 'other') return T("أخرى");
  return mine ? T("سلفت") : T("تسلفت");
}
const debtCur = x => x.data.cur && x.data.cur !== 'MAD' ? x.data.cur : T("درهم");
function debtRow(x) {
  const d = x.data, v = ME(), total = +d.total || 0, paidA = +d.paidAmt || 0, part = !d.paid && total > 0 && paidA > 0, pays = d.pays || [];
  return `<div class="debt ${d.paid ? 'muted' : ''}"><div class="row" style="gap:8px">
    <span class="pill ${d.from === v ? 'ok' : ''}" style="flex:none">${DT[d.t] || DT.loan} ${debtLabel(x)}</span><span style="flex:1;min-width:0;${d.paid ? 'text-decoration:line-through' : ''}">${esc(d.n)}</span>
    <b class="num" style="flex:none">${d.amt}${d.cur && d.cur !== 'MAD' ? ' ' + esc(d.cur) : ''}</b><button class="check ${d.paid ? 'on' : ''}" data-debt="${x.id}" aria-label="${T("تخلص")}">${d.paid ? '✓' : ''}</button></div>
    ${part ? `<div class="debt-pr"><div class="bar"><i style="width:${Math.min(100, paidA / total * 100)}%"></i></div><span class="muted num">${T("تخلص {0} من {1}", paidA, total)}</span></div>` : ''}
    ${pays.length ? `<details class="debt-pays"><summary class="muted">${T("الخلصات ({0})", pays.length)}</summary>${pays.map(p => `<div class="row between muted" style="font-size:12.5px"><span>${p.d ? fmtDate(p.d) : ''}${p.n ? ' · ' + esc(p.n) : ''}${p.sadaqa ? ' · 🤲 ' + T("صدقة") : ''}</span><b class="num">${p.a}</b></div>`).join('')}</details>` : ''}
    ${!d.paid ? `<button class="btn ghost debt-pay" data-debtpay="${x.id}">+ ${T("خلصة")}</button>` : ''}</div>`;
}
function debtPay(id) {
  const x = get(id), v = ME(); if (!x) return; const d = x.data, total = +d.total || (+d.amt + (+d.paidAmt || 0));
  sheet(`<h2>💵 ${esc(d.n)}</h2><p class="muted" style="margin:0">${T("باقي {0} {1}", d.amt, debtCur(x))}</p>
    <label>${T("شحال تخلص؟")}<input name="a" type="number" inputmode="decimal" step="any" required max="${d.amt}"></label><label>${T("ملاحظة (اختيارية)")}<input name="n"></label>`,
    f => { const a = +f.a; if (!(a > 0)) return false; const paidAmt = Math.min(total, (+d.paidAmt || 0) + a), left = +(total - paidAmt).toFixed(2), done = left <= 0;
      put('debt', { total, paidAmt, amt: done ? total : left, paid: done, pays: [...(d.pays || []), { a, d: todayISO(), n: f.n || '' }] }, { id });
      notifyPartner(() => `💵 ${T(g(v, "{0} سجل خلصة {1} {2} على \"{3}\"", "{0} سجلات خلصة {1} {2} على \"{3}\""), nm(v), a, debtCur(x), d.n)}${done ? ' ✅' : ''}`); }, T("سجل"));
}
function openDebt() {
  const v = ME(), o = PARTNER(); if (!o) return;
  sheet(`<h2>${T("دين جديد")}</h2>
    <label>${T("شكون سلف لشكون؟")}<select id="f-dw" name="w"><option value="me">${T("أنا سلفت ل{0}", esc(nm(o)))}</option><option value="o">${T(g(o, "{0} سلف ليا", "{0} سلفات ليا"), esc(nm(o)))}</option></select></label>
    <label>${T("النوع")}<select name="t"><option value="loan">💸 ${T("سلف")}</option><option value="bought">🛍️ ${T("خلص عليا / شرا ليا")}</option><option value="bill">🧾 ${T("فاتورة مشتركة")}</option><option value="work">🛠️ ${T("خلاص ديال خدمة")}</option><option value="other">📌 ${T("أخرى")}</option></select></label>
    <label>${T("المبلغ (درهم)")}<input id="f-da" name="a" type="number" inputmode="decimal" step="any" required></label><label>${T("تخلص منو شي حاجة؟ (اختياري)")}<input name="p" type="number" inputmode="decimal" step="any" placeholder="0"></label><label>${T("على شنو؟")}<input id="f-dn" name="n" required placeholder="${T("مثلا: الكادو ديال ماما")}"></label>`,
    f => { const total = +f.a, pa = Math.min(total, +f.p || 0); if (!(total > 0)) return false;
      put('debt', Object.assign({ from: f.w === 'me' ? v : o, amt: total - pa > 0 ? +(total - pa).toFixed(2) : total, n: f.n, date: todayISO(), paid: pa >= total, t: f.t, total }, pa > 0 ? { paidAmt: pa, pays: [{ a: pa, d: todayISO(), n: '' }] } : {})); notifyPartner(() => `💰 ${nm(v)} ${T("زاد دين:")} ${f.a} ${T("درهم")} (${f.n})`); toast(T("تزاد، و{0} وصلو إشعار", nm(o))); });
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
  if (d.tab) { S.pick = null; if (d.tab === 'play') S.game = null; if (d.tab === 'us') { S.tab = S.hub || 'house'; S.usSec = ''; } else { S.tab = d.tab; if (HUB[d.tab]) { S.hub = d.tab; S.usSec = ''; } } scrollTo(0, 0); }
  else if ((window.__g = gHandle(d))) { if (window.__g === 'stop') return; }
  else if ((window.__v3 = v3Handle(d))) { if (window.__v3 === 'stop') return; }
  else if (d.swp) { swpFly(d.swp); return; }
  else if (d.act === 'swpreset') { all('swp').filter(x => x.owner === ME()).forEach(x => del(x.id)); }
  else if (d.petopen) { petPop(d.petopen); return; }
  else if (d.act === 'capnew') { capForm(); return; }
  else if (d.capopen) { capShow(d.capopen); return; }
  else if (d.caplocked) { toast(T("مازال مقفولة 🔒")); return; }
  else if (d.act === 'placenew') { placeForm(null); return; }
  else if (d.place) { placeShow(d.place); return; }
  else if (d.pledit) { return; }
  else if (d.act === 'shopadd') { shopAdd(($('shop-in') || {}).value); }
  else if (d.shopq) { shopAdd(d.shopq); }
  else if (d.shop) { const x = get(d.shop); if (x) put('shop', { d: !x.data.d, by: v, dAt: Date.now() }, { id: x.id }); }
  else if (d.act === 'shopclear') { all('shop').filter(x => x.data.d).forEach(x => del(x.id)); }
  else if (d.meal) { mealForm(d.meal); return; }
  else if (d.mealq) { const [day, t] = d.mealq.split('|'); mealSet(day, t); }
  else if (d.mlike) { const x = get(d.mlike); if (x) put('meal', { likes: Object.assign({}, x.data.likes, { [v]: !(x.data.likes || {})[v] }) }, { id: x.id }); }
  else if (d.gprize !== undefined) { gPrizePick(d.gprize); return; }
  else if (d.act === 'gprizedone') { const P = gPrizeState(); if (P && P.pr) { put('gprize', { done: true, doneAt: Date.now() }, { id: P.pr.id }); notifyPartner(() => `🎁 ${T(g(v, "{0} دار ليك: {1} ❤", "{0} دارت ليك: {1} ❤"), nm(v), P.pr.data.choice)}`); toast(T("برافو، وفيتي بالوعد ❤")); } }
  else if (d.qa) { S.pick = null; if (d.qa === 'sig') { S.tab = 'love'; scrollTo(0, 0); } else if (d.qa === 'thank') { addThank(); return; } else if (d.qa === 'req') { S.tab = 'rem'; S.remTab = 'tasks'; render(); addTodo(); return; } else if (d.qa === 'mem') { S.tab = 'mem'; render(); addFor(); return; } }
  else if (d.act === 'me') { S.pick = null; S.tab = 'me'; S.hub = 'me'; S.usSec = ''; scrollTo(0, 0); }
  else if (d.act === 'homeall') { S.homeAll = !S.homeAll; }
  else if (d.act === 'heromsg') { const m = inbox().filter(e => !e.deleted && e.data.at > (DB.meta.heroRead || 0)); DB.meta.heroRead = Date.now(); save(); if (m.length) { msgPopup(m[0], m.length - 1); return; } }
  else if (d.sx) { const [k, x] = d.sx.split('|'); put('sx', { k, st: x, day: todayISO() }, { id: `sx:${k}:${todayISO()}` }); toast(x === 'done' ? T("مبروك عليكم ❤") : T("ماشي مشكل، السيمانة الجاية")); }
  else if (d.deedok) { deedOk(d.deedok); }
  else if (d.occdel) { del(d.occdel); }
  else if (d.act === 'addocc') { sheet(`<h2>🎉 ${T("مناسبة جديدة")}</h2><label>${T("شنو هي؟")}<input name="t" required placeholder="${T("مثلا: أول سفر مع بعض")}"></label><label>${T("التاريخ")}<input type="date" name="date" required></label>
      <div class="chips">${['⭐', '✈️', '🏡', '💍', '🎓', '🐱'].map((e, i) => `<label class="chip"><input type="radio" name="ic" value="${e}" ${i ? '' : 'checked'}>${e}</label>`).join('')}</div>`, f => { put('occ', { t: f.t, date: f.date, ic: f.ic || '⭐' }); }); return; }
  else if (d.sec !== undefined) { S.pick = null; S.usSec = d.sec; if (!['us', 'house', 'story', 'me'].includes(S.tab)) S.tab = 'us'; S.lastGuess = null; scrollTo(0, 0); }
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
    const st = settings(), cs = counters(st); if (!cs.length) { S.tab = 'us'; S.usSec = 'rel'; render(); return; }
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
  else if (d.dodid) { const dd = put('deed', { t: d.dodid, at: Date.now() }); if (todayTouch() && todayTouch()[1] === d.dodid) put('ln', { day: todayISO() }, { id: `ln:${v}:${todayISO()}`, private: true }); notifyPartner(() => `💡 ${T("{0}: {1} ❤", nm(v), T(d.dodid))}`, { deed: dd.id }); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.ciask) { const c = CHECKINS.find(c => c.k === d.ciask), q = c.q[fem(o) ? 1 : 0]; put('ci', { k: c.k, q, to: o, at: Date.now() }); notifyPartner(() => `💬 ${nm(v)}: ${T(q)}`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.cians) { const [id, a] = d.cians.split('|'); const x = get(id); if (!x) return; put('ci', { ans: a, ansAt: Date.now() }, { id }); notifyPartner(() => `💬 ${nm(v)}: ${T(a)} (${T(x.data.q)})`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.ciown) { const x = get(d.ciown); sheet(`<h2>💬 ${esc(T(x.data.q))}</h2><label>${T("الجواب")}<input name="a" required></label>`, f => { put('ci', { ans: f.a.trim(), ansAt: Date.now() }, { id: x.id }); notifyPartner(() => `💬 ${nm(v)}: ${f.a.trim()} (${T(x.data.q)})`); }, T("صيفط")); return; }
  else if (d.tog) { put('tog', { t: d.tog, at: Date.now(), ok: false }); notifyPartner(() => `🤝 ${T("{0} سجل: {1}. أكد باش تزيدو +1 ❤", nm(v), T(d.tog))}`); toast(T("وصل إشعار ل{0}", nm(o))); }
  else if (d.togok) { const x = get(d.togok); put('tog', { ok: true, okAt: Date.now() }, { id: d.togok }); notifyPartner(() => `🤝 ${T(g(v, "{0} أكد: {1} (+1 لكل واحد)", "{0} أكدات: {1} (+1 لكل واحد)"), nm(v), T(x.data.t))}`); }
  else if (d.pc) { const [pid, k] = d.pc.split('|'), id = pcId(pid, k), cur = get(id), pet = get(pid);
    if (cur) { if (cur.data.by !== v) { toast(T("{0} ديجا دارها ✓", nm(cur.data.by))); return; } del(id); }
    else { put('pcare', { by: v, at: Date.now(), day: todayISO(), pet: pid, k }, { id }); const all4 = pet && !petPending(pet).length; if (all4) toast('✨ ' + T("{0} مهني اليوم", pet.data.name)); }
    const pin = document.querySelector('.pop .pop-in'); if (pin && pet) pin.innerHTML = petPopHtml(get(pid)); }
  else if (d.petedit) { const pe = get(d.petedit); if (document.querySelector('.pop')) { close(); setTimeout(() => petForm(pe), 150); } else petForm(pe); return; }
  else if (d.act === 'addpet') { petForm(null); return; }
  else if (d.petquick) { const [name, sp, born, got] = d.petquick.split('|'); petForm(null); const f = document.querySelector('#layer form'); f.name.value = name; f.sp.value = sp; f.born.value = born; f.got.value = got; return; }
  else if (d.llpick) { const cur = S.llPick || [...llOf(v)]; const i = cur.indexOf(d.llpick); if (i >= 0) cur.splice(i, 1); else { cur.push(d.llpick); if (cur.length > 2) cur.shift(); } S.llPick = cur; }
  else if (d.act === 'llsave') { const ll = S.llPick || llOf(v); if (!ll.length) return; setProfile({ ll }); S.llPick = null; S.llEdit = false; notifyPartner(() => `💘 ${T(g(v, "{0} كيحس بالحب كثر ب: {1}. شوف الأفكار ديالك فحبنا ❤", "{0} كتحس بالحب كثر ب: {1}. شوف الأفكار ديالك فحبنا ❤"), nm(v), ll.map(k => { const x = LL.find(l => l[0] === k); return x ? x[2] + ' ' + T(x[1]) : ''; }).join(' و'))}`); }
  else if (d.act === 'lledit') { S.llEdit = true; S.llPick = [...llOf(v)]; }
  else if (d.act === 'showrep') { S.showRep = true; }
  else if (d.juz) { const id = `juz:${ramKey()}:${d.juz}`, x = get(id); if (x) { if (x.owner === v) del(id); else return; } else { put('juz', { n: +d.juz }, { id }); notifyPartner(() => `📖 ${T(g(v, "{0} قرا الجزء {1} ❤", "{0} قرات الجزء {1} ❤"), nm(v), d.juz)}`); } }
  else if (d.act === 'claim') { const bg = sheet(`<h2>🎉 ${T("شنو بغيتي من عند {0}؟", esc(nm(o)))}</h2><div class="chips">${REWARDS.map(t => `<button type="button" class="chip" data-fill="${esc(T(t))}">${T(t)}</button>`).join('')}</div><label>${T("المكافأة")}<input id="f-rw" name="t" required></label>`,
      f => { put('reward', { choice: f.t.trim(), at: Date.now(), given: false }); notifyPartner(() => `🎉 ${T(g(v, "{0} عمر البار ديال الحب وبغا: {1}", "{0} عمرات البار ديال الحب وبغات: {1}"), nm(v), f.t.trim())}`); toast(T("وصل إشعار ل{0}", nm(o))); }, T("اختار"));
    bg.addEventListener('click', e => { const c = e.target.closest('[data-fill]'); if (c) bg.querySelector('#f-rw').value = c.dataset.fill; }); return; }
  else if (d.given) { const x = get(d.given); put('reward', { given: true }, { id: d.given }); notifyPartner(() => `🎁 ${T(g(v, "{0} عطاك: {1} ❤", "{0} عطاتك: {1} ❤"), nm(v), x.data.choice)}`); }
  else if (d.act === 'touchsend') { const tt = todayTouch(); sheet(`<h2>💐 ${T("رسالة ل{0}", esc(nm(o)))}</h2><p class="muted" style="margin:0">${T("بدل فيها كيف بغيتي. ما كتتصيفط حتى تضغط صيفط.")}</p><label>${T("الرسالة")}<textarea name="t" rows="3" required>${esc(T(tt[1]))}</textarea></label>`, f => sendLove(f.t.trim()), T("صيفط ❤")); return; }
  else if (d.act === 'touchdid') { const tt = todayTouch(), dd = put('deed', { t: tt[1], at: Date.now() }); put('ln', { day: todayISO() }, { id: `ln:${v}:${todayISO()}`, private: true }); notifyPartner(() => `💡 ${T("{0}: {1} ❤", nm(v), T(tt[1]))}`, { deed: dd.id }); toast(T("وصل إشعار ل{0}", nm(o))); }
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
  else if (d.debt) { const x = get(d.debt), nowPaid = !x.data.paid; const tt = +x.data.total || 0, ps = (x.data.pays || []).reduce((n, q) => n + (+q.a || 0), 0); put('debt', Object.assign({ paid: nowPaid }, tt ? (nowPaid ? { amt: tt, paidAmt: tt } : { paidAmt: ps, amt: +(tt - ps).toFixed(2) || tt }) : {}), { id: x.id }); if (nowPaid) notifyPartner(() => `✅ ${nm(v)} ${T("علم بلي تخلص:")} ${x.data.n}`); }
  else if (d.act === 'adddebt') { openDebt(); return; }
  else if (d.debtpay) { debtPay(d.debtpay); return; }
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
    } else { put('guess', { qid, a, at: Date.now() }, { id: `guess:${qid}:${v}` }); S.lastGuess = { qid, a }; } }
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
  else if (d.act === 'dates') { S.tab = 'us'; S.usSec = 'rel'; }
  else return;
  render();
});
document.addEventListener('change', e => {
  const t = e.target, v = ME();
  if (t.id === 's-ram') { put('settings', { ramadan: t.value }, { id: 'settings' }); render(); }
  else if (t.id === 's-gevery') { put('settings', { gameEvery: +t.value }, { id: 'settings' }); render(); }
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
  if (kind === 'join') notifyPartner(() => '🎉 ' + T(gender === 'f' ? "{0} دخلات لـ حب" : "{0} دخل لـ حب", name));
}
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
// save this phone's subscription on the server (works before and after the 'app' column exists)
async function saveSub(sub) {
  const j = sub.toJSON(), row = { endpoint: j.endpoint, user_id: S.user.id, sub: j };
  let { error } = await sb.from('push_subs').upsert({ ...row, app: 'hob', seen_at: new Date().toISOString() }, { onConflict: 'endpoint' });
  if (error && /app|seen_at|column/i.test(error.message || '')) ({ error } = await sb.from('push_subs').upsert(row, { onConflict: 'endpoint' }));
  if (error) throw error;
}
// on every open: if notifications are allowed, make sure the server still knows this phone (self-repair)
async function checkPush() {
  try {
    const reg = await navigator.serviceWorker.ready; const s = await reg.pushManager.getSubscription();
    S.pushOn = !!s && Notification.permission === 'granted';
    if (S.pushOn && sb && S.user) await saveSub(s).catch(() => {});
  } catch (e) { S.pushOn = false; }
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
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (ios && !installed) { toast(T("فالآيفون: حل حب من Safari، ضغط على ⬆️ مشاركة ← «Add to Home Screen»، حلو من الأيقونة ومن بعد شعل الإشعارات"), 10000); return; }
  if (!('PushManager' in window) || !CFG.VAPID_PUBLIC_KEY) { toast(T("هاد المتصفح ما كيدعمش الإشعارات")); return; }
  const perm = await Notification.requestPermission().catch(() => 'denied');
  if (perm !== 'granted') { toast(T("خاصك تقبل الإشعارات من الإعدادات ديال التيليفون")); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    // start fresh: an old subscription can be dead on the server even if the phone still has it
    const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe().catch(() => {});
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.VAPID_PUBLIC_KEY) });
    await saveSub(sub);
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
splash();
})();

// name/title fields suggest what was typed before (Mouad: "Ba" or "ba" → بابا). Shown as a vertical list under the field.
const AC_K = 'hna-ac';
const acE = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const acAll = () => { try { return JSON.parse(localStorage.getItem(AC_K) || '{}'); } catch (e) { return {}; } };
const acSeed = id => { try {
  const k = { 'shop-in': 'shop', 'meal-t': 'meal', 'pl-n': 'place' }[id];
  return k && typeof all === 'function' ? all(k).map(x => x.data.t || x.data.name || x.data.title).filter(Boolean) : [];
} catch (e) { return []; } };
const AC_TR = { 'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 't', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'd', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'ch', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'd', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ڭ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ئ': 'y', 'ؤ': 'w', 'ء': '' };
// consonant skeleton so "ba", "Ba", "بـ" all match "بابا"
const acSk = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ًͯ-ْـ]/g, '')
  .replace(/[؀-ۿ]/g, c => AC_TR[c] ?? '').replace(/sh/g, 'ch').replace(/ou/g, 'w').replace(/9/g, 'k').replace(/q/g, 'k').replace(/7/g, 'h').replace(/5/g, 'kh').replace(/8/g, 'gh').replace(/[23]/g, 'a').replace(/[^a-z]/g, '').replace(/[aeiouwy]/g, '');
const acOk = i => i instanceof HTMLInputElement && i.id && (!i.type || i.type === 'text' || i.type === 'search') && !/code|sig/.test(i.id);
const acClose = () => document.querySelectorAll('.acl').forEach(x => x.remove());
const acShow = i => {
  acClose(); const q = i.value.trim(); if (!q) return;
  const vals = [...new Set([...(acAll()[i.id] || []), ...acSeed(i.id)])];
  const ql = q.toLowerCase(), qs = acSk(q);
  const hit = vals.filter(v => v.toLowerCase() !== ql && (v.toLowerCase().startsWith(ql) || (qs && acSk(v).startsWith(qs)))).slice(0, 5);
  if (!hit.length) return;
  const box = document.createElement('div'); box.className = 'acl';
  box.innerHTML = hit.map(v => `<button type="button" data-acv="${acE(v)}">${acE(v)}</button>`).join('');
  box.addEventListener('pointerdown', e => { const b = e.target.closest('[data-acv]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    i.value = b.dataset.acv; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); acClose(); });
  box.addEventListener('click', e => e.stopPropagation());
  const r = i.getBoundingClientRect(); Object.assign(box.style, { left: r.left + 'px', top: (r.bottom + 6) + 'px', width: r.width + 'px' }); document.body.appendChild(box);
};
document.addEventListener('input', e => { if (acOk(e.target)) { e.target.setAttribute('autocomplete', 'off'); acShow(e.target); } });
window.addEventListener('scroll', () => acClose(), true);
document.addEventListener('focusout', e => { if (acOk(e.target)) setTimeout(acClose, 180); });
document.addEventListener('change', e => {
  const i = e.target; if (!acOk(i)) return;
  const v = i.value.trim(); if (!v || v.length > 60) return;
  try { const a = acAll(); a[i.id] = [v, ...(a[i.id] || []).filter(x => x !== v)].slice(0, 40); localStorage.setItem(AC_K, JSON.stringify(a)); } catch (er) {}
});
