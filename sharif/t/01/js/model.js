// Program logic: creation from templates, stage gates, health, budget and countdown.
import { STAGES, TASKS, ROLES, formatOf, scaleOffset, stepIndex, RUBRIC, RUBRIC_PASS } from './catalog.js';
import { addDays, daysUntil, isoDay } from './ui.js';

export function createProgram(store, data) {
  const fmt = formatOf(data.format);
  const date = data.date || addDays(new Date(), fmt.lead);
  const prog = store.put('programs', {
    title: data.title || 'برنامه‌ی تازه',
    subtitle: data.subtitle || '',
    format: fmt.key,
    status: 'active',
    date,
    time: data.time || '۹ تا ۱۳',
    org: data.org || '',
    audience: data.audience || '',
    problems: data.problems || [],
    outcomes: data.outcomes || [],
    valueLine: data.valueLine || '',
    pricing: { model: 'package', package: 0, seat: 0, seats: 25, min: 12, ...(data.pricing || {}) },
    venue: { name: '', address: '', map: '', capacity: 30, ...(data.venue || {}) },
    cert: { issuer: 'مرکز خدمات فناوری دانشگاه صنعتی شریف', contact: '', phone: '', status: 'planned' },
    promo: {}, after: {}, channels: {},
    whyAttend: [], bring: [], faq: [],
    slug: data.slug || slugify(data.title) || 'p-' + Date.now().toString(36),
    published: false,
    lead: data.lead || store.whoami(),
    hue: data.hue ?? Math.floor(Math.random() * 360),
  }, { log: 'برنامه‌ی «' + (data.title || '') + '» ساخته شد' });

  TASKS.forEach((t, i) => {
    store.put('tasks', {
      pid: prog.id, stage: t.stage, title: t.title, role: t.role, ess: t.ess, approval: !!t.approval,
      approver: t.approval ? 'director' : '', due: addDays(date, scaleOffset(t.off, fmt.lead)),
      status: 'todo', owner: '', order: i,
    }, { silent: true });
  });
  ROLES.filter((r) => r.core && r.key !== 'director').forEach((r) => {
    store.put('team', { pid: prog.id, role: r.key, name: '', status: 'needed', fee: 0, from: addDays(date, scaleOffset(r.from, fmt.lead)), to: addDays(date, r.to) }, { silent: true });
  });
  store.emit({ type: 'reset' });
  return prog;
}

export function slugify(s = '') {
  return String(s).trim().toLowerCase()
    .replace(/[‌\s]+/g, '-').replace(/[^\p{L}\p{N}-]+/gu, '').replace(/-+/g, '-').slice(0, 48);
}

export function programTasks(store, pid) {
  return store.list('tasks', { pid }).sort((a, b) => (a.due || '').localeCompare(b.due || '') || (a.order ?? 0) - (b.order ?? 0));
}

export function stageProgress(store, pid) {
  const tasks = store.list('tasks', { pid });
  return STAGES.map((s) => {
    const st = tasks.filter((t) => t.stage === s.key);
    const ess = st.filter((t) => t.ess);
    const done = ess.filter((t) => t.status === 'done').length;
    const allDone = st.filter((t) => t.status === 'done').length;
    return { ...s, total: st.length, ess: ess.length, done, allDone, pct: ess.length ? (done / ess.length) * 100 : st.length ? (allDone / st.length) * 100 : 0, complete: ess.length ? done === ess.length : true };
  });
}

export function currentStage(store, pid) {
  const prog = stageProgress(store, pid);
  return prog.find((s) => !s.complete) || prog[prog.length - 1];
}

export function overallProgress(store, pid) {
  const tasks = store.list('tasks', { pid }).filter((t) => t.ess);
  return tasks.length ? (tasks.filter((t) => t.status === 'done').length / tasks.length) * 100 : 0;
}

export function overdue(store, pid) {
  const today = isoDay(new Date());
  return store.list('tasks', (t) => (!pid || t.pid === pid) && t.status !== 'done' && t.due && t.due < today);
}

export function speakerScore(sp) {
  const r = sp.rubric || {};
  const vals = RUBRIC.map((c) => r[c.key]).filter((v) => v != null && v !== '');
  if (vals.length < RUBRIC.length) return null;
  const total = vals.reduce((a, b) => a + Number(b), 0);
  return { total, pass: total >= RUBRIC_PASS && !vals.some((v) => Number(v) === 0) };
}

/** Expected speaker step by date: returns true if the speaker is behind schedule. */
export function speakerBehind(sp, prog) {
  if (!prog?.date || sp.declined) return false;
  const d = daysUntil(prog.date);
  const lead = formatOf(prog.format).lead;
  const need = [
    [scaleOffset(-40, lead), 'agreed'], [scaleOffset(-30, lead), 'outline'], [scaleOffset(-27, lead), 'reviewed'],
    [scaleOffset(-10, lead), 'content'], [scaleOffset(-7, lead), 'rehearsed'],
  ].filter(([off]) => -d >= off).pop();
  return need ? stepIndex(sp.step) < stepIndex(need[1]) : false;
}

export function budgetSummary(store, pid) {
  const lines = store.list('budget', { pid });
  const sum = (k) => lines.filter((l) => l.kind === k).reduce((a, l) => a + (Number(l.amount) || 0) * (Number(l.qty) || 1), 0);
  const speakers = store.list('speakers', (s) => s.pid === pid && !s.declined).reduce((a, s) => a + (Number(s.fee) || 0), 0);
  const team = store.list('team', { pid }).reduce((a, t) => a + (Number(t.fee) || 0), 0);
  const cost = sum('cost') + speakers + team;
  const revenue = sum('revenue');
  const prog = store.get('programs', pid);
  const seat = Number(prog?.pricing?.seat) || 0;
  return { cost, revenue, margin: revenue - cost, speakers, team, breakEven: seat ? Math.ceil(cost / seat) : null };
}

export function enrollment(store, prog) {
  const regForm = store.list('forms', (f) => f.pid === prog.id && f.kind === 'registration')[0];
  const n = regForm ? store.list('responses', { formId: regForm.id }).length : 0;
  return { n: n + (Number(prog.manualSeats) || 0), form: regForm };
}

export function health(store, prog) {
  const issues = [];
  const od = overdue(store, prog.id).filter((t) => t.ess);
  if (od.length) issues.push({ level: 'danger', text: `${od.length} کار ضروری از موعد گذشته` });
  const behind = store.list('speakers', { pid: prog.id }).filter((s) => speakerBehind(s, prog));
  if (behind.length) issues.push({ level: 'warn', text: `${behind.length} استاد از برنامه عقب‌اند` });
  const openDec = store.list('decisions', (d) => d.pid === prog.id && d.status !== 'decided');
  if (openDec.length) issues.push({ level: 'info', text: `${openDec.length} تصمیم منتظر دکتر` });
  const reviews = store.list('tasks', (t) => t.pid === prog.id && t.status === 'review');
  if (reviews.length) issues.push({ level: 'info', text: `${reviews.length} مورد منتظر تأیید` });
  const b = budgetSummary(store, prog.id);
  if (b.revenue && b.margin < 0) issues.push({ level: 'warn', text: 'هزینه از درآمد بیشتر است' });
  const level = issues.some((i) => i.level === 'danger') ? 'danger' : issues.some((i) => i.level === 'warn') ? 'warn' : 'ok';
  return { level, issues };
}

export function directorQueue(store) {
  const decisions = store.list('decisions', (d) => d.status !== 'decided');
  const approvals = store.list('tasks', (t) => t.status === 'review' && t.approver === 'director');
  return { decisions, approvals, count: decisions.length + approvals.length };
}
