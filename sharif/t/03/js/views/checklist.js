// Printable A4 checklist: every stage in its colour, every task with owner, due date and the form
// (and who fills it). Uses the browser's print dialog, which can also save as PDF.
import { h, icon, fa, jdate, isoDay, empty, money } from '../ui.js';
import { STAGES, roleOf, RESPONDENTS, DEAL_STEPS, dealIndex, formatOf } from '../catalog.js';
import { focusProgram, pathTasks, taskActive, programForm, formRespondent, stageProgress } from '../model.js';
import { asset as assetUrl } from '../api.js';

export default function checklist({ store }) {
  const p = focusProgram(store);
  if (!p) return { el: h('div.card', empty('برنامه‌ای انتخاب نشده')), title: 'چک‌لیست چاپی' };
  const all = pathTasks(store, p.id);
  const num = new Map(all.map((t, i) => [t.id, i + 1]));
  const prog = Object.fromEntries(stageProgress(store, p.id).map((s) => [s.key, s]));
  const today = isoDay(new Date());
  const d = p.deal || {};
  const s = store.settings();
  const forms = store.list('forms', { pid: p.id });

  const sheet = h('article.a4',
    h('header.a4-head',
      h('img', { src: assetUrl('sharif-logo.svg'), alt: '', width: 46, height: 46 }),
      h('div', h('small', s.appTitle || 'سامانه‌ی مدیریت فرایند برگزاری کارگاه'), h('h1', p.title),
        h('p', [formatOf(p.format).title, p.org, 'اجرا: ' + jdate(p.date), d.sessions].filter(Boolean).join(' · '))),
      h('div.a4-date', h('small', 'تاریخ چاپ'), h('b', jdate(today)))),
    h('div.a4-deal',
      h('span', h('small', 'قرارداد'), h('b', DEAL_STEPS[dealIndex(d.step)]?.title || 'شروع نشده')),
      h('span', h('small', 'مبلغ'), h('b', money(d.amount))),
      h('span', h('small', 'سرپل'), h('b', d.contact?.name || '—')),
      h('span', h('small', 'تصویربرداری'), h('b', { yes: 'تأیید شده', no: 'ندارد', pending: 'منتظر تأیید' }[p.filming || 'pending']))),
    STAGES.map((st) => {
      const tasks = all.filter((t) => t.stage === st.key);
      return h('section.a4-stage', { style: { '--c': st.color } },
        h('h2', h('span.spp-n.sm', fa(st.n)), st.title, h('small', fa(prog[st.key]?.done || 0) + '/' + fa(prog[st.key]?.ess || 0))),
        h('table',
          h('tbody', tasks.map((t) => {
            const f = t.form ? programForm(store, p.id, t.form) : null;
            const active = taskActive(t, p);
            const late = active && t.status !== 'done' && t.due < today;
            return h('tr' + (t.status === 'done' ? '.done' : '') + (!active ? '.skip' : ''),
              h('td.c', t.status === 'done' ? '☑' : '☐'),
              h('td.n', fa(num.get(t.id))),
              h('td', t.title + (t.ess ? '' : ' (اختیاری)') + (!active ? ' — فقط با تأیید تصویربرداری' : ''),
                f || t.form ? h('div.a4-form', 'فرم: ' + (f?.title || t.form) + ' — پرکننده: ' + (RESPONDENTS[f ? formRespondent(f) : 'team']?.title || '')) : null),
              h('td.w', t.owner || roleOf(t.role).title),
              h('td.d' + (late ? '.late' : ''), jdate(t.due) + (late ? ' ⚠' : '')));
          }))));
    }),
    forms.length ? h('section.a4-forms',
      h('h2', 'فرم‌ها و پرکننده‌ها'),
      h('table', h('tbody', forms.map((f) => h('tr', h('td', f.title), h('td.w', RESPONDENTS[formRespondent(f)]?.title || '—'), h('td.d', f.status === 'open' ? 'باز' : f.status === 'draft' ? 'پیش‌نویس' : 'بسته')))))) : null,
    h('footer.a4-foot', 'رنگ هر بخش = یک مرحله؛ قرمز فقط روز اجرا. ☑ انجام شد · ⚠ عقب‌افتاده'));

  const el = h('div.print-page',
    h('div.row.no-print', h('button.btn.btn-primary', { onclick: () => window.print() }, icon('printer', 18), 'چاپ یا ذخیره‌ی PDF'),
      h('small.muted', 'اندازه‌ی A4، رنگی. در پنجره‌ی چاپ «Background graphics» را روشن نگه دارید.')),
    sheet);
  return { el, title: 'چک‌لیست چاپی A4' };
}
