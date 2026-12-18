// Participant page: everything an attendee needs to see, know and feel motivated by.
import { h, icon, fa, jdate, jweekday, daysUntil, money } from './ui.js';
import { api, IS_LAB, asset, pageUrl } from './api.js';
import { store } from './store.js';
import { formatOf } from './catalog.js';
import { seed } from './seed.js';

const root = document.getElementById('page');
const params = new URLSearchParams(location.search);

async function load() {
  const localId = params.get('local');
  const slug = params.get('p');
  if (localId || IS_LAB) {
    await store.boot(IS_LAB ? seed : undefined);
    const p = localId ? store.get('programs', localId) : store.list('programs', { slug })[0];
    if (!p) return null;
    const regForm = store.list('forms', (f) => f.pid === p.id && f.kind === 'registration' && f.status === 'open')[0];
    return {
      program: p, local: true,
      speakers: store.list('speakers', (s) => s.pid === p.id && !s.declined),
      agenda: store.list('agenda', { pid: p.id }),
      materials: store.list('materials', (m) => m.pid === p.id && m.public),
      forms: regForm ? [{ ...regForm, href: pageUrl('form.html', { local: regForm.id }) }] : [],
      site: store.settings(),
    };
  }
  if (!slug) return null;
  const r = await api('page.get', { slug }, { auth: false });
  r.forms = (r.forms || []).map((f) => ({ ...f, href: pageUrl('form.html', { f: f.slug }) }));
  return r;
}

function countdown(date) {
  const target = new Date(date + 'T09:00:00');
  const cells = ['روز', 'ساعت', 'دقیقه', 'ثانیه'].map((t) => h('div', h('b', '—'), h('small', t)));
  const tick = () => {
    let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
    const v = [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
    cells.forEach((c, i) => { c.firstChild.textContent = fa(String(v[i]).padStart(i ? 2 : 1, '0')); });
  };
  tick(); setInterval(tick, 1000);
  return h('div.pg-count', { 'aria-label': 'شمارش معکوس' }, cells);
}

const toMin = (t) => { const [a, b] = String(t || '0:0').split(':').map(Number); return a * 60 + (b || 0); };

function render(d) {
  const p = d.program; const s = d.site || {}; const fmt = formatOf(p.format);
  document.title = p.title + ' | ' + (s.officeName || 'دفتر آینده‌پژوهی شریف');
  document.documentElement.style.setProperty('--hue', p.hue ?? 214);
  const days = daysUntil(p.date);
  const reg = d.forms.find((f) => f.kind === 'registration') || d.forms[0];
  const cta = reg && days >= 0 ? h('a.pg-cta', { href: reg.href }, 'ثبت‌نام در دوره', icon('arrowLeft', 20)) : null;
  const spById = Object.fromEntries(d.speakers.map((x) => [x.id, x]));
  const agenda = [...d.agenda].sort((a, b) => (a.day - b.day) || toMin(a.start) - toMin(b.start));
  const sec = (title, ...kids) => h('section.pg-sec', h('h2', title), ...kids);

  root.replaceChildren(
    h('header.pg-hero',
      h('div.pg-top', h('img', { src: asset('sharif-logo.svg'), alt: 'نشان دانشگاه صنعتی شریف', width: 44, height: 44 }), h('div', h('b', s.officeName || 'دفتر آینده‌پژوهی و نوآوری‌های اجتماعی شریف'), h('small', s.parent || 'دانشگاه صنعتی شریف'))),
      h('div.pg-hero-body',
        h('span.pg-kind', fmt.icon + ' ' + fmt.title + (p.org ? ' · ویژه‌ی ' + p.org : '')),
        h('h1', p.title),
        p.subtitle ? h('p.pg-sub', p.subtitle) : null,
        h('div.pg-facts',
          h('span', icon('calendar', 18), jweekday(p.date) + ' ' + jdate(p.date)),
          p.time ? h('span', icon('clock', 18), p.time) : null,
          p.venue?.name ? h('span', icon('pin', 18), p.venue.name) : null),
        days >= 0 ? countdown(p.date) : h('div.pg-past', 'این دوره برگزار شد. سپاس از همراهی شما.'),
        cta),
      d.local ? h('div.pg-note', 'پیش‌نمایش محلی — پس از انتشار برخط، همین صفحه با پیوند عمومی دیده می‌شود.') : null),

    p.valueLine ? h('section.pg-value', h('p', p.valueLine)) : null,

    p.problems?.length ? sec('اگر این پرسش‌ها برایتان آشناست', h('div.pg-grid', p.problems.map((x, i) => h('div.pg-card.pg-q', { style: { animationDelay: i * 80 + 'ms' } }, h('span', '؟'), h('p', x))))) : null,

    p.outcomes?.length ? sec('پس از این دوره می‌توانید', h('ul.pg-outcomes', p.outcomes.map((x) => h('li', icon('check', 18), h('span', x))))) : null,

    p.whyAttend?.length ? sec('چرا شرکت کنم؟', h('div.pg-grid', p.whyAttend.map((x, i) => h('div.pg-card', h('b.pg-num', fa(i + 1)), h('p', x))))) : null,

    d.speakers.length ? sec('اساتید', h('div.pg-speakers', d.speakers.map((sp) => h('article.pg-sp',
      sp.photo ? h('img', { src: sp.photo, alt: '', loading: 'lazy' }) : h('div.pg-ph', (sp.name || '؟').replace(/^(دکتر|مهندس)\s+/, '').slice(0, 1)),
      h('h3', sp.name.replace(/\s*\(نمونه\)/, '')), sp.affiliation ? h('small', sp.affiliation) : null,
      sp.sessionTitle || sp.topic ? h('p.pg-topic', sp.sessionTitle || sp.topic) : null,
      sp.bio ? h('p', sp.bio) : null)))) : null,

    agenda.length ? sec('برنامه', h('ol.pg-agenda', agenda.map((a) => h('li.k-' + a.kind,
      h('time', fa(a.start)), h('div', h('b', a.title), a.speakerId && spById[a.speakerId] ? h('small', spById[a.speakerId].name.replace(/\s*\(نمونه\)/, '')) : null))))) : null,

    sec('اطلاعات برگزاری', h('div.pg-grid',
      h('div.pg-card', h('b', icon('pin', 18), ' محل'), h('p', p.venue?.name || 'به‌زودی اعلام می‌شود'), p.venue?.address ? h('small', p.venue.address) : null, p.venue?.map ? h('a', { href: p.venue.map, target: '_blank', rel: 'noopener' }, 'مسیریابی') : null),
      h('div.pg-card', h('b', icon('wallet', 18), ' هزینه'), h('p', p.pricing?.model === 'package' ? 'ویژه‌ی کارکنان ' + (p.org || 'سازمان هدف') + ' (قرارداد سازمانی)' : p.pricing?.model === 'free' ? 'رایگان (با دعوت)' : money(p.pricing?.seat)), p.pricing?.seats ? h('small', 'ظرفیت: ' + fa(p.pricing.seats) + ' نفر') : null),
      h('div.pg-card', h('b', icon('award', 18), ' مدرک'), h('p', p.cert?.issuer || 'گواهی حضور'), p.cert?.contact ? h('small', 'پیگیری: ' + p.cert.contact + (p.cert.phone ? ' · ' + p.cert.phone : '')) : null),
      p.bring?.length ? h('div.pg-card', h('b', icon('book', 18), ' همراه داشته باشید'), h('ul', p.bring.map((x) => h('li', x)))) : null)),

    d.materials?.length ? sec('جزوات و منابع', h('div.pg-grid', d.materials.map((m) => h('a.pg-card.pg-mat', { href: m.url, target: '_blank', rel: 'noopener' }, icon('download', 20), h('b', m.title))))) : null,

    p.faq?.length ? sec('پرسش‌های پرتکرار', h('div.pg-faq', p.faq.map((f) => h('details', h('summary', f.q), h('p', f.a))))) : null,

    h('footer.pg-foot',
      cta ? h('div.pg-foot-cta', h('b', days > 0 ? fa(days) + ' روز تا آغاز' : 'امروز!'), cta) : null,
      h('div.pg-contact',
        (s.phones || []).map((x) => h('a', { href: 'tel:' + String(x.value).replace(/[^\d+۰-۹]/g, '') }, icon('phone', 16), x.label + ': ' + x.value)),
        s.email ? h('a', { href: 'mailto:' + s.email }, '✉ ' + s.email) : null,
        p.communityUrl ? h('a', { href: p.communityUrl, target: '_blank', rel: 'noopener' }, icon('chat', 16), 'کانال هم‌دوره‌ای‌ها') : null),
      h('div.pg-brand', h('img', { src: asset('sharif-logo.svg'), alt: '', width: 36, height: 36 }), h('span', (s.officeName || '') + ' — ' + (s.parent || '')))));
  root.setAttribute('aria-busy', 'false');
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  root.querySelectorAll('.pg-sec, .pg-value').forEach((x) => io.observe(x));
}

load().then((d) => {
  if (!d) { root.replaceChildren(h('div.pg-empty', h('h1', 'صفحه پیدا نشد'), h('p', 'ممکن است پیوند اشتباه باشد یا صفحه هنوز منتشر نشده باشد.'))); return; }
  render(d);
}).catch((e) => root.replaceChildren(h('div.pg-empty', h('h1', 'بارگذاری نشد'), h('p', e.message))));
