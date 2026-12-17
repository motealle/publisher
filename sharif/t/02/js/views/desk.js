// Director's desk: decisions to make, approvals to give, portfolio at a glance.
import { h, icon, fa, jdate, jshort, daysUntil, chip, empty, modal, field, input, textarea, select, toast, moneyShort, copyText } from '../ui.js';
import { roleOf, stageOf, RESPONDENTS } from '../catalog.js';
import { answerText } from '../forms/core.js';
import { pageUrl } from '../api.js';
import { makeForm } from './home.js';
import { currentStage, overallProgress, health, budgetSummary, directorQueue, focusProgram, programForm, formLink, fillMessage } from '../model.js';

const LETTERS = ['الف', 'ب', 'ج', 'د', 'ه', 'و'];

export default function desk({ store }) {
  const f = focusProgram(store);
  const q = directorQueue(store);
  const decided = store.list('decisions', { status: 'decided' }).sort((a, b) => (b.decided || '').localeCompare(a.decided || '')).slice(0, 5);
  const programs = store.list('programs', (p) => p.status !== 'archived' && daysUntil(p.date) >= -30).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const iqForm = f ? programForm(store, f.id, 'important') : null;
  const upcoming = f ? store.list('tasks', (t) => t.pid === f.id && t.approval && t.status === 'todo').sort((a, b) => (a.due || '').localeCompare(b.due || '')) : [];
  const responses = iqForm ? store.list('responses', { formId: iqForm.id }) : [];

  const share = f ? h('section.iq-share', { style: { '--c': stageOf('design').color } },
    h('div.iq-text',
      h('h2', icon('star', 20), iqForm ? iqForm.title : 'پرسش‌های مهم این برنامه'),
      h('p', 'این فرم برای «' + RESPONDENTS.office.title + '» است. پیوند را هر وقت لازم بود کپی کنید و همراه پیام آماده بفرستید. گزینه‌ی «پیشنهاد تیم» در هر پرسش، تصمیم را ساده می‌کند.'),
      iqForm ? h('small', (iqForm.status === 'open' ? 'باز' : iqForm.status === 'draft' ? 'پیش‌نویس' : 'بسته') + ' · ' + fa(responses.length) + ' پاسخ · ' + fa(iqForm.questions.length) + ' پرسش') : null),
    iqForm ? h('div.iq-acts',
      h('input.inp.ltr', { value: formLink(iqForm), readonly: true, 'aria-label': 'پیوند فرم', onclick: (e) => e.target.select() }),
      h('div.row.wrap',
        h('button.btn.btn-primary', { onclick: async () => { await copyText(formLink(iqForm)); toast('پیوند کپی شد', 'ok'); } }, icon('link', 18), 'کپی پیوند'),
        h('button.btn', { onclick: async () => { await copyText(fillMessage(store, f, 'iq-send')); toast('پیام همراه پیوند کپی شد', 'ok'); } }, icon('copy', 18), 'کپی پیام + پیوند'),
        h('a.btn.btn-ghost', { href: pageUrl('form.html', { local: iqForm.id }), target: '_blank', rel: 'noopener' }, icon('eye', 18), 'پیش‌نمایش'),
        h('a.btn.btn-ghost', { href: '#/forms/' + iqForm.id }, icon('edit', 18), 'ویرایش پرسش‌ها')))
      : h('button.btn.btn-primary', { onclick: () => makeForm(store, f, 'important') }, icon('plus', 18), 'ساخت فرم پرسش‌های مهم'),
    store.mode !== 'online' ? h('p.notice', icon('info', 16), 'این پیوند وقتی برای مسئول دفتر باز می‌شود که سامانه در نشانی اصلی و با «ورود تیم» برخط باشد. تا آن زمان «پیش‌نمایش» فقط در همین مرورگر کار می‌کند.') : null,
    responses.length ? answers(iqForm, responses) : null) : null;

  const el = h('div',
    share,
    h('div.layout.two',
      h('div.stack',
        h('div.section-title', icon('checks'), h('h2', 'پرسش‌ها و تأییدهای باز در سامانه')),
        h('p.muted.small', 'وقتی مسئول دفتر خودش وارد سامانه شود، این کارت‌ها را با یک لمس پاسخ می‌دهد. بیرون از سامانه، همان فرم بالا کافی است.'),
        q.decisions.length ? q.decisions.map((d, i) => decisionCard(store, d, i)) : null,
        ...q.approvals.map((t) => approvalCard(store, t)),
        !q.count ? h('div.card', empty('موردی باز نیست', 'هر پرسش یا تأیید تازه این‌جا دیده می‌شود.')) : null,
        upcoming.length ? h('div.card', h('div.card-head', icon('clock'), h('h3', 'تأییدهای پیش رو در این برنامه')),
          h('div.list', upcoming.map((t) => h('a.li', { href: '#/?s=' + t.stage }, h('span.li-ic', { style: { color: stageOf(t.stage).color } }, icon('star', 16)), h('span.li-main', h('b', t.title), h('small', stageOf(t.stage).title + ' · ' + jdate(t.due))))))) : null,
        h('button.btn', { style: { justifySelf: 'start' }, onclick: () => askDialog(store, f?.id) }, icon('plus', 18), 'پرسش مهم تازه')),
      h('div.stack',
        h('div.card', h('div.card-head', icon('layers'), h('h3', 'نمای کلی برنامه‌ها')), portfolio(store, programs)),
        decided.length ? h('div.card', h('div.card-head', icon('check'), h('h3', 'آخرین پاسخ‌ها')), h('div.list', decided.map((d) => {
          const opt = d.options?.find((o) => o.key === d.choice);
          return h('div.li', h('span.li-ic.ok', icon('check', 18)), h('span.li-main', h('b', d.question), h('small', (opt?.label || '') + (d.comment ? ' — ' + d.comment : ''))), h('small.muted', jshort(d.decided)));
        }))) : null)));
  return { el, title: 'پرسش‌های مهم' };
}

function answers(form, responses) {
  const last = responses.sort((a, b) => (b.created || '').localeCompare(a.created || ''))[0];
  return h('details.iq-answers', { open: true }, h('summary', 'آخرین پاسخ (' + jshort(last.created) + ')'),
    h('dl', form.questions.filter((q) => q.type !== 'statement' && last.answers?.[q.id] != null).map((q) => [h('dt', q.title), h('dd', answerText(q, last.answers[q.id]))])));
}

function decisionCard(store, d, i) {
  const p = store.get('programs', d.pid);
  const comment = textarea({ rows: 2, placeholder: 'توضیح یا شرط (اختیاری)', value: d.comment || '' });
  let choice = d.choice || null;
  const opts = h('div.options', (d.options || []).map((o, k) => {
    const b = h('button.opt' + (choice === o.key ? '.chosen' : ''), { type: 'button', onclick: () => {
      choice = o.key;
      opts.querySelectorAll('.opt').forEach((x) => x.classList.remove('chosen'));
      b.classList.add('chosen');
      save.disabled = false;
    } }, h('span.key', LETTERS[k] || fa(k + 1)), h('span', h('b', o.label), o.note ? h('small', o.note) : null));
    return b;
  }));
  const save = h('button.btn.btn-primary', { disabled: !choice, onclick: () => {
    store.patch('decisions', d.id, { choice, comment: comment.value.trim(), status: 'decided', decided: new Date().toISOString(), by: store.whoami() },
      { log: 'تصمیم ثبت شد: ' + d.question });
    toast('تصمیم ثبت شد. سپاس!', 'ok');
  } }, icon('check', 18), 'ثبت تصمیم');
  return h('article.decision', { style: { animationDelay: i * 80 + 'ms' } },
    h('div.row', p ? chip(p.title, 'brand') : chip('عمومی'), d.asked ? h('small.muted', 'طرح‌شده ' + jshort(d.asked)) : null),
    h('div.q', d.question),
    d.context ? h('p.ctx', d.context) : null,
    opts, comment, h('div.row', save));
}

function approvalCard(store, t) {
  const p = store.get('programs', t.pid);
  const note = input({ placeholder: 'یادداشت برای تیم (اختیاری)' });
  return h('article.approval',
    h('div.row', chip(p?.title || '', 'brand'), chip(stageOf(t.stage).short), t.owner ? h('small.muted', 'ارسال: ' + t.owner) : null),
    h('b', t.title),
    t.notes ? h('p.muted.small', t.notes) : null,
    note,
    h('div.row',
      h('button.btn.btn-ok', { onclick: () => { store.patch('tasks', t.id, { status: 'done', approvedBy: store.whoami(), reviewNote: note.value }, { log: 'تأیید شد: ' + t.title }); toast('تأیید شد', 'ok'); } }, icon('check', 18), 'تأیید'),
      h('button.btn', { onclick: () => { store.patch('tasks', t.id, { status: 'doing', reviewNote: note.value || 'نیاز به اصلاح' }, { log: 'برای اصلاح برگشت: ' + t.title }); toast('برای اصلاح برگشت'); } }, 'نیاز به اصلاح')));
}

function portfolio(store, programs) {
  if (!programs.length) return empty('برنامه‌ای نیست');
  return h('div.list', programs.map((p) => {
    const st = currentStage(store, p.id);
    const hl = health(store, p);
    const b = budgetSummary(store, p.id);
    const d = daysUntil(p.date);
    return h('a.li', { href: '#/p/' + p.id },
      h('span.li-ic' + (hl.level === 'danger' ? '.danger' : hl.level === 'warn' ? '.warn' : '.ok'), icon(hl.level === 'ok' ? 'check' : 'alert', 18)),
      h('span.li-main', h('b', p.title), h('small', `${st.short} · ${fa(Math.round(overallProgress(store, p.id)))}٪ · ${b.revenue ? 'حاشیه ' + moneyShort(b.margin) : 'بودجه‌ی درآمد ثبت نشده'}`)),
      h('span.chip' + (d < 0 ? '' : '.chip-brand'), d >= 0 ? 'D-' + fa(d) : 'برگزار شد'));
  }));
}

export function askDialog(store, pid) {
  const programs = store.list('programs');
  const q = input({ placeholder: 'مثلاً: قیمت هر نفر کدام باشد؟' });
  const ctx = textarea({ rows: 2, placeholder: 'زمینه‌ی کوتاه برای تصمیم' });
  const prog = select([['', 'عمومی'], ...programs.map((p) => [p.id, p.title])], pid || '');
  const opts = textarea({ rows: 4, placeholder: 'هر گزینه در یک خط. توضیح را بعد از «|» بنویسید.\nکارگاه تیمی | خروجی ملموس\nمیزگرد' });
  modal({ title: 'پرسش مهم تازه', body: h('div.stack', field('پرسش', q), field('برنامه', prog), field('زمینه', ctx), field('گزینه‌ها', opts, 'حداقل دو گزینه')),
    actions: [{ label: 'انصراف' }, { label: 'ثبت در پرسش‌های مهم', kind: 'primary', onClick: () => {
      const options = opts.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => { const [label, note] = l.split('|').map((x) => x.trim()); return { key: 'o' + i, label, note }; });
      if (!q.value.trim() || options.length < 2) { toast('پرسش و حداقل دو گزینه لازم است', 'error'); return false; }
      store.put('decisions', { pid: prog.value || null, question: q.value.trim(), context: ctx.value.trim(), options, status: 'open', asked: new Date().toISOString() }, { log: 'پرسش مهم تازه: ' + q.value.trim() });
      toast('در پرسش‌های مهم ثبت شد', 'ok');
    } }] });
}
