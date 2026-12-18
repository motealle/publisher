// Small UI kit: element builder, icons, Persian formatting, toast, modal, drawer.

export function h(tag, attrs, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    children.unshift(attrs); attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv); }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// ---------- icons (24px stroke set, drawn for this app) ----------
const P = {
  home: 'M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5h4v5',
  calendar: 'M4 6.5h16V20H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4',
  layers: 'M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.5a3.3 3.3 0 0 1 0 6.4M18 14.8c2 .6 3.2 2.3 3.5 5.2',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7',
  check: 'M4.5 12.5 9.5 17.5 19.5 6.5',
  checks: 'M3.5 12.5 7.5 16.5 15 8M11 16l1 .9L20.5 8',
  kanban: 'M4 4h4.5v16H4zM10 4h4.5v10H10zM16 4h4v13h-4z',
  wallet: 'M3.5 7.5h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-15zM3.5 7.5V6a2 2 0 0 1 2-2h11v3.5M16 14h2',
  megaphone: 'M3.5 10v4h3l7 4.5v-13l-7 4.5zM6.5 14l1.5 6h3l-1.2-4.8M17 9a4 4 0 0 1 0 6',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  form: 'M6 3.5h9l4 4V20.5H6zM15 3.5V8h4M9 12h7M9 15.5h7M9 9h3',
  inbox: 'M3.5 13.5 6 5h12l2.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19zM3.5 13.5h5l1 2.5h5l1-2.5h5',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a2 2 0 0 1-4 0V21a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 14.1H2.8a2 2 0 0 1 0-4H3a1.7 1.7 0 0 0 1.2-2.9l-.1-.1A2 2 0 1 1 7 4.3l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1h.1a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  data: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  chevron: 'M15 6l-6 6 6 6',
  chevronDown: 'M6 9l6 6 6-6',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20.5 20.5 16 16',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  shield: 'M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z',
  gavel: 'M14.5 4.5l5 5M12 7l5 5M9.5 9.5 3.5 15.5l5 5 6-6M13 13l7.5 7.5',
  coffee: 'M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5c0 1.5 1 1.5 1 3M12 3.5c0 1.5 1 1.5 1 3',
  award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.5 14l-1.5 7.5L12 19l5 2.5-1.5-7.5',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  phone: 'M5 3.5h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5A16.5 16.5 0 0 1 3.5 5 1.5 1.5 0 0 1 5 3.5z',
  eye: 'M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  trash: 'M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13M10 11v5.5M14 11v5.5',
  download: 'M12 4v11M7 10l5 5 5-5M4.5 20h15',
  upload: 'M12 20V9M7 14l5-5 5 5M4.5 4h15',
  copy: 'M8 8h11v12H8zM5 16V4h11',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  projector: 'M3 7h18v9H3zM7 16l-2 4M17 16l2 4M12 4v3',
  printer: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  bolt: 'M13 3 5 13.5h6L10 21l8-10.5h-6z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  chat: 'M4 5h16v11H9l-5 4z',
  lock: 'M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  logout: 'M15 4h4.5v16H15M10 8l-4 4 4 4M6 12h10',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  route: 'M6 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 16.5H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5',
  shirt: 'M8 3.5 3.5 6.5l2 4 2-1V20.5h9V9.5l2 1 2-4L16 3.5a4 4 0 0 1-8 0z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5h.01',
  alert: 'M12 3.5 2.5 20h19zM12 10v4.5M12 17.5h.01',
  gantt: 'M4 5.5h8M8 10.5h9M11 15.5h7M4 20h16M4 3v17',
  send: 'M20.5 3.5 3.5 10.5l7 3 3 7zM10.5 13.5l4-4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.5 12h17M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5zM10 21h4',
};

export function icon(name, size = 20, extra = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', size);
  s.setAttribute('height', size);
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.7');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'ic ' + extra);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', P[name] || P.info);
  s.append(p);
  return s;
}

// ---------- Persian formatting ----------
const FA = '۰۱۲۳۴۵۶۷۸۹';
export const fa = (v) => String(v ?? '').replace(/\d/g, (d) => FA[d]);
export const toEn = (v) => String(v ?? '').replace(/[۰-۹]/g, (d) => FA.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
export const num = (n) => (n == null || isNaN(n) ? '—' : Number(n).toLocaleString('fa-IR'));
/** Prices are hidden from members without a money role (set by the shell on each render). */
export const privacy = { hideMoney: false };
export const money = (n) => (privacy.hideMoney && n ? '•••' : n ? num(Math.round(n)) + ' تومان' : '—');
export function moneyShort(n) {
  if (!n) return '—';
  if (privacy.hideMoney) return '•••';
  if (Math.abs(n) >= 1e9) return fa((n / 1e9).toFixed(n % 1e9 ? 1 : 0)) + ' میلیارد';
  if (Math.abs(n) >= 1e6) return fa((n / 1e6).toFixed(n % 1e6 ? 1 : 0)) + ' میلیون';
  return num(n);
}

const jFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', year: 'numeric' });
const jShort = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long' });
const jWeek = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long' });
const toDate = (d) => (d instanceof Date ? d : d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d) : null);
export const jdate = (d) => { const x = toDate(d); return x && !isNaN(x) ? jFmt.format(x) : '—'; };
export const jshort = (d) => { const x = toDate(d); return x && !isNaN(x) ? jShort.format(x) : '—'; };
export const jweekday = (d) => { const x = toDate(d); return x && !isNaN(x) ? jWeek.format(x) : ''; };
export function isoDay(d) {
  const x = toDate(d) || new Date();
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
export function addDays(d, n) { const x = new Date(toDate(d)); x.setDate(x.getDate() + n); return isoDay(x); }
export function daysUntil(d) {
  const x = toDate(d); if (!x) return null;
  const a = new Date(); a.setHours(12, 0, 0, 0);
  const b = new Date(x); b.setHours(12, 0, 0, 0);
  return Math.round((b - a) / 86400000);
}
export function relDay(n) {
  if (n == null) return '';
  if (n === 0) return 'امروز';
  if (n === 1) return 'فردا';
  if (n === -1) return 'دیروز';
  return n > 0 ? `${fa(n)} روز دیگر` : `${fa(-n)} روز پیش`;
}
export function dLabel(n) { return n == null ? '' : n === 0 ? 'روز اجرا' : n > 0 ? 'D-' + fa(n) : 'D+' + fa(-n); }
export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'لحظاتی پیش';
  if (s < 3600) return fa(Math.floor(s / 60)) + ' دقیقه پیش';
  if (s < 86400) return fa(Math.floor(s / 3600)) + ' ساعت پیش';
  return jshort(iso);
}

// ---------- feedback ----------
let toastHost;
export function toast(message, kind = 'info', ms = 3200) {
  if (!toastHost) { toastHost = h('div.toasts', { role: 'status', 'aria-live': 'polite' }); document.body.append(toastHost); }
  const t = h('div.toast.toast-' + kind, icon(kind === 'error' ? 'alert' : kind === 'ok' ? 'check' : 'info', 18), h('span', message));
  toastHost.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
}

export function modal({ title, body, actions = [], wide = false, onClose }) {
  const dlg = h('dialog.modal' + (wide ? '.wide' : ''));
  const close = (v) => { dlg.classList.add('closing'); setTimeout(() => { dlg.close(); dlg.remove(); onClose?.(v); }, 180); };
  dlg.append(
    h('header.modal-head', h('h2', title), h('button.icon-btn', { type: 'button', 'aria-label': 'بستن', onclick: () => close() }, icon('close'))),
    h('div.modal-body', body),
    actions.length ? h('footer.modal-foot', actions.map((a) => h('button.btn' + (a.kind ? '.btn-' + a.kind : ''), {
      type: 'button',
      onclick: async () => { const r = a.onClick ? await a.onClick() : true; if (r !== false) close(r); },
    }, a.label))) : null,
  );
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  document.body.append(dlg);
  dlg.showModal();
  const first = dlg.querySelector('input,textarea,select');
  if (first) setTimeout(() => first.focus(), 60);
  return { el: dlg, close };
}

export function confirmBox(message, { ok = 'تأیید', danger = false } = {}) {
  return new Promise((resolve) => {
    modal({ title: 'تأیید', body: h('p', message), actions: [
      { label: 'انصراف', onClick: () => { resolve(false); } },
      { label: ok, kind: danger ? 'danger' : 'primary', onClick: () => { resolve(true); } },
    ], onClose: () => resolve(false) });
  });
}

// ---------- form helpers ----------
export function field(label, input, hint) {
  const id = input.id || (input.id = 'f' + Math.random().toString(36).slice(2, 9));
  return h('div.field', h('label', { for: id }, label), input, hint ? h('small.hint', hint) : null);
}

export function input(attrs = {}) { return h('input.inp', { type: 'text', ...attrs }); }
export function textarea(attrs = {}) { const v = attrs.value; delete attrs.value; const t = h('textarea.inp', { rows: 3, ...attrs }); if (v != null) t.value = v; return t; }
export function select(options, value, attrs = {}) {
  const s = h('select.inp', attrs, options.map((o) => {
    const [v, l] = Array.isArray(o) ? o : typeof o === 'object' ? [o.key ?? o.value, o.title ?? o.label] : [o, o];
    return h('option', { value: v, selected: v === value }, l);
  }));
  return s;
}

/** Bind a record field to an input; saves on change through `save(fields)`. */
export function bound(rec, key, save, el, parse = (v) => v) {
  if (rec.id) el.dataset.bind = rec.id + ':' + key;
  if (el.type === 'checkbox') el.checked = !!rec[key];
  else if (el.tagName !== 'TEXTAREA' || el.value === '') el.value = rec[key] ?? '';
  el.addEventListener('change', () => save({ [key]: el.type === 'checkbox' ? el.checked : parse(el.value) }));
  return el;
}

export function chip(text, kind = '') { return h('span.chip' + (kind ? '.chip-' + kind : ''), text); }
export function empty(title, text, action) {
  return h('div.empty', h('div.empty-art', icon('sparkle', 34)), h('h3', title), text ? h('p', text) : null, action || null);
}
export function progressRing(pct, size = 54, stroke = 6, label) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const wrap = h('div.ring', { style: { width: size + 'px', height: size + 'px' } });
  wrap.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/><circle class="ring-val" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
  wrap.append(h('span.ring-label', label ?? fa(Math.round(pct)) + '٪'));
  requestAnimationFrame(() => requestAnimationFrame(() => { wrap.querySelector('.ring-val').style.strokeDashoffset = String(c * (1 - Math.max(0, Math.min(100, pct)) / 100)); }));
  return wrap;
}

export function download(name, text, type = 'application/json') {
  const blob = text instanceof Blob ? text : new Blob([text], { type: type + ';charset=utf-8' });
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('کپی شد', 'ok'); }
  catch { const t = h('textarea', { style: { position: 'fixed', opacity: 0 } }); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); toast('کپی شد', 'ok'); }
}

export function avatar(name = '', photo, size = 36) {
  const initials = String(name).replace(/^(دکتر|مهندس|استاد|آقای|خانم)\s+/, '').replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('‌');
  const hue = [...String(name)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
  const el = h('span.avatar', { style: { width: size + 'px', height: size + 'px', '--hue': hue, fontSize: Math.round(size * 0.38) + 'px' }, title: name });
  if (photo) el.append(h('img', { src: photo, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }));
  else el.textContent = initials || '؟';
  return el;
}
