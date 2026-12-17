// Form engine — pure logic (no DOM). Format: sharif-form/v1 (see docs/form-schema.md).
// Safe to import from Node for tests.

export const FORMAT = 'sharif-form/v1';
export const STATS_FORMAT = 'sharif-form-stats/v1';

export const TYPES = ['text', 'textarea', 'email', 'phone', 'number', 'choice', 'multi', 'dropdown',
  'rating', 'scale', 'nps', 'yesno', 'date', 'ranking', 'statement'];
export const OPTION_TYPES = new Set(['choice', 'multi', 'dropdown', 'ranking']);
export const NUMERIC_TYPES = new Set(['number', 'rating', 'scale', 'nps']);
export const TEXT_TYPES = new Set(['text', 'textarea', 'email', 'phone', 'date']);
export const ARRAY_TYPES = new Set(['multi', 'ranking']);

export const TYPE_META = {
  text: { label: 'پاسخ کوتاه', hint: 'یک خط متن' },
  textarea: { label: 'پاسخ بلند', hint: 'متن چندخطی' },
  email: { label: 'ایمیل', hint: 'نشانی ایمیل با بررسی درستی' },
  phone: { label: 'تلفن همراه', hint: '۰۹xxxxxxxxx' },
  number: { label: 'عدد', hint: 'با کمینه و بیشینه' },
  choice: { label: 'تک‌گزینه‌ای', hint: 'انتخاب یک گزینه' },
  multi: { label: 'چندگزینه‌ای', hint: 'انتخاب چند گزینه' },
  dropdown: { label: 'فهرست کشویی', hint: 'فهرست بلند با جست‌وجو' },
  rating: { label: 'امتیاز ستاره‌ای', hint: '۱ تا ۵ ستاره' },
  scale: { label: 'طیف', hint: 'مقیاس عددی با برچسب دو سر' },
  nps: { label: 'شاخص توصیه (NPS)', hint: '۰ تا ۱۰' },
  yesno: { label: 'بله / خیر', hint: 'دو گزینه‌ای' },
  date: { label: 'تاریخ', hint: 'تاریخ شمسی' },
  ranking: { label: 'رتبه‌بندی', hint: 'مرتب‌کردن گزینه‌ها' },
  statement: { label: 'متن توضیحی', hint: 'بدون پاسخ' },
};

export const KINDS = ['survey', 'quiz', 'poll', 'delphi', 'registration', 'intake', 'feedback', 'decision'];
export const KIND_META = {
  survey: { label: 'نظرسنجی' },
  quiz: { label: 'آزمون' },
  poll: { label: 'رأی‌گیری' },
  delphi: { label: 'دلفی' },
  registration: { label: 'ثبت‌نام' },
  intake: { label: 'درخواست / جذب' },
  feedback: { label: 'بازخورد' },
  decision: { label: 'تصمیم‌گیری' },
};
export const STATUSES = ['draft', 'open', 'closed'];
export const STATUS_META = { draft: { label: 'پیش‌نویس' }, open: { label: 'باز' }, closed: { label: 'بسته' } };

export const OPS = ['eq', 'neq', 'in', 'nin', 'gt', 'gte', 'lt', 'lte', 'answered', 'empty', 'contains'];
export const OP_META = {
  eq: { label: 'برابر است با' },
  neq: { label: 'برابر نیست با' },
  in: { label: 'یکی از این‌ها است' },
  nin: { label: 'هیچ‌یک از این‌ها نیست' },
  gt: { label: 'بزرگ‌تر از' },
  gte: { label: 'بزرگ‌تر یا مساوی' },
  lt: { label: 'کوچک‌تر از' },
  lte: { label: 'کوچک‌تر یا مساوی' },
  answered: { label: 'پاسخ داده شده', noValue: true },
  empty: { label: 'بی‌پاسخ مانده', noValue: true },
  contains: { label: 'شامل' },
};

export const DEFAULT_THANKS = 'پاسخ شما ثبت شد. از اینکه وقت گذاشتید سپاسگزاریم.';
export const SETTINGS_DEFAULTS = Object.freeze({
  oneByOne: true, showProgress: true, publicResults: false, liveResults: false,
  numbering: null, anonymous: true, thankYou: DEFAULT_THANKS, accent: '#2360b3',
  round: 1, prevStats: null, shuffleOptions: false, showScore: true,
});

// ---------------------------------------------------------------- helpers
export const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
const str = (v) => (v == null ? '' : String(v));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function randomId(prefix = '') {
  let s = '';
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    const a = new Uint8Array(6); c.getRandomValues(a);
    s = Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('');
  } else s = Math.random().toString(36).slice(2, 14);
  return prefix + s.slice(0, 10);
}

export function toLatinDigits(s) {
  return String(s ?? '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}
export function faDigits(s) { return String(s ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]); }

const nfCache = new Map();
/** Persian-formatted number (۱٬۲۳۴٫۵). */
export function fmtNum(n, digits = 1) {
  if (n == null || !Number.isFinite(Number(n))) return '–';
  let nf = nfCache.get(digits);
  if (!nf) { nf = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: digits }); nfCache.set(digits, nf); }
  return nf.format(Number(n));
}
export function fmtPct(x, digits = 0) { return x == null ? '–' : fmtNum(x * 100, digits) + '٪'; }

export function isEmpty(v) {
  if (v == null) return true;
  if (typeof v === 'string') return !v.trim() || v === 'other:' || /^other:\s*$/.test(v);
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'number') return !Number.isFinite(v);
  return false;
}

export function slugify(s) {
  return toLatinDigits(s).toLowerCase().trim().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-').slice(0, 60);
}

export function normalizePhone(v) {
  let s = toLatinDigits(v).replace(/[\s\-().]/g, '');
  if (/^\+98/.test(s)) s = '0' + s.slice(3);
  else if (/^0098/.test(s)) s = '0' + s.slice(4);
  else if (/^98 ?9\d{9}$/.test(s)) s = '0' + s.slice(2);
  else if (/^9\d{9}$/.test(s)) s = '0' + s;
  return s;
}

export function formatCode(numbering, index) {
  if (!numbering) return null;
  const start = Number.isFinite(Number(numbering.start)) ? Number(numbering.start) : 1;
  return str(numbering.prefix) + String(start + index);
}

// ---------------------------------------------------------------- normalize
function normalizeOptions(list) {
  if (!Array.isArray(list)) return [];
  return list.map((o, i) => {
    if (o == null) return { value: 'o' + (i + 1), label: '' };
    if (typeof o !== 'object') return { value: str(o), label: str(o) };
    const value = o.value == null || o.value === '' ? (o.label ? str(o.label) : 'o' + (i + 1)) : str(o.value);
    return { ...o, value, label: o.label == null ? value : str(o.label) };
  });
}

function normalizeWhen(w) {
  if (!w || typeof w !== 'object') return null;
  const key = Array.isArray(w.any) ? 'any' : Array.isArray(w.all) ? 'all' : null;
  if (!key) return null;
  const list = w[key].filter((c) => c && typeof c === 'object').map((c) => ({ q: str(c.q), op: c.op || 'eq', ...(c.value !== undefined ? { value: c.value } : {}) }));
  if (!list.length) return null;
  return { [key]: list };
}

/** Fill defaults without hiding mistakes (invalid kinds/types are kept so validateForm can report them). */
export function normalizeForm(json) {
  let f = typeof json === 'string' ? JSON.parse(json) : clone(json || {});
  if (!f || typeof f !== 'object' || Array.isArray(f)) f = {};
  f.format = f.format || FORMAT;
  f.id = f.id ? str(f.id) : randomId('fo_');
  f.title = str(f.title);
  f.description = str(f.description);
  f.slug = f.slug ? str(f.slug) : (slugify(f.id.replace(/^fo_/, 'form-')) || 'form');
  f.kind = f.kind || 'survey';
  f.status = f.status || 'draft';
  if (f.pid === undefined) f.pid = null;

  const s = { ...SETTINGS_DEFAULTS, ...(f.settings && typeof f.settings === 'object' ? f.settings : {}) };
  if (s.numbering && typeof s.numbering === 'object') {
    s.numbering = { ...s.numbering, prefix: str(s.numbering.prefix), start: Number.isFinite(Number(s.numbering.start)) ? Number(s.numbering.start) : 1 };
  } else s.numbering = null;
  if (!str(s.thankYou).trim()) s.thankYou = DEFAULT_THANKS;
  s.round = Number(s.round) || 1;
  if (!s.accent) s.accent = SETTINGS_DEFAULTS.accent;
  f.settings = s;

  const src = Array.isArray(f.questions) ? f.questions : [];
  const used = new Set(src.map((q) => q && q.id).filter(Boolean).map(String));
  let n = 1;
  f.questions = src.map((q0) => {
    const q = { ...(q0 && typeof q0 === 'object' ? q0 : {}) };
    if (q.id == null || q.id === '') { while (used.has('q' + n)) n++; q.id = 'q' + n; used.add(q.id); }
    q.id = str(q.id);
    q.type = q.type || 'text';
    q.title = str(q.title);
    q.help = str(q.help);
    q.required = q.type === 'statement' ? false : !!q.required;
    q.placeholder = str(q.placeholder);
    if (OPTION_TYPES.has(q.type)) {
      q.options = normalizeOptions(q.options);
      q.other = q.type === 'ranking' ? false : !!q.other;
      q.maxSelect = q.type === 'multi' && Number(q.maxSelect) > 0 ? Number(q.maxSelect) : null;
    } else if (q.options && !Array.isArray(q.options)) delete q.options;
    if (q.type === 'rating') { q.min = 1; q.max = Number(q.max) >= 2 && Number(q.max) <= 10 ? Number(q.max) : 5; }
    if (q.type === 'scale') {
      q.min = Number.isFinite(Number(q.min)) && q.min !== null && q.min !== '' ? Number(q.min) : 1;
      q.max = Number.isFinite(Number(q.max)) && q.max !== null && q.max !== '' ? Number(q.max) : 5;
    }
    if (q.type === 'nps') { q.min = 0; q.max = 10; }
    if (q.type === 'number') {
      q.min = q.min === '' || q.min == null || !Number.isFinite(Number(q.min)) ? null : Number(q.min);
      q.max = q.max === '' || q.max == null || !Number.isFinite(Number(q.max)) ? null : Number(q.max);
    }
    if (['scale', 'nps', 'rating', 'number'].includes(q.type)) { q.minLabel = str(q.minLabel); q.maxLabel = str(q.maxLabel); }
    if (q.correct === null || q.correct === '') delete q.correct;
    if (q.correct !== undefined) q.points = Number.isFinite(Number(q.points)) && q.points !== null ? Number(q.points) : 1;
    q.explain = str(q.explain);
    const w = normalizeWhen(q.when);
    if (w) q.when = w; else delete q.when;
    return q;
  });
  return f;
}

// ---------------------------------------------------------------- validate
function qLabel(q, i) {
  const t = str(q.title).trim();
  return `پرسش ${faDigits(i + 1)}${t ? ` («${t.length > 28 ? t.slice(0, 28) + '…' : t}»)` : ''}`;
}

export function validateForm(form) {
  const errors = [];
  const warnings = [];
  const byQuestion = {};
  const errQ = (msg, qid) => { errors.push(msg); if (qid) (byQuestion[qid] = byQuestion[qid] || []).push(msg); };
  if (!form || typeof form !== 'object') return { ok: false, errors: ['فرم خالی یا نامعتبر است.'], warnings };
  if (form.format !== FORMAT) errors.push(`قالب فرم باید «${FORMAT}» باشد.`);
  if (!str(form.id).trim()) errors.push('شناسهٔ فرم (id) خالی است.');
  if (!str(form.title).trim()) errors.push('عنوان فرم خالی است.');
  if (form.slug != null && !/^[a-z0-9][a-z0-9_-]*$/i.test(str(form.slug))) errors.push('نامک (slug) فقط می‌تواند حروف لاتین، رقم، «-» و «_» داشته باشد.');
  if (!KINDS.includes(form.kind)) errors.push(`نوع فرم «${str(form.kind)}» شناخته‌شده نیست.`);
  if (!STATUSES.includes(form.status)) errors.push(`وضعیت «${str(form.status)}» شناخته‌شده نیست (draft / open / closed).`);
  const s = form.settings || {};
  if (s.numbering) {
    if (!Number.isInteger(Number(s.numbering.start)) || Number(s.numbering.start) < 0) errors.push('شمارهٔ شروع کد پیگیری باید عدد صحیح نامنفی باشد.');
    if (str(s.numbering.prefix).length > 12) errors.push('پیشوند کد پیگیری حداکثر ۱۲ نویسه باشد.');
  }
  if (s.accent && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(str(s.accent))) errors.push('رنگ اصلی باید کد رنگ مانند #2360b3 باشد.');
  if (s.round != null && (!Number.isInteger(Number(s.round)) || Number(s.round) < 1)) errors.push('شمارهٔ دور باید عدد صحیح ۱ یا بیشتر باشد.');
  if (form.kind === 'delphi' && Number(s.round) > 1 && !s.prevStats) warnings.push('دور دوم به بعدِ دلفی بدون آمار دور قبل (prevStats) است؛ بازخورد جمع نمایش داده نمی‌شود.');

  const qs = Array.isArray(form.questions) ? form.questions : null;
  if (!qs) { errors.push('فهرست پرسش‌ها (questions) باید آرایه باشد.'); return { ok: false, errors, warnings, byQuestion }; }
  if (!qs.filter((q) => q && q.type !== 'statement').length) errors.push('فرم هیچ پرسشی ندارد.');

  const index = new Map();
  qs.forEach((q, i) => {
    if (!q || typeof q !== 'object') return;
    const L = qLabel(q, i);
    const id = str(q.id);
    if (!id) errQ(`${L}: شناسه (id) ندارد.`, id);
    else if (index.has(id)) errQ(`${L}: شناسهٔ «${id}» تکراری است (پرسش ${faDigits(index.get(id) + 1)} هم همین شناسه را دارد).`, id);
    else if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(id)) errQ(`${L}: شناسهٔ «${id}» باید با حرف لاتین شروع شود و فقط حروف لاتین، رقم، «-» و «_» داشته باشد.`, id);
    if (id && !index.has(id)) index.set(id, i);
    if (!TYPES.includes(q.type)) { errQ(`${L}: نوع «${str(q.type)}» شناخته‌شده نیست.`, id); return; }
    if (!str(q.title).trim()) errQ(`${L}: متن پرسش خالی است.`, id);

    if (OPTION_TYPES.has(q.type)) {
      const opts = Array.isArray(q.options) ? q.options : [];
      if (opts.length < 2) errQ(`${L}: دست‌کم دو گزینه لازم است.`, id);
      const seen = new Set();
      opts.forEach((o, j) => {
        const v = str(o && o.value);
        if (!v) errQ(`${L}: گزینهٔ ${faDigits(j + 1)} مقدار (value) ندارد.`, id);
        else if (seen.has(v)) errQ(`${L}: مقدار گزینهٔ «${v}» تکراری است.`, id);
        else if (v.startsWith('other:') || v === 'other') errQ(`${L}: مقدار «other» برای گزینهٔ «سایر» رزرو شده است.`, id);
        seen.add(v);
        if (!str(o && o.label).trim()) errQ(`${L}: برچسب گزینهٔ ${faDigits(j + 1)} خالی است.`, id);
      });
      if (q.type === 'multi' && q.maxSelect != null && (!(Number(q.maxSelect) >= 1) || Number(q.maxSelect) > opts.length + (q.other ? 1 : 0))) errQ(`${L}: حداکثر انتخاب باید بین ۱ و تعداد گزینه‌ها باشد.`, id);
    }
    if (q.type === 'scale' || q.type === 'number') {
      if (q.min != null && q.max != null && Number(q.min) >= Number(q.max)) errQ(`${L}: کمینه باید از بیشینه کوچک‌تر باشد.`, id);
      if (q.type === 'scale' && (Number(q.max) - Number(q.min) > 10)) errQ(`${L}: طیف حداکثر ۱۱ درجه می‌تواند داشته باشد.`, id);
    }
    if (q.type === 'rating' && (Number(q.max) < 2 || Number(q.max) > 10)) errQ(`${L}: تعداد ستاره‌ها باید بین ۲ و ۱۰ باشد.`, id);

    if (q.correct !== undefined && q.correct !== null) {
      const vals = new Set((q.options || []).map((o) => str(o.value)));
      const c = q.correct;
      if (q.type === 'statement') errQ(`${L}: متن توضیحی نمی‌تواند پاسخ درست داشته باشد.`, id);
      else if (q.type === 'multi' || q.type === 'ranking') {
        if (!Array.isArray(c) || !c.length) errQ(`${L}: پاسخ درست باید فهرستی از مقدار گزینه‌ها باشد.`, id);
        else c.forEach((v) => { if (!vals.has(str(v))) errQ(`${L}: پاسخ درست «${str(v)}» در گزینه‌ها نیست.`, id); });
      } else if (q.type === 'choice' || q.type === 'dropdown') {
        (Array.isArray(c) ? c : [c]).forEach((v) => { if (!vals.has(str(v))) errQ(`${L}: پاسخ درست «${str(v)}» در گزینه‌ها نیست.`, id); });
      } else if (q.type === 'yesno') {
        if (c !== 'yes' && c !== 'no') errQ(`${L}: پاسخ درستِ بله/خیر باید "yes" یا "no" باشد.`, id);
      } else if (NUMERIC_TYPES.has(q.type)) {
        if (!Number.isFinite(Number(c))) errQ(`${L}: پاسخ درست باید عدد باشد.`, id);
      }
      if (q.points != null && !(Number(q.points) >= 0)) errQ(`${L}: امتیاز باید عدد نامنفی باشد.`, id);
    }

    if (q.when) {
      const key = Array.isArray(q.when.any) ? 'any' : Array.isArray(q.when.all) ? 'all' : null;
      if (!key) errQ(`${L}: شرط نمایش باید به شکل {"all":[…]} یا {"any":[…]} باشد.`, id);
      else q.when[key].forEach((c, k) => {
        const CL = `${L}، شرط ${faDigits(k + 1)}`;
        if (!c || typeof c !== 'object') { errQ(`${CL}: نامعتبر است.`, id); return; }
        const ref = str(c.q);
        if (ref === id) errQ(`${CL}: پرسش نمی‌تواند به خودش شرط داشته باشد.`, id);
        else if (!qs.some((x) => x && str(x.id) === ref)) errQ(`${CL}: به پرسش ناموجود «${ref}» اشاره دارد.`, id);
        else {
          const j = qs.findIndex((x) => x && str(x.id) === ref);
          if (j > i) errQ(`${CL}: به پرسشی اشاره دارد که بعد از این پرسش می‌آید.`, id);
          else if (qs[j].type === 'statement') errQ(`${CL}: متن توضیحی پاسخی ندارد که شرط به آن وابسته باشد.`, id);
        }
        if (!OPS.includes(c.op)) errQ(`${CL}: عملگر «${str(c.op)}» شناخته‌شده نیست.`, id);
        else if (!OP_META[c.op].noValue) {
          if (c.value === undefined || c.value === null || c.value === '') errQ(`${CL}: مقدار مقایسه خالی است.`, id);
          else if ((c.op === 'in' || c.op === 'nin') && !Array.isArray(c.value)) errQ(`${CL}: برای «${OP_META[c.op].label}» مقدار باید فهرست (آرایه) باشد.`, id);
          else if (['gt', 'gte', 'lt', 'lte'].includes(c.op) && !Number.isFinite(Number(c.value))) errQ(`${CL}: مقدار مقایسه باید عدد باشد.`, id);
        }
      });
    }
  });
  if (form.kind === 'quiz' && !qs.some((q) => q && q.correct !== undefined && q.correct !== null)) warnings.push('این آزمون هیچ پرسشی با پاسخ درست ندارد.');
  return { ok: errors.length === 0, errors, warnings, byQuestion };
}

// ---------------------------------------------------------------- conditions
function eqVal(a, v) {
  if (Array.isArray(a)) return a.map(str).includes(str(v));
  if (typeof a === 'number' || (typeof v === 'number' && Number.isFinite(Number(a)))) return Number(a) === Number(v);
  return str(a) === str(v);
}

export function evalCond(c, answers) {
  const a = answers ? answers[c.q] : undefined;
  const empty = isEmpty(a);
  const v = c.value;
  switch (c.op) {
    case 'answered': return !empty;
    case 'empty': return empty;
    case 'eq': return !empty && eqVal(a, v);
    case 'neq': return empty || !eqVal(a, v);
    case 'in': return !empty && (Array.isArray(v) ? v : [v]).some((x) => eqVal(a, x));
    case 'nin': return empty || !(Array.isArray(v) ? v : [v]).some((x) => eqVal(a, x));
    case 'gt': case 'gte': case 'lt': case 'lte': {
      if (empty || Array.isArray(a)) return false;
      const x = Number(toLatinDigits(a)); const y = Number(toLatinDigits(v));
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
      return c.op === 'gt' ? x > y : c.op === 'gte' ? x >= y : c.op === 'lt' ? x < y : x <= y;
    }
    case 'contains':
      if (empty) return false;
      if (Array.isArray(a)) return a.map(str).includes(str(v));
      return str(a).toLowerCase().includes(str(v).toLowerCase());
    default: return true;
  }
}

/** True when q has no `when` or its conditions hold for `answers`. */
export function isVisible(q, answers = {}) {
  const w = q && q.when;
  if (!w) return true;
  if (Array.isArray(w.all)) return w.all.every((c) => evalCond(c, answers));
  if (Array.isArray(w.any)) return w.any.length === 0 || w.any.some((c) => evalCond(c, answers));
  return true;
}

/** Visible questions in order; answers of hidden questions are ignored by later conditions. */
export function visibleQuestions(form, answers = {}) {
  const eff = {};
  const out = [];
  for (const q of form.questions || []) {
    if (!isVisible(q, eff)) continue;
    out.push(q);
    if (answers[q.id] !== undefined) eff[q.id] = answers[q.id];
  }
  return out;
}

/** Keep only non-empty answers of visible, answerable questions. */
export function cleanAnswers(form, answers = {}) {
  const out = {};
  for (const q of visibleQuestions(form, answers)) {
    if (q.type === 'statement') continue;
    const v = answers[q.id];
    if (isEmpty(v)) continue;
    out[q.id] = Array.isArray(v) ? v.slice() : v;
  }
  return out;
}

// ---------------------------------------------------------------- answer validation
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_RE = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/;

/** Returns a Persian error message or null. */
export function validateAnswer(q, v) {
  if (!q || q.type === 'statement') return null;
  if (isEmpty(v)) {
    if (!q.required) return null;
    if (OPTION_TYPES.has(q.type) || q.type === 'yesno') return q.type === 'multi' ? 'دست‌کم یک گزینه را انتخاب کنید.' : 'لطفاً یک گزینه را انتخاب کنید.';
    if (typeof v === 'string' && /^other:/.test(v)) return 'متن گزینهٔ «سایر» را بنویسید.';
    return 'پاسخ به این پرسش لازم است.';
  }
  const s = toLatinDigits(Array.isArray(v) ? '' : v).trim();
  switch (q.type) {
    case 'email': return EMAIL_RE.test(s) ? null : 'نشانی ایمیل درست به نظر نمی‌رسد؛ مانند name@example.com';
    case 'phone': return /^09\d{9}$/.test(normalizePhone(s)) ? null : 'شمارهٔ همراه باید ۱۱ رقم باشد و با ۰۹ شروع شود.';
    case 'date': {
      const m = s.match(DATE_RE);
      if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) return 'تاریخ را به شکل ۱۴۰۴/۰۱/۲۵ بنویسید.';
      return null;
    }
    case 'number': case 'scale': case 'rating': case 'nps': {
      const n = Number(s);
      if (!Number.isFinite(n)) return 'لطفاً یک عدد وارد کنید.';
      if (q.min != null && q.max != null && (n < q.min || n > q.max)) return `عدد باید بین ${fmtNum(q.min, 4)} و ${fmtNum(q.max, 4)} باشد.`;
      if (q.min != null && n < q.min) return `عدد نباید کمتر از ${fmtNum(q.min, 4)} باشد.`;
      if (q.max != null && n > q.max) return `عدد نباید بیشتر از ${fmtNum(q.max, 4)} باشد.`;
      return null;
    }
    case 'multi': {
      const arr = Array.isArray(v) ? v : [v];
      if (q.maxSelect && arr.length > q.maxSelect) return `حداکثر ${faDigits(q.maxSelect)} گزینه می‌توانید انتخاب کنید.`;
      if (arr.some((x) => /^other:\s*$/.test(str(x)))) return 'متن گزینهٔ «سایر» را بنویسید.';
      return null;
    }
    default: return null;
  }
}

// ---------------------------------------------------------------- quiz
const hasCorrect = (q) => q && q.correct !== undefined && q.correct !== null && q.type !== 'statement';
export function isQuizLike(form) { return form.kind === 'quiz' || (form.questions || []).some(hasCorrect); }

export function isCorrect(q, a) {
  if (!hasCorrect(q) || isEmpty(a)) return false;
  const c = q.correct;
  if (q.type === 'multi') {
    const want = (Array.isArray(c) ? c : [c]).map(str).sort();
    const got = (Array.isArray(a) ? a : [a]).map(str).sort();
    return want.length === got.length && want.every((x, i) => x === got[i]);
  }
  if (q.type === 'ranking') {
    const want = (Array.isArray(c) ? c : [c]).map(str);
    const got = (Array.isArray(a) ? a : []).map(str);
    return want.every((x, i) => got[i] === x);
  }
  if (NUMERIC_TYPES.has(q.type)) return Number(toLatinDigits(a)) === Number(c);
  const norm = (x) => toLatinDigits(x).trim().toLowerCase().replace(/\s+/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  return (Array.isArray(c) ? c : [c]).some((x) => norm(x) === norm(a));
}

/** Score a quiz. Hidden questions do not count. */
export function scoreQuiz(form, answers = {}) {
  let score = 0; let max = 0;
  const perQuestion = {};
  for (const q of visibleQuestions(form, answers)) {
    if (!hasCorrect(q)) continue;
    const points = Number.isFinite(Number(q.points)) ? Number(q.points) : 1;
    const ok = isCorrect(q, answers[q.id]);
    max += points;
    if (ok) score += points;
    perQuestion[q.id] = { correct: ok, points, earned: ok ? points : 0, answer: answers[q.id] ?? null, expected: q.correct, explain: q.explain || '' };
  }
  return { score, max, perQuestion };
}

// ---------------------------------------------------------------- statistics
export function quantile(sorted, p) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos); const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const round = (x, d = 3) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);
export const responseRound = (r) => Number(r?.meta?.round) || 1;

/**
 * Aggregate responses. Output (also the Delphi `settings.prevStats` format):
 * {format, formId, round, count, questions:{qid:{type, answered, distribution, mean?, median?, q1?, q3?, min?, max?, sd?, nps?, texts?, others?, avgRank?, correctRate?}}}
 */
export function summarize(form, responses = [], { round: rnd } = {}) {
  const rs = (responses || []).filter((r) => r && (rnd == null || responseRound(r) === Number(rnd)));
  const out = { format: STATS_FORMAT, formId: form.id, round: rnd == null ? null : Number(rnd), count: rs.length, questions: {} };
  const scores = rs.map((r) => r.meta && r.meta.score).filter(isNum);
  if (scores.length) {
    const maxes = rs.map((r) => r.meta && r.meta.max).filter(isNum);
    out.score = { mean: round(mean(scores)), max: maxes.length ? Math.max(...maxes) : null, ratio: maxes.length ? round(mean(rs.filter((r) => isNum(r.meta?.score) && r.meta.max > 0).map((r) => r.meta.score / r.meta.max)) ?? 0) : null };
  }
  const durs = rs.map((r) => r.meta && r.meta.durationSec).filter((x) => isNum(x) && x > 0);
  if (durs.length) out.durationSec = { median: round(quantile(durs.slice().sort((a, b) => a - b), 0.5), 1), mean: round(mean(durs), 1) };

  for (const q of form.questions || []) {
    if (q.type === 'statement') continue;
    const vals = rs.map((r) => r.answers && r.answers[q.id]).filter((v) => !isEmpty(v));
    const s = { type: q.type, answered: vals.length, distribution: {} };
    if (OPTION_TYPES.has(q.type) || q.type === 'yesno') {
      const opts = q.type === 'yesno' ? [{ value: 'yes' }, { value: 'no' }] : (q.options || []);
      for (const o of opts) s.distribution[o.value] = 0;
      if (q.type === 'ranking') {
        const n = opts.length;
        const posSum = {}; const posCnt = {};
        for (const v of vals) {
          (Array.isArray(v) ? v : []).forEach((x, i) => {
            x = str(x);
            s.distribution[x] = (s.distribution[x] || 0) + (n - i);
            posSum[x] = (posSum[x] || 0) + i + 1; posCnt[x] = (posCnt[x] || 0) + 1;
          });
        }
        s.avgRank = {};
        for (const k of Object.keys(posSum)) s.avgRank[k] = round(posSum[k] / posCnt[k], 2);
      } else {
        for (const v of vals) {
          for (let x of Array.isArray(v) ? v : [v]) {
            x = str(x);
            if (x.startsWith('other:')) {
              s.distribution.other = (s.distribution.other || 0) + 1;
              (s.others = s.others || []).push(x.slice(6).trim());
            } else s.distribution[x] = (s.distribution[x] || 0) + 1;
          }
        }
      }
    } else if (NUMERIC_TYPES.has(q.type)) {
      const nums = vals.map((v) => Number(toLatinDigits(v))).filter(Number.isFinite).sort((a, b) => a - b);
      if (q.type !== 'number' && Number.isFinite(q.min) && Number.isFinite(q.max) && q.max - q.min <= 20) {
        for (let k = q.min; k <= q.max; k++) s.distribution[String(k)] = 0;
      }
      for (const x of nums) s.distribution[String(x)] = (s.distribution[String(x)] || 0) + 1;
      if (nums.length) {
        const m = mean(nums);
        Object.assign(s, {
          mean: round(m), median: round(quantile(nums, 0.5)), q1: round(quantile(nums, 0.25)), q3: round(quantile(nums, 0.75)),
          min: nums[0], max: nums[nums.length - 1],
          sd: round(Math.sqrt(nums.reduce((a, x) => a + (x - m) ** 2, 0) / nums.length)),
        });
      } else Object.assign(s, { mean: null, median: null, q1: null, q3: null });
      if (q.type === 'nps') {
        const p = nums.filter((x) => x >= 9).length; const d = nums.filter((x) => x <= 6).length;
        s.nps = { score: nums.length ? Math.round(((p - d) / nums.length) * 100) : null, promoters: p, passives: nums.length - p - d, detractors: d };
      }
    } else {
      s.texts = vals.map((v) => str(v).trim()).filter(Boolean);
    }
    if (hasCorrect(q)) {
      const ok = vals.filter((v) => isCorrect(q, v)).length;
      s.correctRate = vals.length ? round(ok / vals.length) : null;
    }
    out.questions[q.id] = s;
  }
  return out;
}

// ---------------------------------------------------------------- labels & CSV
export function optionLabel(q, v) {
  const s = str(v);
  if (q.type === 'yesno') return s === 'yes' ? 'بله' : s === 'no' ? 'خیر' : s;
  if (s.startsWith('other:')) return 'سایر: ' + s.slice(6).trim();
  if (s === 'other') return 'سایر';
  const o = (q.options || []).find((x) => str(x.value) === s);
  return o ? o.label : s;
}

/** Human-readable answer text (Persian labels; Latin digits preserved as typed). */
export function answerText(q, v, sep = '، ') {
  if (isEmpty(v)) return '';
  if (Array.isArray(v)) return v.map((x, i) => (q.type === 'ranking' ? `${i + 1}. ` : '') + optionLabel(q, x)).join(sep);
  if (OPTION_TYPES.has(q.type) || q.type === 'yesno') return optionLabel(q, v);
  return str(v);
}

function pad2(n) { return String(n).padStart(2, '0'); }
export function isoLocal(d) {
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return '';
  return `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())} ${pad2(t.getHours())}:${pad2(t.getMinutes())}`;
}

function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=@]/.test(s) || /^[+-][^\d]/.test(s)) s = "'" + s; // spreadsheet formula injection guard
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/** CSV with Persian headers; `bom` (default true) prefixes U+FEFF so Excel reads UTF-8. */
export function toCSV(form, responses = [], { bom = true } = {}) {
  const qs = (form.questions || []).filter((q) => q.type !== 'statement');
  const quiz = isQuizLike(form);
  const head = ['ردیف', 'زمان ثبت', 'کد پیگیری', 'دور', ...(quiz ? ['امتیاز', 'از'] : []), 'مدت (ثانیه)', ...qs.map((q) => q.title || q.id)];
  const rows = [head];
  const sorted = (responses || []).slice().sort((a, b) => str(a.created).localeCompare(str(b.created)));
  sorted.forEach((r, i) => {
    const m = r.meta || {};
    rows.push([i + 1, isoLocal(r.created), m.code || '', responseRound(r), ...(quiz ? [m.score ?? '', m.max ?? ''] : []), m.durationSec ?? '',
      ...qs.map((q) => answerText(q, r.answers && r.answers[q.id], ' | '))]);
  });
  return (bom ? '﻿' : '') + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Rounds present in responses plus the form's current round, ascending. */
export function roundsOf(form, responses = []) {
  const set = new Set((responses || []).map(responseRound));
  set.add(Number(form.settings?.round) || 1);
  return [...set].sort((a, b) => a - b);
}
