// Forms hub: templates, builder, sharing, live results. Engine lives in js/forms/engine.js.
import { h, icon, fa, jshort, chip, empty, modal, toast, copyText, select, confirmBox } from '../ui.js';
import { pageUrl, IS_LAB } from '../api.js';
import { normalizeForm, renderBuilder, renderResults, FORM_TEMPLATES } from '../forms/engine.js';
import { slugify } from '../model.js';

const KIND = { survey: 'پرسشنامه', quiz: 'آزمون', poll: 'رأی‌گیری', delphi: 'دلفی', registration: 'ثبت‌نام', intake: 'جذب پروژه', feedback: 'نظرسنجی', decision: 'تصمیم' };
const STATUS = [['draft', 'پیش‌نویس', ''], ['open', 'باز', 'ok'], ['closed', 'بسته', 'danger']];

export function formLink(store, f, extra = {}) {
  return pageUrl('form.html', IS_LAB || store.mode !== 'online' ? { local: f.id, ...extra } : { f: f.slug, ...extra });
}

export default function forms(ctx) {
  const { store, parts, query } = ctx;
  if (parts[1]) return parts[2] === 'results' ? results(ctx) : builder(ctx);
  if (query.get('new')) setTimeout(() => newForm(store, query.get('pid'), query.get('tpl')), 50);
  const all = store.list('forms').sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  const card = (f, i) => {
    const n = store.list('responses', { formId: f.id }).length;
    const p = f.pid ? store.get('programs', f.pid) : null;
    const st = STATUS.find((s) => s[0] === (f.status || 'draft'));
    return h('a.pcard', { href: '#/forms/' + f.id, style: { '--hue': 262, animationDelay: i * 40 + 'ms' } },
      h('div.pcard-top', h('div.pcard-title', h('h3', f.title || 'بی‌عنوان'), h('p', [KIND[f.kind] || f.kind, p?.title].filter(Boolean).join(' · '))),
        h('div.countdown', h('b', fa(n)), h('small', 'پاسخ'))),
      h('div.pcard-meta', chip(st[1], st[2]), chip(fa((f.questions || []).length) + ' پرسش'), f.updated ? chip(jshort(f.updated)) : null));
  };
  const el = h('div',
    h('div.page-head', h('div', h('h2', 'فرم‌ها و نظرسنجی'), h('p', 'فرم‌ساز درونی: ثبت‌نام، نیازسنجی، آزمون، رأی‌گیری زنده، دلفی و نظرسنجی — با منطق شرطی و نمایش نموداری نتایج.')),
      h('div.actions', h('a.btn', { href: pageUrl('form.html'), target: '_blank', rel: 'noopener' }, icon('external', 18), 'فرم‌ساز مستقل'), h('button.btn.btn-primary', { onclick: () => newForm(store) }, icon('plus', 18), 'فرم تازه'))),
    all.length ? h('div.cards', all.map(card)) : h('div.card', empty('هنوز فرمی ندارید', 'از یکی از قالب‌های آماده شروع کنید.', h('button.btn.btn-primary', { onclick: () => newForm(store) }, 'انتخاب قالب'))));
  return { el, title: 'فرم‌ها و نظرسنجی' };
}

export function newForm(store, pid, tplKey) {
  const programs = store.list('programs');
  const prog = select([['', 'عمومی (بدون برنامه)'], ...programs.map((p) => [p.id, p.title])], pid || '');
  const create = (tpl) => {
    const base = tpl ? JSON.parse(JSON.stringify(tpl.form)) : { title: 'فرم تازه', kind: 'survey', questions: [] };
    const f = normalizeForm({ ...base, id: undefined, pid: prog.value || null, status: 'draft' });
    delete f.id;
    f.slug = (slugify(f.title).replace(/[^a-z0-9-]/g, '') || 'form') + '-' + Math.random().toString(36).slice(2, 7);
    if (f.kind === 'intake') {
      const s = store.settings();
      f.settings = { ...f.settings, numbering: { prefix: s.intakePrefix || 'SFI-', start: Number(s.intakeStart) || 1001 } };
    }
    const rec = store.put('forms', f, { log: 'فرم تازه: ' + f.title });
    location.hash = '#/forms/' + rec.id;
  };
  if (tplKey) { const t = FORM_TEMPLATES.find((x) => x.key === tplKey); if (t) return create(t); }
  const m = modal({ title: 'فرم تازه از قالب', wide: true, body: h('div.stack',
    h('div.field', h('label', 'برای کدام برنامه؟'), prog),
    h('div.fmt-grid',
      h('button.fmt', { type: 'button', onclick: () => { m.close(); create(null); } }, h('span.e', '✏️'), h('b', 'فرم خالی'), h('small', 'از صفر بسازید')),
      FORM_TEMPLATES.map((t) => h('button.fmt', { type: 'button', onclick: () => { m.close(); create(t); } }, h('span.e', t.icon), h('b', t.title), h('small', t.description))))) });
}

function topbar(store, f, active) {
  const st = select(STATUS.map(([k, t]) => [k, t]), f.status || 'draft', { class: 'inp', style: 'width:auto' });
  st.onchange = () => { store.patch('forms', f.id, { status: st.value }, { log: `فرم «${f.title}»: ${STATUS.find((s) => s[0] === st.value)[1]}` }); toast(st.value === 'open' ? 'فرم باز شد و پاسخ می‌پذیرد' : 'وضعیت فرم تغییر کرد', 'ok'); };
  const link = formLink(store, f);
  const n = store.list('responses', { formId: f.id }).length;
  return h('div.stack', { style: { gap: '10px', marginBottom: '14px' } },
    h('div.row.between',
      h('div.row', h('a.btn.btn-ghost.btn-sm', { href: f.pid ? `#/p/${f.pid}/forms` : '#/forms' }, icon('chevron', 16, 'flip'), 'بازگشت'), h('h2', { style: { fontSize: 'var(--fs-l)' } }, f.title || 'بی‌عنوان'), chip(KIND[f.kind] || f.kind, 'violet')),
      h('div.row', st,
        h('button.btn', { onclick: () => copyText(link) }, icon('link', 18), 'کپی پیوند'),
        h('a.btn', { href: link, target: '_blank', rel: 'noopener' }, icon('external', 18), 'باز کردن'),
        h('button.btn.btn-ghost', { 'aria-label': 'حذف فرم', onclick: async () => {
          if (!(await confirmBox('فرم و ' + fa(n) + ' پاسخ آن حذف شود؟', { ok: 'حذف', danger: true }))) return;
          for (const r of store.list('responses', { formId: f.id })) store.remove('responses', r.id);
          store.remove('forms', f.id, { log: 'حذف فرم: ' + f.title }); location.hash = '#/forms';
        } }, icon('trash', 18)))),
    h('nav.tabs', { style: { position: 'static', margin: 0 } },
      h('a' + (active === 'build' ? '.active' : ''), { href: '#/forms/' + f.id }, icon('edit', 16), 'ساخت'),
      h('a' + (active === 'results' ? '.active' : ''), { href: '#/forms/' + f.id + '/results' }, icon('layers', 16), 'نتایج (' + fa(n) + ')')),
    f.status !== 'open' ? h('p.hint', 'فرم در حالت «' + STATUS.find((s) => s[0] === (f.status || 'draft'))[1] + '» است؛ برای دریافت پاسخ آن را «باز» کنید.') : null);
}

function builder({ store, parts }) {
  const f = store.get('forms', parts[1]);
  if (!f) return { el: h('div.card', empty('فرم پیدا نشد')), title: 'فرم' };
  const host = h('div');
  let timer;
  renderBuilder(host, normalizeForm(JSON.parse(JSON.stringify(f))), {
    onChange: (form) => {
      clearTimeout(timer);
      timer = setTimeout(() => { const { id, rev, updated, created, ...rest } = form; store.patch('forms', f.id, rest); }, 500);
    },
  });
  // self-managed: don't re-render the builder on our own saves
  const el = h('div', { 'data-live': 'self' }, topbar(store, f, 'build'), host);
  return { el, title: f.title, cleanup: () => clearTimeout(timer) };
}

function results({ store, parts, query }) {
  const f = store.get('forms', parts[1]);
  if (!f) return { el: h('div.card', empty('فرم پیدا نشد')), title: 'نتایج' };
  const host = h('div');
  const get = () => store.list('responses', { formId: f.id });
  const live = query.get('live') === '1';
  renderResults(host, normalizeForm(f), get(), {
    live, projector: live,
    onRefresh: async () => (store.mode === 'online' ? (await store.pull(), get()) : (store.loadLocal(), get())),
    onNextRound: (prevStats) => {
      const round = (f.settings?.round || 1) + 1;
      store.patch('forms', f.id, { settings: { ...(f.settings || {}), round, prevStats } }, { log: `دلفی «${f.title}»: آغاز دور ${round}` });
      toast('دور ' + fa(round) + ' آغاز شد؛ پاسخ‌دهندگان نظر جمع دور قبل را می‌بینند.', 'ok', 4500);
    },
  });
  const el = h('div', { 'data-live': 'self' }, topbar(store, f, 'results'),
    h('div.row', { style: { marginBottom: '12px' } },
      h('a.btn.btn-sm', { href: '#/forms/' + f.id + '/results' + (live ? '' : '?live=1') }, icon('projector', 16), live ? 'خروج از نمایش زنده' : 'نمایش زنده روی پرده'),
      h('a.btn.btn-sm.btn-ghost', { href: formLink(store, f, { view: 'results', live: '1' }), target: '_blank', rel: 'noopener' }, icon('external', 16), 'صفحه‌ی نتایج تمام‌صفحه')),
    host);
  return { el, title: 'نتایج: ' + f.title };
}
