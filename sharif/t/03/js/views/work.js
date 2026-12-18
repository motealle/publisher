// Work (03): one place to run the team's work, in three views of the same tasks.
//  • تخته (board): 4 status columns. Desktop: all four fit the width (no horizontal scroll).
//    Phone (Trello mobile pattern, without sideways scrolling): one column at a time, tabs with
//    counts on top, swipe left/right to change column, «انتقال» sheet to move a card.
//  • زمان‌بندی (timeline / Gantt): bars per task in stage colour, today line, event day in red;
//    always fits the screen width.
//  • کارهای من (my list): overdue → this week → later, one tap to finish.
// Every task opens a sheet with status, owner, dates, checklist and a comment thread.
import { h, icon, fa, jshort, jdate, isoDay, addDays, daysUntil, relDay, chip, modal, field, input, textarea, select, toast, confirmBox, timeAgo, avatar, empty } from '../ui.js';
import { STAGES, ROLES, STATUS, roleOf, stageOf } from '../catalog.js';
import { programTasks, taskActive, currentStage } from '../model.js';

const COLS = Object.keys(STATUS); // todo doing review done
const SHAPE = { todo: 'ring', doing: 'half', review: 'dash', done: 'fill' };
const VIEW_KEY = 'sharif-work-view';
const COL_KEY = 'sharif-work-col';
const ME_KEY = 'sharif-me';

export function whoAmI(store) {
  try { return localStorage.getItem(ME_KEY) || store.whoami(); } catch { return store.whoami(); }
}

function people(store, pid) {
  const names = new Set();
  for (const t of store.list('tasks', { pid })) if (t.owner) names.add(t.owner);
  for (const m of store.list('team', { pid })) if (m.name) names.add(m.name);
  names.add(store.whoami());
  return [...names].filter(Boolean).sort((a, b) => a.localeCompare(b, 'fa'));
}

const shapeDot = (status) => h('i.sdot.s-' + (SHAPE[status] || 'ring'), { 'aria-hidden': 'true' });

/** Work area for one program. `base` is the hash prefix of the host page (e.g. `p/ID/tasks`). */
export function workArea({ store, p, query, base }) {
  const stored = (() => { try { return localStorage.getItem(VIEW_KEY); } catch { return null; } })();
  const view = query.get('v') || stored || 'board';
  const q = (query.get('q') || '').trim();
  const who = query.get('who') || '';
  const essOnly = query.get('ess') === '1';
  const setQ = (k, v) => {
    const nq = new URLSearchParams(query);
    v ? nq.set(k, v) : nq.delete(k);
    if (k === 'v') { try { localStorage.setItem(VIEW_KEY, v); } catch {} }
    location.hash = '#/' + base + (nq.toString() ? '?' + nq : '');
  };
  let all = programTasks(store, p.id).filter((t) => taskActive(t, p));
  if (q) all = all.filter((t) => (t.title + ' ' + (t.owner || '') + ' ' + (t.notes || '')).includes(q));
  if (who) all = all.filter((t) => (t.owner || roleOf(t.role).title) === who);
  if (essOnly) all = all.filter((t) => t.ess);

  const today = isoDay(new Date());
  const late = all.filter((t) => t.status !== 'done' && t.due && t.due < today).length;
  const doing = all.filter((t) => t.status === 'doing').length;
  const review = all.filter((t) => t.status === 'review').length;
  const doneN = all.filter((t) => t.status === 'done').length;

  const views = [['board', 'تخته', 'kanban'], ['timeline', 'زمان‌بندی', 'gantt'], ['mine', 'کارهای من', 'checks']];
  const search = h('input.inp.work-search', { type: 'search', placeholder: 'جست‌وجوی کار…', value: q, 'aria-label': 'جست‌وجوی کار',
    onchange: (e) => setQ('q', e.target.value.trim()) });
  const whoSel = select([['', 'همه‌ی افراد'], ...people(store, p.id).map((n) => [n, n])], who, { class: 'inp work-who', 'aria-label': 'فیلتر فرد', onchange: (e) => setQ('who', e.target.value) });

  const head = h('div.work-head',
    h('div.seg.work-views', { role: 'tablist' }, views.map(([k, t, ic]) => h('button' + (k === view ? '.on' : ''), { role: 'tab', 'aria-selected': k === view ? 'true' : 'false', onclick: () => setQ('v', k) }, icon(ic, 16), h('span', t)))),
    h('div.work-tools', search, whoSel,
      h('button.btn.btn-sm' + (essOnly ? '.on' : ''), { title: 'فقط کارهای ضروری', 'aria-pressed': essOnly ? 'true' : 'false', onclick: () => setQ('ess', essOnly ? '' : '1') }, h('span.ess', '●'), 'ضروری'),
      h('button.btn.btn-primary.btn-sm', { onclick: () => taskSheet(store, { pid: p.id, stage: currentStage(store, p.id).key, status: 'todo', role: 'lead', owner: whoAmI(store), due: addDays(new Date(), 3) }) }, icon('plus', 16), 'کار تازه')));

  const pulse = h('div.work-pulse',
    h('span', h('b', fa(all.length - doneN)), ' باز'),
    h('span', h('b', fa(doing)), ' در دست'),
    review ? h('span', h('b', fa(review)), ' منتظر تأیید') : null,
    late ? h('span.late', h('b', fa(late)), ' عقب') : h('span.ok', icon('check', 14), ' بدون عقب‌افتادگی'),
    h('span.muted', fa(doneN) + ' انجام‌شده'));

  const body = view === 'timeline' ? timeline(store, p, all) : view === 'mine' ? mine(store, p, all) : board(store, p, all, query);
  return h('div.work', head, pulse, body);
}

// ---------------------------------------------------------------- board
function board(store, p, all, query) {
  const today = isoDay(new Date());
  const horizon = addDays(new Date(), 21);
  let active = (() => { try { return sessionStorage.getItem(COL_KEY) || 'todo'; } catch { return 'todo'; } })();
  const showAll = query.get('all') === '1';
  const wrap = h('div.board', { dataset: { active } });

  const tabs = h('div.board-tabs', { role: 'tablist', 'aria-label': 'ستون‌های تخته' }, COLS.map((k) => {
    const n = all.filter((t) => (t.status || 'todo') === k).length;
    return h('button.btab' + (k === active ? '.on' : ''), { role: 'tab', dataset: { col: k }, 'aria-selected': k === active ? 'true' : 'false', onclick: () => setActive(k) },
      shapeDot(k), h('span', STATUS[k].title), h('b', fa(n)));
  }));
  function setActive(k) {
    active = k;
    wrap.dataset.active = k;
    try { sessionStorage.setItem(COL_KEY, k); } catch {}
    tabs.querySelectorAll('.btab').forEach((b) => { const on = b.dataset.col === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    wrap.querySelector('.kcol[data-status="' + k + '"]')?.scrollIntoView?.({ block: 'nearest' });
  }

  const cols = h('div.board-cols', COLS.map((k) => {
    let list = all.filter((t) => (t.status || 'todo') === k);
    let hidden = 0;
    if (!showAll) {
      if (k === 'todo') { const near = list.filter((t) => !t.due || t.due <= horizon || t.due < today); hidden = list.length - near.length; list = near; }
      if (k === 'done') { list = list.sort((a, b) => (b.doneAt || b.updated || '').localeCompare(a.doneAt || a.updated || '')); hidden = Math.max(0, list.length - 6); list = list.slice(0, 6); }
    }
    const col = h('section.kcol', { dataset: { status: k }, 'aria-label': STATUS[k].title },
      h('header.kcol-head', shapeDot(k), h('span', STATUS[k].title), h('span.count', fa(all.filter((t) => (t.status || 'todo') === k).length)),
        k === 'doing' && list.length > 6 ? h('small.wip', { title: 'کارهای هم‌زمان زیاد است؛ اول چند کار را تمام کنید' }, 'زیاد') : null),
      list.length ? list.map((t) => kcard(store, p, t)) : h('p.kempty', k === 'review' ? 'چیزی منتظر تأیید نیست' : k === 'doing' ? 'کاری در دست نیست؛ از «باید انجام شود» یکی را شروع کنید' : 'خالی'),
      hidden ? h('a.kmore', { href: '#/' + location.hash.slice(2).split('?')[0] + '?' + new URLSearchParams({ ...Object.fromEntries(query), all: '1' }) },
        k === 'todo' ? '+ ' + fa(hidden) + ' کار بعد از سه هفته‌ی آینده' : '+ ' + fa(hidden) + ' کار انجام‌شده‌ی دیگر') : null);
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('over'); moveTask(store, store.get('tasks', e.dataTransfer.getData('text/plain')), k); });
    return col;
  }));

  // Swipe between columns on phones (vertical scrolling stays native).
  let sx = 0, sy = 0, st = 0;
  cols.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  cols.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0]; const dx = t.clientX - sx; const dy = t.clientY - sy;
    if (Date.now() - st > 700 || Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    if (!matchMedia('(max-width: 759px)').matches) return;
    const i = COLS.indexOf(active);
    // RTL: swiping right-to-left (dx < 0) reveals the next column, like turning a page in a Persian book.
    const ni = dx < 0 ? Math.min(COLS.length - 1, i + 1) : Math.max(0, i - 1);
    if (ni !== i) { setActive(COLS[ni]); cols.classList.remove('swipe-l', 'swipe-r'); void cols.offsetWidth; cols.classList.add(dx < 0 ? 'swipe-l' : 'swipe-r'); }
  }, { passive: true });

  wrap.append(tabs, cols, h('p.board-hint', 'روی گوشی: برای دیدن ستون دیگر، روی برگه‌ها بزنید یا صفحه را به چپ و راست بکشید. با «انتقال» کار را جابه‌جا کنید.'));
  return wrap;
}

function kcard(store, p, t) {
  const today = isoDay(new Date());
  const late = t.status !== 'done' && t.due && t.due < today;
  const s = stageOf(t.stage);
  const checklist = t.checklist || [];
  const comments = t.comments || [];
  const c = h('article.kcard', { draggable: 'true', tabindex: '0', style: { '--c': s.color }, 'aria-label': t.title,
    onclick: () => taskSheet(store, t), onkeydown: (e) => { if (e.key === 'Enter') taskSheet(store, t); } },
    h('div.kc-top', h('span.kc-stage', h('i'), s.short), t.ess ? h('span.ess', { title: 'ضروری' }, '●') : null, t.approval ? h('span.kc-flag', { title: 'نیاز به تأیید مسئول دفتر' }, icon('star', 12)) : null),
    h('b.kc-title', t.title),
    h('div.kc-meta',
      h('span.kc-who', avatar(t.owner || roleOf(t.role).title, null, 20), h('span', t.owner || roleOf(t.role).title)),
      t.due ? h('span.kc-due' + (late ? '.late' : ''), icon('clock', 12), jshort(t.due)) : null,
      checklist.length ? h('span.kc-n', icon('checks', 12), fa(checklist.filter((x) => x.done).length) + '/' + fa(checklist.length)) : null,
      comments.length ? h('span.kc-n', icon('chat', 12), fa(comments.length)) : null),
    h('div.kc-acts',
      h('button.btn.btn-xs', { onclick: (e) => { e.stopPropagation(); moveSheet(store, t); } }, icon('arrowLeft', 12), 'انتقال'),
      nextOf(t) ? h('button.btn.btn-xs.kc-next', { onclick: (e) => { e.stopPropagation(); moveTask(store, t, nextOf(t)); } }, nextLabel(t)) : null));
  c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', t.id); c.classList.add('dragging'); });
  c.addEventListener('dragend', () => c.classList.remove('dragging'));
  return c;
}

const nextOf = (t) => ({ todo: 'doing', doing: t.approval ? 'review' : 'done', review: null, done: null }[t.status || 'todo']);
const nextLabel = (t) => ({ todo: 'شروع', doing: t.approval ? 'برای تأیید' : 'تمام شد' }[t.status || 'todo']);

export function moveTask(store, t, to) {
  if (!t || !to || t.status === to) return;
  const director = ['director'].includes(store.user?.role);
  if (to === 'done' && t.approval && t.status !== 'review' && !director) {
    store.patch('tasks', t.id, { status: 'review' }, { log: 'برای تأیید فرستاده شد: ' + t.title });
    toast('این کار تأیید مسئول دفتر می‌خواهد؛ به «منتظر تأیید» رفت.', 'info', 4000);
    return;
  }
  store.patch('tasks', t.id, { status: to, doneAt: to === 'done' ? new Date().toISOString() : null }, { log: `«${t.title}» → ${STATUS[to].title}` });
  toast(STATUS[to].title + ': ' + t.title, 'ok');
}

function moveSheet(store, t) {
  const m = modal({ title: 'انتقال کار', body: h('div.stack',
    h('p.muted.small', t.title),
    h('div.move-list', COLS.map((k) => h('button.move-opt' + (k === (t.status || 'todo') ? '.on' : ''), { type: 'button', disabled: k === (t.status || 'todo') ? true : null,
      onclick: () => { m.close(); moveTask(store, t, k); } }, shapeDot(k), h('span', STATUS[k].title), k === (t.status || 'todo') ? h('small', 'الان این‌جاست') : null)))) });
}

// ---------------------------------------------------------------- timeline (Gantt)
function barRange(t, p) {
  const s = stageOf(t.stage);
  const dur = t.start && t.due ? null : Math.max(2, Math.min(10, Math.round(((s.to ?? 0) - (s.from ?? 0)) / 3)));
  const end = t.due || p.date;
  const start = t.start || addDays(end, -(dur || 2));
  return [start, end];
}

function timeline(store, p, all) {
  if (!all.length) return h('div.card', empty('کاری نیست', 'فیلترها را بردارید یا کار تازه بسازید.'));
  const ranges = all.map((t) => barRange(t, p));
  const today = isoDay(new Date());
  let min = [today, ...ranges.map((r) => r[0])].sort()[0];
  let max = [p.date || today, ...ranges.map((r) => r[1])].sort().slice(-1)[0];
  min = addDays(min, -2); max = addDays(max, 3);
  const span = Math.max(7, (new Date(max) - new Date(min)) / 86400000);
  const pos = (d) => ((new Date(d) - new Date(min)) / 86400000 / span) * 100;
  const ticks = [];
  const stepDays = matchMedia('(max-width: 759px)').matches ? (span > 70 ? 21 : 14) : (span > 160 ? 14 : 7);
  for (let d = new Date(min); d <= new Date(max); d.setDate(d.getDate() + stepDays)) ticks.push(isoDay(d));

  const axis = h('div.gt-axis', ticks.map((d) => h('span', { style: { insetInlineStart: pos(d) + '%' } }, jshort(d))),
    h('span.gt-today-l', { style: { insetInlineStart: pos(today) + '%' } }, 'امروز'),
    p.date ? h('span.gt-dday-l', { style: { insetInlineStart: pos(p.date) + '%' } }, 'روز اجرا') : null);
  const lines = [
    h('i.gt-today', { style: { insetInlineStart: pos(today) + '%' } }),
    p.date ? h('i.gt-dday', { style: { insetInlineStart: pos(p.date) + '%' } }) : null,
  ];
  const groups = STAGES.map((s) => {
    const list = all.filter((t) => t.stage === s.key);
    if (!list.length) return null;
    const doneN = list.filter((t) => t.status === 'done').length;
    return h('div.gt-group', { style: { '--c': s.color } },
      h('div.gt-ghead', h('span.gt-n', fa(s.n)), h('b', s.title), h('small', fa(doneN) + '/' + fa(list.length))),
      list.map((t) => {
        const [a, b] = barRange(t, p);
        const late = t.status !== 'done' && t.due && t.due < today;
        return h('button.gt-row', { type: 'button', onclick: () => taskSheet(store, t), title: t.title + ' · ' + jdate(a) + ' تا ' + jdate(b) },
          h('span.gt-label', shapeDot(t.status || 'todo'), h('span', t.title)),
          h('span.gt-track', ...lines.map((x) => x && x.cloneNode()),
            h('i.gt-bar.s-' + (t.status || 'todo') + (late ? '.late' : ''), { style: { insetInlineStart: pos(a) + '%', width: Math.max(1.2, pos(b) - pos(a)) + '%' } })));
      }));
  });
  return h('div.gantt', { 'aria-label': 'زمان‌بندی کارها' },
    h('div.gt-legend', h('span', h('i.gt-k.s-todo'), 'باید انجام شود'), h('span', h('i.gt-k.s-doing'), 'در حال انجام'), h('span', h('i.gt-k.s-review'), 'منتظر تأیید'), h('span', h('i.gt-k.s-done'), 'انجام شد'), h('span', h('i.gt-k.late'), 'عقب‌افتاده'), h('span.gt-red', 'خط قرمز = روز اجرا')),
    h('div.gt-head', h('span.gt-label'), h('span.gt-track', axis)),
    groups);
}

// ---------------------------------------------------------------- my list
function mine(store, p, all) {
  const me = whoAmI(store);
  const names = people(store, p.id);
  const meSel = select(names.map((n) => [n, n]), me, { class: 'inp', 'aria-label': 'من', onchange: (e) => { try { localStorage.setItem(ME_KEY, e.target.value); } catch {} location.hash = location.hash; dispatchEvent(new HashChangeEvent('hashchange')); } });
  const mineList = all.filter((t) => t.status !== 'done' && (t.owner === me || (!t.owner && roleOf(t.role).title === me)));
  const today = isoDay(new Date());
  const week = addDays(new Date(), 7);
  const groups = [
    ['عقب‌افتاده', mineList.filter((t) => t.due && t.due < today), 'late'],
    ['امروز و این هفته', mineList.filter((t) => !t.due || (t.due >= today && t.due <= week)), ''],
    ['بعدتر', mineList.filter((t) => t.due && t.due > week), 'muted'],
  ];
  return h('div.mine',
    h('div.row.mine-who', h('span', 'کارهای'), meSel, h('small.muted', 'این انتخاب فقط روی همین دستگاه ذخیره می‌شود.')),
    mineList.length ? groups.filter(([, l]) => l.length).map(([title, list, cls]) => h('section.mine-group' + (cls ? '.' + cls : ''),
      h('h3', title, h('small', fa(list.length))),
      list.map((t) => {
        const s = stageOf(t.stage);
        return h('div.mine-row', { style: { '--c': s.color } },
          h('button.tcheck', { type: 'button', 'aria-label': 'انجام شد', onclick: () => moveTask(store, t, 'done') }, icon('check', 16)),
          h('button.mine-main', { type: 'button', onclick: () => taskSheet(store, t) },
            h('b', t.title), h('small', h('i.mine-dot'), s.short + ' · ' + (t.due ? jshort(t.due) + ' (' + relDay(daysUntil(t.due)) + ')' : 'بدون موعد') + (t.status === 'doing' ? ' · در حال انجام' : t.status === 'review' ? ' · منتظر تأیید' : ''))));
      })))
      : h('div.card', empty('کار بازی به نام شما نیست', 'در تخته، کارها را با «فرد پیگیر» به خودتان بدهید.')));
}

// ---------------------------------------------------------------- task sheet
export function taskSheet(store, t0) {
  const isNew = !t0.id;
  const t = { checklist: [], comments: [], ...t0 };
  const s = stageOf(t.stage);
  const title = input({ value: t.title || '', placeholder: 'عنوان کار (با فعل: «ارسال…»، «تهیه‌ی…»)' });
  const stage = select(STAGES.map((x) => [x.key, fa(x.n) + '. ' + x.title]), t.stage);
  const owner = input({ value: t.owner || '', placeholder: 'نام فرد', list: 'dl-people' });
  const role = select(ROLES.map((r) => [r.key, r.icon + ' ' + r.title]), t.role || 'lead');
  const start = input({ type: 'date', value: t.start || '' });
  const due = input({ type: 'date', value: t.due || '' });
  const approver = select([['', 'نیاز به تأیید ندارد'], ['director', 'مسئول دفتر'], ['lead', 'مدیر برنامه'], ['chair', 'دبیر علمی']], t.approver || '');
  const ess = h('input', { type: 'checkbox', checked: !!t.ess });
  const notes = textarea({ rows: 3, value: t.notes || '', placeholder: 'جزئیات، پیوند فایل، نتیجه…' });
  let status = t.status || 'todo';
  const statusSeg = h('div.seg.status-seg', COLS.map((k) => h('button' + (k === status ? '.on' : ''), { type: 'button', onclick: (e) => {
    status = k; statusSeg.querySelectorAll('button').forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on');
  } }, shapeDot(k), STATUS[k].title)));

  const checklist = (t.checklist || []).map((x) => ({ ...x }));
  const ck = h('div.cklist');
  const drawCk = () => ck.replaceChildren(
    ...checklist.map((x, i) => h('label.ck', h('input', { type: 'checkbox', checked: x.done ? true : null, onchange: (e) => { x.done = e.target.checked; } }),
      h('input.inp.ck-t', { value: x.t, onchange: (e) => { x.t = e.target.value; } }),
      h('button.icon-btn.sm', { type: 'button', 'aria-label': 'حذف', onclick: () => { checklist.splice(i, 1); drawCk(); } }, icon('close', 14)))),
    h('button.btn.btn-xs.btn-ghost', { type: 'button', onclick: () => { checklist.push({ t: '', done: false }); drawCk(); ck.querySelectorAll('.ck-t')[checklist.length - 1]?.focus(); } }, icon('plus', 14), 'زیرکار'));
  drawCk();

  // Comments save immediately (they are a conversation, not a form field).
  const thread = h('div.thread');
  const drawThread = () => {
    const cur = (t.id && store.get('tasks', t.id)?.comments) || t.comments || [];
    thread.replaceChildren(...(cur.length ? cur.map((c) => h('div.msg', avatar(c.who, null, 26), h('div', h('div.msg-h', h('b', c.who), h('small', timeAgo(c.at))), h('p', c.text))))
      : [h('p.muted.small', 'هنوز گفت‌وگویی درباره‌ی این کار نیست.')]));
  };
  drawThread();
  const say = textarea({ rows: 2, placeholder: isNew ? 'پس از ذخیره‌ی کار می‌توانید درباره‌اش بنویسید' : 'نظر، پرسش یا گزارش کوتاه… (Ctrl+Enter)', disabled: isNew ? true : null });
  const send = () => {
    const text = say.value.trim();
    if (!text || !t.id) return;
    const cur = store.get('tasks', t.id);
    store.patch('tasks', t.id, { comments: [...(cur.comments || []), { who: store.whoami(), at: new Date().toISOString(), text }] });
    say.value = '';
    drawThread();
  };
  say.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });

  const dl = h('datalist', { id: 'dl-people' }, people(store, t.pid).map((n) => h('option', { value: n })));
  const actions = [];
  if (!isNew) actions.push({ label: 'حذف', kind: 'ghost', onClick: async () => {
    if (!(await confirmBox('این کار حذف شود؟', { ok: 'حذف', danger: true }))) return false;
    store.remove('tasks', t.id, { log: 'حذف کار: ' + t.title });
  } });
  actions.push({ label: 'بستن' }, { label: 'ذخیره', kind: 'primary', onClick: () => {
    if (!title.value.trim()) { toast('عنوان لازم است', 'error'); return false; }
    const fields = { title: title.value.trim(), stage: stage.value, owner: owner.value.trim(), role: role.value, start: start.value || null, due: due.value,
      approver: approver.value, approval: !!approver.value, ess: ess.checked, notes: notes.value, checklist: checklist.filter((x) => x.t.trim()) };
    const prevStatus = store.get('tasks', t.id)?.status || t.status;
    const rec = store.put('tasks', { ...(t.id ? store.get('tasks', t.id) : t), ...fields }, { log: (isNew ? 'کار تازه: ' : 'ویرایش کار: ') + fields.title });
    if (status !== prevStatus) moveTask(store, store.get('tasks', rec.id), status);
  } });

  modal({ title: isNew ? 'کار تازه' : 'کار', wide: true, body: h('div.sheet', { style: { '--c': s.color } }, dl,
    h('div.sheet-main',
      field('عنوان', title),
      h('div.field', h('label', 'وضعیت'), statusSeg),
      h('div.grid-2', field('فرد پیگیر', owner), field('نقش', role), field('شروع', start, 'اختیاری؛ برای نوار زمان‌بندی'), field('موعد', due)),
      field('یادداشت', notes),
      h('div.field', h('label', 'زیرکارها'), ck)),
    h('div.sheet-side',
      field('مرحله', stage),
      field('تأییدکننده', approver),
      h('label.check', ess, 'ضروری (تا انجام نشود مرحله بسته نمی‌شود)'),
      h('div.field', h('label', 'گفت‌وگو درباره‌ی این کار'), thread, say,
        h('button.btn.btn-sm', { type: 'button', disabled: isNew ? true : null, onclick: send }, icon('send', 14), 'فرستادن')))),
  actions });
}
