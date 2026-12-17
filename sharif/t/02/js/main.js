// App shell (02): one focused program at a time, slim top bar with the real logo and a small title,
// side menu on wide screens, hamburger drawer on phones, and a global "copy status prompt" button.
import { store } from './store.js';
import { IS_LAB, LAB_VERSION, APP_VERSION, asset } from './api.js';
import { seed } from './seed.js';
import { h, icon, toast, modal, field, input, fa, privacy, daysUntil, copyText } from './ui.js';
import { directorQueue, focusProgram, setFocus, canSeeMoney } from './model.js';
import { statusPrompt } from './views/ai.js';

const routes = {
  '': () => import('./views/home.js'),
  desk: () => import('./views/desk.js'),
  deal: () => import('./views/deal.js'),
  msgs: () => import('./views/msgs.js'),
  checklist: () => import('./views/checklist.js'),
  ai: () => import('./views/ai.js'),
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

// Order follows the work: path first, then what the path most often sends you to.
function navGroups() {
  const f = focusProgram(store);
  const pid = f?.id;
  const iq = store.list('decisions', (d) => d.status !== 'decided' && (!pid || d.pid === pid)).length;
  return [
    { group: 'برنامه‌ی در دست', items: [
      { key: '', title: 'مسیر برگزاری', icon: 'route' },
      { key: 'desk', title: 'پرسش‌های مهم', icon: 'star', badge: () => iq + directorQueue(store).approvals.filter((t) => !pid || t.pid === pid).length },
      { key: 'deal', title: 'پیشنهاد و قرارداد', icon: 'wallet' },
      pid && { key: 'p/' + pid + '/tasks', title: 'کارها (کانبان)', icon: 'kanban' },
      pid && { key: 'p/' + pid + '/faculty', title: 'اساتید', icon: 'mic' },
      pid && { key: 'p/' + pid + '/forms', title: 'فرم‌ها و پرکننده‌ها', icon: 'form' },
      { key: 'msgs', title: 'پیام‌های آماده', icon: 'chat' },
      { key: 'checklist', title: 'چک‌لیست چاپی A4', icon: 'printer' },
      pid && { key: 'p/' + pid, title: 'پرونده‌ی کامل برنامه', icon: 'layers' },
    ].filter(Boolean) },
    { group: 'همه‌ی برنامه‌ها', items: [
      { key: 'programs', title: 'برنامه‌ها', icon: 'calendar' },
      { key: 'forms', title: 'فرم‌ساز', icon: 'form' },
      { key: 'inbox', title: 'درخواست‌های همکاری', icon: 'inbox', badge: () => store.list('inquiries', { status: 'new' }).length },
      { key: 'people', title: 'افراد و ارتباطات', icon: 'users' },
      { key: 'playbook', title: 'راهنمای برگزاری', icon: 'book' },
    ] },
    { group: 'سامانه', items: [
      { key: 'ai', title: 'گفت‌وگو با هوش مصنوعی', icon: 'sparkle' },
      { key: 'data', title: 'داده و پشتیبان', icon: 'data' },
      { key: 'settings', title: 'تنظیمات و اعضا', icon: 'settings' },
    ] },
  ];
}

const app = document.getElementById('app');
let current = { cleanup: null, key: null };

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { key: parts[0] || '', path, parts, query: new URLSearchParams(query) };
}

export function go(path) { location.hash = '#/' + path; }

function isActive(itemKey, path) {
  if (itemKey === path) return true;
  if (itemKey.startsWith('p/') && path.startsWith(itemKey + '/')) return false;
  return false;
}

function navLink(item, path, onNav) {
  const n = item.badge ? item.badge() : 0;
  const active = isActive(item.key, path);
  return h('a.nav-link' + (active ? '.active' : ''), { href: '#/' + item.key, 'aria-current': active ? 'page' : null, onclick: onNav },
    icon(item.icon, 18), h('span', item.title), n ? h('span.badge', fa(n)) : null);
}

function modeBadge() {
  if (IS_LAB) return h('div.mode.mode-lab', icon('sparkle', 16), h('span', 'نسخه‌ی آزمایشی ' + fa(LAB_VERSION) + ' · داده‌ی محلی'));
  if (store.mode === 'online') return h('div.mode.mode-online', h('span.dot'), h('span', (store.user?.display || store.user?.name || '') + ' · برخط'),
    h('button.icon-btn.sm', { title: 'خروج', 'aria-label': 'خروج', onclick: () => store.logout() }, icon('logout', 16)));
  return h('div.mode', icon('lock', 16), h('span', 'داده‌ی این مرورگر'), h('button.btn.btn-sm', { onclick: openLogin }, 'ورود تیم'));
}

function navBody(path, onNav) {
  return [
    h('nav.nav', navGroups().map((g) => h('div.nav-group', h('div.nav-title', g.group), g.items.map((it) => navLink(it, path, onNav))))),
    h('div.sidebar-foot', modeBadge(), h('small.ver', 'نسخه‌ی ' + fa(APP_VERSION))),
  ];
}

function sidebar(path) {
  return h('aside.sidebar', { 'aria-label': 'ناوبری اصلی' }, ...navBody(path));
}

function openDrawer() {
  const path = parseHash().path;
  const close = () => { d.classList.remove('open'); setTimeout(() => d.remove(), 250); };
  const d = h('div.drawer', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'منو' },
    h('div.drawer-scrim', { onclick: close }),
    h('div.drawer-panel',
      h('div.drawer-head', h('img', { src: asset('sharif-logo.svg'), alt: 'نشان دانشگاه صنعتی شریف', width: 34, height: 34 }),
        h('b', store.settings().appTitle || 'سامانه‌ی مدیریت فرایند برگزاری کارگاه'),
        h('button.icon-btn', { 'aria-label': 'بستن', onclick: close }, icon('close'))),
      ...navBody(path, close)));
  document.body.append(d);
  requestAnimationFrame(() => d.classList.add('open'));
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  d.querySelector('.nav-link')?.focus();
}

function toggleSide() {
  if (matchMedia('(min-width: 1000px)').matches) {
    const root = document.documentElement;
    root.toggleAttribute('data-side-closed');
    try { localStorage.setItem('sharif-side', root.hasAttribute('data-side-closed') ? 'closed' : 'open'); } catch {}
  } else openDrawer();
}

function programPicker() {
  const list = store.list('programs', (p) => p.status !== 'archived').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const f = focusProgram(store);
  if (!list.length) return h('a.btn.btn-sm', { href: '#/new' }, icon('plus', 16), 'برنامه‌ی تازه');
  const sel = h('select.picker', { 'aria-label': 'برنامه‌ی در دست', onchange: (e) => {
    if (e.target.value === '__new') { go('new'); return; }
    setFocus(e.target.value); render();
  } },
  list.map((p) => {
    const d = daysUntil(p.date);
    return h('option', { value: p.id, selected: p.id === f?.id ? true : null }, (p.org ? p.org + ' · ' : '') + p.title + (d != null && d >= 0 ? ' (' + fa(d) + ' روز)' : ''));
  }),
  h('option', { value: '__new' }, '+ برنامه‌ی تازه…'));
  return h('label.picker-wrap', icon('target', 16), sel);
}

function topbar() {
  const s = store.settings();
  const theme = document.documentElement.dataset.theme === 'dark';
  return h('header.topbar',
    h('button.icon-btn.burger', { 'aria-label': 'منو', title: 'منو', onclick: toggleSide }, icon('menu')),
    h('a.topbar-brand', { href: '#/', title: 'مسیر برگزاری' },
      h('img', { src: asset(theme ? 'sharif-logo-light.svg' : 'sharif-logo.svg'), alt: 'نشان دانشگاه صنعتی شریف', width: 34, height: 34 }),
      h('span.app-title', s.appTitle || 'سامانه‌ی مدیریت فرایند برگزاری کارگاه')),
    programPicker(),
    h('div.topbar-actions',
      h('span.sync', { id: 'sync', title: 'وضعیت ذخیره' }),
      h('button.btn.btn-sm.prompt-btn', { title: 'وضعیت کامل این لحظه را برای هوش مصنوعی کپی می‌کند', onclick: copyPrompt }, icon('copy', 16), h('span', 'پرامپت وضعیت')),
      h('button.icon-btn', { title: 'تغییر پوسته', 'aria-label': 'تغییر پوسته', onclick: toggleTheme }, icon(theme ? 'sun' : 'moon'))));
}

async function copyPrompt() {
  const f = focusProgram(store);
  if (!f) { toast('اول یک برنامه بسازید یا انتخاب کنید'); return; }
  await copyText(statusPrompt(store, f));
  toast('پرامپت وضعیت کپی شد؛ در گفت‌وگو با هوش مصنوعی بچسبانید. پاسخ کد را در «گفت‌وگو با هوش مصنوعی» درج کنید.', 'ok', 5000);
}

function mobileBar(path) {
  const f = focusProgram(store);
  const items = [
    ['', 'مسیر', 'route'], ['desk', 'پرسش‌ها', 'star'], [f ? 'p/' + f.id + '/tasks' : 'programs', 'کارها', 'kanban'], ['msgs', 'پیام‌ها', 'chat'],
  ];
  return h('nav.tabbar', { 'aria-label': 'ناوبری سریع' },
    items.map(([k, t, ic]) => h('a.tab' + (k === path ? '.active' : ''), { href: '#/' + k }, icon(ic), h('span', t))),
    h('button.tab', { onclick: openDrawer }, icon('menu'), h('span', 'منو')));
}

function toggleTheme() {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('sharif-theme', root.dataset.theme); } catch {}
  render();
}

export function openLogin() {
  if (IS_LAB) { toast('نسخه‌های آزمایشی فقط داده‌ی محلی دارند. برای کار تیمی از نشانی اصلی سامانه وارد شوید.'); return; }
  const user = input({ autocomplete: 'username', placeholder: 'admin', dir: 'ltr' });
  const pass = input({ type: 'password', autocomplete: 'current-password', dir: 'ltr' });
  const err = h('p.form-error', { role: 'alert' });
  modal({ title: 'ورود به فضای مشترک تیم', body: h('div.stack',
    h('p.muted', 'با ورود، داده‌ها روی سرور ذخیره و بین مسئول دفتر و تیم مشترک می‌شود.'),
    field('نام کاربری', user), field('گذرواژه', pass), err),
  actions: [{ label: 'انصراف' }, { label: 'ورود', kind: 'primary', onClick: async () => {
    err.textContent = '';
    try { await store.login(user.value.trim(), pass.value); toast('خوش آمدید', 'ok'); return true; }
    catch (e) { err.textContent = e.message; return false; }
  } }] });
}

async function render() {
  const { key, path, parts, query } = parseHash();
  const loader = routes[key] || routes[''];
  const mod = await loader();
  privacy.hideMoney = !canSeeMoney(store);
  const focus = focusProgram(store);
  const ctx = { store, parts, query, go, render, openLogin, focus };
  const sameRoute = current.hash === location.hash;
  const active = document.activeElement;
  const focusKey = sameRoute && active?.dataset?.bind;
  const scrollY = window.scrollY;
  const innerScroll = sameRoute ? [...document.querySelectorAll('[data-scroll-key]')].map((n) => [n.dataset.scrollKey, n.scrollLeft, n.scrollTop]) : [];
  const page = mod.default(ctx);
  current.cleanup?.();
  const main = h('main.main', { id: 'main', tabindex: '-1' }, page.title && !page.noTitle ? h('h1.page-title', page.title) : null, page.el);
  app.replaceChildren(topbar(), h('div.body', sidebar(path), h('div.workspace', main)), mobileBar(path));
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
  page.mounted?.();
  if (page.focus) page.focus();
  document.title = (page.title ? page.title + ' | ' : '') + (store.settings().appTitle || 'سامانه‌ی مدیریت فرایند برگزاری کارگاه');
}

function updateSync(evt) {
  const el = document.getElementById('sync');
  if (!el) return;
  if (store.mode !== 'online') { el.replaceChildren(icon('check', 16), h('span', 'ذخیره در مرورگر')); el.className = 'sync'; return; }
  if (store.pending) { el.replaceChildren(h('span.spinner'), h('span', 'در حال ذخیره…')); el.className = 'sync busy'; }
  else { el.replaceChildren(icon('check', 16), h('span', 'ذخیره شد')); el.className = 'sync ok'; }
  if (evt?.type === 'error') el.className = 'sync err';
}

let renderQueued = false;
store.on((evt) => {
  if (evt.type === 'sync') return updateSync(evt);
  if (evt.type === 'error') { toast(evt.message, 'error', 5000); return updateSync(evt); }
  if (evt.type === 'reset' || evt.type === 'put' || evt.type === 'remove') {
    if (document.querySelector('[data-live="self"]') && evt.type !== 'reset') { refreshBadges(); return; }
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => { renderQueued = false; render(); });
  }
});

function refreshBadges() {
  const path = parseHash().path;
  const side = document.querySelector('.sidebar');
  if (side) side.replaceWith(sidebar(path));
}

window.addEventListener('hashchange', () => { render(); document.getElementById('main')?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); });

async function start() {
  try { if (localStorage.getItem('sharif-side') === 'closed') document.documentElement.setAttribute('data-side-closed', ''); } catch {}
  const splash = document.getElementById('splash');
  const seen = sessionStorage.getItem('sharif-splash');
  const minDelay = new Promise((r) => setTimeout(r, seen ? 0 : 1100));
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
