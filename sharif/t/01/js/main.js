// App shell: splash, responsive navigation, router, session and global controls.
import { store } from './store.js';
import { IS_LAB, LAB_VERSION, APP_VERSION, asset } from './api.js';
import { seed } from './seed.js';
import { h, icon, toast, modal, field, input, fa } from './ui.js';
import { directorQueue } from './model.js';

const routes = {
  '': () => import('./views/home.js'),
  desk: () => import('./views/desk.js'),
  programs: () => import('./views/programs.js'),
  new: () => import('./views/programs.js'),
  p: () => import('./views/program.js'),
  forms: () => import('./views/forms.js'),
  inbox: () => import('./views/inbox.js'),
  people: () => import('./views/people.js'),
  playbook: () => import('./views/playbook.js'),
  settings: () => import('./views/settings.js'),
  data: () => import('./views/data.js'),
};

const NAV = [
  { group: 'کار روزانه', items: [
    { key: '', title: 'پیشخوان', icon: 'home' },
    { key: 'desk', title: 'میز دکتر', icon: 'gavel', badge: () => directorQueue(store).count },
    { key: 'programs', title: 'برنامه‌ها', icon: 'calendar' },
    { key: 'forms', title: 'فرم‌ها و نظرسنجی', icon: 'form' },
  ] },
  { group: 'ارتباطات', items: [
    { key: 'inbox', title: 'درخواست‌های همکاری', icon: 'inbox', badge: () => store.list('inquiries', { status: 'new' }).length },
    { key: 'people', title: 'افراد و ارتباطات', icon: 'users' },
  ] },
  { group: 'دانش و مدیریت', items: [
    { key: 'playbook', title: 'راهنمای برگزاری', icon: 'book' },
    { key: 'settings', title: 'مدیریت سایت', icon: 'settings' },
    { key: 'data', title: 'داده و تبادل با Claude', icon: 'data' },
  ] },
];
const MOBILE_TABS = ['', 'desk', 'programs', 'forms', 'more'];

const app = document.getElementById('app');
let current = { view: null, cleanup: null, key: null };

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { key: parts[0] || '', parts, query: new URLSearchParams(query) };
}

export function go(path) { location.hash = '#/' + path; }

function brand() {
  const s = store.settings();
  return h('a.brand', { href: '#/' },
    h('img.brand-logo', { src: asset('sharif-logo.svg'), alt: 'نشان دانشگاه صنعتی شریف', width: 40, height: 40 }),
    h('span.brand-text', h('b', s.officeName || 'دفتر آینده‌پژوهی و نوآوری اجتماعی شریف'), h('small', s.parent || 'دانشگاه صنعتی شریف')));
}

function navLink(item, active) {
  const n = item.badge ? item.badge() : 0;
  return h('a.nav-link' + (active ? '.active' : ''), { href: '#/' + item.key, 'aria-current': active ? 'page' : null },
    icon(item.icon), h('span', item.title), n ? h('span.badge', fa(n)) : null);
}

function modeBadge() {
  if (IS_LAB) return h('div.mode.mode-lab', icon('sparkle', 16), h('span', 'نسخه‌ی آزمایشی ' + fa(LAB_VERSION) + ' · داده‌ی محلی'));
  if (store.mode === 'online') return h('div.mode.mode-online', h('span.dot'), h('span', (store.user?.display || store.user?.name || '') + ' · برخط'),
    h('button.icon-btn.sm', { title: 'خروج', 'aria-label': 'خروج', onclick: () => store.logout() }, icon('logout', 16)));
  return h('div.mode', icon('lock', 16), h('span', 'داده‌ی این مرورگر'), h('button.btn.btn-sm', { onclick: openLogin }, 'ورود تیم'));
}

function sidebar(key) {
  return h('aside.sidebar', { 'aria-label': 'ناوبری اصلی' },
    brand(),
    h('nav.nav', NAV.map((g) => h('div.nav-group', h('div.nav-title', g.group), g.items.map((it) => navLink(it, it.key === key))))),
    h('div.sidebar-foot', modeBadge(), h('small.ver', 'نسخه‌ی ' + fa(APP_VERSION))));
}

function topbar(title) {
  const theme = document.documentElement.dataset.theme === 'dark';
  const room = document.documentElement.dataset.room === 'projector';
  return h('header.topbar',
    h('div.topbar-brand', h('img', { src: asset('sharif-logo.svg'), alt: '', width: 30, height: 30 }), h('b', 'دفتر آینده‌پژوهی شریف')),
    h('h1.page-title', title || ''),
    h('div.topbar-actions',
      h('span.sync', { id: 'sync', title: 'وضعیت ذخیره' }),
      h('button.icon-btn', { title: 'حالت پروژکتور', 'aria-label': 'حالت پروژکتور', 'aria-pressed': String(room), onclick: toggleRoom }, icon('projector')),
      h('button.icon-btn', { title: 'تغییر پوسته', 'aria-label': 'تغییر پوسته', onclick: toggleTheme }, icon(theme ? 'sun' : 'moon'))));
}

function mobileTabs(key) {
  const all = NAV.flatMap((g) => g.items);
  return h('nav.tabbar', { 'aria-label': 'ناوبری' }, MOBILE_TABS.map((k) => {
    if (k === 'more') return h('button.tab', { onclick: openMore }, icon('menu'), h('span', 'بیشتر'));
    const it = all.find((i) => i.key === k);
    const n = it.badge ? it.badge() : 0;
    return h('a.tab' + (k === key ? '.active' : ''), { href: '#/' + k }, icon(it.icon), h('span', it.title.split(' ')[0]), n ? h('span.badge', fa(n)) : null);
  }));
}

function openMore() {
  const items = NAV.flatMap((g) => g.items).filter((i) => !MOBILE_TABS.includes(i.key));
  const m = modal({ title: 'بخش‌های دیگر', body: h('div.more-grid', items.map((it) => h('a.more-item', { href: '#/' + it.key, onclick: () => m.close() }, icon(it.icon, 26), h('span', it.title))), h('div.more-mode', modeBadge())) });
}

function toggleTheme() {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('sharif-theme', root.dataset.theme); } catch {}
  render();
}
function toggleRoom() {
  const root = document.documentElement;
  if (root.dataset.room === 'projector') delete root.dataset.room; else root.dataset.room = 'projector';
  try { root.dataset.room ? localStorage.setItem('sharif-room', 'projector') : localStorage.removeItem('sharif-room'); } catch {}
  toast(root.dataset.room ? 'حالت پروژکتور: قلم درشت‌تر و کنتراست بیشتر' : 'حالت عادی');
  render();
}

export function openLogin() {
  if (IS_LAB) { toast('نسخه‌های آزمایشی فقط داده‌ی محلی دارند. برای کار تیمی از نشانی اصلی سامانه وارد شوید.'); return; }
  const user = input({ autocomplete: 'username', placeholder: 'admin', dir: 'ltr' });
  const pass = input({ type: 'password', autocomplete: 'current-password', dir: 'ltr' });
  const err = h('p.form-error', { role: 'alert' });
  modal({ title: 'ورود به فضای مشترک تیم', body: h('div.stack',
    h('p.muted', 'با ورود، داده‌ها روی سرور (SQLite) ذخیره و بین دکتر و تیم مشترک می‌شود.'),
    field('نام کاربری', user), field('گذرواژه', pass), err),
  actions: [{ label: 'انصراف' }, { label: 'ورود', kind: 'primary', onClick: async () => {
    err.textContent = '';
    try { await store.login(user.value.trim(), pass.value); toast('خوش آمدید', 'ok'); return true; }
    catch (e) { err.textContent = e.message; return false; }
  } }] });
}

async function render() {
  const { key, parts, query } = parseHash();
  const loader = routes[key] || routes[''];
  const mod = await loader();
  const ctx = { store, parts, query, go, render, openLogin };
  // keep focus and scroll when re-rendering the same route after a data change
  const sameRoute = current.hash === location.hash;
  const active = document.activeElement;
  const focusKey = sameRoute && active?.dataset?.bind;
  const scrollY = window.scrollY;
  const innerScroll = sameRoute ? [...document.querySelectorAll('[data-scroll-key]')].map((n) => [n.dataset.scrollKey, n.scrollLeft, n.scrollTop]) : [];
  const page = mod.default(ctx);
  current.cleanup?.();
  const main = h('main.main', { id: 'main', tabindex: '-1' }, page.el);
  app.replaceChildren(sidebar(key), h('div.workspace', topbar(page.title), main), mobileTabs(key));
  app.dataset.view = key || 'home';
  current = { cleanup: page.cleanup || null, key, hash: location.hash };
  if (sameRoute) {
    window.scrollTo({ top: scrollY });
    for (const [k, l, t] of innerScroll) { const n = document.querySelector(`[data-scroll-key="${k}"]`); if (n) { n.scrollLeft = l; n.scrollTop = t; } }
    if (focusKey) document.querySelector(`[data-bind="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
    app.classList.add('no-anim');
    requestAnimationFrame(() => app.classList.remove('no-anim'));
  }
  updateSync();
  if (page.focus) page.focus();
  document.title = (page.title ? page.title + ' | ' : '') + 'دفتر آینده‌پژوهی شریف';
}

let syncTimer;
function updateSync(evt) {
  const el = document.getElementById('sync');
  if (!el) return;
  if (store.mode !== 'online') { el.replaceChildren(icon('check', 16), h('span', 'ذخیره در مرورگر')); el.className = 'sync'; return; }
  if (store.pending) { el.replaceChildren(h('span.spinner'), h('span', 'در حال ذخیره…')); el.className = 'sync busy'; }
  else { el.replaceChildren(icon('check', 16), h('span', 'ذخیره شد')); el.className = 'sync ok'; }
  clearTimeout(syncTimer);
  if (evt?.type === 'error') el.className = 'sync err';
}

let renderQueued = false;
store.on((evt) => {
  if (evt.type === 'sync') return updateSync(evt);
  if (evt.type === 'error') { toast(evt.message, 'error', 5000); return updateSync(evt); }
  if (evt.type === 'reset' || evt.type === 'put' || evt.type === 'remove') {
    // views that manage their own DOM can opt out with data-live="self"
    if (document.querySelector('[data-live="self"]') && evt.type !== 'reset') { refreshBadges(); return; }
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => { renderQueued = false; render(); });
  }
});

function refreshBadges() {
  const key = parseHash().key;
  const side = document.querySelector('.sidebar');
  if (side) side.replaceWith(sidebar(key));
  const tabs = document.querySelector('.tabbar');
  if (tabs) tabs.replaceWith(mobileTabs(key));
}

window.addEventListener('hashchange', () => { render(); document.getElementById('main')?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); });

async function start() {
  const splash = document.getElementById('splash');
  const seen = sessionStorage.getItem('sharif-splash');
  const minDelay = new Promise((r) => setTimeout(r, seen ? 0 : 1500));
  await store.boot(seed);
  await render();
  await minDelay;
  sessionStorage.setItem('sharif-splash', '1');
  splash.classList.add('done');
  setTimeout(() => splash.remove(), 700);
}
start().catch((e) => {
  console.error(e);
  app.replaceChildren(h('div.fatal', h('h2', 'بارگذاری سامانه با خطا روبه‌رو شد'), h('p', String(e.message || e))));
  document.getElementById('splash')?.remove();
});
