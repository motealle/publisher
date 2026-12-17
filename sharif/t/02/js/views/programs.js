// Program list and the new-program wizard.
import { h, icon, fa, jdate, addDays, isoDay, daysUntil, field, input, textarea, toast, empty } from '../ui.js';
import { FORMATS, TASKS, formatOf } from '../catalog.js';
import { createProgram } from '../model.js';
import { programCard } from './home.js';

export default function programs(ctx) {
  if (ctx.parts[0] === 'new') return wizard(ctx);
  const { store, query } = ctx;
  const filter = query.get('f') || 'active';
  const all = store.list('programs').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const sets = {
    active: all.filter((p) => p.status !== 'archived' && daysUntil(p.date) >= 0),
    past: all.filter((p) => p.status !== 'archived' && daysUntil(p.date) < 0),
    archived: all.filter((p) => p.status === 'archived'),
  };
  const list = sets[filter] || sets.active;
  const el = h('div',
    h('div.page-head',
      h('div', h('h2', 'برنامه‌ها'), h('p', 'هر برنامه از ایده تا پسانشست، با کانبان، اساتید، بودجه و صفحه‌ی شرکت‌کنندگان.')),
      h('div.actions', h('a.btn.btn-primary', { href: '#/new' }, icon('plus', 18), 'برنامه‌ی تازه'))),
    h('div.seg', { style: { marginBottom: '16px' } },
      [['active', 'در پیش'], ['past', 'برگزارشده'], ['archived', 'بایگانی']].map(([k, t]) =>
        h('button' + (k === filter ? '.on' : ''), { onclick: () => { location.hash = '#/programs?f=' + k; } }, t + ' (' + fa(sets[k].length) + ')'))),
    list.length ? h('div.cards', list.map((p, i) => programCard(store, p, i))) : h('div.card', empty('این فهرست خالی است', '', h('a.btn.btn-primary', { href: '#/new' }, 'ساخت برنامه'))));
  return { el, title: 'برنامه‌ها' };
}

function wizard({ store, go }) {
  const draft = { format: 'workshop', problems: [], outcomes: [] };
  let step = 0;
  const root = h('div.wizard');
  const steps = [
    { title: 'قالب برنامه', body: stepFormat },
    { title: 'سازمان هدف و مسئله', body: stepAudience },
    { title: 'عنوان، ارزش و زمان', body: stepTitle },
  ];

  function draw() {
    const s = steps[step];
    root.replaceChildren(
      h('div.wsteps', steps.map((_, i) => h('i' + (i <= step ? '.on' : '')))),
      h('div.page-head', h('div', h('small.muted', 'گام ' + fa(step + 1) + ' از ' + fa(steps.length)), h('h2', s.title))),
      h('div.card', s.body()),
      h('div.row.between', { style: { marginTop: '16px' } },
        step ? h('button.btn', { onclick: () => { step--; draw(); } }, 'قبلی') : h('a.btn.btn-ghost', { href: '#/programs' }, 'انصراف'),
        step < steps.length - 1
          ? h('button.btn.btn-primary', { onclick: next }, 'بعدی', icon('arrowLeft', 18))
          : h('button.btn.btn-accent.btn-lg', { onclick: finish }, icon('sparkle', 20), 'ساخت برنامه و مسیر کامل')));
  }
  function next() {
    if (step === 1 && !draft.org?.trim()) { toast('سازمان یا مخاطب هدف را بنویسید', 'error'); return; }
    step++; draw(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function finish() {
    if (!draft.title?.trim()) { toast('عنوان لازم است', 'error'); return; }
    const p = createProgram(store, draft);
    toast('برنامه ساخته شد؛ ' + fa(store.list('tasks', { pid: p.id }).length) + ' کار با موعد و مسئول پیشنهادی آماده است.', 'ok', 4500);
    go('p/' + p.id);
  }

  function stepFormat() {
    const info = h('div');
    const showInfo = () => {
      const f = formatOf(draft.format);
      info.replaceChildren(h('div.goal', { style: { marginTop: '14px' } },
        h('b', f.icon + ' ' + f.title + ': '), f.gist,
        h('div.grid-2', { style: { marginTop: '10px' } },
          h('div', h('small.muted', 'اندازه'), h('div', f.size)), h('div', h('small.muted', 'مدت'), h('div', f.duration)),
          h('div', h('small.muted', 'تعامل'), h('div', f.interaction)), h('div', h('small.muted', 'خروجی'), h('div', f.output)),
          h('div', h('small.muted', 'قیمت‌گذاری'), h('div', f.pricing)), h('div', h('small.muted', 'زمان لازم برای آماده‌سازی'), h('div', fa(f.lead) + ' روز')))));
    };
    const grid = h('div.fmt-grid', FORMATS.map((f) => h('button.fmt' + (draft.format === f.key ? '.on' : ''), { type: 'button', onclick: (e) => {
      draft.format = f.key; grid.querySelectorAll('.fmt').forEach((x) => x.classList.remove('on')); e.currentTarget.classList.add('on'); showInfo();
    } }, h('span.e', f.icon), h('b', f.title), h('small', f.gist.split('.')[0] + '.'))));
    showInfo();
    return h('div', h('p.muted', { style: { marginBottom: '12px' } }, 'قالب تعیین می‌کند چه مدت آماده‌سازی لازم است و کارها چطور زمان‌بندی شوند. تفاوت‌ها را زیر هر انتخاب ببینید.'), grid, info);
  }

  function stepAudience() {
    const org = input({ value: draft.org || '', placeholder: 'مثلاً مرکز سینمایی سوره' });
    org.oninput = () => (draft.org = org.value);
    const aud = input({ value: draft.audience || '', placeholder: 'مدیران تولید، کارشناسان…' });
    aud.oninput = () => (draft.audience = aud.value);
    const probs = textarea({ rows: 4, value: draft.problems.join('\n'), placeholder: 'هر مسئله در یک خط. مطالب دوره حول همین مسئله‌ها ساخته می‌شود.' });
    probs.oninput = () => (draft.problems = probs.value.split('\n').map((x) => x.trim()).filter(Boolean));
    return h('div.stack', field('سازمان هدف', org), field('مخاطب دقیق', aud), field('مسئله‌های واقعی آن‌ها', probs, 'اگر هنوز نمی‌دانید، خالی بگذارید؛ کار «گفت‌وگوی اکتشافی» در مرحله‌ی اول ساخته می‌شود.'));
  }

  function stepTitle() {
    const f = formatOf(draft.format);
    const title = input({ value: draft.title || '', placeholder: 'عنوان کاری؛ بعداً با مسئول دفتر نهایی می‌شود' });
    title.oninput = () => (draft.title = title.value);
    const value = textarea({ rows: 2, value: draft.valueLine || '', placeholder: 'در یک جمله: شرکت‌کننده پس از این برنامه چه چیزی به دست می‌آورد؟' });
    value.oninput = () => (draft.valueLine = value.value);
    const outs = textarea({ rows: 3, value: draft.outcomes.join('\n'), placeholder: 'خروجی‌های یادگیری، هر کدام در یک خط' });
    outs.oninput = () => (draft.outcomes = outs.value.split('\n').map((x) => x.trim()).filter(Boolean));
    const date = input({ type: 'date', value: draft.date || addDays(new Date(), f.lead) });
    const jd = h('small.hint');
    const upd = () => { draft.date = date.value; const d = daysUntil(date.value); jd.textContent = jdate(date.value) + ' · ' + fa(d) + ' روز دیگر' + (d < f.lead * 0.6 ? ' — زمان آماده‌سازی کم است؛ کارها فشرده می‌شوند.' : ''); };
    date.oninput = upd; upd();
    return h('div.stack', field('عنوان', title), field('ارزش در یک جمله', value), field('خروجی‌ها', outs), field('روز اجرا (D)', date), jd,
      h('div.goal', icon('info', 16), ' با ساخت برنامه، ', h('b', fa(TASKS.length) + ' کار'), ' در ۹ مرحله با موعد نسبت به روز اجرا، نقش مسئول و نقطه‌های تأیید مسئول دفتر ساخته می‌شود. همه قابل‌ویرایش‌اند.'));
  }

  draw();
  return { el: root, title: 'برنامه‌ی تازه' };
}
