// form.html — standalone runner, results viewer and builder workspace.
//   ?f=<slug>          online form (server API)        &view=results [&live=1]
//   ?local=<id>        form from the local store       &view=results [&live=1]
//   ?src=<url.json>    form loaded from a JSON file    &view=results [&live=1]   (responses in localStorage)
//   ?draft=<id>        a draft from the standalone builder (responses in localStorage)
//   (no params)        standalone builder workspace ("فرم‌ساز مستقل")
import { api, IS_LAB, session } from '../api.js';
import { store } from '../store.js';
import {
  renderPlayer, renderResults, renderBuilder, normalizeForm, validateForm, FORM_TEMPLATES, templateForm,
  formatCode, faDigits, KIND_META, FORMAT,
} from './engine.js';
import { h, icon, download, toast, debounce } from './dom.js';

const params = new URLSearchParams(location.search);
const main = document.getElementById('main');
const tools = document.getElementById('tools');
const app = document.getElementById('app');
const view = params.get('view');
const live = params.get('live') === '1';
const WS_KEY = 'sharif-standalone-builder';
const respKey = (slug) => 'sharif-standalone:' + slug;
const KIND_COLORS = { survey: '#2360b3', quiz: '#6d4bc4', poll: '#c97a12', delphi: '#0f7c80', registration: '#2360b3', intake: '#0b2447', feedback: '#1d7a4f', decision: '#b42335' };

if (live) document.documentElement.dataset.room = 'projector';

// ------------------------------------------------------------ chrome
function themeButton() {
  const root = document.documentElement;
  const b = h('button.sf-iconbtn', { type: 'button', 'aria-label': 'تغییر پوسته', title: 'روشن / تیره' });
  const paint = () => b.replaceChildren(icon(root.dataset.theme === 'dark' ? 'sun' : 'moon'));
  b.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('sharif-theme', root.dataset.theme); } catch {}
    paint();
  });
  paint();
  return b;
}
function setTools(...nodes) { tools.replaceChildren(...nodes.filter(Boolean), themeButton()); }
function setTitle(t) { if (t) document.title = `${t} — دفتر آینده‌پژوهی و نوآوری‌های اجتماعی شریف`; }

function message(ic, title, text, ...actions) {
  main.replaceChildren(h('div.sf-app-msg', null, icon(ic), h('h1', null, title), text ? h('p', null, text) : null, actions.length ? h('div.sf-actions', { style: { paddingInlineStart: '0', justifyContent: 'center' } }, actions) : null));
}
function loading() { main.replaceChildren(h('div.sf-app-msg', { 'aria-busy': 'true' }, icon('clock'), h('p', null, 'در حال بارگیری…'))); }
const linkBtn = (href, label, ic = 'arrowLeft', primary = true) => h('a', { class: 'sf-btn ' + (primary ? 'sf-btn-primary' : 'sf-btn-soft'), href }, h('span', null, label), icon(ic));

function resultsHost() { const w = h('div.sf-app-results'); main.replaceChildren(w); return w; }
function viewLinks(extra) {
  const u = (v, l) => { const p = new URLSearchParams(location.search); p.delete('view'); p.delete('live'); if (v) p.set('view', v); if (l) p.set('live', '1'); return '?' + p.toString(); };
  if (view === 'results') return [h('a.sf-btn.sf-btn-ghost.sf-btn-sm', { href: u(null) }, icon('pen'), h('span', null, 'فرم')), !live ? h('a.sf-btn.sf-btn-ghost.sf-btn-sm', { href: u('results', true) }, icon('broadcast'), h('span', null, 'نمایش زنده')) : null, extra];
  return [extra];
}

// ------------------------------------------------------------ local responses (src / draft)
function readResponses(slug) { try { return JSON.parse(localStorage.getItem(respKey(slug)) || '[]'); } catch { return []; } }
function writeResponses(slug, list) { localStorage.setItem(respKey(slug), JSON.stringify(list)); }
function localSubmit(form) {
  return async (answers, meta) => {
    const list = readResponses(form.slug);
    const code = form.settings.numbering ? formatCode(form.settings.numbering, list.length) : null;
    const id = 're_' + Math.random().toString(36).slice(2, 12);
    list.push({ id, formId: form.id, created: new Date().toISOString(), answers, meta: { ...meta, code } });
    try { writeResponses(form.slug, list); } catch { throw new Error('حافظهٔ مرورگر پر است.'); }
    return { code };
  };
}

// ------------------------------------------------------------ routes
async function routeOnline(slug) {
  setTools(...viewLinks());
  if (IS_LAB) {
    return message('lock', 'این نسخهٔ آزمایشی است',
      'فرم‌های برخط فقط در نشانی اصلی سامانه در دسترس‌اند. در این نسخه می‌توانید با فرم‌ساز مستقل فرم بسازید و به‌صورت محلی اجرا کنید.',
      linkBtn('form.html', 'رفتن به فرم‌ساز مستقل'));
  }
  loading();
  try {
    if (view === 'results') {
      const load = () => api('form.results', { slug }, { auth: !!session.token });
      const r = await load();
      setTitle('نتایج ' + (r.form?.title || ''));
      renderResults(resultsHost(), r.form, r.responses || [], {
        live, projector: live,
        onRefresh: async () => { const x = await load(); return { form: x.form, responses: x.responses || [] }; },
      });
    } else {
      const r = await api('form.get', { slug }, { auth: !!session.token });
      setTitle(r.form?.title);
      renderPlayer(main, r.form, {
        globalKeys: true,
        onSubmit: async (answers, meta) => {
          const res = await api('form.submit', { slug, answers, meta }, { auth: false });
          return { code: res.code || null };
        },
      });
    }
  } catch (e) {
    message('alert', 'فرم بارگیری نشد', e.message || 'خطای ناشناخته', h('button.sf-btn.sf-btn-primary', { type: 'button', onclick: () => location.reload() }, icon('refresh'), 'تلاش دوباره'));
  }
}

async function routeLocal(id) {
  setTools(...viewLinks());
  loading();
  await store.boot();
  let form = store.get('forms', id);
  if (!form) return message('alert', 'فرم پیدا نشد', 'فرمی با این شناسه در دادهٔ این مرورگر نیست.', linkBtn('form.html', 'فرم‌ساز مستقل'));
  setTitle(form.title);
  const respFor = () => store.list('responses', (r) => r.formId === id);
  if (view === 'results') {
    let ctrl = null;
    ctrl = renderResults(resultsHost(), form, respFor(), {
      live, projector: live,
      onRefresh: async () => {
        if (store.mode === 'local') store.loadLocal(); else await store.pull();
        return { form: store.get('forms', id), responses: respFor() };
      },
      onNextRound: normalizeForm(form).kind === 'delphi' ? async (stats) => {
        const cur = store.get('forms', id);
        const s = { ...(cur.settings || {}) };
        s.prevStats = stats; s.round = (Number(s.round) || 1) + 1;
        form = store.put('forms', { ...cur, settings: s }, { log: `دور ${s.round - 1} دلفی «${cur.title}» بسته شد.` });
        ctrl.update(respFor(), form);
        toast(null, `دور ${faDigits(s.round)} آغاز شد؛ آمار دور قبل زیر پرسش‌ها نمایش داده می‌شود.`, 'ok');
      } : null,
    });
  } else {
    renderPlayer(main, form, {
      globalKeys: true,
      onSubmit: async (answers, meta) => {
        const f = normalizeForm(store.get('forms', id) || form);
        const code = f.settings.numbering ? formatCode(f.settings.numbering, respFor().length) : null;
        store.put('responses', { formId: id, pid: f.pid ?? null, answers, meta: { ...meta, code } });
        return { code };
      },
    });
  }
}

async function routeSrc(url) {
  setTools(...viewLinks());
  loading();
  let form;
  try {
    const res = await fetch(new URL(url, location.href), { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    form = normalizeForm(await res.json());
  } catch (e) {
    return message('alert', 'فایل فرم خوانده نشد', `نشانی «${url}» در دسترس نیست یا JSON معتبر ندارد (${e.message}).`, linkBtn('form.html', 'فرم‌ساز مستقل'));
  }
  const v = validateForm(form);
  if (!v.ok) console.warn('[form] validation errors:', v.errors);
  runOrResults(form);
}

function routeDraft(id) {
  const ws = loadWs();
  const form = ws.drafts[id];
  if (!form) { setTools(); return message('alert', 'پیش‌نویس پیدا نشد', 'این پیش‌نویس در این مرورگر نیست.', linkBtn('form.html', 'فرم‌ساز مستقل')); }
  setTools(...viewLinks(h('a.sf-btn.sf-btn-ghost.sf-btn-sm', { href: 'form.html' }, icon('pen'), h('span', null, 'فرم‌ساز'))));
  runOrResults(normalizeForm(form));
}

function runOrResults(form) {
  setTitle(form.title);
  if (view === 'results') {
    renderResults(resultsHost(), form, readResponses(form.slug), {
      live, projector: live,
      onRefresh: async () => readResponses(form.slug),
    });
  } else {
    renderPlayer(main, form, { globalKeys: true, allowRestart: true, onSubmit: localSubmit(form) });
  }
}

// ------------------------------------------------------------ workspace (builder)
function loadWs() {
  try {
    const ws = JSON.parse(localStorage.getItem(WS_KEY) || 'null');
    if (ws && ws.drafts) return ws;
  } catch {}
  return { drafts: {}, current: null };
}
function saveWs(ws) {
  try { localStorage.setItem(WS_KEY, JSON.stringify(ws)); } catch { toast(null, 'حافظهٔ مرورگر پر است؛ JSON فرم را دریافت کنید.', 'error'); }
}

function modal(title, body, { full = false, onClose, actions = [], autofocus = true } = {}) {
  const prevFocus = document.activeElement;
  const close = () => { back.remove(); document.removeEventListener('keydown', esc, true); onClose && onClose(); prevFocus && prevFocus.focus && prevFocus.focus(); };
  const esc = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(); } };
  const closeBtn = h('button.sf-iconbtn', { type: 'button', 'aria-label': 'بستن', onclick: close }, icon('x'));
  const box = h('div', { class: 'sf-modal' + (full ? ' sf-modal-full' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div.sf-modal-head', null, h('h2', null, title), ...actions, closeBtn),
    h('div.sf-modal-body', null, body));
  const back = h('div.sf-modal-back', { onclick: (e) => { if (e.target === back) close(); } }, box);
  app.append(back);
  document.addEventListener('keydown', esc, true);
  if (autofocus) setTimeout(() => (box.querySelector('.sf-tpl, textarea, input') || closeBtn).focus(), 30);
  return { close, box };
}

function workspace() {
  setTitle('فرم‌ساز مستقل');
  app.classList.add('sf-app-ws');
  const ws = loadWs();
  let builder = null;

  const persist = debounce((f) => {
    ws.drafts[f.id] = { ...f, updated: new Date().toISOString() };
    ws.current = f.id;
    saveWs(ws);
    renderDrafts();
  }, 400);

  const draftsSel = h('select.sf-b-in.sf-ws-drafts', { 'aria-label': 'پیش‌نویس‌ها' });
  draftsSel.addEventListener('change', () => { persist.flush(builder.getForm()); open(ws.drafts[draftsSel.value]); });
  function renderDrafts() {
    const list = Object.values(ws.drafts).sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
    draftsSel.replaceChildren(...list.map((f) => h('option', { value: f.id, selected: f.id === ws.current }, f.title || 'بدون عنوان')));
    draftsSel.hidden = list.length < 2;
  }

  const btn = (ic, label, onclick, cls = 'sf-btn-ghost') => h('button', { type: 'button', class: `sf-btn ${cls} sf-btn-sm`, onclick, title: label }, icon(ic), h('span', null, label));
  setTools(h('div.sf-ws-bar', null,
    draftsSel,
    btn('plus', 'فرم تازه', () => gallery()),
    btn('play', 'اجرا', () => run(), 'sf-btn-soft'),
    btn('chart', 'نتایج', () => results(), 'sf-btn-soft'),
    btn('trash', 'حذف', () => removeDraft())));

  function open(form) {
    const f = normalizeForm(form);
    ws.drafts[f.id] = f; ws.current = f.id; saveWs(ws);
    renderDrafts();
    if (builder) builder.setForm(f);
    else builder = renderBuilder(main, f, { onChange: (x) => persist(x), onSave: async (x) => { persist.flush(x); download(`${x.slug || 'form'}.json`, JSON.stringify(x, null, 2)); }, saveLabel: 'دریافت JSON', saveIcon: 'download' });
  }

  function removeDraft() {
    const cur = builder && builder.getForm();
    if (!cur) return;
    if (!confirm(`پیش‌نویس «${cur.title || 'بدون عنوان'}» حذف شود؟ پاسخ‌های آزمایشی آن هم پاک می‌شود.`)) return;
    persist.cancel();
    delete ws.drafts[cur.id];
    try { localStorage.removeItem(respKey(cur.slug)); } catch {}
    const next = Object.values(ws.drafts)[0];
    ws.current = next ? next.id : null;
    saveWs(ws);
    if (next) open(next); else { builder.destroy(); builder = null; renderDrafts(); gallery(true); }
  }

  function gallery(first = false) {
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    let m;
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return;
      importText(await f.text(), () => m.close());
    });
    const blank = { format: FORMAT, title: 'فرم تازه', description: '', kind: 'survey', status: 'draft', questions: [{ id: 'q1', type: 'text', title: 'نام شما چیست؟', required: true }] };
    const tile = (title, desc, ic, color, onclick, cls = '') => h('button', { type: 'button', class: 'sf-tpl ' + cls, style: { '--c': color }, onclick }, h('span.sf-tpl-ico', null, icon(ic)), h('b', null, title), h('small', null, desc));
    const body = h('div', null,
      first ? h('p.sf-muted', { style: { marginBottom: '14px' } }, 'یک الگو انتخاب کنید و آن را مطابق نیاز تغییر دهید؛ یا از صفر شروع کنید. همه‌چیز در همین مرورگر ذخیره می‌شود.') : null,
      h('div.sf-tpls', null,
        FORM_TEMPLATES.map((t) => tile(t.title, t.description, 'k_' + t.form.kind, KIND_COLORS[t.form.kind] || '#2360b3', () => { open(templateForm(t.key, { newSlug: true })); m.close(); })),
        tile('فرم خالی', 'از صفر شروع کنید.', 'plus', '#3c4757', () => { open(normalizeForm({ ...blank, slug: 'form-' + Date.now().toString(36) })); m.close(); }, 'sf-tpl-blank'),
        tile('چسباندن JSON', 'فرمی که با Claude یا جای دیگر ساخته‌اید.', 'clipboard', '#3c4757', () => { m.close(); pasteJson(); }, 'sf-tpl-blank'),
        tile('باز کردن فایل', 'فایل ‎.json‎ با قالب sharif-form/v1', 'folder', '#3c4757', () => file.click(), 'sf-tpl-blank')),
      file);
    m = modal(first ? 'به فرم‌ساز خوش آمدید' : 'فرم تازه', body, { onClose: () => { if (!builder) open(normalizeForm({ ...blank, slug: 'form-' + Date.now().toString(36) })); } });
  }

  function importText(text, done) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { toast(null, 'JSON نامعتبر است: ' + e.message, 'error'); return; }
    if (obj && obj.format && obj.format !== FORMAT) { toast(null, `قالب «${obj.format}» پشتیبانی نمی‌شود.`, 'error'); return; }
    const f = normalizeForm(obj);
    if (ws.drafts[f.id] && !confirm('پیش‌نویسی با همین شناسه هست. جایگزین شود؟')) f.id = 'fo_' + Math.random().toString(36).slice(2, 12);
    const v = validateForm(f);
    open(f);
    done && done();
    toast(null, v.ok ? 'فرم باز شد.' : `فرم باز شد؛ ${faDigits(v.errors.length)} ایراد دارد.`, v.ok ? 'ok' : 'error');
  }

  function pasteJson() {
    const ta = h('textarea.sf-codearea', { dir: 'ltr', spellcheck: 'false', placeholder: '{ "format": "sharif-form/v1", … }', style: { minHeight: '50vh' } });
    let m;
    const go = h('button.sf-btn.sf-btn-primary', { type: 'button', onclick: () => importText(ta.value, () => m.close()) }, icon('check'), 'باز کردن');
    m = modal('چسباندن JSON فرم', h('div', { style: { display: 'grid', gap: '12px' } }, h('p.sf-muted.sf-small', null, 'JSON فرم را اینجا بچسبانید. قالب و راهنما: docs/form-schema.md'), ta, h('div', null, go)));
  }

  function run() {
    const f = builder.getForm();
    persist.flush(f);
    const host = h('div', { style: { display: 'flex', minHeight: '100%' } });
    const newTab = h('a.sf-btn.sf-btn-ghost.sf-btn-sm', { href: `form.html?draft=${encodeURIComponent(f.id)}`, target: '_blank', rel: 'noopener' }, icon('link'), h('span', null, 'زبانهٔ جدید'));
    const m = modal(`اجرای محلی: ${f.title || 'فرم'}`, host, { full: true, actions: [newTab], autofocus: false });
    const p = renderPlayer(host, f, { allowRestart: true, onSubmit: localSubmit(f) });
    p.root.focus();
    return m;
  }

  function results() {
    const f = builder.getForm();
    persist.flush(f);
    const host = h('div');
    let ctrl;
    const clear = h('button.sf-btn.sf-btn-ghost.sf-btn-sm', { type: 'button', onclick: () => {
      if (!confirm('همهٔ پاسخ‌های آزمایشی این فرم پاک شود؟')) return;
      writeResponses(f.slug, []); ctrl.update([]);
    } }, icon('trash'), h('span', null, 'پاک کردن پاسخ‌ها'));
    const liveLink = h('a.sf-btn.sf-btn-ghost.sf-btn-sm', { href: `form.html?draft=${encodeURIComponent(f.id)}&view=results&live=1`, target: '_blank', rel: 'noopener' }, icon('broadcast'), h('span', null, 'نمایش زنده'));
    modal(`نتایج: ${f.title || 'فرم'}`, host, { full: true, actions: [liveLink, clear], autofocus: false });
    ctrl = renderResults(host, f, readResponses(f.slug), {
      onRefresh: async () => readResponses(f.slug),
      onNextRound: f.kind === 'delphi' ? async (stats) => {
        const cur = builder.getForm();
        cur.settings.prevStats = stats;
        cur.settings.round = (Number(cur.settings.round) || 1) + 1;
        builder.setForm(cur);
        persist.flush(cur);
        ctrl.update(readResponses(f.slug), cur);
        toast(null, `دور ${faDigits(cur.settings.round)} آغاز شد.`, 'ok');
      } : null,
    });
  }

  const cur = ws.current && ws.drafts[ws.current];
  if (cur) open(cur);
  else { main.replaceChildren(); gallery(true); }
  renderDrafts();
}

// ------------------------------------------------------------ boot
try {
  if (params.get('f')) routeOnline(params.get('f'));
  else if (params.get('local')) routeLocal(params.get('local'));
  else if (params.get('src')) routeSrc(params.get('src'));
  else if (params.get('draft')) routeDraft(params.get('draft'));
  else workspace();
} catch (e) {
  console.error(e);
  message('alert', 'خطایی رخ داد', e.message || String(e));
}
