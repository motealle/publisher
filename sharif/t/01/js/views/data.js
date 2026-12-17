// Data & Claude exchange: export, import change sets, backups and the AI contract.
import { h, icon, fa, toast, download, copyText, confirmBox, textarea, chip } from '../ui.js';
import { api, IS_LAB, API_URL } from '../api.js';
import { COLLECTIONS } from '../store.js';
import { seed } from '../seed.js';

const EXAMPLE = {
  format: 'sharif-ops/v1',
  note: 'گزارش مدیر برنامه: استاد دوم سرفصل را فرستاد و پوستر آماده شد',
  ops: [
    { op: 'patch', collection: 'speakers', id: 'sp_…', data: { step: 'outline', outline: '…' } },
    { op: 'patch', collection: 'tasks', id: 'ta_…', data: { status: 'done' } },
    { op: 'put', collection: 'decisions', data: { pid: 'pr_…', question: 'کدام پوستر؟', options: [{ key: 'a', label: 'آبی' }, { key: 'b', label: 'نارنجی' }], status: 'open' } },
  ],
};

export default function data({ store }) {
  const counts = COLLECTIONS.map((c) => [c, store.list(c).length]).filter(([, n]) => n);
  const area = textarea({ rows: 10, dir: 'ltr', placeholder: 'JSON تغییرات (sharif-ops/v1) یا خروجی کامل (sharif-office/v1) را این‌جا بچسبانید' });
  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => { const f = e.target.files[0]; if (f) area.value = await f.text(); } });
  const apply = async (replace) => {
    let obj;
    try { obj = JSON.parse(area.value); } catch { toast('JSON معتبر نیست', 'error'); return; }
    if (replace && !(await confirmBox('همه‌ی داده‌ی فعلی این مرورگر با فایل جایگزین شود؟', { ok: 'جایگزین کن', danger: true }))) return;
    try { const s = store.applyChanges(obj, { replace }); toast(`اعمال شد: ${fa(s.put)} افزودن، ${fa(s.patch)} ویرایش، ${fa(s.remove)} حذف${s.skipped ? '، ' + fa(s.skipped) + ' نامعتبر' : ''}`, 'ok', 5000); area.value = ''; }
    catch (e) { toast(e.message, 'error'); }
  };
  const prompt = `این خروجی سامانه‌ی برگزاری دوره‌های دفتر آینده‌پژوهی شریف است (قالب sharif-office/v1). گزارش من را بخوان و فقط یک JSON با قالب sharif-ops/v1 برگردان که تغییرات لازم را با شناسه‌های موجود اعمال کند. مجموعه‌ها: ${COLLECTIONS.join(', ')}. وضعیت کارها: todo/doing/review/done. مراحل استاد: candidate, approached, agreed, outline, reviewed, content, rehearsed, ready.\n\nگزارش من:\n…`;

  const el = h('div',
    h('div.page-head', h('div', h('h2', 'داده و تبادل با Claude'), h('p', 'سامانه داده می‌دهد و می‌گیرد: خروجی بگیرید، به Claude بدهید، گزارش کار را بگویید و JSON تغییرات را این‌جا اعمال کنید.'))),
    h('div.layout.two',
      h('div.stack',
        h('div.card', h('div.card-head', icon('sparkle'), h('h3', 'گردش کار با Claude')),
          h('ol', { style: { margin: 0, paddingInlineStart: '20px', display: 'grid', gap: '6px' } },
            h('li', 'از «خروجی کامل» فایل JSON بگیرید.'),
            h('li', 'فایل را همراه متن آماده (پایین) به Claude بدهید و بگویید چه پیش رفته؛ مثلاً «استاد کریمی سرفصل را فرستاد».'),
            h('li', 'Claude یک JSON کوچک sharif-ops/v1 می‌دهد؛ آن را در کادر زیر بچسبانید و «اعمال تغییرات» را بزنید.'),
            h('li', 'همه‌ی تغییرات در «سابقه» با یادداشت ثبت می‌شود.')),
          h('div.row', { style: { marginTop: '12px' } },
            h('button.btn.btn-primary', { onclick: () => download(`sharif-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(store.exportJSON(), null, 2)) }, icon('download', 18), 'خروجی کامل'),
            h('button.btn', { onclick: () => copyText(prompt) }, icon('copy', 18), 'کپی متن آماده برای Claude'))),
        h('div.card', h('div.card-head', icon('upload'), h('h3', 'اعمال تغییرات')),
          area, fileIn,
          h('div.row', { style: { marginTop: '10px' } },
            h('button.btn.btn-primary', { onclick: () => apply(false) }, icon('check', 18), 'اعمال تغییرات'),
            h('button.btn', { onclick: () => fileIn.click() }, icon('upload', 18), 'از فایل'),
            store.mode === 'local' ? h('button.btn.btn-ghost', { onclick: () => apply(true) }, 'جایگزینی کامل') : null,
            h('button.btn.btn-ghost', { onclick: () => { area.value = JSON.stringify(EXAMPLE, null, 2); } }, 'نمونه')))),
      h('div.stack',
        h('div.card', h('div.card-head', icon('data'), h('h3', 'پایگاه داده')),
          h('p.small', store.mode === 'online' ? 'داده‌ها در SQLite روی سرور ذخیره می‌شوند و بین همه‌ی اعضای تیم مشترک است.' : IS_LAB ? 'این نسخه‌ی آزمایشی است؛ داده فقط در همین مرورگر و جدا از نسخه‌های دیگر نگه داشته می‌شود.' : 'هنوز وارد فضای تیم نشده‌اید؛ داده در همین مرورگر است. با ورود، داده‌ی سرور (SQLite) بارگیری می‌شود.'),
          h('div.row', { style: { gap: '6px', margin: '10px 0' } }, counts.map(([c, n]) => chip(c + ' ' + fa(n)))),
          store.mode === 'online' && store.user?.role === 'admin' ? h('button.btn', { onclick: backup }, icon('download', 18), 'پشتیبان SQLite از سرور') : null,
          store.mode === 'local' ? h('button.btn.btn-ghost', { onclick: async () => { if (await confirmBox('داده‌ی این مرورگر پاک و نمونه‌ها دوباره ساخته شود؟', { ok: 'بازنشانی', danger: true })) { store.resetLocal(seed); toast('بازنشانی شد', 'ok'); } } }, 'بازنشانی به داده‌ی نمونه') : null,
          store.mode === 'online' && store.user?.role === 'admin' ? h('button.btn.btn-ghost', { onclick: async () => {
            if (!(await confirmBox('داده‌ی همین مرورگر (حالت محلی) به سرور منتقل شود؟ موارد هم‌شناسه بازنویسی می‌شوند.', { ok: 'انتقال' }))) return;
            try { const raw = JSON.parse(localStorage.getItem('sharif-main-local') || 'null'); if (!raw) { toast('داده‌ی محلی پیدا نشد'); return; } const s = store.applyChanges({ format: 'sharif-office/v1', records: raw.records }); toast('منتقل شد: ' + fa(s.put), 'ok'); } catch (e) { toast(e.message, 'error'); }
          } }, 'انتقال داده‌ی محلی به سرور') : null),
        h('div.card', h('div.card-head', icon('book'), h('h3', 'قرارداد داده')),
          h('p.small', 'هر رکورد: شناسه (id)، برنامه (pid) و فیلدهای خودش. فرم‌ها قالب sharif-form/v1 دارند.'),
          h('p.small.muted', 'مستندات کامل: docs/data-contract.md و docs/form-schema.md در مخزن.'),
          h('code.ltr', { style: { display: 'block', fontSize: '12px', marginTop: '8px' } }, API_URL)))));
  return { el, title: 'داده و تبادل با Claude' };
}

async function backup() {
  try {
    const r = await api('backup');
    const bin = Uint8Array.from(atob(r.sqlite), (c) => c.charCodeAt(0));
    download(`sharif-${new Date().toISOString().slice(0, 10)}.sqlite`, new Blob([bin], { type: 'application/x-sqlite3' }));
  } catch (e) { toast(e.message, 'error'); }
}
