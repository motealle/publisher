// Home (02): one program in focus — compact header, one status sentence, the serpentine process map,
// and the selected stage's details loaded right below it.
import { shareForm } from '../share.js';
import { h, icon, fa, jdate, daysUntil, relDay, isoDay, chip, empty, toast, copyText, addDays, money } from '../ui.js';
import { STAGES, formatOf, roleOf, stageOf, RESPONDENTS, MESSAGES, DEAL_STEPS, dealIndex, scaleOffset } from '../catalog.js';
import { stageProgress, currentStage, currentTask, pathTasks, overdue, taskActive, programForm, formLink, formRespondent, fillMessage, focusProgram } from '../model.js';
import { drawSpiral, drawSimple, legend } from './spiral.js';

const MAP_KEY = 'sharif-map-mode';
const mapMode = () => { try { return localStorage.getItem(MAP_KEY) || 'full'; } catch { return 'full'; } };
import { templateForm } from '../forms/engine.js';

export { programCard, taskList } from './home-legacy.js';

const GO = {
  deal: ['پیشنهاد و قرارداد', '#/deal'], desk: ['پرسش‌های مهم', '#/desk'],
  'p:design': ['هسته‌ی طراحی', 'design'], 'p:budget': ['بودجه', 'budget'], 'p:faculty': ['اساتید', 'faculty'], 'p:forms': ['فرم‌ها', 'forms'],
  'p:promo': ['تبلیغات', 'promo'], 'p:page': ['صفحه‌ی شرکت‌کنندگان', 'page'], 'p:agenda': ['برنامه‌ی زمانی', 'agenda'], 'p:after': ['پسانشست', 'after'],
};
export const goLink = (p, key) => {
  const g = GO[key];
  if (!g) return null;
  return [g[0], g[1].startsWith('#') ? g[1] : '#/p/' + p.id + '/' + g[1]];
};

let selectedStage = null;
let selectedTask = null;
let selectedFor = null;

export default function home({ store, query }) {
  const p = focusProgram(store);
  if (!p) {
    return { el: h('div.card', empty('هنوز برنامه‌ای نیست', 'از «برنامه‌ی تازه» شروع کنید؛ ۵۷ کار در ۹ مرحله خودکار ساخته می‌شود.', h('a.btn.btn-primary', { href: '#/new' }, icon('plus', 18), 'برنامه‌ی تازه'))), title: 'مسیر برگزاری' };
  }
  const stages = stageProgress(store, p.id);
  const cur = currentStage(store, p.id);
  const now = currentTask(store, p.id);
  if (query?.get('s')) { selectedStage = query.get('s'); selectedFor = p.id; }
  if (selectedFor !== p.id || !STAGES.some((s) => s.key === selectedStage)) { selectedStage = cur.key; selectedTask = null; selectedFor = p.id; }
  const tasks = pathTasks(store, p.id);
  const late = overdue(store, p.id).filter((t) => t.ess);
  const d = daysUntil(p.date);
  const fmt = formatOf(p.format);
  const openIQ = store.list('decisions', (x) => x.pid === p.id && x.status !== 'decided').length + store.list('tasks', (t) => t.pid === p.id && t.status === 'review').length;
  const deal = p.deal || {};
  const dealStep = DEAL_STEPS[dealIndex(deal.step)];

  const mapBox = h('div.sp-box', { 'data-scroll-key': 'spiral' });
  const legendBox = legend();
  const modeSeg = h('div.seg.seg-sm.map-mode', { role: 'group', 'aria-label': 'نوع نقشه' },
    [['simple', 'ساده'], ['full', 'کامل']].map(([k, t]) => h('button', { type: 'button', dataset: { mode: k }, onclick: () => { try { localStorage.setItem(MAP_KEY, k); } catch {} draw(); } }, t)));
  const panel = h('section.stage-panel', { id: 'stage-panel', 'aria-live': 'polite' });

  const select = (stageKey, taskId) => {
    selectedStage = stageKey; selectedTask = taskId || null;
    draw();
    panel.replaceChildren(stagePanel(store, p, stageKey, selectedTask));
    panel.style.setProperty('--c', stageOf(stageKey).color);
    panel.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    if (taskId) panel.querySelector(`[data-task-row="${CSS.escape(taskId)}"]`)?.classList.add('flash');
  };
  const draw = () => {
    const w = mapBox.clientWidth || 900;
    mapBox.replaceChildren(mapMode() === 'simple'
      ? drawSimple({ width: w, stages, current: cur.key, selected: selectedStage, onSelect: select })
      : drawSpiral({ width: w, prog: p, tasks, stages, currentTaskId: now?.id, selected: selectedStage, onSelect: select }));
    modeSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mapMode()));
    legendBox.hidden = mapMode() === 'simple';
  };

  const el = h('div.home',
    // compact program header (small banner)
    h('section.focus-head', { style: { '--c': cur.color } },
      h('div.fh-main',
        h('h2', p.title),
        h('p', [fmt.title, p.org, jdate(p.date), p.time].filter(Boolean).join(' · '))),
      h('div.fh-count', d == null ? null : d >= 0 ? [h('b', fa(d)), h('small', 'روز تا اجرا')] : [h('b', fa(-d)), h('small', 'روز از اجرا')])),

    // one sentence: where are we and what's next
    h('div.now-line', { style: { '--c': cur.color } },
      h('span.now-stage', h('i'), 'مرحله‌ی ', h('b', fa(cur.n) + ' از ۹'), ': ', cur.title),
      now ? h('button.now-task', { onclick: () => select(now.stage, now.id) }, 'کار الان: ', h('b', now.title), h('small', ' · ' + (now.owner || roleOf(now.role).title) + ' · ' + relDay(daysUntil(now.due)))) : h('span', 'همه‌ی کارهای این مرحله انجام شده است.'),
      h('span.now-flags',
        late.length ? h('a.flag.ink', { href: '#/p/' + p.id + '/tasks' }, icon('alert', 14), fa(late.length) + ' کار عقب') : null,
        openIQ ? h('a.flag', { href: '#/desk', style: { '--c': stageOf('design').color } }, icon('star', 14), fa(openIQ) + ' پرسش مهم باز') : null,
        h('a.flag', { href: '#/deal', style: { '--c': stageOf('deal').color } }, icon('wallet', 14), 'قرارداد: ' + (dealStep?.title || 'شروع نشده')))),

    h('section.sp-card',
      h('div.sp-head', h('h2', 'مسیر برگزاری'), h('small.muted', 'روی هر مرحله یا هر نقطه بزنید تا جزئیات پایین بیاید'),
        h('span.sp-tools', modeSeg, h('a.btn.btn-sm.btn-ghost', { href: '#/checklist' }, icon('printer', 16), 'چاپ A4'))),
      mapBox, legendBox),
    panel);

  panel.style.setProperty('--c', stageOf(selectedStage).color);
  panel.append(stagePanel(store, p, selectedStage, selectedTask));

  let ro;
  return {
    el, title: 'مسیر برگزاری', noTitle: true,
    mounted() {
      draw();
      let lastW = mapBox.clientWidth;
      ro = new ResizeObserver(() => { const w = mapBox.clientWidth; if (Math.abs(w - lastW) > 8) { lastW = w; draw(); } });
      ro.observe(mapBox);
    },
    cleanup() { ro?.disconnect(); },
  };
}

// ---------------------------------------------------------------- stage panel
export function stagePanel(store, p, stageKey, focusTaskId) {
  const s = stageOf(stageKey);
  const prog = stageProgress(store, p.id).find((x) => x.key === stageKey);
  const all = pathTasks(store, p.id);
  const numbers = new Map(all.map((t, i) => [t.id, i + 1]));
  const tasks = all.filter((t) => t.stage === stageKey);
  const lead = formatOf(p.format).lead;
  const from = addDays(p.date, scaleOffset(s.from, lead)), to = addDays(p.date, scaleOffset(s.to, lead));
  const today = isoDay(new Date());

  const msgs = MESSAGES.filter((m) => m.stage === stageKey);
  const formKeys = [...new Set(tasks.map((t) => t.form).filter(Boolean))];
  const links = [...new Set(tasks.map((t) => t.go).filter(Boolean))].map((k) => goLink(p, k)).filter(Boolean);

  const row = (t) => {
    const active = taskActive(t, p);
    const isLate = active && t.status !== 'done' && t.due && t.due < today;
    const state = !active ? 'skip' : t.status === 'done' ? 'done' : isLate ? 'late' : t.status === 'review' ? 'review' : 'todo';
    const f = t.form ? programForm(store, p.id, t.form) : null;
    const g = t.go ? goLink(p, t.go) : null;
    const toggle = () => {
      if (!active) return;
      if (t.status === 'done') store.patch('tasks', t.id, { status: 'todo' }, { log: 'بازگشت: ' + t.title });
      else if (t.approval && t.status !== 'review') { store.patch('tasks', t.id, { status: 'review' }, { log: 'برای تأیید فرستاده شد: ' + t.title }); toast('برای تأیید به «پرسش‌های مهم» رفت', 'info'); }
      else store.patch('tasks', t.id, { status: 'done' }, { log: 'انجام شد: ' + t.title });
    };
    return h('li.task-row.' + state + (t.id === focusTaskId ? '.focus' : ''), { 'data-task-row': t.id },
      h('button.tr-check', { 'aria-label': t.status === 'done' ? 'برگرداندن' : 'انجام شد', title: !active ? 'فقط در صورت تأیید تصویربرداری' : t.approval && t.status !== 'done' ? 'ارسال برای تأیید' : 'علامت انجام', onclick: toggle, disabled: !active ? true : null },
        h('span.tr-n', fa(numbers.get(t.id)))),
      h('div.tr-main',
        h('b', t.title, t.ess ? null : h('small.tr-opt', ' (اختیاری)'), t.approval ? h('small.appr', ' · نیاز به تأیید') : null),
        h('small', [t.owner || roleOf(t.role).title, t.due ? jdate(t.due) + ' (' + relDay(daysUntil(t.due)) + ')' : '', !active ? 'فقط اگر تصویربرداری تأیید شود' : ''].filter(Boolean).join(' · ')),
        h('div.tr-acts',
          f ? h('button.btn.btn-xs', { onclick: () => shareForm(store, f) }, icon('link', 14), 'پیوند فرم · پرکننده: ' + (RESPONDENTS[formRespondent(f)]?.short || '—')) : null,
          t.form && !f ? h('button.btn.btn-xs', { onclick: () => makeForm(store, p, t.form) }, icon('plus', 14), 'ساخت فرم') : null,
          t.msg ? h('button.btn.btn-xs', { onclick: async () => { await copyText(fillMessage(store, p, t.msg)); toast('متن پیام کپی شد', 'ok'); } }, icon('copy', 14), 'کپی پیام') : null,
          g ? h('a.btn.btn-xs.btn-ghost', { href: g[1] }, g[0], ' ←') : null)));
  };

  return h('div.sp-panel',
    h('header.spp-head',
      h('span.spp-n', fa(s.n)),
      h('div', h('h2', s.title), h('p', s.goal)),
      h('div.spp-meta', h('small', jdate(from) + (s.to !== s.from ? ' تا ' + jdate(to) : '')), h('b', fa(prog?.done || 0) + ' از ' + fa(prog?.ess || 0) + ' کار ضروری'))),
    h('div.spp-grid',
      h('section', h('h3', icon('checks', 18), 'کارهای این مرحله'), tasks.length ? h('ol.task-list', tasks.map(row)) : empty('کاری تعریف نشده')),
      h('aside.stack',
        stageKey === 'deal' ? dealMini(p) : null,
        formKeys.length ? h('div.side-card', h('h3', icon('form', 18), 'فرم‌ها و پرکننده‌ها'),
          h('ul.mini', formKeys.map((k) => {
            const f = programForm(store, p.id, k);
            const who = RESPONDENTS[f ? formRespondent(f) : ({ important: 'office', 'needs-assessment': 'client', 'speaker-onboarding': 'speaker' }[k] || 'participant')];
            return h('li', h('span', h('b', f?.title || templateForm(k)?.title || k), h('small', 'پرکننده: ' + (who?.title || '—') + (f ? ' · ' + (f.status === 'open' ? 'باز' : f.status === 'draft' ? 'پیش‌نویس' : 'بسته') + ' · ' + fa(store.list('responses', { formId: f.id }).length) + ' پاسخ' : ''))),
              f ? h('button.btn.btn-xs', { onclick: () => shareForm(store, f) }, icon('copy', 14), 'پیوند') : h('button.btn.btn-xs', { onclick: () => makeForm(store, p, k) }, 'ساخت'));
          }))) : null,
        msgs.length ? h('div.side-card', h('h3', icon('chat', 18), 'پیام‌های آماده'),
          h('ul.mini', msgs.map((m) => h('li', h('span', h('b', m.title), h('small', 'برای: ' + (RESPONDENTS[m.to]?.title || ''))),
            h('button.btn.btn-xs', { onclick: async () => { await copyText(fillMessage(store, p, m.key)); toast('کپی شد؛ در پیام‌رسان بچسبانید', 'ok'); } }, icon('copy', 14), 'کپی'))))) : null,
        links.length ? h('div.side-card', h('h3', icon('external', 18), 'رفتن به بخش مربوط'), h('div.row.wrap', links.map(([t, href]) => h('a.btn.btn-sm', { href }, t)))) : null)));
}

function dealMini(p) {
  const d = p.deal || {};
  const i = dealIndex(d.step);
  return h('a.side-card.deal-mini', { href: '#/deal' },
    h('h3', icon('wallet', 18), 'قرارداد در یک نگاه'),
    h('dl',
      h('dt', 'عنوان'), h('dd', p.title),
      h('dt', 'مبلغ'), h('dd', money(d.amount)),
      h('dt', 'زمان'), h('dd', (d.sessions || '') + ' · از ' + jdate(p.date)),
      h('dt', 'سرپل'), h('dd', [d.contact?.name, d.contact?.title].filter(Boolean).join('، ') || '—')),
    h('div.deal-track.sm', DEAL_STEPS.map((x, k) => h('i' + (k <= i ? '.on' : ''), { title: x.title }))),
    h('small', 'گام فعلی: ' + (DEAL_STEPS[i]?.title || 'شروع نشده')));
}

export function makeForm(store, p, key) {
  const f = templateForm(key);
  if (!f) return null;
  delete f.id;
  const slug = (p.slug || 'p') + '-' + key;
  const rec = store.put('forms', { ...f, pid: p.id, templateKey: key, respondent: f.respondent || ({ 'needs-assessment': 'client', 'course-registration': 'participant', 'course-feedback': 'participant' }[key] || 'team'), status: key === 'important' ? 'draft' : 'open', slug, title: f.title + ': ' + p.title },
    { log: 'فرم ساخته شد: ' + f.title });
  toast('فرم ساخته شد؛ پیوندش در همین بخش است', 'ok');
  return rec;
}
