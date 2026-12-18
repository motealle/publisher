// Decision flow (03): «از دکتر بپرس» = a reviewed decision form, never a raw question.
//   ۱ بازبینی  → the owner reads every question as the office head will see it and ticks it
//   ۲ ارسال    → copy the ready message + link (works only after review, and only when shared)
//   ۳ پاسخ     → answers arrive in the shared workspace, dated, nothing is lost
//   ۴ اعمال    → each answer shows where it goes in the system; tick when applied
// If questions change after review, the review is void and the link is held back again.
import { h, icon, fa, jdate, jshort, chip, toast, copyText, empty, timeAgo } from '../ui.js';
import { stageOf, RESPONDENTS } from '../catalog.js';
import { answerText } from '../forms/core.js';
import { fillMessage } from '../model.js';
import { shareForm, formUrl, isShared, workspaceDialog } from '../share.js';

const QTYPES_SKIP = new Set(['statement']);

export function questionsHash(form) {
  const src = JSON.stringify((form.questions || []).map((q) => [q.id, q.title, q.help, (q.options || []).map((o) => o.label), q.when]));
  let x = 5381;
  for (let i = 0; i < src.length; i++) x = ((x * 33) ^ src.charCodeAt(i)) >>> 0;
  return x.toString(36);
}

export function flowState(store, form) {
  if (!form) return { step: 0 };
  const reviewed = !!form.review?.at && form.review.hash === questionsHash(form);
  const responses = store.list('responses', { formId: form.id }).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  const qs = (form.questions || []).filter((q) => !QTYPES_SKIP.has(q.type));
  const last = responses[0] || null;
  const answered = last ? qs.filter((q) => last.answers?.[q.id] != null && last.answers[q.id] !== '') : [];
  const applied = answered.filter((q) => form.applied?.[q.id]);
  const step = !reviewed ? 1 : !last ? (form.sentAt ? 3 : 2) : applied.length < answered.length ? 4 : 5;
  return { step, reviewed, responses, last, qs, answered, applied, stale: !!form.review?.at && !reviewed };
}

export function decisionFlow(store, prog, form) {
  const color = stageOf('design').color;
  if (!form) return null;
  const st = flowState(store, form);
  const steps = [['بازبینی', 'خودتان ببینید'], ['ارسال', 'پیوند و پیام'], ['پاسخ', 'از مسئول دفتر'], ['اعمال', 'در پرونده']];
  const stepper = h('ol.flow', steps.map(([t, s], i) => h('li' + (st.step > i + 1 ? '.done' : st.step === i + 1 ? '.now' : ''),
    h('span.flow-n', st.step > i + 1 ? icon('check', 14) : fa(i + 1)), h('span', h('b', t), h('small', s)))));

  const head = h('header.flow-head',
    h('div', h('h2', icon('star', 20), form.title),
      h('p', 'پرکننده: ' + RESPONDENTS.office.title + ' · ' + fa(st.qs.length) + ' پرسش · حدود ' + fa(Math.max(3, Math.round(st.qs.length / 3))) + ' دقیقه')),
    stepper);

  let body;
  if (st.step === 1) body = reviewStep(store, form, st);
  else if (st.step === 2 || st.step === 3) body = sendStep(store, prog, form, st);
  else body = answersStep(store, form, st);

  return h('section.flow-card', { style: { '--c': color } }, head, body, ledger(store, form, st));
}

// ---------------------------------------------------------------- 1. review
function reviewStep(store, form, st) {
  const checks = { ...(form.reviewChecks || {}) };
  const hash = questionsHash(form);
  const ok = () => st.qs.every((q) => checks[q.id] === hash);
  const done = h('button.btn.btn-primary', { disabled: ok() ? null : true, onclick: () => {
    store.patch('forms', form.id, { review: { at: new Date().toISOString(), by: store.whoami(), hash }, status: 'open' }, { log: 'فرم بازبینی و تأیید شد: ' + form.title });
    toast('بازبینی ثبت شد؛ پیوند آماده‌ی ارسال است', 'ok');
  } }, icon('check', 18), 'بازبینی تمام شد؛ آماده‌ی ارسال');
  const count = h('small.muted');
  const paint = () => { const n = st.qs.filter((q) => checks[q.id] === hash).length; count.textContent = fa(n) + ' از ' + fa(st.qs.length) + ' پرسش دیده شد'; done.disabled = !ok(); };
  let section = '';
  const rows = st.qs.map((q, i) => {
    const sec = q.section && q.section !== section ? h('h4.rv-sec', q.section) : null;
    section = q.section || section;
    const box = h('input', { type: 'checkbox', checked: checks[q.id] === hash ? true : null, 'aria-label': 'دیدم: ' + q.title, onchange: (e) => {
      if (e.target.checked) checks[q.id] = hash; else delete checks[q.id];
      store.patch('forms', form.id, { reviewChecks: { ...checks } }, { silent: true });
      e.target.closest('.rv-q').classList.toggle('ok', e.target.checked);
      paint();
    } });
    return [sec, h('label.rv-q' + (checks[q.id] === hash ? '.ok' : ''),
      box,
      h('div',
        h('b', fa(i + 1) + '. ' + q.title + (q.required ? '' : ' (اختیاری)')),
        q.help ? h('small.muted', q.help) : null,
        q.options?.length ? h('ul.rv-opts', q.options.map((o) => h('li' + (/پیشنهاد تیم/.test(o.label) ? '.rec' : ''), o.label))) : h('small.muted', q.type === 'textarea' ? 'پاسخ تشریحی' : 'پاسخ کوتاه'),
        q.when ? h('small.muted', 'فقط وقتی نشان داده می‌شود که پاسخ قبلی آن را لازم کند.') : null,
        q.goesTo ? h('small.goes', icon('arrowLeft', 12), 'به کار می‌رود در: ' + q.goesTo) : null))];
  });
  paint();
  return h('div.flow-body',
    st.stale ? h('p.notice.warn', icon('alert', 16), 'پرسش‌ها پس از بازبینی تغییر کرده‌اند؛ برای جلوگیری از سوتی، پیوند تا بازبینی دوباره ارسال نمی‌شود.') : null,
    h('p', 'پیش از ارسال، هر پرسش را همان‌طور که مسئول دفتر می‌بیند بخوانید و تیک بزنید. گزینه‌ی پررنگ «پیشنهاد تیم» است.'),
    h('div.row.wrap',
      h('a.btn', { href: formUrl(store, form), target: '_blank', rel: 'noopener' }, icon('eye', 16), 'پیش‌نمایش مثل مسئول دفتر'),
      h('a.btn.btn-ghost', { href: '#/forms/' + form.id }, icon('edit', 16), 'ویرایش پرسش‌ها')),
    h('div.rv-list', rows),
    h('div.row.between.flow-foot', count, done));
}

// ---------------------------------------------------------------- 2. send
function sendStep(store, prog, form, st) {
  const shared = isShared(store);
  const msg = fillMessage(store, prog, 'iq-send');
  return h('div.flow-body',
    h('p', 'بازبینی شد (' + jshort(form.review.at) + ' · ' + form.review.by + '). حالا پیام آماده را بفرستید. مسئول دفتر فقط پیوند را باز می‌کند؛ ورود و گذرواژه‌ای در کار نیست.'),
    !shared ? h('p.notice', icon('info', 16), 'برای این‌که پیوند برای مسئول دفتر باز شود، یک بار «فضای کار مشترک» را روشن کنید.', h('button.btn.btn-sm.btn-primary', { onclick: () => workspaceDialog(store, { reason: 'form' }) }, icon('globe', 14), 'روشن کردن')) : null,
    h('pre.msg-preview', msg),
    h('div.row.wrap',
      h('button.btn.btn-primary', { disabled: shared ? null : true, onclick: async () => { const ok = await shareForm(store, form, { message: msg }); if (ok) toast('پیام همراه پیوند کپی شد؛ در پیام‌رسان بچسبانید', 'ok', 4000); } }, icon('copy', 18), 'کپی پیام + پیوند'),
      h('button.btn', { disabled: shared ? null : true, onclick: () => shareForm(store, form) }, icon('link', 18), 'فقط پیوند'),
      form.sentAt
        ? chip('فرستاده شد ' + jshort(form.sentAt), 'ok')
        : h('button.btn.btn-ghost', { onclick: () => store.patch('forms', form.id, { sentAt: new Date().toISOString() }, { log: 'فرم برای مسئول دفتر فرستاده شد: ' + form.title }) }, icon('send', 16), 'فرستادم؛ ثبت کن')),
    form.sentAt ? h('p.muted.small', 'منتظر پاسخ… پاسخ که برسد همین‌جا و در «آخرین پاسخ‌ها» دیده می‌شود. اگر تا ۳ روز پاسخی نیامد، پیام یادآوری کوتاه بفرستید.') : null);
}

// ---------------------------------------------------------------- 3–4. answers → applied
function answersStep(store, form, st) {
  const applied = { ...(form.applied || {}) };
  const last = st.last;
  return h('div.flow-body',
    h('p', 'پاسخ رسید: ' + jdate(last.created) + ' (' + timeAgo(last.created) + ')' + (st.responses.length > 1 ? ' · ' + fa(st.responses.length) + ' بار پاسخ داده شده؛ آخرین پاسخ ملاک است.' : '')),
    h('div.ans-table', { role: 'table' },
      h('div.ans-row.ans-h', { role: 'row' }, h('span', 'پرسش'), h('span', 'پاسخ'), h('span', 'کجا به کار می‌رود'), h('span', 'وضعیت')),
      st.qs.map((q) => {
        const v = last.answers?.[q.id];
        const has = v != null && v !== '';
        const a = applied[q.id];
        return h('div.ans-row' + (a ? '.ok' : ''), { role: 'row' },
          h('span', q.title),
          h('span.ans-v', has ? answerText(q, v) : h('i.muted', 'بی‌پاسخ')),
          h('span.goes', q.goesTo || '—'),
          has ? h('button.btn.btn-xs' + (a ? '.btn-applied' : ''), { onclick: () => {
            if (a) delete applied[q.id]; else applied[q.id] = { at: new Date().toISOString(), by: store.whoami() };
            store.patch('forms', form.id, { applied: { ...applied } }, { log: (a ? 'اعمال برداشته شد: ' : 'پاسخ اعمال شد: ') + q.title });
          } }, a ? [icon('check', 12), 'اعمال شد'] : 'اعمال کن') : h('span'));
      })),
    h('div.row.wrap',
      h('a.btn', { href: '#/forms/' + form.id + '/results' }, icon('layers', 16), 'همه‌ی پاسخ‌ها و خروجی'),
      h('button.btn.btn-ghost', { onclick: () => copyText(summaryText(form, last)) }, icon('copy', 16), 'کپی خلاصه‌ی تصمیم‌ها')));
}

export function summaryText(form, resp) {
  const lines = ['خلاصه‌ی تصمیم‌ها: ' + form.title, 'تاریخ پاسخ: ' + jdate(resp.created), ''];
  for (const q of form.questions || []) {
    if (QTYPES_SKIP.has(q.type)) continue;
    const v = resp.answers?.[q.id];
    if (v == null || v === '') continue;
    lines.push('• ' + q.title + ': ' + answerText(q, v));
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------- where did it go?
function ledger(store, form, st) {
  const items = [
    form.review?.at ? ['بازبینی', jdate(form.review.at) + ' · ' + form.review.by] : null,
    form.sentAt ? ['ارسال', jdate(form.sentAt)] : null,
    st.last ? ['پاسخ', jdate(st.last.created)] : null,
    st.answered.length ? ['اعمال', fa(st.applied.length) + ' از ' + fa(st.answered.length)] : null,
  ].filter(Boolean);
  return h('footer.flow-ledger',
    h('span', icon('data', 14), isShared(store) ? 'پاسخ‌ها روی سرور دانشگاه در همین فرم ذخیره می‌شوند و از دست نمی‌روند.' : 'فعلاً فقط در همین مرورگر؛ با «فضای کار مشترک» روی سرور می‌رود.'),
    items.map(([k, v]) => h('span', h('b', k + ': '), v)));
}

export function noFormCard(onMake) {
  return h('section.flow-card.empty', { style: { '--c': stageOf('design').color } },
    empty('فرم تصمیم‌گیری هنوز ساخته نشده', 'یک فرم مدون با همه‌ی تصمیم‌های کلیدی: هدف، قالب، زمان، اساتید، مبلغ و قرارداد، معرفی و رسانه. پیش از ارسال، خودتان بازبینی می‌کنید.',
      h('button.btn.btn-primary', { onclick: onMake }, icon('plus', 18), 'ساخت فرم تصمیم‌گیری کلی')));
}
