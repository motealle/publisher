// Program workspace: hero with countdown, tabs, overview (stage focus), tasks (kanban), design canvas.
import { h, icon, fa, jdate, jshort, daysUntil, relDay, dLabel, isoDay, chip, empty, avatar, modal, field, input, textarea, select, bound, toast, confirmBox, progressRing, money } from '../ui.js';
import { STAGES, ROLES, STATUS, FORMATS, formatOf, roleOf, stageOf } from '../catalog.js';
import { stageProgress, currentStage, overallProgress, health, programTasks, budgetSummary, enrollment } from '../model.js';
import { askDialog } from './desk.js';
import * as more from './program-more.js';

const TABS = [
  ['', 'نمای کلی', 'home'], ['design', 'طراحی', 'sparkle'], ['faculty', 'اساتید', 'mic'], ['team', 'تیم و نقش‌ها', 'users'],
  ['tasks', 'کارها', 'kanban'], ['agenda', 'برنامه‌ی زمانی', 'clock'], ['budget', 'بودجه', 'wallet'], ['promo', 'تبلیغات', 'megaphone'],
  ['page', 'صفحه‌ی شرکت‌کنندگان', 'eye'], ['forms', 'فرم‌ها', 'form'], ['after', 'پسانشست', 'award'],
];

export default function program(ctx) {
  const { store, parts } = ctx;
  const p = store.get('programs', parts[1]);
  if (!p) return { el: h('div.card', empty('برنامه پیدا نشد', '', h('a.btn', { href: '#/programs' }, 'بازگشت'))), title: 'برنامه' };
  const tab = parts[2] || '';
  const save = (fields, log) => store.patch('programs', p.id, fields, log ? { log } : undefined);
  const views = {
    '': overview, design, tasks,
    faculty: more.faculty, team: more.team, agenda: more.agenda, budget: more.budget,
    promo: more.promo, page: more.page, forms: more.forms, after: more.after,
  };
  const body = (views[tab] || overview)({ ...ctx, p, save, tab });
  const el = h('div', { style: { '--hue': p.hue ?? 214 } },
    hero(store, p),
    h('nav.tabs', { 'aria-label': 'بخش‌های برنامه', 'data-scroll-key': 'ptabs' }, TABS.map(([k, t, ic]) =>
      h('a' + (k === tab ? '.active' : ''), { href: `#/p/${p.id}${k ? '/' + k : ''}` }, icon(ic, 16), t))),
    body);
  return { el, title: p.title };
}

function hero(store, p) {
  const d = daysUntil(p.date);
  const fmt = formatOf(p.format);
  const cur = currentStage(store, p.id);
  const pct = overallProgress(store, p.id);
  const ring = progressRing(pct, 76, 7);
  ring.style.color = '#fff';
  ring.querySelector('.ring-label').style.color = '#fff';
  ring.querySelector('circle').setAttribute('stroke', 'rgba(255,255,255,.2)');
  return h('section.phero', h('div.phero-deco'),
    h('div.phero-grid',
      h('div.stack', { style: { gap: '8px' } },
        h('a.back', { href: '#/programs' }, icon('chevron', 14), 'برنامه‌ها'),
        h('h2', p.title),
        p.subtitle ? h('p', p.subtitle) : null,
        h('div.row', chip(fmt.icon + ' ' + fmt.title), p.org ? chip(p.org) : null, chip(jdate(p.date)), chip('مرحله: ' + cur.title))),
      h('div.row', { style: { gap: '16px' } },
        ring,
        h('div.bigcount', d == null ? null : d >= 0
          ? [h('div', h('b', fa(d)), h('small', 'روز مانده')), h('div', h('b', fa(Math.max(0, Math.ceil(d / 7)))), h('small', 'هفته'))]
          : [h('div', h('b', fa(-d)), h('small', 'روز از اجرا'))]))));
}

// ---------------------------------------------------------------- overview
function overview({ store, p, query }) {
  const stages = stageProgress(store, p.id);
  const cur = currentStage(store, p.id);
  const selKey = query.get('stage') || cur.key;
  const sel = stages.find((s) => s.key === selKey) || cur;
  const tasks = programTasks(store, p.id).filter((t) => t.stage === sel.key);
  const hl = health(store, p);
  const b = budgetSummary(store, p.id);
  const en = enrollment(store, p);
  const team = store.list('team', { pid: p.id });
  const decisions = store.list('decisions', (d) => d.pid === p.id);
  const log = store.list('log', { pid: p.id }).sort((a, b2) => b2.at.localeCompare(a.at)).slice(0, 6);

  const pipeline = h('div.pipeline', { 'data-scroll-key': 'pipe' }, stages.map((s, i) => h('button.stage' + (s.complete && s.total ? '.done' : '') + (s.key === cur.key ? '.now' : '') + (s.key === sel.key && s.key !== cur.key ? '.sel' : ''), {
    type: 'button', onclick: () => { location.hash = `#/p/${p.id}?stage=${s.key}`; },
  }, s.key === cur.key ? h('span.now-tag', 'اکنون') : null,
  h('span.num', s.complete && s.total ? icon('check', 16) : fa(i + 1)), h('b', s.title),
  h('small', dLabel(-s.from) + (s.to !== s.from ? ' تا ' + dLabel(-s.to) : '')),
  h('div.bar', h('i', { style: { width: s.pct + '%' } })))));

  const el = h('div.stack',
    pipeline,
    h('div.layout.two',
      h('div.stack',
        h('div.card.focus-card',
          h('div.card-head', icon(sel.icon), h('h3', (sel.key === cur.key ? 'مرحله‌ی فعلی: ' : 'مرحله: ') + sel.title), h('span.chip.chip-brand.more', fa(sel.done) + ' از ' + fa(sel.ess) + ' ضروری')),
          h('p.goal', h('b', 'هدف این مرحله: '), sel.goal),
          h('div', { style: { marginTop: '10px' } }, tasks.length ? tasks.map((t) => taskRow(store, t)) : empty('کاری در این مرحله نیست')),
          h('div.row', { style: { marginTop: '8px' } },
            h('button.btn.btn-sm', { onclick: () => taskDialog(store, { pid: p.id, stage: sel.key, due: isoDay(new Date()), status: 'todo', role: 'lead' }) }, icon('plus', 16), 'کار تازه در این مرحله'),
            h('a.btn.btn-sm.btn-ghost', { href: `#/p/${p.id}/tasks` }, 'کانبان کامل'))),
        hl.issues.length ? h('div.card', h('div.card-head', icon('bell'), h('h3', 'نیاز به توجه')), h('div.list', hl.issues.map((x) => h('div.li', h('span.li-ic' + (x.level === 'danger' ? '.danger' : x.level === 'warn' ? '.warn' : ''), icon('alert', 18)), h('span.li-main', h('b', x.text)))))) : null),
      h('div.stack',
        h('div.card', h('div.card-head', icon('target'), h('h3', 'در یک نگاه')),
          h('div.kpis', { style: { margin: 0 } },
            h('div.kpi', h('b', en.n ? fa(en.n) : '—'), h('span', 'ثبت‌نام' + (p.pricing?.min ? ' (حداقل ' + fa(p.pricing.min) + ')' : ''))),
            h('div.kpi' + (b.margin < 0 ? '.danger' : '.ok'), h('b', b.revenue ? fa(Math.round(b.margin / 1e6)) + 'م' : '—'), h('span', 'حاشیه (میلیون تومان)'))),
          p.valueLine ? h('p.goal', { style: { marginTop: '12px' } }, '«' + p.valueLine + '»') : null),
        h('div.card', h('div.card-head', icon('users'), h('h3', 'تیم'), h('a.btn.btn-sm.btn-ghost.more', { href: `#/p/${p.id}/team` }, 'مدیریت')),
          h('div.list', team.map((m) => h('div.li', avatar(m.name || roleOf(m.role).title, null, 32), h('span.li-main', h('b', m.name || 'نیازمند نیرو'), h('small', roleOf(m.role).title)), m.status === 'confirmed' ? chip('قطعی', 'ok') : m.status === 'asked' ? chip('در انتظار پاسخ', 'warn') : chip('خالی', 'danger'))))),
        h('div.card', h('div.card-head', icon('gavel'), h('h3', 'پرسش‌های مهم'), h('button.btn.btn-sm.more', { onclick: () => askDialog(store, p.id) }, icon('plus', 16), 'پرسش')),
          decisions.length ? h('div.list', decisions.map((d) => h('a.li', { href: '#/desk' }, h('span.li-ic' + (d.status === 'decided' ? '.ok' : '.warn'), icon(d.status === 'decided' ? 'check' : 'clock', 18)), h('span.li-main', h('b', d.question), h('small', d.status === 'decided' ? 'پاسخ: ' + (d.options?.find((o) => o.key === d.choice)?.label || '') : 'منتظر پاسخ')))))
            : h('p.muted.small', 'پرسشی ثبت نشده است.')),
        log.length ? h('div.card', h('div.card-head', icon('route'), h('h3', 'سابقه')), h('div.log', log.map((l) => h('div', h('time', jshort(l.at)), h('span', l.text + ' — ' + l.who))))) : null)));
  return el;
}

// ---------------------------------------------------------------- tasks
export function taskRow(store, t) {
  const today = isoDay(new Date());
  const late = t.status !== 'done' && t.due && t.due < today;
  return h('div.task' + (t.status === 'done' ? '.done' : ''),
    h('button.tcheck', { type: 'button', 'aria-label': t.status === 'done' ? 'برگرداندن' : 'انجام شد', onclick: () => toggleDone(store, t) }, icon('check', 16)),
    h('div', { style: { minWidth: 0 } },
      h('div.ttitle', { onclick: () => taskDialog(store, t), role: 'button', tabindex: 0, onkeydown: (e) => { if (e.key === 'Enter') taskDialog(store, t); } }, t.title, t.ess ? h('span.ess', { title: 'ضروری (دروازه‌ی مرحله)' }, ' ●') : null),
      h('div.tmeta',
        h('span', roleOf(t.role).icon + ' ' + (t.owner || roleOf(t.role).title)),
        t.due ? h('span' + (late ? '.late' : ''), '· ' + jshort(t.due) + ' (' + relDay(daysUntil(t.due)) + ')') : null,
        t.approver ? h('span', '· تأیید: ' + roleOf(t.approver).title) : null,
        t.reviewNote ? h('span', '· «' + t.reviewNote + '»') : null)),
    t.status === 'review' ? chip('منتظر تأیید', 'accent') : t.status === 'doing' ? chip('در حال انجام', 'brand') : h('span'));
}

function toggleDone(store, t) {
  if (t.status === 'review') { toast('این مورد منتظر تأیید در پرسش‌های مهم است.'); return; }
  if (t.status !== 'done' && t.approval && store.user?.role !== 'director' && store.user?.role !== 'doctor') {
    store.patch('tasks', t.id, { status: 'review' }, { log: 'برای تأیید فرستاده شد: ' + t.title });
    toast('این مورد نیاز به تأیید مسئول دفتر دارد؛ به پرسش‌های مهم رفت.', 'info', 4000);
    return;
  }
  const done = t.status !== 'done';
  store.patch('tasks', t.id, { status: done ? 'done' : 'todo', doneAt: done ? new Date().toISOString() : null }, { log: (done ? 'انجام شد: ' : 'بازگشایی: ') + t.title });
}

export function taskDialog(store, t) {
  const rec = { ...t };
  const title = input({ value: rec.title || '' });
  const stage = select(STAGES.map((s) => [s.key, s.title]), rec.stage);
  const role = select(ROLES.map((r) => [r.key, r.icon + ' ' + r.title]), rec.role);
  const owner = input({ value: rec.owner || '', placeholder: 'نام فرد' });
  const due = input({ type: 'date', value: rec.due || '' });
  const status = select(Object.entries(STATUS).map(([k, v]) => [k, v.title]), rec.status || 'todo');
  const approver = select([['', 'نیاز به تأیید ندارد'], ['lead', 'مدیر برنامه'], ['chair', 'دبیر علمی'], ['director', 'مسئول دفتر']], rec.approver || '');
  const ess = h('input', { type: 'checkbox', checked: !!rec.ess });
  const notes = textarea({ rows: 3, value: rec.notes || '', placeholder: 'جزئیات، پیوند فایل، نتیجه…' });
  const actions = [{ label: 'انصراف' }];
  if (rec.id) actions.unshift({ label: 'حذف', kind: 'ghost', onClick: async () => { if (await confirmBox('این کار حذف شود؟', { ok: 'حذف', danger: true })) { store.remove('tasks', rec.id, { log: 'حذف کار: ' + rec.title }); return true; } return false; } });
  actions.push({ label: 'ذخیره', kind: 'primary', onClick: () => {
    if (!title.value.trim()) { toast('عنوان لازم است', 'error'); return false; }
    const fields = { title: title.value.trim(), stage: stage.value, role: role.value, owner: owner.value.trim(), due: due.value, status: status.value, approver: approver.value, approval: !!approver.value, ess: ess.checked, notes: notes.value };
    store.put('tasks', { ...rec, ...fields }, { log: (rec.id ? 'ویرایش کار: ' : 'کار تازه: ') + fields.title });
  } });
  modal({ title: rec.id ? 'ویرایش کار' : 'کار تازه', body: h('div.stack',
    field('عنوان', title),
    h('div.grid-2', field('مرحله', stage), field('نقش مسئول', role), field('فرد پیگیر', owner), field('موعد', due), field('وضعیت', status), field('تأییدکننده', approver)),
    h('label.check', ess, 'ضروری (تا انجام نشود مرحله بسته نمی‌شود)'),
    field('یادداشت', notes),
    role.value ? h('p.hint', roleOf(role.value).mission || '') : null), actions });
}

function tasks({ store, p, query }) {
  const view = query.get('v') || 'board';
  const roleF = query.get('role') || '';
  let all = programTasks(store, p.id);
  if (roleF) all = all.filter((t) => t.role === roleF);
  const setQ = (k, v) => { const q = new URLSearchParams(query); v ? q.set(k, v) : q.delete(k); location.hash = `#/p/${p.id}/tasks?${q}`; };
  const roles = [...new Set(programTasks(store, p.id).map((t) => t.role))];
  const head = h('div.row.between', { style: { marginBottom: '14px' } },
    h('div.seg', [['board', 'کانبان'], ['stage', 'بر اساس مرحله'], ['time', 'گاه‌شمار']].map(([k, t]) => h('button' + (k === view ? '.on' : ''), { onclick: () => setQ('v', k) }, t))),
    h('div.row',
      select([['', 'همه‌ی نقش‌ها'], ...roles.map((r) => [r, roleOf(r).title])], roleF, { class: 'inp', style: 'width:auto', onchange: (e) => setQ('role', e.target.value) }),
      h('button.btn.btn-primary', { onclick: () => taskDialog(store, { pid: p.id, stage: currentStage(store, p.id).key, status: 'todo', role: 'lead', due: isoDay(new Date()) }) }, icon('plus', 18), 'کار تازه')));

  let body;
  if (view === 'stage') {
    body = h('div.stack', STAGES.map((s) => {
      const list = all.filter((t) => t.stage === s.key);
      if (!list.length) return null;
      return h('div.card', h('div.card-head', icon(s.icon), h('h3', s.title), h('small.muted.more', fa(list.filter((t) => t.status === 'done').length) + '/' + fa(list.length))), list.map((t) => taskRow(store, t)));
    }));
  } else if (view === 'time') {
    const groups = {};
    for (const t of all) { const d = daysUntil(t.due); const k = t.status === 'done' ? 'z' : d < 0 ? 'a' : d <= 7 ? 'b' : d <= 30 ? 'c' : 'd'; (groups[k] ||= []).push(t); }
    const names = { a: 'از موعد گذشته', b: 'این هفته', c: 'این ماه', d: 'بعدتر', z: 'انجام‌شده' };
    body = h('div.stack', Object.keys(names).filter((k) => groups[k]).map((k) => h('div.card', h('div.card-head', h('h3', names[k]), h('small.muted.more', fa(groups[k].length))), groups[k].map((t) => taskRow(store, t)))));
  } else {
    body = h('div.kanban', { 'data-scroll-key': 'kanban' }, Object.entries(STATUS).map(([k, v]) => {
      const list = all.filter((t) => (t.status || 'todo') === k);
      const col = h('div.kcol', { dataset: { status: k } },
        h('div.kcol-head', h('span.chip.chip-' + (v.color === 'ink' ? '' : v.color), v.title), h('span.count', fa(list.length))),
        (query.get('all') ? list : (k === 'done' ? list.slice(-6).reverse() : list.slice(0, 8))).map((t) => kcard(store, t)),
        !query.get('all') && list.length > (k === 'done' ? 6 : 8) ? h('button.btn.btn-sm.btn-ghost', { onclick: () => setQ('all', '1') }, '+ ' + fa(list.length - (k === 'done' ? 6 : 8)) + ' مورد دیگر') : null);
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', () => col.classList.remove('over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('over');
        const id = e.dataTransfer.getData('text/plain'); const t = store.get('tasks', id);
        if (t && t.status !== k) {
          if (k === 'done' && t.approval && t.status !== 'review') { store.patch('tasks', id, { status: 'review' }, { log: 'برای تأیید فرستاده شد: ' + t.title }); toast('نیاز به تأیید مسئول دفتر دارد؛ در ستون «منتظر تأیید» قرار گرفت.'); }
          else store.patch('tasks', id, { status: k }, { log: `«${t.title}» → ${v.title}` });
        }
      });
      return col;
    }));
  }
  return h('div', head, body);
}

function kcard(store, t) {
  const today = isoDay(new Date());
  const late = t.status !== 'done' && t.due < today;
  const statuses = Object.keys(STATUS);
  const idx = statuses.indexOf(t.status || 'todo');
  const c = h('div.kcard', { draggable: 'true', onclick: () => taskDialog(store, t) },
    h('div.row', chip(stageOf(t.stage).short, stageOf(t.stage).color), t.ess ? h('span.ess', { title: 'ضروری' }, '●') : null),
    h('b', t.title),
    h('div.row', h('span', roleOf(t.role).icon + ' ' + (t.owner || roleOf(t.role).title)), h('span' + (late ? '.chip.chip-danger' : ''), jshort(t.due))),
    h('div.row', { style: { justifyContent: 'space-between' } },
      idx > 0 ? h('button.icon-btn.sm', { 'aria-label': 'مرحله‌ی قبل', onclick: (e) => { e.stopPropagation(); store.patch('tasks', t.id, { status: statuses[idx - 1] }); } }, icon('chevron', 16, 'flip')) : h('span'),
      idx < statuses.length - 1 ? h('button.icon-btn.sm', { 'aria-label': 'مرحله‌ی بعد', onclick: (e) => { e.stopPropagation(); const nx = statuses[idx + 1]; if (nx === 'done' && t.approval && t.status !== 'review') { store.patch('tasks', t.id, { status: 'review' }); toast('به پرسش‌های مهم رفت'); } else store.patch('tasks', t.id, { status: nx }); } }, icon('chevron', 16)) : h('span')));
  c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', t.id); c.classList.add('dragging'); });
  c.addEventListener('dragend', () => c.classList.remove('dragging'));
  return c;
}

// ---------------------------------------------------------------- design canvas
function listEditor(items, onSave, placeholder) {
  const wrap = h('div.listedit');
  const draw = () => {
    wrap.replaceChildren(...items.map((v, i) => {
      const inp = input({ value: v, placeholder });
      inp.dataset.bind = 'list:' + placeholder + ':' + i;
      inp.onchange = () => { items[i] = inp.value; onSave(items.filter((x) => x.trim())); };
      return h('div.row', inp, h('button.icon-btn.sm', { 'aria-label': 'حذف', onclick: () => { items.splice(i, 1); onSave(items); draw(); } }, icon('close', 16)));
    }), h('button.btn.btn-sm.btn-ghost', { style: { justifySelf: 'start' }, onclick: () => { items.push(''); draw(); wrap.querySelectorAll('input')[items.length - 1]?.focus(); } }, icon('plus', 16), 'افزودن'));
  };
  draw();
  return wrap;
}

function design({ store, p, save }) {
  const b = (key, el, parse) => bound(p, key, (f) => save(f), el, parse);
  const nested = (obj, key, el, parse = (v) => v) => {
    el.value = p[obj]?.[key] ?? '';
    el.dataset.bind = p.id + ':' + obj + '.' + key;
    el.addEventListener('change', () => save({ [obj]: { ...(p[obj] || {}), [key]: parse(el.value) } }));
    return el;
  };
  const numParse = (v) => Number(String(v).replace(/[^\d.]/g, '')) || 0;
  const fmtSel = select(FORMATS.map((f) => [f.key, f.icon + ' ' + f.title]), p.format);
  b('format', fmtSel);
  const priceModel = select([['package', 'قرارداد سازمانی (بسته)'], ['seat', 'فروش هر نفر'], ['free', 'رایگان / دعوتی']], p.pricing?.model);
  const el = h('div.layout.two',
    h('div.stack',
      h('div.card', h('div.card-head', icon('sparkle'), h('h3', 'هسته‌ی طراحی'), h('span.muted.small.more', 'با مسئول دفتر، دونفره')),
        h('div.stack',
          field('عنوان', b('title', input())),
          field('زیرعنوان', b('subtitle', input())),
          h('div.grid-2', field('قالب', fmtSel), field('سازمان هدف', b('org', input()))),
          field('مخاطب دقیق', b('audience', input())),
          field('ارزش در یک جمله', b('valueLine', textarea({ rows: 2 }))),
          h('div.field', h('label', 'مسئله‌های سازمان هدف (محتوا حول این‌ها تولید می‌شود)'), listEditor([...(p.problems || [])], (v) => save({ problems: v }), 'یک مسئله')),
          h('div.field', h('label', 'خروجی‌های یادگیری (پس از دوره چه کاری می‌توانند بکنند؟)'), listEditor([...(p.outcomes || [])], (v) => save({ outcomes: v }), 'یک خروجی')))),
      h('div.card', h('div.card-head', icon('eye'), h('h3', 'برای شرکت‌کنندگان')),
        h('div.stack',
          h('div.field', h('label', 'چرا شرکت کنم؟'), listEditor([...(p.whyAttend || [])], (v) => save({ whyAttend: v }), 'یک دلیل انگیزه‌بخش')),
          h('div.field', h('label', 'همراه داشته باشید'), listEditor([...(p.bring || [])], (v) => save({ bring: v }), 'یک مورد')),
          faqEditor(p, save)))),
    h('div.stack',
      h('div.card', h('div.card-head', icon('calendar'), h('h3', 'زمان و مکان')),
        h('div.stack',
          h('div.grid-2', field('روز اجرا', b('date', input({ type: 'date' })), jdate(p.date)), field('ساعت', b('time', input({ placeholder: '۹ تا ۱۳' })))),
          field('محل برگزاری', nested('venue', 'name', input())),
          field('نشانی', nested('venue', 'address', input())),
          h('div.grid-2', field('پیوند نقشه', nested('venue', 'map', input({ dir: 'ltr', placeholder: 'https://…' }))), field('ظرفیت', nested('venue', 'capacity', input({ inputmode: 'numeric' }), numParse))))),
      h('div.card', h('div.card-head', icon('wallet'), h('h3', 'قیمت'), h('button.btn.btn-sm.more', { onclick: () => priceDecision(store, p) }, icon('gavel', 16), 'پرسش مهم: مبلغ')),
        h('div.stack',
          field('مدل قیمت‌گذاری', nested('pricing', 'model', priceModel)),
          h('div.grid-2',
            field('مبلغ قرارداد سازمانی (تومان)', nested('pricing', 'package', input({ inputmode: 'numeric' }), numParse), money(p.pricing?.package)),
            field('قیمت هر نفر (تومان)', nested('pricing', 'seat', input({ inputmode: 'numeric' }), numParse), money(p.pricing?.seat)),
            field('حداقل نفرات (برو/نرو)', nested('pricing', 'min', input({ inputmode: 'numeric' }), numParse)),
            field('ظرفیت هدف', nested('pricing', 'seats', input({ inputmode: 'numeric' }), numParse))))),
      h('div.card', h('div.card-head', icon('award'), h('h3', 'مدرک دوره')),
        h('div.stack',
          field('مرجع صدور', nested('cert', 'issuer', input())),
          h('div.grid-2', field('مسئول پیگیری', nested('cert', 'contact', input())), field('تلفن پیگیری', nested('cert', 'phone', input({ dir: 'ltr' })))),
          field('وضعیت', nested('cert', 'status', select([['planned', 'برنامه‌ریزی‌شده'], ['requested', 'درخواست به مرجع'], ['approved', 'تأیید مرجع'], ['issued', 'صادر شد'], ['delivered', 'تحویل شد']], p.cert?.status))),
          h('p.hint', 'شرط دریافت مدرک (مثلاً حضور کامل و ارائه‌ی پروژه) را در پرسش‌های پرتکرار بنویسید.'))),
      h('div.card', h('div.card-head', icon('settings'), h('h3', 'وضعیت برنامه')),
        h('div.row',
          h('button.btn.btn-sm', { onclick: () => save({ status: p.status === 'archived' ? 'active' : 'archived' }, p.status === 'archived' ? 'بازگردانی از بایگانی' : 'بایگانی شد') }, p.status === 'archived' ? 'بازگردانی' : 'بایگانی'),
          h('button.btn.btn-sm.btn-ghost', { onclick: async () => {
            if (!(await confirmBox('برنامه و همه‌ی کارها، اساتید، بودجه و برنامه‌ی زمانی آن حذف شود؟ این کار برگشت‌پذیر نیست.', { ok: 'حذف کامل', danger: true }))) return;
            for (const c of ['tasks', 'speakers', 'team', 'budget', 'agenda', 'decisions', 'materials']) for (const r of store.list(c, { pid: p.id })) store.remove(c, r.id);
            store.remove('programs', p.id, { log: 'حذف برنامه: ' + p.title });
            location.hash = '#/programs';
          } }, icon('trash', 16), 'حذف')))));
  return el;
}

function faqEditor(p, save) {
  const items = (p.faq || []).map((x) => ({ ...x }));
  const wrap = h('div.field', h('label', 'پرسش‌های پرتکرار'));
  const list = h('div.stack', { style: { gap: '8px' } });
  const draw = () => list.replaceChildren(...items.map((f, i) => {
    const q = input({ value: f.q, placeholder: 'پرسش' }); const a = textarea({ rows: 2, value: f.a, placeholder: 'پاسخ' });
    q.onchange = a.onchange = () => { items[i] = { q: q.value, a: a.value }; save({ faq: items.filter((x) => x.q) }); };
    return h('div.card', { style: { padding: '10px', boxShadow: 'none' } }, h('div.row', q, h('button.icon-btn.sm', { onclick: () => { items.splice(i, 1); save({ faq: items }); draw(); } }, icon('close', 16))), a);
  }), h('button.btn.btn-sm.btn-ghost', { style: { justifySelf: 'start' }, onclick: () => { items.push({ q: '', a: '' }); draw(); } }, icon('plus', 16), 'پرسش تازه'));
  draw();
  wrap.append(list);
  return wrap;
}

function priceDecision(store, p) {
  const base = Number(p.pricing?.model === 'seat' ? p.pricing?.seat : p.pricing?.package) || 0;
  const b = budgetSummary(store, p.id);
  const unit = p.pricing?.model === 'seat' ? 'هر نفر' : 'قرارداد';
  const suggest = base ? [0.85, 1, 1.2].map((k) => Math.round((base * k) / 1e6) * 1e6) : b.cost ? [1.4, 1.7, 2].map((k) => Math.round((b.cost * k) / 1e6) * 1e6) : [];
  if (!suggest.length) { toast('ابتدا قیمت پایه یا هزینه‌ها را ثبت کنید تا گزینه‌ها پیشنهاد شود.'); return; }
  store.put('decisions', {
    pid: p.id, question: `قیمت ${unit} برای «${p.title}» کدام باشد؟`,
    context: b.cost ? `برآورد هزینه‌ی فعلی ${money(b.cost)} است.` : '',
    options: suggest.map((v, i) => ({ key: 'o' + i, label: money(v), note: b.cost && p.pricing?.model !== 'seat' ? 'حاشیه ' + money(v - b.cost) : '' })),
    status: 'open', asked: new Date().toISOString(),
  }, { log: 'پرسش مهم: مبلغ' });
  toast('سه گزینه‌ی قیمت به پرسش‌های مهم رفت', 'ok');
}
