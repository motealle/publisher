// Form player: Typeform-style one-question-per-screen (or all-on-one page) runner.
import {
  normalizeForm, visibleQuestions, cleanAnswers, isEmpty, validateAnswer, scoreQuiz, isQuizLike,
  faDigits, fmtNum, toLatinDigits, normalizePhone, optionLabel, answerText, NUMERIC_TYPES, OPTION_TYPES, KIND_META,
} from './core.js';
import { h, icon, nextId, copyText, autosize, reducedMotion, flip } from './dom.js';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const keyFor = (i) => (i < 9 ? String(i + 1) : LETTERS[i - 9] || '');
const badgeFor = (i) => (i < 9 ? faDigits(i + 1) : (LETTERS[i - 9] || '').toUpperCase());
function keyOf(e) {
  let m = /^(?:Digit|Numpad)(\d)$/.exec(e.code || '');
  if (m) return m[1];
  m = /^Key([A-Z])$/.exec(e.code || '');
  if (m) return m[1].toLowerCase();
  return toLatinDigits(e.key || '').toLowerCase();
}
const isTyping = (t) => t && t.matches && t.matches('input, textarea, select, [contenteditable="true"]');

const PLACEHOLDER = {
  text: 'پاسخ خود را اینجا بنویسید…',
  textarea: 'پاسخ خود را اینجا بنویسید…',
  email: 'name@example.com',
  phone: '۰۹۱۲ ۳۴۵ ۶۷۸۹',
  number: 'یک عدد بنویسید',
  date: '۱۴۰۴/۰۱/۲۵',
};

export function accentStyle(accent) {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(accent || '')) ? { '--sf-accent': accent } : {};
}

function shuffle(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/**
 * renderPlayer(el, form, {onSubmit, preview, compact, autofocus, startAt, globalKeys, autosave, allowRestart})
 * Returns {root, form, destroy(), getAnswers(), goTo(qid), restart()}.
 */
export function renderPlayer(el, formIn, opts = {}) {
  const form = normalizeForm(formIn);
  const o = { preview: false, compact: false, autofocus: true, startAt: null, globalKeys: false, allowRestart: false, ...opts };
  const autosave = o.autosave ?? !o.preview;
  const S = form.settings;
  const step = S.oneByOne !== false;
  const quiz = isQuizLike(form);
  const delphiOn = form.kind === 'delphi' && Number(S.round) > 1 && S.prevStats && S.prevStats.questions;
  const KEY = `sf-progress:${form.id}:${S.round || 1}`;
  const byId = (id) => form.questions.find((q) => q.id === id);
  const optOrder = new Map();

  let answers = {};
  let cur = null;            // null = welcome, qid, or 'done'
  let started = 0;
  let busy = false;
  let view = null;           // step mode: current question view
  const pageViews = new Map(); // page mode: qid -> view
  let submitBtn = null;
  let lastSubmitted = null;

  const saved = autosave ? loadProgress() : null;

  const root = h('div.sf.sf-player', {
    tabindex: '-1', dir: 'rtl', lang: 'fa', 'data-mode': step ? 'step' : 'page', 'data-kind': form.kind,
    class: o.compact ? 'sf-compact' : null, style: accentStyle(S.accent),
  });
  const barFill = h('i');
  const bar = h('div.sf-progress', { role: 'progressbar', 'aria-label': 'پیشرفت', 'aria-valuemin': '0', 'aria-valuemax': '100', hidden: !S.showProgress }, barFill);
  const stage = h('div.sf-stage');
  const live = h('div.sf-sr', { 'aria-live': 'polite', 'aria-atomic': 'true' });
  const progText = h('span.sf-foot-count');
  const btnPrev = h('button.sf-navbtn', { type: 'button', 'aria-label': 'پرسش قبلی', title: 'قبلی', onclick: () => prev() }, icon('chevUp'));
  const btnNext = h('button.sf-navbtn', { type: 'button', 'aria-label': 'پرسش بعدی', title: 'بعدی', onclick: () => next() }, icon('chevDown'));
  const foot = h('div.sf-foot', { hidden: true }, h('div.sf-foot-prog', null, progText), h('div.sf-foot-nav', null, btnPrev, btnNext));
  root.append(bar, stage, foot, live);
  el.replaceChildren(root);

  // ------------------------------------------------------------ persistence
  function loadProgress() {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (!p || Date.now() - (p.t || 0) > 864e5 || !p.answers || !Object.keys(p.answers).length) return null;
      return p;
    } catch { return null; }
  }
  function saveProgress() {
    if (!autosave) return;
    try { sessionStorage.setItem(KEY, JSON.stringify({ answers, cur: cur === 'done' ? null : cur, started, t: Date.now() })); } catch {}
  }
  function clearProgress() { try { sessionStorage.removeItem(KEY); } catch {} }

  // ------------------------------------------------------------ helpers
  const counted = () => visibleQuestions(form, answers).filter((q) => q.type !== 'statement');
  function updateProgress() {
    const vis = counted();
    const done = vis.filter((q) => !isEmpty(answers[q.id])).length;
    const pct = cur === 'done' ? 100 : vis.length ? Math.round((done / vis.length) * 100) : 0;
    barFill.style.width = pct + '%';
    bar.setAttribute('aria-valuenow', String(pct));
    progText.textContent = `${faDigits(done)} از ${faDigits(vis.length)} پاسخ داده شد`;
    if (step && view) {
      const all = visibleQuestions(form, answers);
      const i = all.findIndex((q) => q.id === cur);
      btnPrev.disabled = false;
      btnNext.disabled = i < 0;
      const last = i === all.length - 1;
      if (view.nextBtn) {
        view.nextLabel.textContent = last ? 'ارسال پاسخ‌ها' : view.q.type === 'statement' ? 'ادامه' : 'تأیید';
        view.nextBtn.classList.toggle('sf-btn-submit', last);
      }
    }
  }
  function orderedOptions(q) {
    if (!S.shuffleOptions) return q.options || [];
    if (!optOrder.has(q.id)) optOrder.set(q.id, shuffle(q.options || []));
    return optOrder.get(q.id);
  }
  function numberOf(q) {
    const vis = counted();
    const i = vis.findIndex((x) => x.id === q.id);
    return i >= 0 ? i + 1 : null;
  }
  function focusEl(node) {
    if (!node || !o.autofocus) return;
    try { node.focus({ preventScroll: true }); } catch {}
  }
  function announce(t) { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); }

  // ------------------------------------------------------------ fields
  function makeCtx(q) {
    return {
      get: () => answers[q.id],
      set(v, { advance = false } = {}) {
        if (isEmpty(v) && !(typeof v === 'string' && v.startsWith('other:'))) delete answers[q.id]; else answers[q.id] = v;
        const vw = step ? view : pageViews.get(q.id);
        if (vw && vw.q.id === q.id) clearErr(vw);
        if (!started) started = Date.now();
        saveProgress();
        if (!step) refreshPage();
        updateProgress();
        if (advance && step) {
          const at = cur;
          setTimeout(() => { if (cur === at && !busy) next(); }, reducedMotion() ? 120 : 420);
        }
      },
    };
  }

  function buildField(q, ctx, tid) {
    switch (q.type) {
      case 'choice': case 'multi': return optionsField(q, ctx, tid, q.type === 'multi');
      case 'dropdown': return dropdownField(q, ctx, tid);
      case 'yesno': return yesnoField(q, ctx, tid);
      case 'rating': return ratingField(q, ctx, tid);
      case 'scale': case 'nps': return scaleField(q, ctx, tid);
      case 'ranking': return rankingField(q, ctx, tid);
      case 'statement': return { el: null, focus: null };
      default: return inputField(q, ctx, tid);
    }
  }

  function inputField(q, ctx, tid) {
    const t = q.type;
    const multi = t === 'textarea';
    const id = nextId('sf-in');
    const attrs = {
      id, class: 'sf-input' + (multi ? ' sf-textarea' : ''), 'aria-labelledby': tid,
      placeholder: q.placeholder || PLACEHOLDER[t] || PLACEHOLDER.text, 'aria-required': q.required ? 'true' : null,
    };
    if (t === 'email') Object.assign(attrs, { type: 'email', inputmode: 'email', dir: 'ltr', autocomplete: 'email' });
    else if (t === 'phone') Object.assign(attrs, { type: 'tel', inputmode: 'tel', dir: 'ltr', autocomplete: 'tel', maxlength: '20' });
    else if (t === 'number') Object.assign(attrs, { type: 'text', inputmode: 'decimal' });
    else if (t === 'date') Object.assign(attrs, { type: 'text', inputmode: 'numeric', dir: 'ltr', maxlength: '10' });
    else if (!multi) Object.assign(attrs, { type: 'text', autocomplete: 'off' });
    else Object.assign(attrs, { rows: '3' });
    const input = h(multi ? 'textarea' : 'input', attrs);
    const v0 = ctx.get();
    if (v0 != null) input.value = ['number', 'date', 'phone'].includes(t) ? faDigits(v0) : String(v0);
    if (multi) autosize(input);
    input.addEventListener('input', () => {
      const raw = input.value;
      let v = raw.trim();
      if (!v) return ctx.set(undefined);
      if (t === 'number') { const n = Number(toLatinDigits(v).replace(/[٬,]/g, '').replace('٫', '.')); v = Number.isFinite(n) ? n : v; }
      else if (t === 'phone') { const p = normalizePhone(v); if (/^09\d{9}$/.test(p)) v = p; }
      else if (t === 'date') v = toLatinDigits(v).replace(/-/g, '/');
      ctx.set(v);
    });
    const kids = [input];
    if (t === 'number' && (q.min != null || q.max != null)) {
      const r = q.min != null && q.max != null ? `عددی بین ${fmtNum(q.min, 4)} و ${fmtNum(q.max, 4)}` : q.min != null ? `حداقل ${fmtNum(q.min, 4)}` : `حداکثر ${fmtNum(q.max, 4)}`;
      kids.push(h('div.sf-field-note', null, r));
    }
    if (t === 'date') kids.push(h('div.sf-field-note', null, 'تاریخ شمسی؛ سال/ماه/روز'));
    if (multi) kids.push(h('div.sf-field-note.sf-keyhint', null, 'برای خط تازه Enter؛ برای ادامه ', h('kbd', null, 'Ctrl'), ' + ', h('kbd', null, 'Enter')));
    return { el: h('div.sf-field.sf-field-input', null, kids), focus: () => input, input };
  }

  function optButton({ key, badge, label, value, multi, extraClass }) {
    return h('button.sf-opt', {
      type: 'button', 'data-value': value, 'data-key': key, 'aria-pressed': 'false', class: extraClass || null,
      'aria-keyshortcuts': key || null,
    },
    badge ? h('kbd.sf-key', { 'aria-hidden': 'true' }, badge) : null,
    h('span.sf-opt-label', null, label),
    h('span.sf-opt-mark', { 'aria-hidden': 'true' }, icon(multi ? 'check' : 'check')));
  }

  function optionsField(q, ctx, tid, multi) {
    const opts = orderedOptions(q);
    const list = h('div.sf-options', { role: 'group', 'aria-labelledby': tid, 'data-multi': multi ? '1' : '0' });
    const buttons = opts.map((op, i) => optButton({ key: keyFor(i), badge: badgeFor(i), label: op.label, value: op.value, multi }));
    let otherBtn = null; let otherInput = null;
    if (q.other) {
      const i = opts.length;
      otherBtn = optButton({ key: keyFor(i), badge: badgeFor(i), label: 'سایر…', value: 'other', multi, extraClass: 'sf-opt-other' });
      otherInput = h('input.sf-input.sf-other-input', { type: 'text', placeholder: 'بنویسید…', 'aria-label': 'متن گزینهٔ سایر', hidden: true });
      buttons.push(otherBtn);
    }
    list.append(...buttons);
    const note = multi ? h('div.sf-field-note', null, q.maxSelect ? `حداکثر ${faDigits(q.maxSelect)} گزینه را انتخاب کنید` : 'می‌توانید چند گزینه را انتخاب کنید') : null;
    const otherVal = () => {
      const v = ctx.get();
      const arr = Array.isArray(v) ? v : v != null ? [v] : [];
      return arr.find((x) => String(x).startsWith('other:'));
    };
    function sync() {
      const v = ctx.get();
      const sel = (Array.isArray(v) ? v : v != null ? [v] : []).map(String);
      for (const b of buttons) {
        const val = b.dataset.value;
        const on = val === 'other' ? sel.some((x) => x.startsWith('other:')) : sel.includes(val);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      if (otherInput) {
        const ov = otherVal();
        otherInput.hidden = ov == null;
        if (ov != null && document.activeElement !== otherInput) otherInput.value = ov.slice(6);
      }
    }
    function pop(b) { b.classList.remove('sf-pop'); void b.offsetWidth; b.classList.add('sf-pop'); }
    function choose(b) {
      const val = b.dataset.value;
      pop(b);
      if (!multi) {
        if (val === 'other') {
          ctx.set('other:' + (otherInput.value || ''));
          sync();
          otherInput.focus();
          return;
        }
        ctx.set(val, { advance: true });
        sync();
        return;
      }
      let arr = (Array.isArray(ctx.get()) ? ctx.get() : []).slice();
      const isOn = b.getAttribute('aria-pressed') === 'true';
      if (val === 'other') arr = isOn ? arr.filter((x) => !String(x).startsWith('other:')) : [...arr, 'other:' + (otherInput.value || '')];
      else arr = isOn ? arr.filter((x) => x !== val) : [...arr, val];
      if (!isOn && q.maxSelect && arr.length > q.maxSelect) {
        if (q.maxSelect === 1) arr = [arr[arr.length - 1]];
        else { note && (note.classList.remove('sf-shake'), void note.offsetWidth, note.classList.add('sf-shake', 'sf-note-warn')); return; }
      }
      ctx.set(arr);
      sync();
      if (val === 'other' && !isOn) otherInput.focus();
    }
    list.addEventListener('click', (e) => { const b = e.target.closest('.sf-opt'); if (b && list.contains(b)) choose(b); });
    if (otherInput) {
      otherInput.addEventListener('input', () => {
        const t = 'other:' + otherInput.value;
        if (multi) ctx.set((Array.isArray(ctx.get()) ? ctx.get() : []).map((x) => (String(x).startsWith('other:') ? t : x)));
        else ctx.set(t);
      });
    }
    sync();
    return {
      el: h('div.sf-field', null, list, otherInput, note),
      focus: () => null,
      onKey(e) {
        const k = keyOf(e);
        const b = buttons.find((x) => x.dataset.key === k);
        if (!b) return false;
        b.focus({ preventScroll: true });
        choose(b);
        return true;
      },
    };
  }

  function dropdownField(q, ctx, tid) {
    const opts = orderedOptions(q);
    const search = h('input.sf-input.sf-search', { type: 'text', placeholder: 'جست‌وجو یا انتخاب از فهرست…', 'aria-labelledby': tid, autocomplete: 'off' });
    const list = h('div.sf-options.sf-options-list', { role: 'listbox', 'aria-labelledby': tid });
    const items = opts.map((op) => h('button.sf-opt.sf-opt-row', { type: 'button', role: 'option', 'data-value': op.value, 'aria-selected': 'false' },
      h('span.sf-opt-label', null, op.label), h('span.sf-opt-mark', { 'aria-hidden': 'true' }, icon('check'))));
    list.append(...items);
    const empty = h('div.sf-field-note', { hidden: true }, 'گزینه‌ای پیدا نشد.');
    const norm = (s) => toLatinDigits(s).toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();
    function filter() {
      const term = norm(search.value);
      let n = 0;
      for (const b of items) { const ok = !term || norm(b.textContent).includes(term); b.hidden = !ok; if (ok) n++; }
      empty.hidden = n > 0;
    }
    function sync() { const v = ctx.get(); for (const b of items) { const on = b.dataset.value === v; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } }
    list.addEventListener('click', (e) => {
      const b = e.target.closest('.sf-opt'); if (!b) return;
      b.classList.remove('sf-pop'); void b.offsetWidth; b.classList.add('sf-pop');
      ctx.set(b.dataset.value, { advance: true }); sync();
    });
    search.addEventListener('input', filter);
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && search.value.trim()) {
        const first = items.find((b) => !b.hidden);
        if (first) { e.preventDefault(); e.stopPropagation(); first.click(); }
      } else if (e.key === 'ArrowDown') { const first = items.find((b) => !b.hidden); if (first) { e.preventDefault(); first.focus(); } }
    });
    list.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const vis = items.filter((b) => !b.hidden); const i = vis.indexOf(document.activeElement);
      const n = vis[i + (e.key === 'ArrowDown' ? 1 : -1)];
      e.preventDefault(); (n || search).focus();
    });
    sync();
    return { el: h('div.sf-field', null, search, list, empty), focus: () => search };
  }

  function yesnoField(q, ctx, tid) {
    const mk = (val, label, ic, i) => h('button.sf-opt.sf-yn', { type: 'button', 'data-value': val, 'data-key': String(i + 1), 'aria-pressed': 'false' },
      h('kbd.sf-key', { 'aria-hidden': 'true' }, faDigits(i + 1)), h('span.sf-yn-ico', null, icon(ic)), h('span.sf-opt-label', null, label));
    const yes = mk('yes', 'بله', 'check', 0); const no = mk('no', 'خیر', 'x', 1);
    const wrap = h('div.sf-options.sf-yesno', { role: 'group', 'aria-labelledby': tid }, yes, no);
    const sync = () => { for (const b of [yes, no]) b.setAttribute('aria-pressed', ctx.get() === b.dataset.value ? 'true' : 'false'); };
    const choose = (b) => { b.classList.remove('sf-pop'); void b.offsetWidth; b.classList.add('sf-pop'); ctx.set(b.dataset.value, { advance: true }); sync(); };
    wrap.addEventListener('click', (e) => { const b = e.target.closest('.sf-opt'); if (b) choose(b); });
    sync();
    return {
      el: h('div.sf-field', null, wrap), focus: () => null,
      onKey(e) {
        const k = keyOf(e);
        const b = k === '1' || k === 'y' ? yes : k === '2' || k === 'n' ? no : null;
        if (!b) return false; b.focus({ preventScroll: true }); choose(b); return true;
      },
    };
  }

  function ratingField(q, ctx, tid) {
    const max = q.max || 5;
    const stars = [];
    const wrap = h('div.sf-stars', { role: 'group', 'aria-labelledby': tid });
    for (let i = 1; i <= max; i++) {
      const b = h('button.sf-star', { type: 'button', 'data-value': String(i), 'aria-label': `${faDigits(i)} از ${faDigits(max)}`, 'aria-pressed': 'false' }, icon('star'), h('span.sf-star-n', null, faDigits(i)));
      b.addEventListener('pointerenter', () => hot(i));
      b.addEventListener('focus', () => hot(i));
      stars.push(b); wrap.append(b);
    }
    wrap.addEventListener('pointerleave', () => hot(0));
    wrap.addEventListener('focusout', () => hot(0));
    function hot(n) { stars.forEach((b, i) => b.classList.toggle('sf-hot', i < n)); }
    function sync() { const v = Number(ctx.get()) || 0; stars.forEach((b, i) => { b.classList.toggle('sf-on', i < v); b.setAttribute('aria-pressed', i + 1 === v ? 'true' : 'false'); }); }
    function choose(n) {
      const b = stars[n - 1]; b.classList.remove('sf-pop'); void b.offsetWidth; b.classList.add('sf-pop');
      ctx.set(n, { advance: true }); sync();
    }
    wrap.addEventListener('click', (e) => { const b = e.target.closest('.sf-star'); if (b) choose(Number(b.dataset.value)); });
    sync();
    const labels = (q.minLabel || q.maxLabel) ? h('div.sf-scale-labels', null, h('span', null, q.minLabel), h('span', null, q.maxLabel)) : null;
    return {
      el: h('div.sf-field', null, wrap, labels), focus: () => null,
      onKey(e) { const n = Number(keyOf(e)); if (n >= 1 && n <= max) { choose(n); return true; } return false; },
    };
  }

  function scaleField(q, ctx, tid) {
    const nps = q.type === 'nps';
    const min = nps ? 0 : q.min ?? 1; const max = nps ? 10 : q.max ?? 5;
    const n = max - min + 1;
    const grid = h('div.sf-scale', { role: 'group', 'aria-labelledby': tid, style: { '--n': n }, 'data-nps': nps ? '1' : null, class: n > 7 ? 'sf-scale-wide' : null });
    const btns = [];
    for (let v = min; v <= max; v++) {
      const b = h('button.sf-scale-btn', { type: 'button', 'data-value': String(v), 'aria-pressed': 'false', 'data-band': nps ? (v <= 6 ? 'd' : v <= 8 ? 'p' : 'r') : null }, faDigits(v));
      btns.push(b); grid.append(b);
    }
    const sync = () => { const v = ctx.get(); btns.forEach((b) => b.setAttribute('aria-pressed', String(v) === b.dataset.value ? 'true' : 'false')); };
    const choose = (v) => {
      const b = btns.find((x) => x.dataset.value === String(v)); if (!b) return;
      b.classList.remove('sf-pop'); void b.offsetWidth; b.classList.add('sf-pop');
      ctx.set(v, { advance: true }); sync();
    };
    grid.addEventListener('click', (e) => { const b = e.target.closest('.sf-scale-btn'); if (b) choose(Number(b.dataset.value)); });
    sync();
    const lo = q.minLabel || (nps ? 'اصلاً احتمال ندارد' : '');
    const hi = q.maxLabel || (nps ? 'حتماً توصیه می‌کنم' : '');
    const labels = lo || hi ? h('div.sf-scale-labels', null, h('span', null, lo), h('span', null, hi)) : null;
    let buf = ''; let bufT = 0;
    return {
      el: h('div.sf-field', null, grid, labels), focus: () => null,
      onKey(e) {
        const k = keyOf(e);
        if (!/^\d$/.test(k)) return false;
        clearTimeout(bufT);
        const cand = buf + k;
        if (buf && Number(cand) <= max) { buf = ''; choose(Number(cand)); return true; }
        buf = '';
        const d = Number(k);
        if (max >= 10 && d === 1 && min <= 1) { buf = '1'; bufT = setTimeout(() => { buf = ''; choose(1); }, 600); return true; }
        if (d >= min && d <= max) { choose(d); return true; }
        return false;
      },
    };
  }

  function rankingField(q, ctx, tid) {
    const base = orderedOptions(q).map((x) => x.value);
    const cur0 = Array.isArray(ctx.get()) ? ctx.get().filter((v) => base.includes(v)) : [];
    let order = cur0.length === base.length ? cur0.slice() : base.slice();
    const ol = h('ol.sf-rank', { 'aria-labelledby': tid });
    const note = h('div.sf-field-note', null, 'با کشیدن یا دکمه‌های بالا/پایین مرتب کنید؛ مهم‌ترین در بالا.');
    function render() {
      ol.replaceChildren(...order.map((v, i) => h('li.sf-rank-item', { 'data-value': v },
        h('span.sf-rank-grip', { 'aria-hidden': 'true', title: 'بکشید' }, icon('grip')),
        h('span.sf-rank-n', null, faDigits(i + 1)),
        h('span.sf-rank-label', null, optionLabel(q, v)),
        h('span.sf-rank-btns', null,
          h('button.sf-iconbtn', { type: 'button', 'aria-label': `بالا بردن «${optionLabel(q, v)}»`, disabled: i === 0, onclick: () => move(i, i - 1, true) }, icon('chevUp')),
          h('button.sf-iconbtn', { type: 'button', 'aria-label': `پایین بردن «${optionLabel(q, v)}»`, disabled: i === order.length - 1, onclick: () => move(i, i + 1, true) }, icon('chevDown'))))));
    }
    function move(from, to, keepFocus) {
      if (to < 0 || to >= order.length) return;
      const v = order[from];
      flip(ol, '.sf-rank-item', () => { order.splice(from, 1); order.splice(to, 0, v); render(); });
      ctx.set(order.slice());
      if (keepFocus) {
        const li = ol.children[to];
        const btn = li && li.querySelectorAll('button')[to < from ? 0 : 1];
        (btn && !btn.disabled ? btn : li && li.querySelector('button:not([disabled])'))?.focus({ preventScroll: true });
      }
    }
    // pointer drag
    let drag = null;
    ol.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('.sf-rank-grip, .sf-rank-label'); if (!g || e.button > 0) return;
      const li = g.closest('.sf-rank-item'); e.preventDefault();
      drag = { li, from: [...ol.children].indexOf(li), id: e.pointerId };
      li.classList.add('sf-dragging'); try { ol.setPointerCapture(e.pointerId); } catch {}
    });
    ol.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const kids = [...ol.children]; const idx = kids.indexOf(drag.li);
      for (let j = 0; j < kids.length; j++) {
        if (j === idx) continue;
        const r = kids[j].getBoundingClientRect(); const mid = r.top + r.height / 2;
        if ((j < idx && e.clientY < mid) || (j > idx && e.clientY > mid)) {
          flip(ol, '.sf-rank-item', () => (j < idx ? kids[j].before(drag.li) : kids[j].after(drag.li)));
          break;
        }
      }
    });
    const end = () => {
      if (!drag) return;
      drag.li.classList.remove('sf-dragging');
      order = [...ol.children].map((li) => li.dataset.value);
      drag = null; render(); ctx.set(order.slice());
    };
    ol.addEventListener('pointerup', end); ol.addEventListener('pointercancel', end);
    render();
    return {
      el: h('div.sf-field', null, ol, note), focus: () => null,
      commit() { if (!Array.isArray(ctx.get()) || ctx.get().length !== order.length) { answers[q.id] = order.slice(); saveProgress(); } },
    };
  }

  // ------------------------------------------------------------ Delphi feedback
  function delphiPanel(q) {
    if (!delphiOn) return null;
    const st = S.prevStats.questions[q.id];
    if (!st || !st.answered) return null;
    const n = faDigits(st.answered);
    if (NUMERIC_TYPES.has(q.type) && st.median != null) {
      const lo = Number.isFinite(q.min) && q.min != null ? q.min : st.min;
      const hi = Number.isFinite(q.max) && q.max != null ? q.max : st.max;
      const span = hi - lo || 1;
      const pos = (x) => Math.max(0, Math.min(100, ((x - lo) / span) * 100));
      const track = h('div.sf-delphi-track', { 'aria-hidden': 'true' },
        h('span.sf-delphi-iqr', { style: { insetInlineStart: pos(st.q1) + '%', width: Math.max(1.5, pos(st.q3) - pos(st.q1)) + '%' } }),
        h('span.sf-delphi-med', { style: { insetInlineStart: pos(st.median) + '%' } }),
        h('span.sf-delphi-end', { style: { insetInlineStart: '0%' } }, faDigits(lo)),
        h('span.sf-delphi-end', { style: { insetInlineStart: '100%' } }, faDigits(hi)));
      return h('aside.sf-delphi', { 'aria-label': 'بازخورد دور قبل' },
        h('div.sf-delphi-head', null, icon('users'), h('span', null, 'نظر جمع در دور قبل')),
        h('p.sf-delphi-text', null, `میانه ${fmtNum(st.median)}، دامنهٔ میان‌چارکی ${fmtNum(st.q1)} تا ${fmtNum(st.q3)}، ${n} نفر`),
        track);
    }
    const dist = Object.entries(st.distribution || {}).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!dist.length) return null;
    const total = q.type === 'ranking' ? dist.reduce((s, [, c]) => s + c, 0) : st.answered;
    return h('aside.sf-delphi', { 'aria-label': 'بازخورد دور قبل' },
      h('div.sf-delphi-head', null, icon('users'), h('span', null, `نظر جمع در دور قبل (${n} نفر)`)),
      h('ul.sf-delphi-dist', null, dist.map(([v, c]) => {
        const p = total ? c / total : 0;
        return h('li', null, h('span.sf-delphi-lbl', null, v === 'other' ? 'سایر' : optionLabel(q, v)),
          h('span.sf-delphi-bar', null, h('i', { style: { width: (p * 100).toFixed(1) + '%' } })),
          h('span.sf-delphi-pct', null, fmtNum(p * 100, 0) + '٪'));
      })));
  }

  // ------------------------------------------------------------ question view
  function questionView(q, { inPage = false } = {}) {
    const tid = nextId('sf-t');
    const ctx = makeCtx(q);
    const field = buildField(q, ctx, tid);
    const err = h('div.sf-error', { role: 'alert', 'aria-live': 'assertive' });
    const num = q.type === 'statement' ? null : numberOf(q);
    const numEl = h('span.sf-q-num', { 'aria-hidden': 'true' }, num ? faDigits(num) : '', icon('arrowLeft'));
    const title = h('h2.sf-q-title', { id: tid, tabindex: '-1' }, q.title || 'بدون عنوان', q.required ? h('span.sf-req', { title: 'الزامی' }, ' *') : null);
    let nextBtn = null; let nextLabel = null;
    let actions = null;
    if (!inPage) {
      nextLabel = h('span', null, 'تأیید');
      nextBtn = h('button.sf-btn.sf-btn-primary.sf-next', { type: 'button', onclick: () => next() }, nextLabel, icon('check'));
      const hint = q.type === 'textarea'
        ? h('span.sf-hint', null, h('kbd', null, 'Ctrl'), '+', h('kbd', null, 'Enter ↵'))
        : h('span.sf-hint', null, 'یا کلید ', h('kbd', null, 'Enter ↵'));
      actions = h('div.sf-actions', null, nextBtn, hint);
    }
    const inner = h('div.sf-q-inner', null,
      h('div.sf-q-head', null, q.type === 'statement' ? h('span.sf-q-num.sf-q-num-info', { 'aria-hidden': 'true' }, icon('t_statement')) : numEl, title),
      q.help ? h('p.sf-q-help', null, q.help) : null,
      field.el, delphiPanel(q), err, actions);
    const block = h(inPage ? 'div.sf-block' : 'section.sf-screen.sf-q', { 'data-qid': q.id, 'data-type': q.type, 'aria-labelledby': tid }, inner);
    return { q, block, field, err, title, numEl, nextBtn, nextLabel };
  }

  function showErr(vw, msg) {
    vw.err.textContent = msg;
    vw.block.classList.add('sf-invalid');
    const inner = vw.block.querySelector('.sf-q-inner');
    inner.classList.remove('sf-shake'); void inner.offsetWidth; inner.classList.add('sf-shake');
    const f = vw.field.focus && vw.field.focus();
    if (f) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', vw.err.id || (vw.err.id = nextId('sf-e'))); }
  }
  function clearErr(vw) {
    if (!vw.err.textContent) return;
    vw.err.textContent = '';
    vw.block.classList.remove('sf-invalid');
    const f = vw.field.focus && vw.field.focus();
    if (f) f.removeAttribute('aria-invalid');
  }

  // ------------------------------------------------------------ screens (step mode)
  function swap(next, dir = 1) {
    stage.querySelectorAll('.sf-leaving').forEach((n) => n.remove());
    const prevScreen = stage.querySelector('.sf-screen');
    if (prevScreen) {
      prevScreen.classList.add('sf-leaving', dir > 0 ? 'sf-out-fwd' : 'sf-out-back');
      prevScreen.setAttribute('aria-hidden', 'true');
      prevScreen.inert = true;
      setTimeout(() => prevScreen.remove(), reducedMotion() ? 0 : 420);
    }
    next.classList.add(dir > 0 ? 'sf-in-fwd' : 'sf-in-back');
    stage.append(next);
    stage.scrollTop = 0;
  }

  function metaChips() {
    const n = form.questions.filter((q) => q.type !== 'statement').length;
    const mins = Math.max(1, Math.round(n * 0.3));
    return h('div.sf-chips', null,
      h('span.sf-chip', null, icon('k_' + form.kind), KIND_META[form.kind]?.label || 'فرم'),
      h('span.sf-chip', null, icon('bars'), `${faDigits(n)} پرسش`),
      h('span.sf-chip', null, icon('clock'), `حدود ${faDigits(mins)} دقیقه`),
      form.kind === 'delphi' ? h('span.sf-chip.sf-chip-accent', null, icon('k_delphi'), `دور ${faDigits(S.round || 1)}`) : null,
      S.anonymous ? h('span.sf-chip', null, icon('lock'), 'بی‌نام') : null);
  }

  function showWelcome(dir = 1) {
    cur = null; view = null;
    foot.hidden = true;
    bar.classList.add('sf-progress-idle');
    const startBtn = h('button.sf-btn.sf-btn-primary.sf-btn-lg', { type: 'button', onclick: () => start() }, h('span', null, 'شروع'), icon('arrowLeft'));
    const resume = saved && saved.cur && byId(saved.cur);
    const actions = resume
      ? h('div.sf-actions', null,
        h('button.sf-btn.sf-btn-primary.sf-btn-lg', { type: 'button', onclick: () => start(saved) }, h('span', null, 'ادامه از جایی که ماندید'), icon('arrowLeft')),
        h('button.sf-btn.sf-btn-ghost', { type: 'button', onclick: () => { clearProgress(); answers = {}; start(); } }, 'شروع از نو'))
      : h('div.sf-actions', null, startBtn, h('span.sf-hint', null, 'یا کلید ', h('kbd', null, 'Enter ↵')));
    const title = h('h1.sf-welcome-title', { tabindex: '-1' }, form.title || 'فرم بدون عنوان');
    const scr = h('section.sf-screen.sf-welcome', null,
      h('div.sf-welcome-inner', null,
        h('div.sf-welcome-mark', { 'aria-hidden': 'true' }, icon('k_' + form.kind)),
        title,
        form.description ? h('p.sf-welcome-desc', null, form.description) : null,
        metaChips(),
        actions));
    swap(scr, dir);
    focusEl(title);
    updateProgress();
  }

  function showClosed() {
    foot.hidden = true;
    swap(h('section.sf-screen.sf-welcome', null, h('div.sf-welcome-inner', null,
      h('div.sf-welcome-mark', { 'aria-hidden': 'true' }, icon('lock')),
      h('h1.sf-welcome-title', null, form.title || 'فرم'),
      h('p.sf-welcome-desc', null, 'این فرم بسته شده است و دیگر پاسخ نمی‌پذیرد. از توجه شما سپاسگزاریم.'))), 1);
  }

  function start(resume) {
    if (resume && resume.answers) { answers = { ...resume.answers }; started = resume.started || Date.now(); }
    if (!started) started = Date.now();
    bar.classList.remove('sf-progress-idle');
    if (!step) return renderPage();
    const vis = visibleQuestions(form, answers);
    const target = resume && resume.cur && vis.find((q) => q.id === resume.cur) ? resume.cur : vis[0]?.id;
    if (!target) return submit();
    showQuestion(target, 1);
  }

  function showQuestion(qid, dir = 1) {
    const q = byId(qid);
    if (!q) return;
    cur = qid;
    view = questionView(q);
    swap(view.block, dir);
    foot.hidden = false;
    updateProgress();
    saveProgress();
    const vis = counted();
    const n = vis.findIndex((x) => x.id === qid);
    announce(q.type === 'statement' ? q.title : `پرسش ${faDigits(n + 1)} از ${faDigits(vis.length)}: ${q.title}`);
    const f = view.field.focus && view.field.focus();
    focusEl(f || view.title);
  }

  function next() {
    if (busy) return;
    if (cur === null) return start();
    if (cur === 'done') return;
    if (!step) return submit();
    const q = byId(cur);
    if (!q || !view) return;
    view.field.commit && view.field.commit();
    const msg = validateAnswer(q, answers[q.id]);
    if (msg) { showErr(view, msg); announce(msg); return; }
    const vis = visibleQuestions(form, answers);
    const i = vis.findIndex((x) => x.id === cur);
    const nq = vis[i + 1];
    if (nq) showQuestion(nq.id, 1); else submit();
  }

  function prev() {
    if (busy || cur === null || cur === 'done' || !step) return;
    const vis = visibleQuestions(form, answers);
    const i = vis.findIndex((x) => x.id === cur);
    if (i > 0) showQuestion(vis[i - 1].id, -1); else showWelcome(-1);
  }

  // ------------------------------------------------------------ page mode
  function renderPage() {
    cur = 'page';
    foot.hidden = true;
    pageViews.clear();
    const head = h('header.sf-page-head', null,
      h('h1.sf-welcome-title', { tabindex: '-1' }, form.title || 'فرم بدون عنوان'),
      form.description ? h('p.sf-welcome-desc', null, form.description) : null, metaChips());
    const list = h('div.sf-page-list');
    for (const q of form.questions) {
      const vw = questionView(q, { inPage: true });
      pageViews.set(q.id, vw);
      list.append(vw.block);
    }
    submitBtn = h('button.sf-btn.sf-btn-primary.sf-btn-lg.sf-btn-submit', { type: 'button', onclick: () => submit() }, h('span', null, 'ارسال پاسخ‌ها'), icon('check'));
    const scr = h('section.sf-screen.sf-page', null, head, list, h('div.sf-actions.sf-page-actions', null, submitBtn));
    swap(scr, 1);
    refreshPage(true);
    updateProgress();
  }

  function refreshPage(first = false) {
    const vis = new Set(visibleQuestions(form, answers).map((q) => q.id));
    let n = 0;
    for (const [id, vw] of pageViews) {
      const show = vis.has(id);
      if (show && vw.q.type !== 'statement') { n++; vw.numEl.firstChild.textContent = faDigits(n); }
      if (vw.block.hidden === !show) continue;
      vw.block.hidden = !show;
      if (show && !first) { vw.block.classList.remove('sf-reveal'); void vw.block.offsetWidth; vw.block.classList.add('sf-reveal'); }
    }
  }

  // ------------------------------------------------------------ submit & thanks
  async function submit() {
    if (busy || cur === 'done') return;
    const vis = visibleQuestions(form, answers);
    for (const q of vis) {
      if (step && q.id === cur && view) view.field.commit && view.field.commit();
      const msg = validateAnswer(q, answers[q.id]);
      if (!msg) continue;
      if (step) {
        if (cur !== q.id) showQuestion(q.id, -1);
        setTimeout(() => showErr(view, msg), 60);
      } else {
        const vw = pageViews.get(q.id);
        showErr(vw, msg);
        vw.block.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
        for (const q2 of vis) { const m2 = validateAnswer(q2, answers[q2.id]); if (m2) showErr(pageViews.get(q2.id), m2); }
      }
      announce(msg);
      return;
    }
    const clean = cleanAnswers(form, answers);
    const meta = { round: Number(S.round) || 1, durationSec: started ? Math.max(1, Math.round((Date.now() - started) / 1000)) : null };
    let sc = null;
    if (quiz) { sc = scoreQuiz(form, clean); meta.score = sc.score; meta.max = sc.max; }
    busy = true;
    const btn = step ? view && view.nextBtn : submitBtn;
    if (btn) { btn.disabled = true; btn.classList.add('sf-loading'); }
    root.setAttribute('aria-busy', 'true');
    let res = null;
    try {
      if (o.onSubmit) res = await o.onSubmit(clean, meta);
      else if (o.preview) res = { code: S.numbering ? `${S.numbering.prefix}${S.numbering.start}` : null, preview: true };
    } catch (e) {
      busy = false;
      root.removeAttribute('aria-busy');
      if (btn) { btn.disabled = false; btn.classList.remove('sf-loading'); }
      const msg = 'ارسال انجام نشد: ' + (e && e.message ? e.message : 'خطای ناشناخته') + ' — دوباره تلاش کنید.';
      if (step && view) showErr(view, msg);
      else { const last = [...pageViews.values()].filter((v) => !v.block.hidden).pop(); if (last) showErr(last, msg); }
      announce(msg);
      return;
    }
    busy = false;
    root.removeAttribute('aria-busy');
    if (res && res.code) meta.code = res.code;
    clearProgress();
    lastSubmitted = { answers: clean, meta };
    showThanks(res || {}, sc, clean);
  }

  function confetti() {
    if (reducedMotion()) return null;
    const colors = ['var(--sf-accent)', 'var(--accent-500)', 'var(--ok-600)', 'var(--violet-600)', 'var(--teal-600)', 'var(--danger-600)'];
    const wrap = h('div.sf-confetti', { 'aria-hidden': 'true' });
    for (let i = 0; i < 42; i++) {
      wrap.append(h('i', {
        style: {
          '--x': (Math.random() * 100).toFixed(1) + '%', '--dx': ((Math.random() - 0.5) * 160).toFixed(0) + 'px',
          '--r': ((Math.random() - 0.5) * 1080).toFixed(0) + 'deg', '--d': (Math.random() * 0.5).toFixed(2) + 's',
          '--t': (1.8 + Math.random() * 1.4).toFixed(2) + 's', '--c': colors[i % colors.length],
          '--w': (6 + Math.random() * 6).toFixed(0) + 'px',
        },
        class: i % 3 === 0 ? 'sf-c-round' : null,
      }));
    }
    setTimeout(() => wrap.remove(), 4000);
    return wrap;
  }

  function scoreCard(sc, clean) {
    const pct = sc.max ? sc.score / sc.max : 0;
    const items = form.questions.filter((q) => sc.perQuestion[q.id]);
    return h('div.sf-score', null,
      h('div.sf-score-top', null,
        h('div.sf-ring', { style: { '--p': (pct * 100).toFixed(1) } }, h('span', null, fmtNum(pct * 100, 0) + '٪')),
        h('div', null,
          h('div.sf-score-big', null, `${fmtNum(sc.score)} از ${fmtNum(sc.max)}`),
          h('div.sf-score-sub', null, pct >= 0.85 ? 'عالی! تقریباً همه را درست پاسخ دادید.' : pct >= 0.5 ? 'خوب بود؛ نگاهی به توضیح‌ها بیندازید.' : 'توضیح‌های زیر کمک می‌کند بهتر شوید.'))),
      h('ol.sf-review', null, items.map((q) => {
        const r = sc.perQuestion[q.id];
        return h('li', { 'data-ok': r.correct ? '1' : '0' },
          h('span.sf-review-ico', { 'aria-label': r.correct ? 'درست' : 'نادرست' }, icon(r.correct ? 'check' : 'x')),
          h('div', null,
            h('div.sf-review-q', null, q.title),
            h('div.sf-review-a', null, 'پاسخ شما: ', h('b', null, answerText(q, clean[q.id]) || '—')),
            !r.correct ? h('div.sf-review-a', null, 'پاسخ درست: ', h('b', null, answerText(q, q.correct))) : null,
            q.explain ? h('div.sf-review-x', null, q.explain) : null));
      })));
  }

  function showThanks(res, sc, clean) {
    cur = 'done'; view = null;
    foot.hidden = true;
    updateProgress();
    const code = res.code;
    let copyBtn = null;
    if (code) {
      copyBtn = h('button.sf-iconbtn.sf-code-copy', { type: 'button', 'aria-label': 'رونوشت کد', title: 'رونوشت', onclick: async () => {
        const ok = await copyText(String(code));
        copyBtn.classList.toggle('sf-copied', ok);
        copyBtn.replaceChildren(icon(ok ? 'check' : 'copy'));
      } }, icon('copy'));
    }
    const title = h('h2.sf-thanks-title', { tabindex: '-1' }, 'پاسخ شما ثبت شد');
    const scr = h('section.sf-screen.sf-thanks', null,
      confetti(),
      h('div.sf-thanks-inner', null,
        h('div.sf-burst', { 'aria-hidden': 'true' },
          h('span.sf-burst-ring'),
          h('span.sf-burst-dot', { html: '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7.5 7.5L38 19"/></svg>' })),
        title,
        h('p.sf-thanks-text', null, S.thankYou),
        code ? h('div.sf-code', null, h('span.sf-code-label', null, 'کد پیگیری شما'), h('strong.sf-code-value', { dir: 'ltr' }, String(code)), copyBtn) : null,
        code ? h('p.sf-field-note', null, 'این کد را نگه دارید؛ برای پیگیری لازم می‌شود.') : null,
        sc && S.showScore !== false && sc.max > 0 ? scoreCard(sc, clean) : null,
        res.preview ? h('p.sf-field-note', null, 'این پیش‌نمایش است؛ پاسخی ذخیره نشد.') : null,
        o.preview || o.allowRestart ? h('button.sf-btn.sf-btn-ghost', { type: 'button', onclick: () => restart() }, icon('refresh'), 'پاسخ دوباره') : null));
    swap(scr, 1);
    announce('پاسخ شما ثبت شد.' + (code ? ' کد پیگیری: ' + code : ''));
    focusEl(title);
  }

  function restart() {
    answers = {}; started = 0; clearProgress();
    if (step) showWelcome(1); else { renderPage(); }
  }

  // ------------------------------------------------------------ keyboard
  function onKey(e) {
    if (e.defaultPrevented || e.isComposing) return;
    const t = e.target;
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
      if (cur === 'done') return;
      if (t && t.tagName === 'TEXTAREA' && !(e.ctrlKey || e.metaKey)) return;
      if (t && t.tagName === 'BUTTON' && !t.classList.contains('sf-opt') && !t.classList.contains('sf-scale-btn') && !t.classList.contains('sf-star')) return;
      if (!step) {
        if (t && t.matches && t.matches('input')) {
          e.preventDefault();
          const blocks = [...stage.querySelectorAll('.sf-block:not([hidden])')];
          const i = blocks.indexOf(t.closest('.sf-block'));
          const nb = blocks[i + 1];
          const f = nb && nb.querySelector('input, textarea, button');
          if (f) f.focus(); else submitBtn && submitBtn.focus();
        }
        return;
      }
      e.preventDefault();
      next();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(t)) return;
    let vw = view;
    if (!step) vw = t && t.closest ? pageViews.get(t.closest('.sf-block')?.dataset.qid) : null;
    if (vw && vw.field.onKey && vw.field.onKey(e)) { e.preventDefault(); return; }
    if (step && cur !== null && cur !== 'done') {
      if (e.key === 'PageUp') { e.preventDefault(); prev(); }
      else if (e.key === 'PageDown') { e.preventDefault(); next(); }
    }
  }
  root.addEventListener('keydown', onKey);
  const docKey = (e) => { if (!root.isConnected) return; const a = document.activeElement; if (!a || a === document.body || a === document.documentElement) onKey(e); };
  if (o.globalKeys) document.addEventListener('keydown', docKey);

  // ------------------------------------------------------------ boot
  if (form.status === 'closed' && !o.preview) showClosed();
  else if (o.startAt === 'thanks') { cur = null; showThanks({ code: S.numbering ? `${S.numbering.prefix}${S.numbering.start}` : null, preview: true }, null, {}); }
  else if (o.startAt && byId(o.startAt)) {
    started = Date.now();
    bar.classList.remove('sf-progress-idle');
    if (step) {
      // preview a later question: pretend earlier conditions allow it
      showQuestion(o.startAt, 1);
    } else { renderPage(); const vw = pageViews.get(o.startAt); vw && !vw.block.hidden && setTimeout(() => vw.block.scrollIntoView({ block: 'center' }), 30); }
  } else if (!step && !saved) { start(); }
  else showWelcome(1);
  if (o.autofocus && cur === null) focusEl(root.querySelector('.sf-welcome-title') || root);

  return {
    root, form,
    destroy() { document.removeEventListener('keydown', docKey); root.remove(); },
    getAnswers: () => cleanAnswers(form, answers),
    lastSubmitted: () => lastSubmitted,
    goTo(qid) { if (byId(qid)) { if (step) showQuestion(qid, 1); } },
    restart,
  };
}

export { OPTION_TYPES };
