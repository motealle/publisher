// Program workspace tabs: faculty, team, agenda, budget, promotion, participant page, forms, after-event.
import { contractsLedger } from './contracts.js';
import { h, icon, fa, jdate, jshort, daysUntil, relDay, addDays, chip, empty, avatar, modal, field, input, textarea, select, toast, confirmBox, money, moneyShort, copyText, toEn, num } from '../ui.js';
import { ROLES, AGILE_TEAM, SPEAKER_STEPS, RUBRIC, RUBRIC_PASS, SPEAKER_MESSAGES, BUDGET_CATS, REVENUE_CATS, PROMO_KIT, CHANNELS, AFTER_KIT, REVENUE_IDEAS, CATERING, formatOf, roleOf, stepIndex, scaleOffset } from '../catalog.js';
import { speakerScore, speakerBehind, budgetSummary, enrollment } from '../model.js';
import { pageUrl, IS_LAB } from '../api.js';

const numParse = (v) => Number(toEn(v).replace(/[^\d.]/g, '')) || 0;

// ---------------------------------------------------------------- faculty
export function faculty({ store, p }) {
  const list = store.list('speakers', { pid: p.id }).sort((a, b) => (a.declined - b.declined) || stepIndex(b.step) - stepIndex(a.step));
  const ready = list.filter((s) => !s.declined && stepIndex(s.step) >= stepIndex('reviewed')).length;
  const active = list.filter((s) => !s.declined);
  return h('div.stack',
    h('div.row.between',
      h('div', h('h3', 'اساتید و منتورها'), h('p.muted.small', `${fa(active.length)} استاد فعال · ${fa(ready)} با سرفصل تأییدشده · معیار پذیرش: حداقل ${fa(RUBRIC_PASS)} از ۱۲ بدون صفر`)),
      h('button.btn.btn-primary', { onclick: () => speakerDialog(store, { pid: p.id, step: 'candidate', rubric: {} }) }, icon('plus', 18), 'افزودن استاد')),
    h('div.card', { style: { padding: '12px 16px' } }, h('div.row', { style: { gap: '6px', fontSize: 'var(--fs-xs)' } }, SPEAKER_STEPS.map((s, i) => h('span.chip' + (i < 3 ? '.chip-teal' : i < 6 ? '.chip-brand' : '.chip-ok'), fa(i + 1) + '. ' + s.title)))),
    list.length ? h('div.cards', list.map((s, i) => speakerCard(store, p, s, i))) : h('div.card', empty('هنوز استادی اضافه نشده', 'نامزدها را با دلیل انتخاب اضافه کنید؛ فهرست کوتاه برای تأیید به پرسش‌های مهم می‌رود.')));
}

function speakerCard(store, p, s, i) {
  const idx = stepIndex(s.step);
  const sc = speakerScore(s);
  const behind = speakerBehind(s, p);
  const step = SPEAKER_STEPS[idx] || SPEAKER_STEPS[0];
  const setStep = (k) => store.patch('speakers', s.id, { step: k, history: [...(s.history || []), { at: new Date().toISOString(), text: 'مرحله: ' + SPEAKER_STEPS[stepIndex(k)].title }] }, { log: `${s.name}: ${SPEAKER_STEPS[stepIndex(k)].title}` });
  return h('article.sp', { style: { animationDelay: i * 50 + 'ms', opacity: s.declined ? .55 : 1 } },
    h('div.sp-top', avatar(s.name, s.photo, 48),
      h('div.grow', h('h3', s.name), h('small', s.affiliation || ''), s.sessionTitle ? h('small', '🎯 ' + s.sessionTitle) : null),
      s.declined ? chip('انصراف', 'danger') : behind ? chip('عقب از برنامه', 'warn') : chip(step.title, idx >= 6 ? 'ok' : 'brand')),
    h('div.steps', { role: 'group', 'aria-label': 'مرحله‌ی استاد' }, SPEAKER_STEPS.map((st, k) => h('button' + (k < idx ? '.on' : k === idx ? '.cur' : ''), { type: 'button', title: st.title + ' — ' + st.hint, 'aria-label': st.title, onclick: () => setStep(st.key) }))),
    h('small.muted', 'گام بعد: ' + (SPEAKER_STEPS[idx + 1]?.hint || 'آماده‌ی اجرا ✓')),
    s.topic ? h('div', h('small.muted', 'مبحث: '), h('b', s.topic)) : null,
    s.reason ? h('p.reason', h('b', 'چرا این استاد؟ '), s.reason) : h('p.reason', { style: { color: 'var(--warn-600)' } }, 'دلیل انتخاب ثبت نشده است.'),
    h('div.row',
      s.fee ? chip('حق‌الزحمه ' + moneyShort(s.fee) + ' تومان', 'accent') : chip('حق‌الزحمه نامعلوم'),
      sc ? chip('کیفیت ' + fa(sc.total) + '/۱۲', sc.pass ? 'ok' : 'danger') : null,
      s.nextFollow ? chip('پیگیری ' + relDay(daysUntil(s.nextFollow)), daysUntil(s.nextFollow) < 0 ? 'danger' : '') : null),
    h('div.row',
      h('button.btn.btn-sm', { onclick: () => speakerDialog(store, s) }, icon('edit', 16), 'پرونده'),
      h('button.btn.btn-sm', { onclick: () => rubricDialog(store, s) }, icon('shield', 16), 'سنجش سرفصل'),
      h('button.btn.btn-sm', { onclick: () => messageDialog(store, p, s) }, icon('chat', 16), 'پیام محترمانه')));
}

function speakerDialog(store, s) {
  const r = { ...s };
  const f = (k, el) => { el.value = r[k] ?? ''; el.dataset.k = k; return el; };
  const els = {
    name: f('name', input()), affiliation: f('affiliation', input({ placeholder: 'سمت و سازمان' })), topic: f('topic', input()),
    sessionTitle: f('sessionTitle', input({ placeholder: 'عنوان جلسه در برنامه' })), reason: f('reason', textarea({ rows: 2, placeholder: 'تجربه، تناسب با مسئله، کیفیت تدریس…' })),
    fee: f('fee', input({ inputmode: 'numeric', placeholder: 'تومان' })), feeNote: f('feeNote', input({ placeholder: 'شرایط پرداخت، کسورات…' })),
    phone: f('phone', input({ dir: 'ltr' })), email: f('email', input({ dir: 'ltr', type: 'email' })), photo: f('photo', input({ dir: 'ltr', placeholder: 'https://… (عکس باکیفیت)' })),
    resume: f('resume', input({ dir: 'ltr', placeholder: 'پیوند رزومه' })), bio: f('bio', textarea({ rows: 3, placeholder: 'بیوگرافی کوتاه برای صفحه‌ی دوره و مجری' })),
    outline: f('outline', textarea({ rows: 5, placeholder: 'سرفصل‌ها، هر کدام در یک خط' })), slides: f('slides', input({ dir: 'ltr', placeholder: 'پیوند اسلاید/پاور (باز و بسته)' })),
    poster: f('poster', input({ dir: 'ltr', placeholder: 'پیوند کارت/پوستر استاد' })), nextFollow: f('nextFollow', input({ type: 'date' })),
    notes: f('notes', textarea({ rows: 2, placeholder: 'یادداشت‌های گفت‌وگو و توافق‌ها' })),
  };
  const declined = h('input', { type: 'checkbox', checked: !!r.declined });
  const actions = [{ label: 'انصراف' }];
  if (r.id) actions.unshift({ label: 'حذف', kind: 'ghost', onClick: async () => { if (await confirmBox('استاد حذف شود؟', { ok: 'حذف', danger: true })) { store.remove('speakers', r.id, { log: 'حذف استاد: ' + r.name }); return true; } return false; } });
  actions.push({ label: 'ذخیره', kind: 'primary', onClick: () => {
    const data = {};
    for (const [k, el] of Object.entries(els)) data[k] = k === 'fee' ? numParse(el.value) : el.value.trim();
    if (!data.name) { toast('نام لازم است', 'error'); return false; }
    data.declined = declined.checked;
    store.put('speakers', { ...r, ...data }, { log: (r.id ? 'به‌روزرسانی پرونده‌ی ' : 'استاد تازه: ') + data.name });
  } });
  modal({ title: r.id ? 'پرونده‌ی ' + r.name : 'استاد تازه', wide: true, body: h('div.stack',
    h('div.grid-2', field('نام و عنوان', els.name), field('سمت و سازمان', els.affiliation), field('مبحث', els.topic), field('عنوان جلسه', els.sessionTitle)),
    field('دلیل انتخاب', els.reason),
    h('div.grid-2', field('حق‌الزحمه (تومان)', els.fee), field('شرایط حق‌الزحمه', els.feeNote), field('تلفن', els.phone), field('ایمیل', els.email), field('عکس', els.photo), field('رزومه', els.resume)),
    field('بیوگرافی کوتاه', els.bio),
    h('div.grid-2', field('سرفصل', els.outline), h('div.stack', field('اسلاید/پاور', els.slides), field('پوستر/کارت', els.poster), field('پیگیری بعدی', els.nextFollow))),
    field('یادداشت', els.notes),
    h('label.check', declined, 'استاد انصراف داده است'),
    r.history?.length ? h('div.log', r.history.slice(-6).reverse().map((x) => h('div', h('time', jshort(x.at)), h('span', x.text)))) : null), actions });
}

function rubricDialog(store, s) {
  const rub = { ...(s.rubric || {}) };
  const total = h('b');
  const upd = () => {
    const vals = RUBRIC.map((c) => rub[c.key]).filter((v) => v != null);
    const t = vals.reduce((a, b) => a + Number(b), 0);
    const pass = vals.length === RUBRIC.length && t >= RUBRIC_PASS && !vals.some((v) => Number(v) === 0);
    total.textContent = `${fa(t)} از ۱۲ — ${vals.length < RUBRIC.length ? 'ناتمام' : pass ? 'پذیرفته ✓' : 'نیاز به اصلاح'}`;
    total.style.color = vals.length < RUBRIC.length ? '' : pass ? 'var(--ok-600)' : 'var(--danger-600)';
  };
  const rows = RUBRIC.map((c) => {
    const g = h('div.score3', [0, 1, 2].map((v) => h('button' + (rub[c.key] === v ? '.on' : ''), { type: 'button', dataset: { v }, onclick: (e) => { rub[c.key] = v; g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); upd(); } }, fa(v))));
    return h('div.rub', h('div', h('b', c.title), h('small', c.q)), g);
  });
  const note = textarea({ rows: 2, value: s.rubricNote || '', placeholder: 'بازخورد محترمانه و مشخص برای استاد' });
  upd();
  modal({ title: 'سنجش کیفیت سرفصل — ' + s.name, body: h('div.stack',
    s.outline ? h('div.goal', h('b', 'سرفصل: '), h('div', { style: { whiteSpace: 'pre-line' } }, s.outline)) : h('p.muted', 'سرفصل هنوز ثبت نشده است.'),
    h('div.rubric', rows), h('div.row', 'جمع: ', total), field('بازخورد', note)),
  actions: [{ label: 'انصراف' }, { label: 'ثبت سنجش', kind: 'primary', onClick: () => {
    const sc = speakerScore({ rubric: rub });
    const fields = { rubric: rub, rubricNote: note.value };
    if (sc?.pass && stepIndex(s.step) < stepIndex('reviewed')) fields.step = 'reviewed';
    store.patch('speakers', s.id, fields, { log: `سنجش سرفصل ${s.name}: ${sc ? fa(sc.total) + '/۱۲' : 'ناتمام'}` });
    if (sc && !sc.pass) toast('سرفصل به معیار نرسید؛ بازخورد را محترمانه برای استاد بفرستید.', 'info', 4500);
  } }] });
}

function messageDialog(store, p, s) {
  const st = store.settings();
  const lead = formatOf(p.format).lead;
  const vars = {
    name: s.name, program: p.title, org: p.org || 'سازمان هدف', topic: s.topic || 'این حوزه', date: jdate(p.date),
    sender: st.operatorName || 'مدیر برنامه', outlineDue: jdate(addDays(p.date, scaleOffset(-30, lead))), contentDue: jdate(addDays(p.date, scaleOffset(-10, lead))),
    rehearsal: jdate(addDays(p.date, scaleOffset(-7, lead))), due: jdate(addDays(p.date, scaleOffset(-30, lead))), score: '—',
  };
  const fill = (t) => t.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const sel = select(SPEAKER_MESSAGES.map((m) => [m.key, m.title]), stepIndex(s.step) < 1 ? 'invite' : stepIndex(s.step) < 3 ? 'guide' : 'nudge');
  const area = textarea({ rows: 9 });
  const upd = () => { area.value = fill(SPEAKER_MESSAGES.find((m) => m.key === sel.value).text); };
  sel.onchange = upd; upd();
  modal({ title: 'پیام به ' + s.name, body: h('div.stack', field('قالب', sel), area, h('p.hint', 'لحن محترمانه، موعد روشن و پیشنهاد کمک؛ تا مخاطب شرمنده نشود و کار عقب نیفتد.')),
    actions: [{ label: 'بستن' }, { label: 'کپی و ثبت پیگیری', kind: 'primary', onClick: () => {
      copyText(area.value);
      store.patch('speakers', s.id, { nextFollow: addDays(new Date(), 3), history: [...(s.history || []), { at: new Date().toISOString(), text: 'پیام: ' + SPEAKER_MESSAGES.find((m) => m.key === sel.value).title }] });
    } }] });
}

// ---------------------------------------------------------------- team
export function team({ store, p }) {
  const members = store.list('team', { pid: p.id });
  const lead = formatOf(p.format).lead;
  const usedRoles = new Set(members.map((m) => m.role));
  const rows = members.map((m) => {
    const r = roleOf(m.role);
    const name = input({ value: m.name || '', placeholder: 'نام' }); name.dataset.bind = m.id + ':name';
    name.onchange = () => store.patch('team', m.id, { name: name.value.trim(), status: name.value.trim() ? (m.status === 'needed' ? 'asked' : m.status) : 'needed' });
    const fee = input({ value: m.fee ? num(m.fee) : '', placeholder: 'تومان', inputmode: 'numeric' }); fee.dataset.bind = m.id + ':fee';
    fee.onchange = () => store.patch('team', m.id, { fee: numParse(fee.value) });
    const status = select([['needed', 'خالی'], ['asked', 'در انتظار پاسخ'], ['confirmed', 'قطعی']], m.status); status.dataset.bind = m.id + ':status';
    status.onchange = () => store.patch('team', m.id, { status: status.value });
    return h('tr',
      h('td', h('button.btn.btn-ghost.btn-sm', { onclick: () => roleDialog(r, p) }, r.icon + ' ' + r.title)),
      h('td', name), h('td', status), h('td.num', fee),
      h('td.num.small', jshort(m.from || addDays(p.date, scaleOffset(r.from || -30, lead))) + ' تا ' + jshort(m.to || addDays(p.date, r.to || 0))),
      h('td', h('button.icon-btn.sm', { 'aria-label': 'حذف', onclick: () => store.remove('team', m.id) }, icon('trash', 16))));
  });
  const add = select([['', '+ افزودن نقش…'], ...ROLES.filter((r) => !usedRoles.has(r.key) && r.key !== 'director').map((r) => [r.key, r.icon + ' ' + r.title])], '');
  add.onchange = () => { if (!add.value) return; const r = roleOf(add.value); store.put('team', { pid: p.id, role: r.key, status: 'needed', fee: 0, from: addDays(p.date, scaleOffset(r.from, lead)), to: addDays(p.date, r.to) }, { log: 'نقش تازه: ' + r.title }); };
  const filled = members.filter((m) => m.status === 'confirmed').length;
  return h('div.layout.two',
    h('div.stack',
      h('div.row.between', h('div', h('h3', 'نقش‌های این برنامه'), h('p.muted.small', `${fa(filled)} از ${fa(members.length)} نقش قطعی شده · روی نام نقش بزنید تا شرح وظایف، پوشش و حق‌الزحمه را ببینید.`)), add),
      h('div.table-wrap', h('table.tbl', h('thead', h('tr', ['نقش', 'فرد', 'وضعیت', 'حق‌الزحمه', 'بازه‌ی حضور', ''].map((x) => h('th', x)))), h('tbody', rows)))),
    h('div.stack',
      h('div.card', h('div.card-head', icon('bolt'), h('h3', 'تیم چابک: ۵ نفر، ۱۶ کلاه')),
        h('p.muted.small', 'با کمبود نیرو، هر نفر چند نقش هم‌خانواده را می‌پوشد. سامانه کارها را بر اساس نقش می‌سازد، پس جابه‌جایی آدم‌ها چیزی را گم نمی‌کند.'),
        h('div.list', AGILE_TEAM.map((t) => h('div.li', avatar(t.who, null, 34), h('span.li-main', h('b', t.who), h('small', t.hats.map((k) => roleOf(k).title).join('، '))))))),
      h('div.card', h('div.card-head', icon('coffee'), h('h3', 'پیشنهاد پذیرایی')),
        h('div.list', CATERING.map((c) => h('div.li', h('span.li-main', h('b', c.when), h('small', c.items + ' — ' + c.note))))),
        h('a.btn.btn-sm.btn-ghost', { href: '#/playbook?s=catering' }, 'معیار کیفیت پذیرایی'))));
}

export function roleDialog(r, p) {
  const lead = p ? formatOf(p.format).lead : 60;
  modal({ title: r.icon + ' ' + r.title, body: h('div.role', { style: { border: 0, padding: 0 } },
    h('p', r.mission),
    h('dl',
      h('dt', 'از کی تا کی'), h('dd', p ? `${jdate(addDays(p.date, scaleOffset(r.from, lead)))} تا ${jdate(addDays(p.date, r.to))}` : `D${r.from} تا D+${r.to}`),
      h('dt', 'حق‌الزحمه'), h('dd', r.pay || '—'),
      h('dt', 'پوشش'), h('dd', r.dress || '—'),
      h('dt', 'نیازها'), h('dd', (r.needs || []).join('، ') || '—'),
      r.mergeWith?.length ? [h('dt', 'قابل ادغام با'), h('dd', r.mergeWith.map((k) => roleOf(k).title).join('، '))] : null),
    h('b', 'وظایف'), h('ul', (r.duties || []).map((d) => h('li', d)))) });
}

// ---------------------------------------------------------------- agenda
const SLOT_KINDS = [['talk', 'ارائه'], ['workshop', 'کارگاه/تمرین'], ['break', 'پذیرایی'], ['meal', 'ناهار'], ['opening', 'افتتاحیه'], ['qa', 'پرسش و پاسخ'], ['poll', 'نظرسنجی/دلفی'], ['panel', 'پنل']];
const toMin = (t) => { const [a, b] = toEn(t || '0:0').split(':').map(Number); return a * 60 + (b || 0); };
const toTime = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

export function agenda({ store, p }) {
  const slots = store.list('agenda', { pid: p.id }).sort((a, b) => (a.day - b.day) || toMin(a.start) - toMin(b.start));
  const days = [...new Set(slots.map((s) => s.day || 1))];
  if (!days.length) days.push(1);
  const speakers = store.list('speakers', (s) => s.pid === p.id && !s.declined);
  const lastEnd = (day) => { const l = slots.filter((s) => s.day === day).pop(); return l ? toTime(toMin(l.start) + Number(l.dur || 0)) : '09:00'; };
  return h('div.stack',
    h('div.row.between', h('div', h('h3', 'برنامه‌ی زمانی'), h('p.muted.small', 'هر ردیف را بزنید تا ویرایش شود. ساعت پایان هر بخش خودکار حساب می‌شود.')),
      h('div.row',
        h('button.btn', { onclick: () => window.print() }, icon('download', 18), 'چاپ برنامه'),
        h('button.btn.btn-primary', { onclick: () => slotDialog(store, { pid: p.id, day: days[days.length - 1], start: lastEnd(days[days.length - 1]), dur: 60, kind: 'talk' }, speakers) }, icon('plus', 18), 'بخش تازه'))),
    days.map((d) => h('div.card',
      h('div.card-head', icon('calendar'), h('h3', days.length > 1 || d > 1 ? 'روز ' + fa(d) : 'روز اجرا — ' + jdate(p.date)),
        h('button.btn.btn-sm.btn-ghost.more', { onclick: () => slotDialog(store, { pid: p.id, day: d + 1, start: '09:00', dur: 60, kind: 'talk' }, speakers) }, 'افزودن روز')),
      h('div.agenda', slots.filter((s) => (s.day || 1) === d).map((s) => {
        const sp = s.speakerId ? store.get('speakers', s.speakerId) : null;
        return h('div.slot.k-' + s.kind, { onclick: () => slotDialog(store, s, speakers), style: { cursor: 'pointer' } },
          h('div.slot-time', fa(s.start), h('small', fa(toTime(toMin(s.start) + Number(s.dur || 0))))),
          h('div.slot-body', h('b', s.title), h('small.muted', (SLOT_KINDS.find((k) => k[0] === s.kind)?.[1] || '') + ' · ' + fa(s.dur) + ' دقیقه' + (sp ? ' · ' + sp.name : ''))),
          h('span'));
      }), !slots.some((s) => (s.day || 1) === d) ? empty('بخشی ثبت نشده', 'از «بخش تازه» شروع کنید.') : null))));
}

function slotDialog(store, s, speakers) {
  const r = { ...s };
  const title = input({ value: r.title || '' });
  const start = input({ type: 'time', value: r.start || '09:00' });
  const dur = input({ type: 'number', value: r.dur || 60, min: 5, step: 5 });
  const kind = select(SLOT_KINDS, r.kind);
  const day = input({ type: 'number', value: r.day || 1, min: 1 });
  const sp = select([['', '—'], ...speakers.map((x) => [x.id, x.name])], r.speakerId || '');
  const notes = textarea({ rows: 2, value: r.notes || '', placeholder: 'نیاز فنی، مسئول، نکته‌ی اجرا' });
  const actions = [{ label: 'انصراف' }];
  if (r.id) actions.unshift({ label: 'حذف', kind: 'ghost', onClick: () => { store.remove('agenda', r.id); } });
  actions.push({ label: 'ذخیره', kind: 'primary', onClick: () => {
    if (!title.value.trim()) { toast('عنوان لازم است', 'error'); return false; }
    store.put('agenda', { ...r, title: title.value.trim(), start: start.value, dur: Number(dur.value) || 30, kind: kind.value, day: Number(day.value) || 1, speakerId: sp.value, notes: notes.value });
  } });
  modal({ title: r.id ? 'ویرایش بخش' : 'بخش تازه', body: h('div.stack', field('عنوان', title), h('div.grid-2', field('روز', day), field('شروع', start), field('مدت (دقیقه)', dur), field('نوع', kind)), field('استاد', sp), field('یادداشت اجرا', notes)), actions });
}

// ---------------------------------------------------------------- budget
export function budget({ store, p }) {
  const b = budgetSummary(store, p.id);
  const lines = store.list('budget', { pid: p.id });
  const speakers = store.list('speakers', (s) => s.pid === p.id && !s.declined && s.fee);
  const team = store.list('team', (t) => t.pid === p.id && t.fee);
  const en = enrollment(store, p);
  const row = (l, cats) => {
    const t = input({ value: l.title || '' }); t.dataset.bind = l.id + ':title'; t.onchange = () => store.patch('budget', l.id, { title: t.value });
    const q = input({ value: fa(l.qty || 1), inputmode: 'numeric', style: 'width:70px' }); q.dataset.bind = l.id + ':qty'; q.onchange = () => store.patch('budget', l.id, { qty: numParse(q.value) || 1 });
    const a = input({ value: l.amount ? num(l.amount) : '', inputmode: 'numeric' }); a.dataset.bind = l.id + ':amount'; a.onchange = () => store.patch('budget', l.id, { amount: numParse(a.value) });
    const c = select(cats, l.cat); c.dataset.bind = l.id + ':cat'; c.onchange = () => store.patch('budget', l.id, { cat: c.value });
    const st = select([['estimate', 'برآورد'], ['committed', 'قطعی'], ['paid', 'پرداخت‌شده']], l.status); st.dataset.bind = l.id + ':status'; st.onchange = () => store.patch('budget', l.id, { status: st.value });
    return h('tr', h('td', c), h('td', t), h('td', q), h('td', a), h('td.num', moneyShort((l.amount || 0) * (l.qty || 1))), h('td', st), h('td', h('button.icon-btn.sm', { 'aria-label': 'حذف', onclick: () => store.remove('budget', l.id) }, icon('trash', 16))));
  };
  const table = (kind, cats, title) => {
    const ls = lines.filter((l) => l.kind === kind);
    const auto = kind === 'cost' ? [
      ...speakers.map((s) => h('tr', h('td', chip('اساتید')), h('td', s.name), h('td', '۱'), h('td.num', num(s.fee)), h('td.num', moneyShort(s.fee)), h('td', chip('از پرونده‌ی استاد')), h('td'))),
      ...team.map((t) => h('tr', h('td', chip('تیم')), h('td', roleOf(t.role).title + (t.name ? ' — ' + t.name : '')), h('td', '۱'), h('td.num', num(t.fee)), h('td.num', moneyShort(t.fee)), h('td', chip('از تیم')), h('td'))),
    ] : [];
    return h('div.card', h('div.card-head', icon(kind === 'cost' ? 'wallet' : 'sparkle'), h('h3', title),
      h('button.btn.btn-sm.more', { onclick: () => store.put('budget', { pid: p.id, kind, cat: cats[0][0], title: '', qty: 1, amount: 0, status: 'estimate' }) }, icon('plus', 16), 'ردیف')),
      h('div.table-wrap', h('table.tbl', h('thead', h('tr', ['دسته', 'شرح', 'تعداد', 'مبلغ واحد', 'جمع', 'وضعیت', ''].map((x) => h('th', x)))),
        h('tbody', ls.map((l) => row(l, cats)), auto),
        h('tfoot', h('tr', h('td', { colspan: 4 }, 'جمع'), h('td.num', money(kind === 'cost' ? b.cost : b.revenue)), h('td', { colspan: 2 }))))));
  };
  const byCat = BUDGET_CATS.map(([k, t]) => [t, lines.filter((l) => l.kind === 'cost' && l.cat === k).reduce((a, l) => a + (l.amount || 0) * (l.qty || 1), 0) + (k === 'fee' ? b.speakers : k === 'team' ? b.team : 0)]).filter(([, v]) => v);
  const max = Math.max(1, ...byCat.map(([, v]) => v));
  return h('div.stack',
    h('div.money-hero',
      h('div.kpi', h('b', moneyShort(b.revenue)), h('span', 'درآمد (تومان)')),
      h('div.kpi', h('b', moneyShort(b.cost)), h('span', 'هزینه (تومان)')),
      h('div.kpi' + (b.margin < 0 ? '.danger' : '.ok'), h('b', moneyShort(b.margin)), h('span', 'حاشیه' + (b.revenue ? ' (' + fa(Math.round((b.margin / b.revenue) * 100)) + '٪)' : ''))),
      p.pricing?.model === 'seat' ? h('div.kpi.accent', h('b', b.breakEven ? fa(b.breakEven) + ' نفر' : '—'), h('span', 'نقطه‌ی سربه‌سر · ثبت‌نام فعلی ' + fa(en.n))) : h('div.kpi', h('b', p.pricing?.package ? moneyShort(p.pricing.package) : '—'), h('span', 'مبلغ قرارداد سازمانی'))),
    byCat.length ? h('div.card', h('div.card-head', icon('layers'), h('h3', 'ترکیب هزینه')), h('div.bars', byCat.sort((a, c) => c[1] - a[1]).map(([t, v]) => h('div.hbar', h('span', t), h('div.bar', h('i', { style: { width: (v / max) * 100 + '%' } })), h('b', moneyShort(v)))))) : null,
    table('revenue', REVENUE_CATS, 'درآمد'),
    table('cost', BUDGET_CATS, 'هزینه‌ها'),
    contractsLedger(store, p),
    h('p.hint', 'حق‌الزحمه‌ی اساتید و تیم از پرونده‌هایشان خودکار جمع می‌شود. پیش از توافق مبلغ، کسورات قانونی و مالیات را با مسئول مالی چک کنید.'));
}

// ---------------------------------------------------------------- promo
const cycle = { undefined: 'doing', '': 'doing', todo: 'doing', doing: 'done', done: 'todo' };
function tiles(items, state, onSet) {
  return h('div.tiles', items.map((it) => {
    const st = state[it.key] || 'todo';
    return h('button.tile.' + st, { type: 'button', onclick: () => onSet(it.key, cycle[st]) },
      h('span.st', st === 'done' ? icon('check', 16) : st === 'doing' ? icon('clock', 16) : icon('plus', 16)),
      h('span', h('b', it.title), h('small', st === 'done' ? 'آماده' : st === 'doing' ? 'در حال انجام' : it.role ? roleOf(it.role).title : 'باید انجام شود')));
  }));
}

export function captions(store, p) {
  const st = store.settings();
  const sp = store.list('speakers', (s) => s.pid === p.id && !s.declined).map((s) => s.name.replace(/\s*\(نمونه\)/, ''));
  const url = pageUrl('p.html', { p: p.slug });
  const short = `🔹 ${p.title}\n${p.valueLine || p.subtitle || ''}\n📅 ${jdate(p.date)}${p.time ? ' · ' + p.time : ''}\n📍 ${p.venue?.name || ''}\nثبت‌نام: ${url}\n#${(st.officeName || '').replace(/\s+/g, '_')}`;
  const long = [`✨ ${p.title}`, p.subtitle, '', p.valueLine, '',
    p.problems?.length ? 'برای سازمان‌هایی که با این پرسش‌ها روبه‌رو هستند:\n' + p.problems.map((x) => '• ' + x).join('\n') : '',
    p.outcomes?.length ? '\nپس از این برنامه:\n' + p.outcomes.map((x) => '✅ ' + x).join('\n') : '',
    sp.length ? '\nبا حضور: ' + sp.join('، ') : '',
    `\n📅 ${jdate(p.date)} · ${p.time || ''}\n📍 ${p.venue?.name || ''}`,
    `\n${st.officeName || ''}\n${st.parent || ''}`, `\nاطلاعات بیشتر و ثبت‌نام: ${url}`].filter((x) => x !== undefined).join('\n');
  return { short, long };
}

export function promo({ store, p, save }) {
  const cap = captions(store, p);
  const ch = { ...(p.channels || {}) };
  return h('div.layout.two',
    h('div.stack',
      h('div.card', h('div.card-head', icon('megaphone'), h('h3', 'ست تبلیغاتی'), h('small.muted.more', 'برای تغییر وضعیت بزنید')),
        tiles(PROMO_KIT, p.promo || {}, (k, v) => save({ promo: { ...(p.promo || {}), [k]: v } }))),
      h('div.card', h('div.card-head', icon('copy'), h('h3', 'متن آماده‌ی انتشار')),
        h('p.muted.small', 'از داده‌های طراحی ساخته می‌شود؛ پس از هر تغییر در طراحی، متن هم به‌روز است.'),
        h('div.stack',
          h('div.field', h('label', 'کوتاه (کانال‌ها و استوری)'), textarea({ rows: 6, value: cap.short, readonly: true }), h('button.btn.btn-sm', { style: { justifySelf: 'start' }, onclick: () => copyText(cap.short) }, icon('copy', 16), 'کپی')),
          h('div.field', h('label', 'بلند (پست و پیام به منابع انسانی)'), textarea({ rows: 12, value: cap.long, readonly: true }), h('button.btn.btn-sm', { style: { justifySelf: 'start' }, onclick: () => copyText(cap.long) }, icon('copy', 16), 'کپی'))))),
    h('div.stack',
      h('div.card', h('div.card-head', icon('link'), h('h3', 'کانال‌ها و پیوندها')),
        h('div.stack', CHANNELS.map((c) => { const i = input({ value: ch[c] || '', dir: 'ltr', placeholder: 'پیوند یا شناسه' }); i.dataset.bind = p.id + ':ch:' + c; i.onchange = () => save({ channels: { ...(p.channels || {}), [c]: i.value.trim() } }); return field(c, i); }))),
      h('div.card', h('div.card-head', icon('clock'), h('h3', 'زمان‌بندی انتشار')),
        h('div.list', [[-21, 'اعلام اولیه + پوستر'], [-14, 'معرفی اساتید (کارت‌ها)'], [-7, 'کلیپ و یادآوری ظرفیت'], [-3, 'آخرین فرصت ثبت‌نام'], [-1, 'یادآوری به ثبت‌نام‌کنندگان'], [1, 'گزارش تصویری و تشکر']].map(([d, t]) =>
          h('div.li', h('span.li-ic', fa(Math.abs(d))), h('span.li-main', h('b', t), h('small', jdate(addDays(p.date, d)) + ' · ' + relDay(daysUntil(addDays(p.date, d)))))))))));
}

// ---------------------------------------------------------------- participant page
export function page({ store, p, save }) {
  const url = pageUrl('p.html', IS_LAB || store.mode !== 'online' ? { local: p.id } : { p: p.slug });
  const slug = input({ value: p.slug || '', dir: 'ltr' }); slug.dataset.bind = p.id + ':slug';
  slug.onchange = () => save({ slug: slug.value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') });
  const pub = h('input', { type: 'checkbox', checked: !!p.published, onchange: (e) => save({ published: e.target.checked }, e.target.checked ? 'صفحه‌ی شرکت‌کنندگان منتشر شد' : 'صفحه از انتشار خارج شد') });
  const frame = h('iframe', { src: url, title: 'پیش‌نمایش صفحه', style: { width: '100%', height: '72vh', border: '1px solid var(--line)', borderRadius: '22px', background: '#fff' }, loading: 'lazy' });
  return h('div.layout.two',
    h('div.stack', frame),
    h('div.stack',
      h('div.card', h('div.card-head', icon('eye'), h('h3', 'صفحه‌ی اختصاصی شرکت‌کنندگان')),
        h('p.muted.small', 'هر آنچه شرکت‌کننده باید ببیند و بداند: ارزش دوره، چرا شرکت کند، اساتید، برنامه‌ی زمانی، محل، قیمت، مدرک، پرسش‌های پرتکرار و پیوند ثبت‌نام. محتوا از بخش «طراحی» و «اساتید» می‌آید.'),
        h('div.stack',
          h('label.check', pub, 'منتشر شود (برای عموم با پیوند قابل‌دیدن)'),
          field('نشانی کوتاه (لاتین)', slug),
          h('div.linkbox', h('code', url), h('button.icon-btn.sm', { 'aria-label': 'کپی', onclick: () => copyText(url) }, icon('copy', 16)), h('a.icon-btn.sm', { href: url, target: '_blank', rel: 'noopener', 'aria-label': 'باز کردن' }, icon('external', 16))),
          store.mode !== 'online' ? h('p.hint', 'در حالت محلی، پیش‌نمایش فقط در همین مرورگر دیده می‌شود. پس از ورود تیم، پیوند عمومی فعال است.') : null)),
      h('div.card', h('div.card-head', icon('check'), h('h3', 'چک‌لیست کیفیت صفحه')),
        h('div.list', [
          [p.valueLine, 'ارزش در یک جمله'], [p.whyAttend?.length >= 3, 'حداقل ۳ دلیل انگیزه‌بخش'], [store.list('speakers', (s) => s.pid === p.id && s.bio).length, 'بیوگرافی اساتید'],
          [store.list('agenda', { pid: p.id }).length, 'برنامه‌ی زمانی'], [p.venue?.name, 'محل برگزاری'], [p.faq?.length, 'پرسش‌های پرتکرار'], [enrollment(store, p).form, 'فرم ثبت‌نام'],
        ].map(([ok, t]) => h('div.li', h('span.li-ic' + (ok ? '.ok' : '.warn'), icon(ok ? 'check' : 'alert', 16)), h('span.li-main', h('b', t))))))));
}

// ---------------------------------------------------------------- forms
export function forms({ store, p }) {
  const list = store.list('forms', { pid: p.id });
  return h('div.stack',
    h('div.row.between', h('div', h('h3', 'فرم‌ها، آزمون‌ها و نظرسنجی‌های این برنامه'), h('p.muted.small', 'ثبت‌نام، نیازسنجی، رأی‌گیری زنده، دلفی، آزمون و نظرسنجی پایانی.')),
      h('a.btn.btn-primary', { href: '#/forms?new=1&pid=' + p.id }, icon('plus', 18), 'فرم تازه')),
    list.length ? h('div.cards', list.map((f) => {
      const n = store.list('responses', { formId: f.id }).length;
      return h('a.pcard', { href: '#/forms/' + f.id, style: { '--hue': 260 } }, h('div.pcard-top', h('div.pcard-title', h('h3', f.title), h('p', f.kind)), h('div.countdown', h('b', fa(n)), h('small', 'پاسخ'))), h('div.pcard-meta', chip(f.status === 'open' ? 'باز' : f.status === 'closed' ? 'بسته' : 'پیش‌نویس', f.status === 'open' ? 'ok' : '')));
    })) : h('div.card', empty('فرمی برای این برنامه نیست', 'از قالب‌ها شروع کنید: ثبت‌نام، رأی‌گیری سریع، آزمون یا نظرسنجی پایانی.')));
}

// ---------------------------------------------------------------- after
export function after({ store, p, save }) {
  const mats = store.list('materials', { pid: p.id });
  const addMat = () => {
    const t = input({ placeholder: 'عنوان (مثلاً اسلاید جلسه‌ی اول)' }); const u = input({ dir: 'ltr', placeholder: 'https://…' });
    const pubc = h('input', { type: 'checkbox', checked: true });
    modal({ title: 'جزوه یا منبع تازه', body: h('div.stack', field('عنوان', t), field('پیوند', u), h('label.check', pubc, 'روی صفحه‌ی شرکت‌کنندگان نمایش داده شود')), actions: [{ label: 'انصراف' }, { label: 'افزودن', kind: 'primary', onClick: () => { if (!t.value.trim()) return false; store.put('materials', { pid: p.id, title: t.value.trim(), url: u.value.trim(), public: pubc.checked }); } }] });
  };
  const community = input({ value: p.communityUrl || '', dir: 'ltr', placeholder: 'پیوند گروه یا کانال هم‌دوره‌ای‌ها' }); community.dataset.bind = p.id + ':community';
  community.onchange = () => save({ communityUrl: community.value.trim() });
  return h('div.layout.two',
    h('div.stack',
      h('div.card', h('div.card-head', icon('award'), h('h3', 'پس از اجرا'), h('small.muted.more', 'برای تغییر وضعیت بزنید')), tiles(AFTER_KIT, p.after || {}, (k, v) => save({ after: { ...(p.after || {}), [k]: v } }))),
      h('div.card', h('div.card-head', icon('book'), h('h3', 'جزوات و منابع'), h('button.btn.btn-sm.more', { onclick: addMat }, icon('plus', 16), 'افزودن')),
        mats.length ? h('div.list', mats.map((m) => h('div.li', h('span.li-ic', icon('book', 18)), h('span.li-main', h('b', m.title), h('small.ltr', m.url)), m.public ? chip('عمومی', 'ok') : chip('داخلی'), h('button.icon-btn.sm', { 'aria-label': 'حذف', onclick: () => store.remove('materials', m.id) }, icon('trash', 16))))) : h('p.muted.small', 'اسلاید، جزوه، ضبط و منابع تکمیلی را این‌جا بگذارید؛ روی صفحه‌ی شرکت‌کنندگان هم نمایش داده می‌شود.'),
        field('کانال ارتباطی پس از دوره', community)),
      h('div.card', h('div.card-head', icon('award'), h('h3', 'مدرک')),
        h('p', h('b', p.cert?.issuer || '—')), h('p.muted.small', 'مسئول پیگیری: ' + (p.cert?.contact || '—') + ' · ' + (p.cert?.phone || '')),
        h('a.btn.btn-sm.btn-ghost', { href: `#/p/${p.id}/design` }, 'ویرایش در طراحی'))),
    h('div.stack',
      h('div.card', h('div.card-head', icon('sparkle'), h('h3', 'درآمد بعدی: ایده‌های ضروری')),
        h('p.muted.small', 'فقط آنچه نداشتنش پشیمانی می‌آورد:'),
        h('div.list', REVENUE_IDEAS.map((r) => h('div.li', h('span.li-ic.ok', icon('bolt', 16)), h('span.li-main', h('b', r.title), h('small', r.why)))))),
      h('div.card', h('div.card-head', icon('users'), h('h3', 'CRM چابک')),
        h('p.muted.small', 'ثبت‌نام‌کنندگان را با یک لمس به «افراد و ارتباطات» ببرید تا برای دوره‌های بعد در دسترس باشند.'),
        h('button.btn', { onclick: () => importAttendees(store, p) }, icon('users', 18), 'انتقال شرکت‌کنندگان به CRM'))));
}

function importAttendees(store, p) {
  const en = enrollment(store, p);
  if (!en.form) { toast('فرم ثبت‌نامی برای این برنامه نیست'); return; }
  const qs = en.form.questions || [];
  const pick = (re) => qs.find((q) => re.test(q.title || '') || re.test(q.type))?.id;
  const nameQ = pick(/نام/), phoneQ = pick(/phone|تلفن|موبایل/), emailQ = pick(/email|ایمیل/), orgQ = pick(/سازمان|شرکت/);
  let n = 0;
  for (const r of store.list('responses', { formId: en.form.id })) {
    const a = r.answers || {};
    const name = a[nameQ]; if (!name) continue;
    if (store.list('contacts', (c) => c.name === name && (c.phone || '') === (a[phoneQ] || '')).length) continue;
    store.put('contacts', { name, phone: a[phoneQ] || '', email: a[emailQ] || '', org: a[orgQ] || '', stage: 'participant', tags: [p.title], programs: [p.id], source: 'ثبت‌نام' }, { silent: true });
    n++;
  }
  store.emit({ type: 'reset' });
  toast(fa(n) + ' نفر به CRM اضافه شد', 'ok');
}
