// Public landing page (03). Static hero in index.html; everything else is rendered from
// `loadSite()` (portal data) + defaults in site-content.js. GSAP is optional: without it
// (or with reduced motion) the page is complete and still.
import { loadSite } from './site-data.js';
import { h, fa, toEn, daysUntil } from './ui.js';
import { DEFAULTS, PILLARS, CAPABILITIES, METHOD, METHOD_FALLBACK_COLORS, EXPERTISE, FORMATS, AUDIENCES, NAV, CHANNEL_LABELS, ICONS } from './site-content.js';

const doc = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap;
const ST = window.ScrollTrigger;
const motion = !still && !!G && !!ST;
if (motion) G.registerPlugin(ST);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const SVGNS = 'http://www.w3.org/2000/svg';
const two = (n) => fa(String(n).padStart(2, '0'));

function ico(name, cls = '') {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  const p = document.createElementNS(SVGNS, 'path');
  p.setAttribute('d', ICONS[name] || ICONS.arrow);
  s.append(p);
  return s;
}
const arrow = () => ico('arrow');

// ------------------------------------------------------------------ hero intro (before data)
const introTl = heroIntro();
setupHeader();

let data = null;
main();

async function main() {
  data = await loadSite();
  const S = siteText(data.site || {});
  applyBindings(S, data);
  renderAbout(S, data);
  renderCaps();
  renderMethod(data);
  renderPrograms(data);
  renderPeople(S);
  renderPartner(S, data);
  renderFooter(S, data);
  buildNav();
  observeSections();
  if (motion) animateSections();
  startCountdowns();
}

// ------------------------------------------------------------------ data helpers
function isPlaceholder(v) {
  const s = toEn(String(v ?? '')).trim();
  return !s || /نمونه|example\.(ir|com|org)|0{6,}/i.test(s);
}
function siteText(site) {
  const pick = (k) => (typeof site[k] === 'string' && site[k].trim() ? site[k].trim() : DEFAULTS[k]);
  const officeName = pick('officeName');
  // The portal's own tagline talks about the management system; the public page keeps its own then.
  const tagline = site.tagline && !/سامانه/.test(site.tagline) ? site.tagline : DEFAULTS.tagline;
  return {
    officeName,
    headName: officeName.replace(/\s*شریف\s*$/, '') || officeName,
    officeShort: pick('officeShort'),
    parent: pick('parent'),
    university: DEFAULTS.university,
    tagline,
    intro: pick('intro'),
    mission: pick('mission'),
    address: isPlaceholder(site.address) ? '' : site.address,
    email: isPlaceholder(site.email) ? '' : site.email,
    phones: (Array.isArray(site.phones) ? site.phones : []).filter((p) => p && !isPlaceholder(p.value)),
    channels: Object.entries(site.channels || {}).filter(([, v]) => v && !isPlaceholder(v)),
    people: (Array.isArray(site.sitePeople) ? site.sitePeople : []).filter((p) => p && p.name),
    stats: (Array.isArray(site.siteStats) ? site.siteStats : []).filter((s) => s && s.value != null && s.label),
  };
}
function assetUrl(src) {
  if (!src) return '';
  if (/^(https?:|data:|blob:|\/)/.test(src)) return src;
  return new URL('../' + src.replace(/^\.\//, ''), import.meta.url).href;
}
function initials(name) {
  const parts = String(name).replace(/^(دکتر|مهندس|استاد)\s+/, '').trim().split(/\s+/);
  return (parts[0]?.[0] || '') + (parts.length > 1 ? '‌' + parts[parts.length - 1][0] : '');
}
function avatar(name, photo, size) {
  const el = h('span.av', { style: { width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.34) + 'px' } });
  if (photo) el.append(h('img', { src: assetUrl(photo), alt: '', loading: 'lazy' }));
  else el.append(initials(name));
  return el;
}
const stageColors = (data) => (data.stages?.length ? data.stages.map((s) => s.color) : METHOD_FALLBACK_COLORS);

function head(num, label, title, lead, { split = false } = {}) {
  return h('div.sec-head' + (split ? '.split' : ''),
    h('span.eyebrow', { 'data-reveal': '' }, h('span.n', fa(num)), label),
    h('h2.h2', { 'data-reveal': '', html: title }),
    lead ? h('p.lead', { 'data-reveal': '' }, lead) : null);
}

// ------------------------------------------------------------------ bindings & header
function applyBindings(S, data) {
  for (const el of $$('[data-bind]')) {
    const v = S[el.dataset.bind];
    if (v && el.textContent.trim() !== v) el.textContent = v;
  }
  for (const a of $$('[data-link="intake"]')) a.href = data.intakeUrl;
  for (const a of $$('[data-link="portal"]')) a.href = data.portalUrl;
  document.title = S.officeName + ' — ' + S.university;
}

function setupHeader() {
  const hdr = $('#hdr');
  const hero = $('.hero');
  let lastY = scrollY;
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = scrollY;
    const heroEnd = (hero?.offsetHeight || 600) - 90;
    hdr.classList.toggle('solid', y > heroEnd);
    const under = document.elementsFromPoint(innerWidth / 2, hdr.offsetHeight + 2).find((el) => !hdr.contains(el));
    hdr.classList.toggle('on-dark', !!under?.closest('[data-tone="dark"]'));
    const menuOpen = doc.classList.contains('menu-open');
    hdr.classList.toggle('tucked', !menuOpen && y > heroEnd + 200 && y > lastY + 4);
    if (y < lastY - 4 || y <= heroEnd) hdr.classList.remove('tucked');
    lastY = y;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();

  const btn = $('.menu-btn');
  const menu = $('#menu');
  const close = () => { doc.classList.remove('menu-open'); menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };
  btn.addEventListener('click', () => {
    const open = menu.hidden;
    if (!open) return close();
    menu.hidden = false; doc.classList.add('menu-open'); btn.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden';
    if (motion) G.from($$('a', menu), { y: 18, autoAlpha: 0, stagger: 0.04, duration: 0.6, ease: 'power3.out' });
  });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { close(); btn.focus(); } });
  matchMedia('(min-width: 1200px)').addEventListener('change', (m) => { if (m.matches) close(); });
}

function buildNav() {
  const nav = $('#nav');
  const menu = $('#menu .menu-in');
  nav.replaceChildren(...NAV.map((n) => h('a', { href: '#' + n.id, 'data-sec': n.id }, n.label)));
  menu.replaceChildren(
    ...NAV.map((n, i) => h('a', { href: '#' + n.id }, n.label, h('small', two(i + 1)))),
    h('a.menu-login', { href: data.portalUrl }, 'ورود اعضای دفتر به سامانه ←'));
}

function observeSections() {
  const links = new Map($$('#nav a').map((a) => [a.dataset.sec, a]));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      for (const a of links.values()) a.classList.remove('on');
      links.get(e.target.id)?.classList.add('on');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const id of links.keys()) { const s = document.getElementById(id); if (s) io.observe(s); }
}

// ------------------------------------------------------------------ sections
function renderAbout(S, data) {
  const sec = $('#about');
  const words = S.mission.trim().split(/\s+/).map((w, i, a) => h('span.mw', i < a.length - 1 ? w + ' ' : w));
  const facts = S.stats.length
    ? S.stats.slice(0, 4).map((s) => ({ value: s.value, label: s.label }))
    : [
        { value: CAPABILITIES.length, label: 'حوزه‌ی توانمندی، از آینده‌نگاری تا توانمندسازی' },
        { value: FORMATS.length, label: 'قالب همکاری، از نشست نیم‌روزه تا پروژه‌ی چندماهه' },
        { value: METHOD.length, label: 'گام روشن در هر همکاری، از گفت‌وگو تا جمع‌بندی' },
        { value: (data.stages || []).length || 9, label: 'مرحله‌ی پایش‌شده در چرخه‌ی هر برنامه' },
      ];
  sec.replaceChildren(h('div.wrap',
    h('span.eyebrow', { 'data-reveal': '' }, h('span.n', fa('۰۱')), 'درباره‌ی دفتر'),
    h('p.statement', h('span.q', '«'), ...words, h('span.q', '»')),
    h('div.about-grid',
      h('p.about-intro', { 'data-reveal': '' }, S.intro),
      h('div.pillars', ...PILLARS.map((p) => h('div.pillar', { 'data-reveal': '' }, h('h3', p.title), h('p', p.text))))),
    h('div.facts', { style: { '--n': facts.length } }, ...facts.map((f) => {
      const raw = toEn(String(f.value));
      const m = raw.match(/^(\D*)(\d+)(.*)$/);
      const b = m
        ? h('b', m[1] ? fa(m[1]) : null, h('span.cnt', { 'data-to': m[2] }, fa(m[2])), m[3] ? h('sup', fa(m[3].trim())) : null)
        : h('b', fa(f.value));
      return h('div.fact', h('div', { 'data-reveal': '' }, b, h('span', f.label)));
    }))));
}

function renderCaps() {
  $('#capabilities').replaceChildren(h('div.wrap',
    head('۰۲', 'توانمندی‌ها', 'از شناخت آینده تا <em>اقدام</em> در امروز',
      'مجموعه‌ای از روش‌های آینده‌پژوهی و نوآوری اجتماعی که متناسب با مسئله‌ی هر سازمان ترکیب می‌شوند؛ از یک کارگاه فشرده تا یک پروژه‌ی آینده‌نگاری کامل.', { split: true }),
    h('div.caps', ...CAPABILITIES.map((c, i) => h('article.cap',
      h('div.cap-top', { 'data-reveal': '' }, h('span.cap-ic', ico(c.icon)), h('span.cap-n', two(i + 1))),
      h('div.cap-body', { 'data-reveal': '' }, h('h3', c.title), h('p', c.text)),
      h('div.cap-out', { 'data-reveal': '' }, h('b', 'خروجی'), c.out))))));
}

function renderMethod(data) {
  const colors = stageColors(data);
  const steps = METHOD.map((m) => ({ ...m, color: colors[m.stage] || METHOD_FALLBACK_COLORS[m.stage] }));
  // dial: one arc segment per step
  const R = 150, C = 2 * Math.PI * R, gap = 10, segLen = C / steps.length - gap;
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('viewBox', '0 0 340 340');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<circle class="trk" cx="170" cy="170" r="${R}"/><circle class="inner" cx="170" cy="170" r="112"/>` +
    steps.map((s, i) => `<circle class="seg" data-i="${i}" cx="170" cy="170" r="${R}" stroke="${s.color}" stroke-dasharray="${segLen.toFixed(1)} ${(C - segLen).toFixed(1)}" stroke-dashoffset="${(-i * (C / steps.length)).toFixed(1)}"/>`).join('');
  const dialNum = h('b', fa('۱'));
  const dialTxt = h('span', steps[0].title);
  const stages = data.stages?.length ? data.stages : METHOD_FALLBACK_COLORS.map((color, i) => ({ n: i + 1, title: '', short: '', color }));

  $('#method').classList.add('dark');
  $('#method').dataset.tone = 'dark';
  $('#method').replaceChildren(h('div.wrap',
    h('div.method-grid',
      h('div.method-aside',
        h('span.eyebrow', { 'data-reveal': '' }, h('span.n', fa('۰۳')), 'روش کار'),
        h('h2.h2', { 'data-reveal': '', html: 'هر همکاری، <em>مسیری روشن</em> و سنجیده' }),
        h('p.lead', { 'data-reveal': '' }, 'همکاری با دفتر از یک گفت‌وگو آغاز می‌شود و در پنج گام مشخص به نتیجه می‌رسد؛ در هر گام می‌دانید کجای کار هستیم و قدم بعد چیست.'),
        h('div.dial', svg, h('div.dial-c', dialNum, dialTxt))),
      h('ol.steps', ...steps.map((s, i) => h('li.step', { style: { '--c': s.color }, 'data-i': i },
        h('span.step-n', 'گام ' + fa(i + 1)), h('h3', s.title), h('p', s.text))))),
    h('div.pipeline', { 'data-reveal': '' },
      h('p', h('b', 'پیوند با سامانه‌ی دفتر: '), 'هر برنامه در سامانه‌ی مدیریت دفتر، چرخه‌ای ' + fa(stages.length) + 'مرحله‌ای را با رنگ‌های زیر طی می‌کند. وضعیت برنامه‌های پیش رو در بخش بعد، با همین رنگ‌ها نمایش داده می‌شود.'),
      h('div.stagebar', ...stages.map((s) => h('span', { style: { '--c': s.color }, title: s.title }, h('i', s.short || s.title)))))));

  const setActive = (i) => {
    $$('#method .step').forEach((el, k) => el.classList.toggle('on', k === i));
    $$('#method .seg').forEach((el, k) => el.classList.toggle('on', k <= i));
    dialNum.textContent = fa(i + 1);
    dialTxt.textContent = steps[i].title;
  };
  if (motion) {
    $('#method').classList.add('live');
    setActive(0);
    $$('#method .step').forEach((el, i) => ST.create({ trigger: el, start: 'top 62%', end: 'bottom 62%', onToggle: (self) => self.isActive && setActive(i) }));
  } else {
    $$('#method .seg').forEach((el) => el.classList.add('on'));
    dialNum.textContent = fa(steps.length);
    dialTxt.textContent = 'گام';
  }
}

const dayFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric' });
const monFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'long', year: 'numeric' });
const wdFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long' });

function eventStart(p) {
  if (!p.date) return null;
  const m = toEn(p.time || '').match(/(\d{1,2})(?::(\d{2}))?/);
  let hr = m ? Number(m[1]) : 9;
  if (!(hr >= 0 && hr <= 23)) hr = 9;
  const d = new Date(p.date + 'T00:00:00');
  if (isNaN(d)) return null;
  d.setHours(hr, m && m[2] ? Number(m[2]) : 0, 0, 0);
  return d;
}

function stageBlock(p, data) {
  const st = p.stage || {};
  const c = st.color || '#b0812f';
  const stages = data.stages || [];
  const total = stages.length || 9;
  const prog = Math.max(0, Math.min(100, Number(p.progress) || 0));
  return h('div.pstage',
    h('div.pstage-row',
      h('span', 'مرحله‌ی ', fa(st.n || 1), ' از ', fa(total), ' · ', h('b', st.title || 'آماده‌سازی')),
      h('span.pct', fa(prog) + '٪')),
    h('div.pbar', { style: { '--c': c }, role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': prog, 'aria-label': 'پیشرفت آماده‌سازی' }, h('i', { style: { '--p': prog + '%' } })),
    stages.length ? h('div.pdots', ...stages.map((s) => h('span', { class: s.n < st.n ? 'done' : s.n === st.n ? 'cur' : '', style: { '--sc': s.color }, title: s.title }))) : null);
}

function programCard(p, data) {
  const c = p.stage?.color || '#b0812f';
  const full = p.mode === 'full';
  const card = h('article.pcard' + (full ? '.full' : '.teaser'), { style: { '--c': c }, 'data-card': '' });
  const n = full ? daysUntil(p.date) : null;
  const statusText = full ? (n == null ? 'برنامه‌ی قطعی' : n > 0 ? 'ثبت‌نام باز' : n === 0 ? 'امروز' : 'برگزار شد') : 'در حال آماده‌سازی';
  card.append(h('div.pcard-top', h('span.chip', p.formatTitle || 'برنامه'), h('span.chip.status', statusText)));
  card.append(h('h3', p.title));
  if (p.subtitle) card.append(h('p.sub', p.subtitle));
  if (p.valueLine) card.append(h('p.val', p.valueLine));
  if (!full) { card.append(stageBlock(p, data)); return card; }

  const d = p.date ? new Date(p.date + 'T12:00:00') : null;
  const info = h('div.pinfo');
  if (p.time) info.append(h('div', ico('clock'), h('span', fa(p.time))));
  if (p.venue) info.append(h('div', ico('pin'), h('span', p.venue)));
  if (p.audience) info.append(h('div', ico('cap'), h('span', p.audience)));
  card.append(h('div.pfull-meta',
    d && !isNaN(d) ? h('div.pdate', h('small', wdFmt.format(d)), h('b', dayFmt.format(d)), h('span', monFmt.format(d))) : h('div.pdate', h('b', '—')),
    info));
  const start = eventStart(p);
  if (start) {
    card.append(h('div.countdown', { 'data-start': start.getTime() },
      ...[['d', 'روز'], ['h', 'ساعت'], ['m', 'دقیقه'], ['s', 'ثانیه']].map(([k, l]) => h('div', h('b', { 'data-k': k }, '—'), h('small', l)))));
  }
  const sp = (p.speakers || []).filter((s) => s && s.name);
  if (sp.length) {
    card.append(h('div.speakers', h('h4', 'سخنرانان و استادان'),
      ...sp.slice(0, 4).map((s) => h('div.spk', avatar(s.name, s.photo, 40), h('div', h('b', s.name), (s.topic || s.affiliation) ? h('small', s.topic || s.affiliation) : null)))));
  }
  if (p.pageUrl) card.append(h('a.btn.btn-ink', { href: p.pageUrl }, 'صفحه‌ی برنامه و ثبت‌نام', arrow()));
  return card;
}

function renderPrograms(data) {
  const list = (data.programs || []).filter((p) => p && p.title && (p.mode === 'teaser' || p.mode === 'full'));
  const sec = $('#programs');
  const body = list.length
    ? h('div.progs' + (list.length === 1 ? '.few' : ''),
        ...list.map((p) => programCard(p, data)),
        h('a.pcard.invite', { href: data.intakeUrl, 'data-card': '' },
          h('div', h('span.eyebrow', 'برنامه‌ی اختصاصی'), h('h3', { style: { marginTop: '16px' } }, 'برنامه‌ی بعدی می‌تواند برای سازمان شما باشد.'),
            h('p', 'مسئله‌تان را بگویید؛ قالب، سرفصل و استادان را با هم طراحی می‌کنیم.')),
          h('span.go', 'درخواست همکاری', arrow())))
    : h('div.pempty', { 'data-reveal': '' },
        h('h3', 'برنامه‌های پیش رو به‌زودی اعلام می‌شود.'),
        h('p', 'تا آن زمان، اگر سازمان شما برنامه‌ای اختصاصی در نظر دارد، با ما در میان بگذارید.'),
        h('a.btn.btn-ink', { href: data.intakeUrl }, 'درخواست همکاری', arrow()));
  sec.replaceChildren(h('div.wrap',
    head('۰۴', 'برنامه‌های پیش رو', 'آنچه <em>در راه</em> است',
      'برنامه‌هایی که تیم دفتر برای انتشار عمومی برگزیده است؛ برخی هنوز در حال آماده‌سازی‌اند و برخی آماده‌ی ثبت‌نام.', { split: true }),
    list.length ? h('div.prog-rail', { 'aria-hidden': 'true' }) : null,
    body));
}

function startCountdowns() {
  const boxes = $$('.countdown[data-start]');
  if (!boxes.length) return;
  const tick = () => {
    const now = Date.now();
    for (const b of boxes) {
      let ms = Number(b.dataset.start) - now;
      if (ms <= 0) { b.className = 'countdown done'; b.textContent = ms > -86400000 ? 'برنامه امروز برگزار می‌شود' : 'این برنامه برگزار شد'; continue; }
      const d = Math.floor(ms / 86400000); ms -= d * 86400000;
      const hh = Math.floor(ms / 3600000); ms -= hh * 3600000;
      const mm = Math.floor(ms / 60000); ms -= mm * 60000;
      const ss = Math.floor(ms / 1000);
      const v = { d: fa(d), h: two(hh), m: two(mm), s: two(ss) };
      for (const el of b.querySelectorAll('[data-k]')) el.textContent = v[el.dataset.k];
    }
  };
  tick();
  setInterval(tick, 1000);
}

function renderPeople(S) {
  const sec = $('#people');
  let body;
  if (S.people.length) {
    const groups = [
      ['هیئت علمی و استادان', S.people.filter((p) => p.kind !== 'team')],
      ['تیم دفتر', S.people.filter((p) => p.kind === 'team')],
    ].filter(([, l]) => l.length);
    body = groups.map(([t, l]) => h('div.pgroup', h('h3.gt', { 'data-reveal': '' }, t),
      h('div.ppl', ...l.map((p) => h('article.person', { 'data-reveal': '' },
        avatar(p.name, p.photo, 112), h('h4', p.name),
        p.role ? h('div.role', p.role) : null, p.affiliation ? h('div.aff', p.affiliation) : null,
        p.bio ? h('p', p.bio) : null)))));
  } else {
    body = [
      h('div.xps', ...EXPERTISE.map((x) => h('article.xp', { 'data-reveal': '' }, h('span.xp-ic', ico(x.icon)), h('h3', x.title), h('p', x.text)))),
      h('p.people-note', { 'data-reveal': '' }, 'تیم هر برنامه متناسب با موضوع آن، از میان اعضای هیئت علمی دانشگاه صنعتی شریف و شبکه‌ی خبرگان همکار دفتر شکل می‌گیرد.'),
    ];
  }
  sec.replaceChildren(h('div.wrap',
    head('۰۵', S.people.length ? 'هیئت علمی و تیم' : 'تیم و تخصص‌ها', 'دانش دانشگاهی، <em>تجربه‌ی</em> میدانی',
      'ترکیبی از اعضای هیئت علمی، پژوهشگران و مجریان؛ هر کدام با نقشی روشن در کیفیت برنامه‌ها.', { split: true }),
    ...body));
}

function renderPartner(S, data) {
  $('#partner').replaceChildren(
    h('div.wrap',
      head('۰۶', 'همکاری با سازمان‌ها', 'قالبی متناسب با <em>مسئله‌ی</em> شما',
        'هر همکاری با شناخت مسئله آغاز می‌شود و قالب آن بر اساس هدف، مخاطب و زمان سازمان انتخاب می‌شود.', { split: true }),
      h('div.formats', ...FORMATS.map((f, i) => h('div.fmt', { 'data-reveal': '' },
        h('span.n', two(i + 1)), h('h3', f.title, h('small', f.span)), h('p', f.text)))),
      h('div.aud', { 'data-reveal': '' }, h('span', 'در خدمت:'), ...AUDIENCES.map((a) => h('span.pill', a)))),
    h('div.cta-band', { 'data-tone': 'dark' },
      h('div.rings', { 'aria-hidden': 'true' }),
      h('div.wrap.cta-in',
        h('div',
          h('span.eyebrow', { 'data-reveal': '' }, 'آغاز همکاری'),
          h('h2.h2', { 'data-reveal': '', style: { marginTop: '18px' }, html: 'مسئله‌ی سازمان شما، <em>نقطه‌ی شروع</em> ماست.' }),
          h('p', { 'data-reveal': '' }, 'فرم کوتاه درخواست همکاری را پر کنید؛ تیم دفتر پس از بررسی، برای گفت‌وگوی نخست با شما تماس می‌گیرد.')),
        h('div.cta-act', { 'data-reveal': '' },
          h('a.btn.btn-gold', { href: data.intakeUrl }, 'درخواست همکاری', arrow()),
          S.email ? h('a.btn.btn-line', { href: 'mailto:' + S.email }, 'نامه به دفتر') : h('a.btn.btn-line', { href: '#programs' }, 'برنامه‌های پیش رو')))));
}

function renderFooter(S, data) {
  const contact = [];
  if (S.address) contact.push(h('li', ico('pin'), h('span', S.address)));
  if (S.email) contact.push(h('li', ico('mail'), h('a.ltr', { href: 'mailto:' + S.email }, S.email)));
  for (const p of S.phones) contact.push(h('li', ico('phone'), h('span', p.label ? p.label + ': ' : '', h('a.ltr', { href: 'tel:' + toEn(p.value).replace(/[^\d+]/g, '') }, fa(p.value)))));
  for (const [k, v] of S.channels) {
    const href = /^https?:/.test(v) ? v : null;
    contact.push(h('li', ico('link'), href ? h('a', { href, rel: 'noopener', target: '_blank' }, CHANNEL_LABELS[k] || k) : h('span', (CHANNEL_LABELS[k] || k) + ': ', h('span.ltr', v))));
  }
  if (!contact.length) contact.push(h('li', ico('arrow'), h('a', { href: data.intakeUrl }, 'ارتباط با دفتر از راه فرم درخواست همکاری')));
  const year = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric' }).format(new Date());

  $('#contact').replaceChildren(
    h('div.wrap',
      h('div.foot-grid',
        h('div.foot-brand',
          h('img', { src: new URL('../assets/sharif-logo-light.svg', import.meta.url).href, alt: 'نشان دانشگاه صنعتی شریف', width: 76, height: 76, loading: 'lazy' }),
          h('div', h('b', S.officeName), h('small', S.parent))),
        h('div', h('h4', 'تماس'), h('ul', ...contact)),
        h('div', h('h4', 'دسترسی سریع'), h('ul.foot-links', ...NAV.map((n) => h('li', h('a', { href: '#' + n.id }, n.label))))))),
    h('div.foot-word', { 'aria-hidden': 'true' }, h('span', S.officeShort)),
    h('div.wrap.foot-bottom',
      h('span', '© ', year, ' · ', S.officeName, ' — ', S.university),
      h('a.members', { href: data.portalUrl }, ico('key'), 'ورود اعضا')));
}

// ------------------------------------------------------------------ motion
function splitWords(el) {
  const walk = (node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.append(' ');
          else frag.append(h('span.w', h('span.wi', part)));
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    }
  };
  walk(el);
  // gradient text must live on the word span itself
  for (const em of $$('em', el)) em.classList.add('split');
  return $$('.wi', el);
}

function prepDraw(paths) {
  for (const p of paths) {
    const len = p.getTotalLength();
    p.style.strokeDasharray = `${len} ${len}`;
    p.style.strokeDashoffset = String(len);
  }
}

function heroIntro() {
  if (!motion) { doc.classList.remove('anim-pending'); return null; }
  const words = splitWords($('.hero-title'));
  const arcs = $$('.cone-arc, .cone-ray, .cone-axis2');
  const path = $('.cone-path');
  prepDraw([...arcs, path]);
  G.set('[data-intro]', { autoAlpha: 0, y: 22 });
  G.set(words, { yPercent: 115 });
  G.set('.cone-fill', { autoAlpha: 0 });
  G.set('.cone-dot, .cone-label, .cone-tick, .cone-goal, .cone-now', { autoAlpha: 0 });
  G.set('.cone-goal', { scale: 0, transformOrigin: '50% 50%' });
  doc.classList.remove('anim-pending');

  const tl = G.timeline({ defaults: { ease: 'power3.out' } });
  tl.to('.hero-seal', { autoAlpha: 1, y: 0, duration: 0.9 }, 0.1)
    .to(words, { yPercent: 0, duration: 1.1, stagger: 0.09, ease: 'power4.out' }, 0.3)
    .to('.hero-lead', { autoAlpha: 1, y: 0, duration: 0.9 }, 0.85)
    .to('.hero-cta', { autoAlpha: 1, y: 0, duration: 0.9 }, 1.0)
    .to('.hero-foot', { autoAlpha: 1, y: 0, duration: 0.9 }, 1.3)
    .to('.cone-now', { autoAlpha: 1, duration: 0.6 }, 0.2)
    .to(arcs, { strokeDashoffset: 0, duration: 1.8, stagger: 0.07, ease: 'power2.inOut' }, 0.3)
    .to('.cone-fill', { autoAlpha: 1, duration: 1.6, stagger: 0.2, ease: 'power1.out' }, 0.8)
    .to('.cone-dot', { autoAlpha: 1, duration: 0.5, stagger: { each: 0.025, from: 'random' } }, 1.1)
    .to(path, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, 1.4)
    .to('.cone-goal', { autoAlpha: 1, scale: 1, duration: 0.8, ease: 'back.out(2)' }, 2.8)
    .to('.cone-label, .cone-tick', { autoAlpha: 1, duration: 0.8, stagger: 0.08 }, 2.2);

  // gentle parallax on scroll
  G.to('.hero-art', { yPercent: 10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  G.to('.hero-in', { yPercent: -14, autoAlpha: 0.15, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });
  return tl;
}

function animateSections() {
  // generic reveals
  const items = $$('[data-reveal]');
  G.set(items, { autoAlpha: 0, y: 30 });
  ST.batch(items, {
    start: 'top 92%',
    once: true,
    onEnter: (batch) => G.to(batch, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.09, ease: 'power3.out', overwrite: true }),
  });

  // mission: words light up as you read
  const mw = $$('.statement .mw');
  G.fromTo(mw, { opacity: 0.16 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top 78%', end: 'bottom 42%', scrub: 0.6 } });

  // counters
  for (const el of $$('.fact .cnt')) {
    const to = Number(el.dataset.to) || 0;
    const o = { v: 0 };
    el.textContent = fa(0);
    G.to(o, { v: to, duration: 1.8, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true }, onUpdate: () => { el.textContent = fa(Math.round(o.v)); } });
  }

  // capabilities: icons draw in
  G.from('.cap-ic', { scale: 0.6, rotate: -30, duration: 1, ease: 'back.out(1.6)', stagger: 0.08, scrollTrigger: { trigger: '.caps', start: 'top 80%', once: true } });

  // method: dial segments pop & stage bar sweeps
  G.from('#method .stagebar span', { scaleX: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out', scrollTrigger: { trigger: '#method .stagebar', start: 'top 92%', once: true } });

  // programs: rail draws then cards slide in, in reading order (right → left)
  const cards = $$('#programs [data-card]');
  if (cards.length) {
    const tl = G.timeline({ scrollTrigger: { trigger: '#programs .progs', start: 'top 82%', once: true } });
    tl.from('#programs .prog-rail', { scaleX: 0, duration: 1.2, ease: 'power3.inOut' })
      .from(cards, { x: 60, autoAlpha: 0, duration: 1, stagger: 0.14, ease: 'power3.out' }, 0.25)
      .from('#programs .pbar i', { width: 0, duration: 1.4, ease: 'power3.out', stagger: 0.12 }, 0.6)
      .from('#programs .pdots span', { scaleX: 0, transformOrigin: 'right', duration: 0.5, stagger: 0.03 }, 0.7);
  }

  // CTA band rings drift
  G.fromTo('.cta-band .rings', { yPercent: -6, rotate: 0 }, { yPercent: 6, rotate: 8, ease: 'none', scrollTrigger: { trigger: '.cta-band', start: 'top bottom', end: 'bottom top', scrub: true } });
  G.from('.foot-word span', { yPercent: 60, autoAlpha: 0, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '.foot-word', start: 'top 100%', once: true } });

  // anchors after layout changes
  requestAnimationFrame(() => ST.refresh());
  document.fonts?.ready.then(() => ST.refresh());
}
