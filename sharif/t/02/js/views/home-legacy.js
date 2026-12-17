// Home dashboard: what matters today across all programs.
import { h, icon, fa, jdate, jshort, daysUntil, relDay, isoDay, chip, empty, avatar } from '../ui.js';
import { STAGES, formatOf, roleOf } from '../catalog.js';
import { stageProgress, currentStage, overallProgress, overdue, health, directorQueue, enrollment } from '../model.js';

export function programCard(store, p, i = 0) {
  const d = daysUntil(p.date);
  const stages = stageProgress(store, p.id);
  const cur = currentStage(store, p.id);
  const pct = overallProgress(store, p.id);
  const hl = health(store, p);
  const fmt = formatOf(p.format);
  return h('a.pcard', { href: '#/p/' + p.id, style: { '--hue': p.hue ?? 214, animationDelay: i * 60 + 'ms' } },
    h('div.pcard-top',
      h('div.pcard-title', h('h3', p.title), h('p', [fmt.icon + ' ' + fmt.title, p.org].filter(Boolean).join(' · '))),
      h('div.countdown' + (d < 0 ? '.past' : ''), h('b', fa(Math.abs(d ?? 0))), h('small', d == null ? 'بدون تاریخ' : d > 0 ? 'روز مانده' : d === 0 ? 'امروز!' : 'روز گذشته'))),
    h('div.rail', { title: 'مرحله‌ها' }, stages.map((s) => h('i' + (s.complete && s.total ? '.done' : s.key === cur.key ? '.now' : ''), { style: s.key === cur.key ? { '--p': Math.max(8, s.pct) + '%' } : null, title: s.title }))),
    h('div.pcard-meta',
      chip('مرحله: ' + cur.short, 'brand'),
      chip(jdate(p.date)),
      ...hl.issues.slice(0, 2).map((x) => chip(x.text, x.level === 'danger' ? 'danger' : x.level === 'warn' ? 'warn' : 'accent'))),
    h('div.pcard-foot', h('span', 'پیشرفت کارهای ضروری'), h('div.bar', h('i', { style: { width: pct + '%' } })), h('b', fa(Math.round(pct)) + '٪')));
}

export default function home({ store }) {
  const s = store.settings();
  const programs = store.list('programs', (p) => p.status !== 'archived').sort((a, b) => {
    const da = daysUntil(a.date), db = daysUntil(b.date);
    return (da < 0) - (db < 0) || (da < 0 ? db - da : da - db);
  });
  const upcoming = programs.filter((p) => daysUntil(p.date) >= 0);
  const q = directorQueue(store);
  const od = overdue(store);
  const today = isoDay(new Date());
  const week = store.list('tasks', (t) => t.status !== 'done' && t.due >= today && daysUntil(t.due) <= 7).sort((a, b) => a.due.localeCompare(b.due));
  const newInq = store.list('inquiries', { status: 'new' });
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'صبح بخیر' : hour < 17 ? 'روز بخیر' : 'عصر بخیر';
  const next = upcoming[0];

  const el = h('div',
    h('section.hello',
      h('img.hello-art', { src: new URL('../../assets/sharif-logo.svg', import.meta.url).href, alt: '' }),
      h('h2', greet + '؛ ' + (next ? `تا «${next.title}» ${fa(daysUntil(next.date))} روز مانده است.` : 'برنامه‌ی پیش‌رویی ثبت نشده است.')),
      h('p', s.tagline || 'هر دوره یک مسیر هشت‌مرحله‌ای دارد؛ سامانه نشان می‌دهد الان کجاییم، چه باید بکنیم و پیگیرش کیست.'),
      h('div.row',
        h('a.btn.btn-accent', { href: '#/new' }, icon('plus', 18), 'طراحی برنامه‌ی تازه'),
        q.count ? h('a.btn', { href: '#/desk' }, icon('gavel', 18), fa(q.count) + ' مورد منتظر تصمیم دکتر') : null,
        h('a.btn', { href: '#/playbook' }, icon('book', 18), 'راهنمای برگزاری'))),

    h('div.kpis',
      kpi(fa(upcoming.length), 'برنامه‌ی در پیش'),
      kpi(fa(q.count), 'منتظر دکتر', q.count ? 'accent' : ''),
      kpi(fa(od.length), 'کار عقب‌افتاده', od.length ? 'danger' : 'ok'),
      kpi(fa(week.length), 'کار این هفته'),
      kpi(fa(newInq.length), 'درخواست همکاری تازه', newInq.length ? 'accent' : '')),

    h('div.layout.three',
      h('section',
        h('div.section-title', icon('calendar'), h('h2', 'برنامه‌ها'), h('a.btn.btn-sm.btn-ghost.more', { href: '#/programs', style: { marginInlineStart: 'auto' } }, 'همه')),
        programs.length ? h('div.cards', programs.slice(0, 6).map((p, i) => programCard(store, p, i))) : empty('هنوز برنامه‌ای نساخته‌اید', 'از «طراحی برنامه‌ی تازه» شروع کنید.')),
      h('section',
        h('div.section-title', icon('clock'), h('h2', 'کارهای پیش رو')),
        h('div.card', taskList(store, [...od.slice(0, 5), ...week].slice(0, 10)))),
      h('section',
        h('div.section-title', icon('bell'), h('h2', 'نیاز به توجه')),
        h('div.card', attention(store, programs)),
        h('div.section-title', icon('route'), h('h2', 'آخرین تغییرات')),
        h('div.card', recent(store)))));
  return { el, title: 'پیشخوان' };
}

function kpi(v, label, kind = '') { return h('div.kpi' + (kind ? '.' + kind : ''), h('b', v), h('span', label)); }

export function taskList(store, tasks) {
  if (!tasks.length) return empty('کاری در صف نیست', 'همه‌چیز طبق برنامه است.');
  const today = isoDay(new Date());
  return h('div.list', tasks.map((t) => {
    const p = store.get('programs', t.pid);
    const late = t.due < today;
    return h('a.li', { href: `#/p/${t.pid}/tasks` },
      h('span.li-ic' + (late ? '.danger' : ''), icon(late ? 'alert' : 'check', 18)),
      h('span.li-main', h('b', t.title), h('small', [p?.title, roleOf(t.role).title, t.owner].filter(Boolean).join(' · '))),
      h('small' + (late ? '.chip.chip-danger' : '.muted'), relDay(daysUntil(t.due))));
  }));
}

function attention(store, programs) {
  const items = [];
  for (const p of programs) {
    for (const x of health(store, p).issues) items.push({ p, ...x });
  }
  if (!items.length) return empty('همه‌چیز آرام است', 'هیچ هشداری وجود ندارد.');
  return h('div.list', items.slice(0, 8).map((x) => h('a.li', { href: '#/p/' + x.p.id },
    h('span.li-ic' + (x.level === 'danger' ? '.danger' : x.level === 'warn' ? '.warn' : ''), icon(x.level === 'info' ? 'info' : 'alert', 18)),
    h('span.li-main', h('b', x.text), h('small', x.p.title)))));
}

function recent(store) {
  const log = store.list('log').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  if (!log.length) return h('p.muted', 'هنوز تغییری ثبت نشده است.');
  return h('div.list', log.map((l) => h('div.li', avatar(l.who, null, 30), h('span.li-main', h('b', l.text), h('small', l.who + ' · ' + jshort(l.at))))));
}
