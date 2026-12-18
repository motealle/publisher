// Proposal & contract track: the essentials (title, amount, time, contact) always in sight,
// steps from finding a contact point to pre-payment, and the next message ready to copy.
import { h, icon, fa, jdate, isoDay, toast, copyText, money, privacy, toEn, empty } from '../ui.js';
import { DEAL_STEPS, dealIndex, stageOf, RESPONDENTS } from '../catalog.js';
import { focusProgram, fillMessage } from '../model.js';
import { contractsLedger } from './contracts.js';

const NEXT_MSG = { '': 'contact-intro', contact: 'meeting-request', meeting: 'proposal', syllabus: 'proposal', price: 'proposal', proposal: 'proposal-nudge', request: 'contract-nudge', draft: 'contract-nudge', signed: null, prepay: null };

export default function deal({ store }) {
  const p = focusProgram(store);
  if (!p) return { el: h('div.card', empty('برنامه‌ای انتخاب نشده')), title: 'پیشنهاد و قرارداد' };
  const d = { contact: {}, steps: {}, docs: {}, ...(p.deal || {}) };
  const save = (fields, log) => store.patch('programs', p.id, { deal: { ...d, ...fields } }, log ? { log } : undefined);
  const i = dealIndex(d.step);
  const color = stageOf('deal').color;

  const inp = (label, value, onSave, attrs = {}) => h('label.df', h('span', label),
    h('input.inp', { value: value ?? '', ...attrs, onchange: (e) => onSave(e.target.value) }));

  const facts = h('section.deal-facts', { style: { '--c': color } },
    h('div.df-big',
      h('div', h('small', 'عنوان دوره'), h('b', p.title)),
      h('div', h('small', 'مبلغ کل قرارداد'), h('b', money(d.amount))),
      h('div', h('small', 'زمان'), h('b', (d.sessions || '—') + ' · از ' + jdate(p.date))),
      h('div', h('small', 'ظرفیت'), h('b', d.capacity ? fa(d.capacity) + ' نفر' : '—')),
      h('div', h('small', 'سرپل ارتباطی'), h('b', [d.contact?.name, d.contact?.title].filter(Boolean).join('، ') || '—')),
      h('div', h('small', 'گام فعلی'), h('b', DEAL_STEPS[i]?.title || 'شروع نشده'))));

  const track = h('ol.deal-steps', { style: { '--c': color } }, DEAL_STEPS.map((s, k) => h('li' + (k <= i ? '.on' : '') + (k === i + 1 ? '.next' : ''),
    h('button', { onclick: () => {
      const steps = { ...d.steps };
      if (k <= i && k === i) { delete steps[s.key]; save({ step: DEAL_STEPS[k - 1]?.key || '', steps }, 'قرارداد: بازگشت از «' + s.title + '»'); return; }
      for (let j = 0; j <= k; j++) steps[DEAL_STEPS[j].key] ||= isoDay(new Date());
      save({ step: s.key, steps }, 'قرارداد: ' + s.title);
      toast('ثبت شد: ' + s.title, 'ok');
    } }, h('span.ds-n', fa(k + 1)), h('span.ds-t', s.title), d.steps?.[s.key] ? h('small', jdate(d.steps[s.key])) : null))));

  const nextKey = NEXT_MSG[d.step || ''];
  const next = h('div.side-card',
    h('h3', icon('bolt', 18), 'قدم بعد'),
    h('p', DEAL_STEPS[i + 1] ? 'رسیدن به «' + DEAL_STEPS[i + 1].title + '»' : 'قرارداد کامل است؛ تسویه در پسانشست پیگیری می‌شود.'),
    nextKey ? h('button.btn.btn-primary', { onclick: async () => { await copyText(fillMessage(store, p, nextKey)); toast('متن پیام کپی شد', 'ok'); } }, icon('copy', 18), 'کپی پیام برای ' + RESPONDENTS.client.short) : null);

  const edit = h('section.card',
    h('div.card-head', icon('edit'), h('h3', 'عناصر اصلی پیشنهاد و قرارداد')),
    h('div.df-grid',
      inp('نام سرپل', d.contact?.name, (v) => save({ contact: { ...d.contact, name: v } })),
      inp('سمت سرپل', d.contact?.title, (v) => save({ contact: { ...d.contact, title: v } })),
      inp('تلفن سرپل', d.contact?.phone, (v) => save({ contact: { ...d.contact, phone: v } }), { dir: 'ltr', inputmode: 'tel' }),
      privacy.hideMoney ? h('label.df', h('span', 'مبلغ کل (تومان)'), h('input.inp', { value: '•••', disabled: true })) :
        inp('مبلغ کل (تومان)', d.amount ? Number(d.amount).toLocaleString('fa-IR') : '', (v) => save({ amount: Number(toEn(v).replace(/[^\d]/g, '')) || 0 }, 'مبلغ قرارداد تغییر کرد'), { inputmode: 'numeric' }),
      inp('جلسات / ساعت', d.sessions, (v) => save({ sessions: v })),
      inp('ظرفیت (نفر)', d.capacity ? fa(d.capacity) : '', (v) => save({ capacity: Number(toEn(v)) || 0 }), { inputmode: 'numeric' }),
      inp('طرف قرارداد از سوی دانشگاه', d.party, (v) => save({ party: v })),
      inp('شماره / تاریخ نامه‌ی درخواست', d.letter, (v) => save({ letter: v })),
      inp('پیوند فایل سرفصل پیشنهادی', d.docs?.syllabus, (v) => save({ docs: { ...d.docs, syllabus: v } }), { dir: 'ltr' }),
      inp('پیوند پیشنهاد مالی', d.docs?.price, (v) => save({ docs: { ...d.docs, price: v } }), { dir: 'ltr' }),
      inp('پیوند قرارداد', d.docs?.contract, (v) => save({ docs: { ...d.docs, contract: v } }), { dir: 'ltr' })),
    h('label.df.wide', h('span', 'یادداشت مذاکره'), h('textarea.inp', { rows: 3, onchange: (e) => save({ notes: e.target.value }) }, d.notes || '')),
    h('small.muted', 'تاریخ و عنوان دوره را در «پرونده‌ی کامل برنامه» تغییر دهید. ' + (privacy.hideMoney ? 'مبالغ برای نقش شما پنهان است.' : 'اعضای تازه با نقش «عضو تیم» یا «فقط مشاهده» مبالغ را نمی‌بینند.')));

  const el = h('div.deal-page', facts, h('div.layout.two', h('div.stack', h('section.card', h('div.card-head', icon('route'), h('h3', 'مسیر رسیدن به قرارداد'), h('small.muted.more', 'روی هر گام بزنید تا ثبت شود')), track), edit), h('div.stack', next)), contractsLedger(store, p));
  return { el, title: 'قرارداد و مبالغ' };
}
