// Project intake inbox: requests from the public intake form (site, foresight, training).
import { h, icon, fa, jshort, chip, empty, modal, field, input, textarea, select, toast, copyText } from '../ui.js';
import { pageUrl, IS_LAB } from '../api.js';

export const INQ_STATUS = [['new', 'تازه', 'accent'], ['contacted', 'تماس گرفته شد', 'brand'], ['proposal', 'پیشنهاد ارسال شد', 'violet'], ['won', 'قرارداد', 'ok'], ['lost', 'منتفی', '']];

export default function inbox({ store }) {
  const s = store.settings();
  const services = s.services || [];
  const all = store.list('inquiries').sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  const intake = store.list('forms', (f) => f.kind === 'intake')[0];
  const intakeUrl = intake ? pageUrl('form.html', IS_LAB || store.mode !== 'online' ? { local: intake.id } : { f: intake.slug }) : null;
  const svcTitle = (k) => services.find((x) => x.key === k)?.title || k || '—';
  const el = h('div',
    h('div.page-head', h('div', h('h2', 'درخواست‌های همکاری'), h('p', 'ورودی فرم جذب پروژه: طراحی سایت، پروژه‌ی آینده‌پژوهی، دوره‌های توانمندسازی. هر درخواست شماره‌ی پیگیری دارد.')),
      h('div.actions', h('button.btn', { onclick: () => inqDialog(store, { status: 'new' }) }, icon('plus', 18), 'ثبت دستی'))),
    h('div.card', { style: { marginBottom: '16px' } }, h('div.card-head', icon('link'), h('h3', 'فرم عمومی جذب پروژه')),
      intake ? h('div.stack', h('div.linkbox', h('code', intakeUrl), h('button.icon-btn.sm', { 'aria-label': 'کپی', onclick: () => copyText(intakeUrl) }, icon('copy', 16)), h('a.icon-btn.sm', { href: intakeUrl, target: '_blank', rel: 'noopener', 'aria-label': 'باز کردن' }, icon('external', 16))),
        h('p.hint', 'پاسخ‌های این فرم این‌جا جمع می‌شوند. شماره‌ی پیگیری با پیشوند ' + (s.intakePrefix || 'SFI-') + ' ساخته می‌شود. متن و پرسش‌ها را در «فرم‌ها» ویرایش کنید.'), h('a.btn.btn-sm', { href: '#/forms/' + intake.id, style: { justifySelf: 'start' } }, 'ویرایش فرم'))
        : h('div.row', h('p.muted', 'فرم جذب پروژه هنوز ساخته نشده است.'), h('a.btn.btn-primary.btn-sm', { href: '#/forms?new=1&tpl=project-intake' }, 'ساخت از قالب'))),
    all.length ? h('div.kanban', { 'data-scroll-key': 'inq' }, INQ_STATUS.map(([k, t, c]) => {
      const list = all.filter((x) => (x.status || 'new') === k);
      return h('div.kcol', h('div.kcol-head', h('span.chip' + (c ? '.chip-' + c : ''), t), h('span.count', fa(list.length))),
        list.map((x) => h('div.kcard', { onclick: () => inqDialog(store, x) },
          h('span.code', x.code || ''), h('b', x.name + (x.org ? ' — ' + x.org : '')), h('small.muted', svcTitle(x.service)),
          x.message ? h('small', x.message.slice(0, 120)) : null, h('small.muted', jshort(x.created)))));
    })) : h('div.card', empty('هنوز درخواستی نرسیده', 'پیوند فرم عمومی را در سایت و کانال‌ها قرار دهید.')));
  return { el, title: 'درخواست‌های همکاری' };
}

function inqDialog(store, x) {
  const r = { ...x };
  const s = store.settings();
  const els = { name: input({ value: r.name || '' }), org: input({ value: r.org || '' }), phone: input({ value: r.phone || '', dir: 'ltr' }), email: input({ value: r.email || '', dir: 'ltr' }), message: textarea({ rows: 3, value: r.message || '' }), notes: textarea({ rows: 3, value: r.notes || '', placeholder: 'نتیجه‌ی تماس، گام بعد' }) };
  const service = select((s.services || []).map((v) => [v.key, v.title]), r.service);
  const status = select(INQ_STATUS.map(([k, t]) => [k, t]), r.status || 'new');
  modal({ title: (r.code ? r.code + ' — ' : '') + (r.name || 'درخواست تازه'), body: h('div.stack', h('div.grid-2', field('نام', els.name), field('سازمان', els.org), field('تلفن', els.phone), field('ایمیل', els.email), field('خدمت', service), field('وضعیت', status)), field('شرح', els.message), field('یادداشت پیگیری', els.notes)),
    actions: [{ label: 'انصراف' }, { label: 'ذخیره', kind: 'primary', onClick: () => {
      const data = Object.fromEntries(Object.entries(els).map(([k, e]) => [k, e.value.trim()]));
      if (!data.name) { toast('نام لازم است', 'error'); return false; }
      if (!r.code) { const n = store.list('inquiries').length; r.code = (s.intakePrefix || 'SFI-') + ((Number(s.intakeStart) || 1001) + n); }
      store.put('inquiries', { ...r, ...data, service: service.value, status: status.value }, { log: 'درخواست همکاری ' + r.code + ': ' + INQ_STATUS.find((i) => i[0] === status.value)[1] });
      if (status.value === 'won' && !store.list('contacts', (c) => c.name === data.name).length) store.put('contacts', { name: data.name, org: data.org, phone: data.phone, email: data.email, stage: 'client', tags: ['مشتری'], source: r.code });
    } }] });
}
