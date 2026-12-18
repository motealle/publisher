// Form builder: question list (drag/reorder), editor, live preview, JSON tab, undo/redo.
import {
  normalizeForm, validateForm, clone, TYPES, TYPE_META, KINDS, KIND_META, STATUSES, STATUS_META, OPS, OP_META,
  OPTION_TYPES, NUMERIC_TYPES, faDigits, slugify, optionLabel, FORMAT, formatCode,
} from './core.js';
import { h, icon, sortable, debounce, download, copyText, autosize, toast, flip } from './dom.js';
import { renderPlayer, accentStyle } from './player.js';

const ACCENTS = ['#2360b3', '#0f7c80', '#1d7a4f', '#6d4bc4', '#b42335', '#c97a12', '#0b2447', '#3c4757'];

const TYPE_GROUPS = [
  ['انتخابی', ['choice', 'multi', 'dropdown', 'yesno', 'ranking']],
  ['امتیاز و طیف', ['rating', 'scale', 'nps']],
  ['متنی و عددی', ['text', 'textarea', 'number', 'email', 'phone', 'date']],
  ['دیگر', ['statement']],
];

function opsFor(type) {
  if (type === 'multi' || type === 'ranking') return ['contains', 'in', 'nin', 'answered', 'empty'];
  if (OPTION_TYPES.has(type)) return ['eq', 'neq', 'in', 'nin', 'answered', 'empty'];
  if (type === 'yesno') return ['eq', 'neq', 'answered', 'empty'];
  if (NUMERIC_TYPES.has(type)) return ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'answered', 'empty'];
  return ['eq', 'neq', 'contains', 'answered', 'empty'];
}

function uniqueId(form, base = 'q') {
  const used = new Set(form.questions.map((q) => q.id));
  let n = form.questions.length + 1;
  while (used.has(base + n)) n++;
  return base + n;
}
function uniqueOptValue(q) {
  const used = new Set((q.options || []).map((o) => o.value));
  let n = (q.options || []).length + 1;
  while (used.has('o' + n)) n++;
  return 'o' + n;
}

export function newQuestion(form, type) {
  const q = { id: uniqueId(form), type, title: '', help: '', required: false };
  if (OPTION_TYPES.has(type)) q.options = [{ value: 'o1', label: 'گزینهٔ ۱' }, { value: 'o2', label: 'گزینهٔ ۲' }, ...(type === 'ranking' ? [{ value: 'o3', label: 'گزینهٔ ۳' }] : [])];
  if (type === 'rating') { q.min = 1; q.max = 5; }
  if (type === 'scale') { q.min = 1; q.max = 5; q.minLabel = 'کم'; q.maxLabel = 'زیاد'; }
  if (type === 'nps') { q.min = 0; q.max = 10; q.minLabel = ''; q.maxLabel = ''; }
  if (type === 'statement') q.title = 'متن توضیحی';
  return q;
}

/** Plain-language description of a `when` block. */
export function describeWhen(form, w) {
  const key = Array.isArray(w?.any) ? 'any' : 'all';
  const list = (w && w[key]) || [];
  const parts = list.map((c) => {
    const ref = form.questions.find((x) => x.id === c.q);
    const name = ref ? `«${ref.title || ref.id}»` : `«${c.q}»`;
    const op = OP_META[c.op]?.label || c.op;
    if (OP_META[c.op]?.noValue) return `${name} ${op}`;
    const vals = (Array.isArray(c.value) ? c.value : [c.value]).map((v) => (ref ? optionLabel(ref, v) : String(v)));
    return `${name} ${op} «${vals.join('، ')}»`;
  });
  return parts.join(key === 'any' ? ' یا ' : ' و ');
}

/**
 * renderBuilder(el, form, {onChange(form), onSave?(form), saveLabel?, saveIcon?, toolbarExtra?: Node[]})
 * Returns {root, getForm(), setForm(form), select(id), destroy()}.
 */
export function renderBuilder(el, formIn, opts = {}) {
  let form = normalizeForm(formIn);
  let sel = form.questions[0]?.id || 'settings';
  let tab = 'design';
  let device = 'phone';
  let pane = 'list';
  let preview = null; let bigPreview = null;
  let hist = [JSON.stringify(form)]; let hi = 0; let lastKey = null; let lastT = 0;
  let check = validateForm(form);

  const root = h('div.sf.sf-builder', { dir: 'rtl', lang: 'fa', 'data-pane': pane });
  el.replaceChildren(root);

  // ------------------------------------------------------------ top bar
  const titleIn = h('input.sf-b-title', { type: 'text', 'aria-label': 'عنوان فرم', placeholder: 'عنوان فرم…', value: form.title });
  titleIn.addEventListener('input', () => change((f) => { f.title = titleIn.value; }, { key: 'form-title' }));
  const statusChip = h('button.sf-b-check', { type: 'button', 'aria-haspopup': 'true' });
  const issues = h('div.sf-b-issues', { hidden: true, role: 'dialog', 'aria-label': 'ایرادهای فرم' });
  statusChip.addEventListener('click', () => { issues.hidden = !issues.hidden; });
  const undoBtn = h('button.sf-iconbtn', { type: 'button', title: 'واگرد (Ctrl+Z)', 'aria-label': 'واگرد', onclick: () => undo() }, icon('undo'));
  const redoBtn = h('button.sf-iconbtn', { type: 'button', title: 'ازنو (Ctrl+Y)', 'aria-label': 'ازنو', onclick: () => redo() }, icon('redo'));
  const tabsEl = h('div.sf-seg', { role: 'tablist', 'aria-label': 'بخش‌های فرم‌ساز' });
  const saveBtn = opts.onSave ? h('button.sf-btn.sf-btn-primary', { type: 'button', onclick: () => save() }, icon(opts.saveIcon || 'save'), h('span', null, opts.saveLabel || 'ذخیره')) : null;
  const top = h('header.sf-b-top', null,
    h('div.sf-b-top-main', null, titleIn, h('div.sf-b-checkwrap', null, statusChip, issues)),
    h('div.sf-b-top-tools', null, tabsEl, h('div.sf-b-undo', null, undoBtn, redoBtn), ...(opts.toolbarExtra || []), saveBtn));
  const main = h('div.sf-b-main');
  root.append(top, main);

  function renderTabs() {
    const t = (name, label, ic) => h('button.sf-seg-btn', { type: 'button', role: 'tab', 'aria-selected': tab === name ? 'true' : 'false', onclick: () => { tab = name; renderTabs(); renderMain(); } }, icon(ic), h('span', null, label));
    tabsEl.replaceChildren(t('design', 'طراحی', 'pen'), t('preview', 'پیش‌نمایش', 'eye'), t('json', 'JSON', 'code'));
  }

  // ------------------------------------------------------------ state changes
  function emit() { opts.onChange && opts.onChange(clone(form)); }
  function record(key) {
    const snap = JSON.stringify(form);
    if (snap === hist[hi]) return;
    const now = Date.now();
    if (key && key === lastKey && now - lastT < 1500 && hi === hist.length - 1) hist[hi] = snap;
    else { hist = hist.slice(0, hi + 1); hist.push(snap); if (hist.length > 120) hist.shift(); hi = hist.length - 1; }
    lastKey = key; lastT = now;
    updateUndo();
  }
  function updateUndo() { undoBtn.disabled = hi <= 0; redoBtn.disabled = hi >= hist.length - 1; }
  function restore(snap) {
    form = JSON.parse(snap);
    if (sel !== 'settings' && !form.questions.some((q) => q.id === sel)) sel = form.questions[0]?.id || 'settings';
    titleIn.value = form.title;
    lastKey = null;
    updateUndo(); emit(); refreshCheck(); renderMain();
  }
  function undo() { if (hi > 0) { hi--; restore(hist[hi]); } }
  function redo() { if (hi < hist.length - 1) { hi++; restore(hist[hi]); } }

  /** Apply a mutation. structural → re-render the editor too. */
  function change(mut, { key = null, structural = false } = {}) {
    mut(form);
    record(key);
    emit();
    refreshCheck();
    if (tab === 'design') {
      renderList();
      if (structural) renderEditor();
      schedulePreview();
    }
  }

  function refreshCheck() {
    check = validateForm(form);
    const n = check.errors.length;
    statusChip.className = 'sf-b-check ' + (n ? 'sf-bad' : check.warnings.length ? 'sf-warn' : 'sf-good');
    statusChip.replaceChildren(icon(n ? 'alert' : 'check'), h('span', null, n ? `${faDigits(n)} ایراد` : check.warnings.length ? 'نکته' : 'آماده'));
    statusChip.title = n ? 'برای دیدن ایرادها بزنید' : 'فرم معتبر است';
    issues.replaceChildren(
      h('div.sf-b-issues-head', null, h('b', null, n ? 'ایرادهایی که باید برطرف شود' : 'فرم معتبر است'), h('button.sf-iconbtn', { type: 'button', 'aria-label': 'بستن', onclick: () => { issues.hidden = true; } }, icon('x'))),
      h('ul', null,
        check.errors.map((e) => {
          const qid = Object.keys(check.byQuestion || {}).find((k) => check.byQuestion[k].includes(e));
          return h('li.sf-b-issue', { 'data-kind': 'error' }, qid ? h('button.sf-linkbtn', { type: 'button', onclick: () => { issues.hidden = true; tab = 'design'; renderTabs(); select(qid); } }, e) : e);
        }),
        check.warnings.map((w) => h('li.sf-b-issue', { 'data-kind': 'warn' }, w))));
  }

  // ------------------------------------------------------------ main
  function renderMain() {
    destroyPreviews();
    if (tab === 'design') renderDesign();
    else if (tab === 'preview') renderPreviewTab();
    else renderJson();
  }
  function destroyPreviews() {
    if (preview) { preview.destroy(); preview = null; }
    if (bigPreview) { bigPreview.destroy(); bigPreview = null; }
  }

  // ------------------------------------------------------------ design tab
  let listEl; let editorEl; let previewEl; let qsEl;
  function renderDesign() {
    qsEl = h('ol.sf-b-qs', { 'aria-label': 'پرسش‌ها' });
    sortable(qsEl, '.sf-b-q', '.sf-b-grip', (from, to) => change((f) => { const [q] = f.questions.splice(from, 1); f.questions.splice(to, 0, q); }));
    const addWrap = h('div.sf-b-addwrap');
    listEl = h('aside.sf-b-list', { 'aria-label': 'فهرست پرسش‌ها' }, h('div.sf-b-list-inner', null,
      h('button.sf-b-item.sf-b-settings', { type: 'button', onclick: () => select('settings') }),
      h('div.sf-b-list-label', null, 'پرسش‌ها'),
      qsEl, addWrap));
    editorEl = h('section.sf-b-editor', { 'aria-label': 'ویرایشگر' });
    previewEl = h('section.sf-b-preview', { 'aria-label': 'پیش‌نمایش زنده' });
    main.replaceChildren(h('div.sf-b-design', null, listEl, editorEl, previewEl));
    renderAddMenu(addWrap);
    renderList();
    renderEditor();
    renderSidePreview();
  }

  function renderList() {
    if (!listEl) return;
    const sBtn = listEl.querySelector('.sf-b-settings');
    sBtn.setAttribute('aria-current', sel === 'settings' ? 'true' : 'false');
    sBtn.replaceChildren(h('span.sf-b-item-ico', null, icon('sliders')),
      h('span.sf-b-item-text', null, h('b', null, 'تنظیمات و صفحهٔ شروع'), h('small', null, `${KIND_META[form.kind]?.label || form.kind} · ${STATUS_META[form.status]?.label || form.status}`)));
    let n = 0;
    qsEl.replaceChildren(...form.questions.map((q, i) => {
      const isStmt = q.type === 'statement';
      if (!isStmt) n++;
      const bad = check.byQuestion && check.byQuestion[q.id];
      const li = h('li.sf-b-q', { 'data-qid': q.id, 'aria-current': sel === q.id ? 'true' : 'false', class: bad ? 'sf-has-error' : null },
        h('span.sf-b-grip', { title: 'برای جابه‌جایی بکشید', 'aria-hidden': 'true' }, icon('grip')),
        h('button.sf-b-qbtn', { type: 'button', onclick: () => select(q.id), 'aria-label': `پرسش ${faDigits(n)}: ${q.title || 'بدون عنوان'}` },
          h('span.sf-b-qnum', null, isStmt ? '—' : faDigits(n)),
          h('span.sf-b-qico', { 'data-type': q.type }, icon('t_' + q.type)),
          h('span.sf-b-qtitle', null, q.title || h('i', null, 'بدون عنوان')),
          h('span.sf-b-qbadges', null,
            q.when ? h('span.sf-b-badge', { title: 'شرطی' }, icon('branch')) : null,
            q.correct !== undefined ? h('span.sf-b-badge.sf-ok', { title: 'پاسخ درست دارد' }, icon('check')) : null,
            q.required ? h('span.sf-b-badge.sf-req', { title: 'الزامی' }, '*') : null,
            bad ? h('span.sf-b-badge.sf-bad', { title: bad.join('\n') }, icon('alert')) : null)),
        h('span.sf-b-qtools', null,
          h('button.sf-iconbtn', { type: 'button', title: 'بالا', 'aria-label': 'انتقال به بالا', disabled: i === 0, onclick: () => move(i, i - 1) }, icon('chevUp')),
          h('button.sf-iconbtn', { type: 'button', title: 'پایین', 'aria-label': 'انتقال به پایین', disabled: i === form.questions.length - 1, onclick: () => move(i, i + 1) }, icon('chevDown')),
          h('button.sf-iconbtn', { type: 'button', title: 'رونوشت', 'aria-label': 'رونوشت پرسش', onclick: () => duplicate(q.id) }, icon('copy')),
          h('button.sf-iconbtn.sf-danger', { type: 'button', title: 'حذف', 'aria-label': 'حذف پرسش', onclick: () => remove(q.id) }, icon('trash'))));
      return li;
    }));
    if (!form.questions.length) qsEl.append(h('li.sf-b-emptyq', null, 'هنوز پرسشی ندارید؛ از دکمهٔ زیر شروع کنید.'));
  }

  function move(from, to) {
    if (to < 0 || to >= form.questions.length) return;
    flip(qsEl, '.sf-b-q', () => change((f) => { const [q] = f.questions.splice(from, 1); f.questions.splice(to, 0, q); }));
    const btn = qsEl.children[to]?.querySelectorAll('.sf-b-qtools button')[to < from ? 0 : 1];
    if (btn && !btn.disabled) btn.focus();
  }
  function duplicate(id) {
    const i = form.questions.findIndex((q) => q.id === id);
    const copy = clone(form.questions[i]);
    copy.id = uniqueId(form);
    copy.title = (copy.title || '') + ' (رونوشت)';
    change((f) => f.questions.splice(i + 1, 0, copy));
    select(copy.id);
  }
  function remove(id) {
    const i = form.questions.findIndex((q) => q.id === id);
    const q = form.questions[i];
    let stripped = 0;
    change((f) => {
      f.questions.splice(i, 1);
      for (const x of f.questions) {
        if (!x.when) continue;
        const k = x.when.any ? 'any' : 'all';
        const before = x.when[k].length;
        x.when[k] = x.when[k].filter((c) => c.q !== id);
        stripped += before - x.when[k].length;
        if (!x.when[k].length) delete x.when;
      }
    });
    if (sel === id) sel = form.questions[Math.min(i, form.questions.length - 1)]?.id || 'settings';
    renderList(); renderEditor(); schedulePreview();
    undoToast(`پرسش «${q.title || q.id}» حذف شد${stripped ? ` و ${faDigits(stripped)} شرطِ وابسته هم برداشته شد` : ''}.`);
  }
  function undoToast(msg) {
    let tray = root.querySelector(':scope > .sf-toasts');
    if (!tray) { tray = h('div.sf-toasts', { role: 'status', 'aria-live': 'polite' }); root.append(tray); }
    const t = h('div.sf-toast', null, icon('info'), h('span', null, msg), h('button.sf-linkbtn', { type: 'button', onclick: () => { undo(); t.remove(); } }, 'بازگردانی'));
    tray.append(t);
    setTimeout(() => { t.classList.add('sf-out'); setTimeout(() => t.remove(), 300); }, 5000);
  }

  function renderAddMenu(wrap) {
    const menu = h('div.sf-b-addmenu', { hidden: true, role: 'menu' },
      TYPE_GROUPS.map(([g, types]) => h('div.sf-b-addgroup', null, h('div.sf-b-addlabel', null, g),
        h('div.sf-b-addgrid', null, types.map((t) => h('button.sf-b-addtype', { type: 'button', role: 'menuitem', 'data-type': t, onclick: () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); addQuestion(t); } },
          h('span.sf-b-qico', { 'data-type': t }, icon('t_' + t)), h('span', null, h('b', null, TYPE_META[t].label), h('small', null, TYPE_META[t].hint))))))));
    const btn = h('button.sf-btn.sf-btn-add', { type: 'button', 'aria-expanded': 'false', onclick: () => { menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) menu.querySelector('button').focus(); } }, icon('plus'), h('span', null, 'افزودن پرسش'));
    menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { menu.hidden = true; btn.focus(); } });
    wrap.replaceChildren(btn, menu);
  }

  function addQuestion(type) {
    const q = newQuestion(form, type);
    const i = sel === 'settings' ? form.questions.length : form.questions.findIndex((x) => x.id === sel) + 1;
    change((f) => f.questions.splice(i || f.questions.length, 0, q));
    select(q.id, { focusTitle: true });
    const li = qsEl?.querySelector(`[data-qid="${CSS.escape(q.id)}"]`);
    if (li) { li.classList.add('sf-b-new'); li.scrollIntoView({ block: 'nearest' }); }
  }

  function select(id, { focusTitle = false } = {}) {
    sel = id;
    pane = 'editor';
    root.dataset.pane = pane;
    if (tab !== 'design') { tab = 'design'; renderTabs(); renderMain(); } else { renderList(); renderEditor(); schedulePreview(true); }
    if (focusTitle) editorEl.querySelector('.sf-b-qtitle-in')?.focus();
  }

  // ------------------------------------------------------------ editor
  const fld = (label, control, hint) => h('label.sf-f', null, h('span.sf-f-label', null, label), control, hint ? h('span.sf-f-hint', null, hint) : null);
  const sw = (label, checked, onchange, hint) => {
    const input = h('input', { type: 'checkbox', role: 'switch', checked: !!checked });
    input.addEventListener('change', () => onchange(input.checked));
    return h('label.sf-switch', null, input, h('span.sf-switch-track', { 'aria-hidden': 'true' }, h('i')), h('span.sf-switch-text', null, label, hint ? h('small', null, hint) : null));
  };
  const card = (title, ic, ...kids) => h('section.sf-b-card', null, h('h3.sf-b-card-title', null, icon(ic), title), ...kids);
  const textIn = (value, oninput, attrs = {}) => {
    const i = h('input.sf-b-in', { type: 'text', value: value ?? '', ...attrs });
    i.addEventListener('input', () => oninput(i.value));
    return i;
  };
  const areaIn = (value, oninput, attrs = {}) => {
    const t = h('textarea.sf-b-in', { rows: '2', ...attrs });
    t.value = value ?? '';
    autosize(t);
    t.addEventListener('input', () => oninput(t.value));
    return t;
  };
  const numIn = (value, oninput, attrs = {}) => {
    const i = h('input.sf-b-in.sf-b-num', { type: 'number', value: value ?? '', dir: 'ltr', ...attrs });
    i.addEventListener('input', () => oninput(i.value === '' ? null : Number(i.value)));
    return i;
  };
  const selectIn = (value, options, onchange, attrs = {}) => {
    const s = h('select.sf-b-in', attrs, options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value) }, l)));
    s.addEventListener('change', () => onchange(s.value));
    return s;
  };

  function renderEditor() {
    if (!editorEl) return;
    const back = h('button.sf-btn.sf-btn-ghost.sf-b-back', { type: 'button', onclick: () => { pane = 'list'; root.dataset.pane = pane; } }, icon('arrowRight'), 'فهرست پرسش‌ها');
    if (sel === 'settings') { editorEl.replaceChildren(back, settingsEditor()); return; }
    const q = form.questions.find((x) => x.id === sel);
    if (!q) { sel = 'settings'; editorEl.replaceChildren(back, settingsEditor()); return; }
    editorEl.replaceChildren(back, questionEditor(q));
  }

  function upd(q, mut, opt) { change((f) => { const x = f.questions.find((y) => y.id === q.id); if (x) mut(x); }, opt); }

  function questionEditor(q) {
    const idx = form.questions.indexOf(q);
    const num = form.questions.slice(0, idx + 1).filter((x) => x.type !== 'statement').length;
    const isQuiz = form.kind === 'quiz' || q.correct !== undefined;
    const bad = check.byQuestion?.[q.id];

    const typeBtn = h('button.sf-b-typebtn', { type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, h('span.sf-b-qico', { 'data-type': q.type }, icon('t_' + q.type)), h('span', null, TYPE_META[q.type]?.label || q.type), icon('chevDown'));
    const typeMenu = h('div.sf-b-typemenu', { hidden: true, role: 'menu' }, TYPES.map((t) => h('button.sf-b-typeitem', { type: 'button', role: 'menuitemradio', 'aria-checked': t === q.type ? 'true' : 'false', onclick: () => changeType(q, t) }, h('span.sf-b-qico', { 'data-type': t }, icon('t_' + t)), TYPE_META[t].label)));
    typeBtn.addEventListener('click', () => { typeMenu.hidden = !typeMenu.hidden; typeBtn.setAttribute('aria-expanded', String(!typeMenu.hidden)); });
    typeMenu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { typeMenu.hidden = true; typeBtn.focus(); } });

    const head = h('div.sf-b-ed-head', null,
      h('span.sf-b-ed-num', null, q.type === 'statement' ? 'متن' : `پرسش ${faDigits(num)}`),
      h('div.sf-b-typewrap', null, typeBtn, typeMenu),
      h('div.sf-b-ed-tools', null,
        h('button.sf-iconbtn', { type: 'button', title: 'رونوشت', 'aria-label': 'رونوشت', onclick: () => duplicate(q.id) }, icon('copy')),
        h('button.sf-iconbtn.sf-danger', { type: 'button', title: 'حذف', 'aria-label': 'حذف', onclick: () => remove(q.id) }, icon('trash'))));

    const parts = [head];
    if (bad) parts.push(h('div.sf-b-alert', { role: 'alert' }, icon('alert'), h('div', null, bad.map((m) => h('div', null, m.replace(/^پرسش [۰-۹]+( \(«[^»]*»\))?[:،]\s*/, ''))))));
    parts.push(h('div.sf-b-card.sf-b-card-main', null,
      fld(q.type === 'statement' ? 'متن' : 'متن پرسش', areaIn(q.title, (v) => upd(q, (x) => { x.title = v; }, { key: q.id + ':title' }), { class: 'sf-b-in sf-b-qtitle-in', placeholder: 'متن پرسش را بنویسید…', rows: '2' })),
      fld('توضیح کمکی (اختیاری)', areaIn(q.help, (v) => upd(q, (x) => { x.help = v; }, { key: q.id + ':help' }), { placeholder: 'راهنمایی کوتاه زیر پرسش' })),
      q.type !== 'statement' ? sw('پاسخ الزامی است', q.required, (v) => upd(q, (x) => { x.required = v; })) : null));

    // type-specific
    if (['text', 'textarea', 'email', 'phone', 'number', 'date'].includes(q.type)) {
      const kids = [fld('متن راهنما درون کادر', textIn(q.placeholder, (v) => upd(q, (x) => { x.placeholder = v; }, { key: q.id + ':ph' }), { placeholder: 'مثلاً: نام و نام خانوادگی' }))];
      if (q.type === 'number') kids.push(h('div.sf-b-row', null,
        fld('کمینه', numIn(q.min, (v) => upd(q, (x) => { x.min = v; }, { key: q.id + ':min' }))),
        fld('بیشینه', numIn(q.max, (v) => upd(q, (x) => { x.max = v; }, { key: q.id + ':max' })))));
      if (q.type === 'phone') kids.push(h('p.sf-f-hint', null, 'شمارهٔ همراه ایرانی بررسی می‌شود (۰۹xxxxxxxxx)؛ +۹۸ هم پذیرفته و تبدیل می‌شود.'));
      if (q.type === 'date') kids.push(h('p.sf-f-hint', null, 'تاریخ شمسی به شکل ۱۴۰۴/۰۱/۲۵ گرفته می‌شود.'));
      parts.push(card('پاسخ', 't_' + q.type, ...kids));
    }
    if (OPTION_TYPES.has(q.type)) parts.push(optionsEditor(q, isQuiz));
    if (q.type === 'rating') parts.push(card('ستاره‌ها', 'star', fld('تعداد ستاره', selectIn(q.max || 5, [3, 4, 5, 6, 7, 10].map((n) => [n, faDigits(n)]), (v) => upd(q, (x) => { x.max = Number(v); }, { structural: true })))));
    if (q.type === 'scale' || q.type === 'nps') {
      const kids = [];
      if (q.type === 'scale') kids.push(h('div.sf-b-row', null,
        fld('از', selectIn(q.min ?? 1, [[0, '۰'], [1, '۱']], (v) => upd(q, (x) => { x.min = Number(v); }, { structural: true }))),
        fld('تا', selectIn(q.max ?? 5, [3, 4, 5, 6, 7, 9, 10].map((n) => [n, faDigits(n)]), (v) => upd(q, (x) => { x.max = Number(v); }, { structural: true })))));
      kids.push(h('div.sf-b-row', null,
        fld('برچسب سر کم', textIn(q.minLabel, (v) => upd(q, (x) => { x.minLabel = v; }, { key: q.id + ':minl' }), { placeholder: q.type === 'nps' ? 'اصلاً احتمال ندارد' : 'کم' })),
        fld('برچسب سر زیاد', textIn(q.maxLabel, (v) => upd(q, (x) => { x.maxLabel = v; }, { key: q.id + ':maxl' }), { placeholder: q.type === 'nps' ? 'حتماً توصیه می‌کنم' : 'زیاد' }))));
      parts.push(card(q.type === 'nps' ? 'شاخص توصیه (۰ تا ۱۰)' : 'طیف', 't_' + q.type, ...kids));
    }

    // quiz
    if (q.type !== 'statement') {
      if (isQuiz) parts.push(quizEditor(q));
      else parts.push(h('button.sf-linkbtn.sf-b-addquiz', { type: 'button', onclick: () => upd(q, (x) => { x.correct = defaultCorrect(x); x.points = 1; }, { structural: true }) }, icon('k_quiz'), 'تعیین پاسخ درست و امتیاز'));
    }

    parts.push(conditionEditor(q, idx));

    // advanced
    const idIn = textIn(q.id, () => {}, { dir: 'ltr', class: 'sf-b-in sf-b-mono', spellcheck: 'false' });
    idIn.addEventListener('change', () => {
      const v = idIn.value.trim();
      if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(v) || form.questions.some((x) => x !== q && x.id === v)) { idIn.value = q.id; toast(root, 'شناسه باید لاتین و یکتا باشد.', 'error'); return; }
      const old = q.id;
      change((f) => {
        const x = f.questions.find((y) => y.id === old); x.id = v;
        for (const y of f.questions) { const k = y.when?.any ? 'any' : 'all'; (y.when?.[k] || []).forEach((c) => { if (c.q === old) c.q = v; }); }
      }, { structural: true });
      sel = v; renderList(); renderEditor();
    });
    parts.push(h('details.sf-b-adv', null, h('summary', null, icon('code'), 'پیشرفته'),
      fld('شناسهٔ پرسش (برای شرط‌ها و خروجی)', idIn, 'با تغییر شناسه، شرط‌های وابسته هم به‌روز می‌شوند.')));
    return h('div.sf-b-ed', null, parts);
  }

  function defaultCorrect(q) {
    if (q.type === 'multi' || q.type === 'ranking') return (q.options || []).slice(0, q.type === 'ranking' ? q.options.length : 1).map((o) => o.value);
    if (OPTION_TYPES.has(q.type)) return q.options?.[0]?.value ?? '';
    if (q.type === 'yesno') return 'yes';
    if (NUMERIC_TYPES.has(q.type)) return q.max ?? 1;
    return '';
  }

  function changeType(q, t) {
    upd(q, (x) => {
      const wasOpt = OPTION_TYPES.has(x.type);
      x.type = t;
      if (OPTION_TYPES.has(t)) {
        if (!wasOpt || !x.options?.length) x.options = newQuestion(form, t).options;
        if (t === 'ranking') x.other = false;
        if (t !== 'multi') delete x.maxSelect;
      } else { delete x.options; delete x.other; delete x.maxSelect; }
      if (!NUMERIC_TYPES.has(t)) { delete x.min; delete x.max; delete x.minLabel; delete x.maxLabel; }
      const d = newQuestion(form, t);
      if (NUMERIC_TYPES.has(t) && t !== 'number') { x.min = d.min; x.max = d.max; x.minLabel = x.minLabel ?? d.minLabel ?? ''; x.maxLabel = x.maxLabel ?? d.maxLabel ?? ''; }
      if (t === 'statement') { x.required = false; delete x.correct; delete x.points; }
      if (x.correct !== undefined) x.correct = defaultCorrect(x);
    }, { structural: true });
  }

  function optionsEditor(q, isQuiz) {
    const multiCorrect = q.type === 'multi';
    const ranking = q.type === 'ranking';
    const correct = new Set(q.correct === undefined ? [] : (Array.isArray(q.correct) ? q.correct : [q.correct]).map(String));
    const list = h('ol.sf-b-opts');
    q.options.forEach((op, i) => {
      const label = textIn(op.label, (v) => upd(q, (x) => { x.options[i].label = v; }, { key: q.id + ':opt' + i }), { placeholder: `گزینهٔ ${faDigits(i + 1)}`, 'aria-label': `متن گزینهٔ ${faDigits(i + 1)}` });
      label.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); addOpt(i + 1); }
        else if (e.key === 'Backspace' && !label.value && q.options.length > 2) { e.preventDefault(); delOpt(i, true); }
      });
      const isC = correct.has(op.value);
      const mark = isQuiz && !ranking ? h('button.sf-b-correct', { type: 'button', 'aria-pressed': isC ? 'true' : 'false', title: isC ? 'پاسخ درست' : 'علامت‌گذاری به‌عنوان پاسخ درست', 'aria-label': 'پاسخ درست', onclick: () => toggleCorrect(op.value) }, icon('check')) : null;
      list.append(h('li.sf-b-opt', { 'data-i': i },
        h('span.sf-b-grip', { 'aria-hidden': 'true', title: 'بکشید' }, icon('grip')),
        h('span.sf-b-optkey', null, faDigits(i + 1)),
        label,
        h('input.sf-b-in.sf-b-optval.sf-b-mono', { type: 'text', value: op.value, dir: 'ltr', title: 'مقدار ذخیره‌شده', 'aria-label': 'مقدار ذخیره‌شده', spellcheck: 'false', onchange: (e) => setVal(i, e.target.value) }),
        mark,
        h('span.sf-b-optbtns', null,
          h('button.sf-iconbtn', { type: 'button', 'aria-label': 'بالا', disabled: i === 0, onclick: () => moveOpt(i, i - 1) }, icon('chevUp')),
          h('button.sf-iconbtn', { type: 'button', 'aria-label': 'پایین', disabled: i === q.options.length - 1, onclick: () => moveOpt(i, i + 1) }, icon('chevDown')),
          h('button.sf-iconbtn.sf-danger', { type: 'button', 'aria-label': 'حذف گزینه', disabled: q.options.length <= 1, onclick: () => delOpt(i) }, icon('x')))));
    });
    sortable(list, '.sf-b-opt', '.sf-b-grip', (from, to) => moveOpt(from, to, true));

    function setVal(i, v) {
      v = v.trim();
      if (!v || q.options.some((o, j) => j !== i && o.value === v) || v === 'other') { toast(root, 'مقدار گزینه باید یکتا و غیرخالی باشد.', 'error'); renderEditor(); return; }
      const old = q.options[i].value;
      upd(q, (x) => {
        x.options[i].value = v;
        if (x.correct !== undefined) x.correct = Array.isArray(x.correct) ? x.correct.map((c) => (c === old ? v : c)) : x.correct === old ? v : x.correct;
        for (const y of form.questions) { const k = y.when?.any ? 'any' : 'all'; (y.when?.[k] || []).forEach((c) => { if (c.q === x.id) c.value = Array.isArray(c.value) ? c.value.map((z) => (z === old ? v : z)) : c.value === old ? v : c.value; }); }
      }, { structural: true });
    }
    function addOpt(at = q.options.length) {
      const v = uniqueOptValue(q);
      upd(q, (x) => x.options.splice(at, 0, { value: v, label: '' }), { structural: true });
      editorEl.querySelectorAll('.sf-b-opt input:not(.sf-b-optval)')[at]?.focus();
    }
    function delOpt(i, focusPrev) {
      const v = q.options[i].value;
      upd(q, (x) => {
        x.options.splice(i, 1);
        if (Array.isArray(x.correct)) x.correct = x.correct.filter((c) => c !== v);
        else if (x.correct === v) x.correct = x.options[0]?.value;
      }, { structural: true });
      if (focusPrev) editorEl.querySelectorAll('.sf-b-opt input:not(.sf-b-optval)')[Math.max(0, i - 1)]?.focus();
    }
    function moveOpt(from, to, dropped) {
      if (to < 0 || to >= q.options.length) return;
      upd(q, (x) => { const [o] = x.options.splice(from, 1); x.options.splice(to, 0, o); }, { structural: true });
      if (!dropped) editorEl.querySelectorAll('.sf-b-opt')[to]?.querySelectorAll('.sf-b-optbtns button')[to < from ? 0 : 1]?.focus();
    }
    function toggleCorrect(v) {
      upd(q, (x) => {
        if (multiCorrect) { const s = new Set(Array.isArray(x.correct) ? x.correct : []); s.has(v) ? s.delete(v) : s.add(v); x.correct = [...s]; }
        else x.correct = v;
        if (x.points == null) x.points = 1;
      }, { structural: true });
    }
    const bulk = h('div.sf-b-bulk', { hidden: true },
      h('textarea.sf-b-in', { rows: '5', placeholder: 'هر گزینه در یک خط…' }),
      h('div.sf-b-row', null,
        h('button.sf-btn.sf-btn-primary.sf-btn-sm', { type: 'button', onclick: () => {
          const lines = bulk.querySelector('textarea').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
          if (!lines.length) return;
          upd(q, (x) => {
            const blank = x.options.every((o) => /^گزینهٔ [۰-۹]+$/.test(o.label) || !o.label);
            if (blank) x.options = [];
            for (const l of lines) { const v = uniqueOptValue(x); x.options.push({ value: v, label: l }); }
          }, { structural: true });
        } }, 'افزودن گزینه‌ها'),
        h('button.sf-btn.sf-btn-ghost.sf-btn-sm', { type: 'button', onclick: () => { bulk.hidden = true; } }, 'انصراف')));
    const kids = [
      list,
      h('div.sf-b-row.sf-b-optactions', null,
        h('button.sf-btn.sf-btn-soft.sf-btn-sm', { type: 'button', onclick: () => addOpt() }, icon('plus'), 'افزودن گزینه'),
        h('button.sf-btn.sf-btn-ghost.sf-btn-sm', { type: 'button', onclick: () => { bulk.hidden = false; bulk.querySelector('textarea').focus(); } }, icon('clipboard'), 'چند گزینه با هم')),
      bulk,
      h('p.sf-f-hint', null, 'در کادر گزینه Enter بزنید تا گزینهٔ بعدی ساخته شود.' + (isQuiz && !ranking ? ' با دکمهٔ ✓ پاسخ درست را مشخص کنید.' : '')),
    ];
    if (!ranking) kids.push(sw('گزینهٔ «سایر» با متن دلخواه', q.other, (v) => upd(q, (x) => { x.other = v; })));
    if (q.type === 'multi') kids.push(fld('حداکثر تعداد انتخاب (خالی = بدون محدودیت)', numIn(q.maxSelect, (v) => upd(q, (x) => { x.maxSelect = v && v > 0 ? v : null; }, { key: q.id + ':maxsel' }), { min: '1' })));
    return card(ranking ? 'گزینه‌ها (به ترتیب پیش‌فرض)' : 'گزینه‌ها', 'bars', ...kids);
  }

  function quizEditor(q) {
    const kids = [];
    if (q.type === 'yesno') kids.push(fld('پاسخ درست', selectIn(q.correct ?? '', [['', '— ندارد —'], ['yes', 'بله'], ['no', 'خیر']], (v) => upd(q, (x) => { if (v) x.correct = v; else delete x.correct; }, { structural: true }))));
    else if (NUMERIC_TYPES.has(q.type)) kids.push(fld('پاسخ درست (عدد)', numIn(q.correct, (v) => upd(q, (x) => { if (v == null) delete x.correct; else x.correct = v; }, { key: q.id + ':correct' }))));
    else if (q.type === 'ranking') kids.push(h('p.sf-f-hint', null, 'ترتیب درست همان ترتیب فعلی گزینه‌ها در نظر گرفته می‌شود.'), h('button.sf-btn.sf-btn-soft.sf-btn-sm', { type: 'button', onclick: () => upd(q, (x) => { x.correct = x.options.map((o) => o.value); }, { structural: true }) }, 'ترتیب فعلی را درست بدان'));
    else if (OPTION_TYPES.has(q.type)) {
      const c = q.correct === undefined ? [] : Array.isArray(q.correct) ? q.correct : [q.correct];
      kids.push(h('p.sf-f-hint', null, c.length ? `پاسخ درست: ${c.map((v) => optionLabel(q, v)).join('، ')}` : 'در فهرست گزینه‌ها روی ✓ بزنید.'));
    } else {
      kids.push(fld('پاسخ‌های قابل قبول', textIn(Array.isArray(q.correct) ? q.correct.join('، ') : q.correct ?? '', (v) => upd(q, (x) => {
        const arr = v.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
        if (!arr.length) delete x.correct; else x.correct = arr.length === 1 ? arr[0] : arr;
      }, { key: q.id + ':correct' })), 'چند پاسخ را با «،» جدا کنید؛ بزرگی/کوچکی حروف مهم نیست.'));
    }
    kids.push(h('div.sf-b-row', null, fld('امتیاز', numIn(q.points ?? 1, (v) => upd(q, (x) => { x.points = v ?? 1; }, { key: q.id + ':pts' }), { min: '0', step: '0.5' }))));
    kids.push(fld('توضیح پس از پاسخ', areaIn(q.explain, (v) => upd(q, (x) => { x.explain = v; }, { key: q.id + ':explain' }), { placeholder: 'چرا این پاسخ درست است؟ (در صفحهٔ پایان نمایش داده می‌شود)' })));
    if (q.correct !== undefined) kids.push(h('button.sf-linkbtn.sf-danger', { type: 'button', onclick: () => upd(q, (x) => { delete x.correct; delete x.points; }, { structural: true }) }, 'برداشتن پاسخ درست'));
    return card('پاسخ درست و امتیاز', 'k_quiz', ...kids);
  }

  function conditionEditor(q, idx) {
    const prevQs = form.questions.slice(0, idx).filter((x) => x.type !== 'statement');
    if (!q.when) {
      return card('منطق نمایش', 'branch',
        h('p.sf-f-hint', null, prevQs.length ? 'این پرسش همیشه نمایش داده می‌شود. می‌توانید آن را به پاسخ پرسش‌های قبلی وابسته کنید.' : 'برای شرط‌گذاری، پرسش‌های قبلی لازم است.'),
        prevQs.length ? h('button.sf-btn.sf-btn-soft.sf-btn-sm', { type: 'button', onclick: () => upd(q, (x) => { x.when = { all: [defaultCond(prevQs[prevQs.length - 1])] }; }, { structural: true }) }, icon('plus'), 'افزودن شرط') : null);
    }
    const key = Array.isArray(q.when.any) ? 'any' : 'all';
    const conds = q.when[key];
    const rows = conds.map((c, i) => {
      const ref = form.questions.find((x) => x.id === c.q);
      const refOpts = prevQs.map((x) => [x.id, `${faDigits(form.questions.filter((y) => y.type !== 'statement').indexOf(x) + 1)}. ${(x.title || x.id).slice(0, 40)}`]);
      if (!ref || !prevQs.includes(ref)) refOpts.unshift([c.q, `⚠ ${c.q} (نامعتبر)`]);
      const qSel = selectIn(c.q, refOpts, (v) => setCond(i, () => defaultCond(form.questions.find((x) => x.id === v))), { 'aria-label': 'پرسش مرجع' });
      const ops = ref ? opsFor(ref.type) : OPS;
      const opSel = selectIn(c.op, ops.map((o) => [o, OP_META[o].label]), (v) => setCond(i, (old) => {
        const n = { q: old.q, op: v };
        if (!OP_META[v].noValue) {
          const multi = v === 'in' || v === 'nin';
          const base = Array.isArray(old.value) ? old.value[0] : old.value;
          n.value = multi ? (Array.isArray(old.value) ? old.value : base != null ? [base] : []) : base ?? defaultCond(ref).value ?? '';
        }
        return n;
      }), { 'aria-label': 'عملگر' });
      let valEl = null;
      if (!OP_META[c.op]?.noValue && ref) valEl = valueControl(ref, c, (v) => setCond(i, (old) => ({ ...old, value: v }), true));
      return h('div.sf-b-cond', null,
        h('span.sf-b-cond-lead', null, i === 0 ? 'اگر' : key === 'any' ? 'یا' : 'و'),
        qSel, opSel, valEl,
        h('button.sf-iconbtn.sf-danger', { type: 'button', 'aria-label': 'حذف شرط', onclick: () => upd(q, (x) => { x.when[key].splice(i, 1); if (!x.when[key].length) delete x.when; }, { structural: true }) }, icon('x')));
    });
    function setCond(i, fn, soft) { upd(q, (x) => { x.when[key][i] = fn(x.when[key][i]); }, soft ? { key: q.id + ':cond' + i } : { structural: true }); }
    return card('منطق نمایش', 'branch',
      h('div.sf-b-row', null, h('span.sf-f-label', null, 'این پرسش نمایش داده شود وقتی'),
        selectIn(key, [['all', 'همهٔ شرط‌ها برقرار باشد'], ['any', 'دست‌کم یکی برقرار باشد']], (v) => upd(q, (x) => { const list = x.when[key]; x.when = { [v]: list }; }, { structural: true }), { 'aria-label': 'نوع ترکیب شرط‌ها' })),
      h('div.sf-b-conds', null, rows),
      h('p.sf-b-cond-summary', null, icon('info'), 'نمایش فقط وقتی ', describeWhen(form, q.when), '.'),
      h('div.sf-b-row', null,
        h('button.sf-btn.sf-btn-soft.sf-btn-sm', { type: 'button', onclick: () => upd(q, (x) => { x.when[key].push(defaultCond(prevQs[prevQs.length - 1])); }, { structural: true }) }, icon('plus'), 'شرط دیگر'),
        h('button.sf-btn.sf-btn-ghost.sf-btn-sm', { type: 'button', onclick: () => upd(q, (x) => { delete x.when; }, { structural: true }) }, 'حذف منطق')));
  }

  function defaultCond(ref) {
    if (!ref) return { q: '', op: 'answered' };
    const op = opsFor(ref.type)[0];
    if (OPTION_TYPES.has(ref.type)) return { q: ref.id, op, value: ref.options?.[0]?.value ?? '' };
    if (ref.type === 'yesno') return { q: ref.id, op: 'eq', value: 'yes' };
    if (NUMERIC_TYPES.has(ref.type)) return { q: ref.id, op: 'gte', value: ref.type === 'nps' ? 9 : ref.max ?? 1 };
    return { q: ref.id, op: 'answered' };
  }

  function valueControl(ref, c, set) {
    const multi = c.op === 'in' || c.op === 'nin';
    if (OPTION_TYPES.has(ref.type) || ref.type === 'yesno') {
      const opts = ref.type === 'yesno' ? [{ value: 'yes', label: 'بله' }, { value: 'no', label: 'خیر' }] : ref.options;
      if (multi) {
        const cur = new Set((Array.isArray(c.value) ? c.value : [c.value]).map(String));
        return h('div.sf-b-chips', { role: 'group', 'aria-label': 'مقدارها' }, opts.map((o) => h('button.sf-b-chip', { type: 'button', 'aria-pressed': cur.has(o.value) ? 'true' : 'false', onclick: (e) => {
          cur.has(o.value) ? cur.delete(o.value) : cur.add(o.value);
          e.currentTarget.setAttribute('aria-pressed', cur.has(o.value) ? 'true' : 'false');
          set([...cur]);
        } }, o.label || o.value)));
      }
      return selectIn(Array.isArray(c.value) ? c.value[0] : c.value, opts.map((o) => [o.value, o.label || o.value]), set, { 'aria-label': 'مقدار' });
    }
    if (NUMERIC_TYPES.has(ref.type)) return numIn(c.value, set, { 'aria-label': 'مقدار' });
    return textIn(Array.isArray(c.value) ? c.value.join('، ') : c.value, (v) => set(multi ? v.split(/[،,]/).map((s) => s.trim()).filter(Boolean) : v), { 'aria-label': 'مقدار' });
  }

  // ------------------------------------------------------------ settings editor
  function settingsEditor() {
    const S = form.settings;
    const set = (mut, o2) => change((f) => mut(f.settings), o2);
    const kindGrid = h('div.sf-b-kinds', { role: 'radiogroup', 'aria-label': 'نوع فرم' }, KINDS.map((k) => h('button.sf-b-kind', { type: 'button', role: 'radio', 'aria-checked': form.kind === k ? 'true' : 'false', onclick: () => change((f) => {
      f.kind = k;
      if (k === 'poll') { f.settings.liveResults = true; }
      if (k === 'quiz') f.settings.showScore = true;
    }, { structural: true }) }, icon('k_' + k), h('span', null, KIND_META[k].label))));
    const status = h('div.sf-seg.sf-seg-sm', { role: 'radiogroup', 'aria-label': 'وضعیت' }, STATUSES.map((s) => h('button.sf-seg-btn', { type: 'button', role: 'radio', 'aria-checked': form.status === s ? 'true' : 'false', 'aria-pressed': form.status === s ? 'true' : 'false', onclick: () => change((f) => { f.status = s; }, { structural: true }) }, STATUS_META[s].label)));

    const swatches = h('div.sf-b-swatches', { role: 'radiogroup', 'aria-label': 'رنگ اصلی' },
      ACCENTS.map((c) => h('button.sf-b-swatch', { type: 'button', role: 'radio', 'aria-checked': S.accent.toLowerCase() === c ? 'true' : 'false', 'aria-label': c, style: { '--c': c }, onclick: () => set((s) => { s.accent = c; }, { structural: true }) })),
      (() => { const i = h('input.sf-b-color', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(S.accent) ? S.accent : '#2360b3', 'aria-label': 'رنگ دلخواه', title: 'رنگ دلخواه' }); i.addEventListener('input', () => set((s) => { s.accent = i.value; }, { key: 'accent' })); i.addEventListener('change', () => renderEditor()); return i; })());

    const numbering = S.numbering;
    const numKids = numbering ? [h('div.sf-b-row', null,
      fld('پیشوند', textIn(numbering.prefix, (v) => set((s) => { s.numbering.prefix = v; }, { key: 'nprefix' }), { dir: 'ltr', class: 'sf-b-in sf-b-mono', maxlength: '12', placeholder: 'SH-' })),
      fld('شمارهٔ شروع', numIn(numbering.start, (v) => set((s) => { s.numbering.start = v ?? 1; }, { key: 'nstart' }), { min: '0' }))),
    h('p.sf-f-hint', null, 'نمونهٔ کد: ', h('b', { dir: 'ltr' }, formatCode(numbering, 0) || ''), '، ', h('b', { dir: 'ltr' }, formatCode(numbering, 1) || ''), '، …')] : [];

    const parts = [
      h('div.sf-b-ed-head', null, h('span.sf-b-ed-num', null, 'تنظیمات فرم')),
      h('section.sf-b-card.sf-b-card-main', null,
        fld('عنوان فرم', textIn(form.title, (v) => { titleIn.value = v; change((f) => { f.title = v; }, { key: 'form-title' }); }, { placeholder: 'مثلاً: نظرسنجی پایان دوره' })),
        fld('توضیح صفحهٔ شروع', areaIn(form.description, (v) => change((f) => { f.description = v; }, { key: 'form-desc' }), { rows: '3', placeholder: 'چند جمله دربارهٔ هدف فرم و اینکه پاسخ‌ها چگونه استفاده می‌شود.' }))),
      card('نوع و وضعیت', 'layers', kindGrid, h('div.sf-b-row.sf-b-row-between', null, h('span.sf-f-label', null, 'وضعیت انتشار'), status)),
      card('نمایش پرسش‌ها', 'eye',
        sw('یک پرسش در هر صفحه', S.oneByOne, (v) => set((s) => { s.oneByOne = v; }), 'خاموش = همهٔ پرسش‌ها در یک صفحه'),
        sw('نوار پیشرفت', S.showProgress, (v) => set((s) => { s.showProgress = v; })),
        sw('ترتیب تصادفی گزینه‌ها', S.shuffleOptions, (v) => set((s) => { s.shuffleOptions = v; }), 'برای کاهش سوگیری ترتیب'),
        sw('پاسخ‌ها بی‌نام است', S.anonymous, (v) => set((s) => { s.anonymous = v; }), 'به پاسخ‌دهنده اطلاع داده می‌شود')),
      card('پس از ارسال', 'check',
        fld('پیام سپاس', areaIn(S.thankYou, (v) => set((s) => { s.thankYou = v; }, { key: 'thanks' }), { rows: '2' })),
        sw('کد پیگیری برای هر پاسخ', !!numbering, (v) => set((s) => { s.numbering = v ? { prefix: 'SH-', start: 1001 } : null; }, { structural: true }), 'مثل SH-1001؛ برای ثبت‌نام و درخواست‌ها'),
        ...numKids,
        form.kind === 'quiz' || form.questions.some((q) => q.correct !== undefined) ? sw('نمایش نمره و توضیح پاسخ‌ها', S.showScore, (v) => set((s) => { s.showScore = v; })) : null),
      card('نتایج', 'chart',
        sw('نتایج عمومی', S.publicResults, (v) => set((s) => { s.publicResults = v; }), 'هر کس پیوند نتایج را داشته باشد می‌بیند'),
        sw('نتایج زنده (نمایش روی پرده)', S.liveResults, (v) => set((s) => { s.liveResults = v; }), 'به‌روزرسانی خودکار؛ مناسب رأی‌گیری در جلسه')),
      card('ظاهر', 'sparkle', h('span.sf-f-label', null, 'رنگ اصلی'), swatches),
    ];
    if (form.kind === 'delphi') {
      const ps = S.prevStats;
      parts.push(card('دلفی', 'k_delphi',
        fld('دور جاری', numIn(S.round, (v) => set((s) => { s.round = Math.max(1, Math.round(v || 1)); }, { key: 'round' }), { min: '1' })),
        h('p.sf-f-hint', null, ps ? `آمار دور قبل موجود است (${faDigits(ps.count || 0)} پاسخ) و زیر هر پرسش به پاسخ‌دهنده نشان داده می‌شود.` : 'آمار دور قبل هنوز ثبت نشده. از صفحهٔ نتایج «بستن دور و شروع دور بعد» را بزنید.'),
        ps ? h('button.sf-linkbtn.sf-danger', { type: 'button', onclick: () => set((s) => { s.prevStats = null; }, { structural: true }) }, 'پاک کردن آمار دور قبل') : null));
    }
    parts.push(h('details.sf-b-adv', null, h('summary', null, icon('code'), 'پیشرفته'),
      fld('نامک (slug) برای پیوند', textIn(form.slug, (v) => change((f) => { f.slug = slugify(v) || f.slug; }, { key: 'slug' }), { dir: 'ltr', class: 'sf-b-in sf-b-mono' }), 'فقط حروف لاتین، رقم و خط تیره؛ در پیوند form.html?f=… استفاده می‌شود.'),
      fld('شناسهٔ فرم', h('input.sf-b-in.sf-b-mono', { type: 'text', value: form.id, readonly: true, dir: 'ltr' }))));
    return h('div.sf-b-ed', null, parts);
  }

  // ------------------------------------------------------------ live preview (design tab)
  const schedulePreview = debounce(() => renderSidePreview(), 280);
  function renderSidePreview() {
    if (!previewEl || !previewEl.isConnected) return;
    if (preview) { preview.destroy(); preview = null; }
    const frame = h('div.sf-phone.sf-phone-sm', null, h('div.sf-phone-screen'));
    previewEl.replaceChildren(h('div.sf-b-preview-head', null, icon('eye'), h('span', null, 'پیش‌نمایش زنده'),
      h('button.sf-linkbtn', { type: 'button', onclick: () => { tab = 'preview'; renderTabs(); renderMain(); } }, 'بزرگ‌تر', icon('maximize'))), frame);
    try {
      preview = renderPlayer(frame.firstChild, form, { preview: true, compact: true, autofocus: false, startAt: sel === 'settings' ? null : sel });
    } catch (e) {
      frame.firstChild.replaceChildren(h('p.sf-muted', null, 'پیش‌نمایش ممکن نیست: ' + e.message));
    }
  }

  // ------------------------------------------------------------ preview tab
  function renderPreviewTab() {
    const devSeg = h('div.sf-seg.sf-seg-sm', { role: 'group', 'aria-label': 'اندازهٔ صفحه' },
      h('button.sf-seg-btn', { type: 'button', 'aria-pressed': device === 'phone' ? 'true' : 'false', onclick: () => { device = 'phone'; renderMain(); } }, icon('device'), 'موبایل'),
      h('button.sf-seg-btn', { type: 'button', 'aria-pressed': device === 'desktop' ? 'true' : 'false', onclick: () => { device = 'desktop'; renderMain(); } }, icon('monitor'), 'دسکتاپ'));
    const stage = device === 'phone' ? h('div.sf-phone', null, h('div.sf-phone-screen')) : h('div.sf-desktop', null, h('div.sf-desktop-bar', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('span', null, 'form.html?f=' + form.slug)), h('div.sf-desktop-screen'));
    main.replaceChildren(h('div.sf-b-previewtab', null,
      h('div.sf-b-previewbar', null, devSeg,
        h('button.sf-btn.sf-btn-soft.sf-btn-sm', { type: 'button', onclick: () => renderMain() }, icon('refresh'), 'از ابتدا'),
        h('span.sf-f-hint', null, 'پاسخ‌های پیش‌نمایش ذخیره نمی‌شوند.')),
      h('div.sf-b-previewstage', { 'data-device': device }, stage)));
    bigPreview = renderPlayer(stage.lastChild, form, { preview: true, autofocus: true, compact: device === 'phone' });
  }

  // ------------------------------------------------------------ JSON tab
  function renderJson() {
    const ta = h('textarea.sf-codearea', { spellcheck: 'false', dir: 'ltr', 'aria-label': 'JSON فرم', wrap: 'off' });
    ta.value = JSON.stringify(form, null, 2);
    const status = h('div.sf-json-status', { role: 'status', 'aria-live': 'polite' });
    const applyBtn = h('button.sf-btn.sf-btn-primary.sf-btn-sm', { type: 'button', hidden: true }, icon('check'), 'اعمال با وجود ایراد');
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    let parsed = null;
    const check2 = () => {
      parsed = null;
      applyBtn.hidden = true;
      let obj;
      try { obj = JSON.parse(ta.value); } catch (e) {
        const m = /position (\d+)/.exec(e.message);
        let where = '';
        if (m) { const pos = Number(m[1]); const before = ta.value.slice(0, pos); where = ` (سطر ${faDigits(before.split('\n').length)})`; }
        status.className = 'sf-json-status sf-bad';
        status.replaceChildren(icon('alert'), h('div', null, h('b', null, 'JSON نامعتبر است' + where), h('div.sf-small', null, e.message)));
        return;
      }
      if (obj && obj.format && obj.format !== FORMAT) {
        status.className = 'sf-json-status sf-bad';
        status.replaceChildren(icon('alert'), h('div', null, h('b', null, `قالب «${obj.format}» پشتیبانی نمی‌شود؛ باید ${FORMAT} باشد.`)));
        return;
      }
      const f = normalizeForm(obj);
      const v = validateForm(f);
      parsed = f;
      if (v.ok) {
        apply(f);
        status.className = 'sf-json-status sf-good';
        status.replaceChildren(icon('check'), h('div', null, h('b', null, 'معتبر است و اعمال شد'), v.warnings.length ? h('ul', null, v.warnings.map((w) => h('li', null, w))) : null));
      } else {
        status.className = 'sf-json-status sf-bad';
        status.replaceChildren(icon('alert'), h('div', null, h('b', null, `${faDigits(v.errors.length)} ایراد:`), h('ul', null, v.errors.map((e) => h('li', null, e)))));
        applyBtn.hidden = false;
      }
    };
    const deb = debounce(check2, 350);
    ta.addEventListener('input', deb);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); deb(); }
    });
    ta.addEventListener('dragover', (e) => { e.preventDefault(); ta.classList.add('sf-drop'); });
    ta.addEventListener('dragleave', () => ta.classList.remove('sf-drop'));
    ta.addEventListener('drop', async (e) => { e.preventDefault(); ta.classList.remove('sf-drop'); const f = e.dataTransfer.files[0]; if (f) { ta.value = await f.text(); check2(); } });
    applyBtn.addEventListener('click', () => { if (parsed) { apply(parsed); toast(root, 'اعمال شد؛ ایرادها را در طراحی برطرف کنید.'); } });
    file.addEventListener('change', async () => { const f = file.files[0]; if (!f) return; ta.value = await f.text(); file.value = ''; check2(); });
    function apply(f) {
      const snap = JSON.stringify(f);
      if (snap === JSON.stringify(form)) return;
      form = f;
      titleIn.value = form.title;
      if (sel !== 'settings' && !form.questions.some((q) => q.id === sel)) sel = form.questions[0]?.id || 'settings';
      record('json'); emit(); refreshCheck();
    }
    main.replaceChildren(h('div.sf-b-json', null,
      h('div.sf-b-jsonbar', null,
        h('button.sf-btn.sf-btn-soft.sf-btn-sm', { type: 'button', onclick: async () => { const ok = await copyText(ta.value); toast(root, ok ? 'رونوشت شد.' : 'رونوشت ممکن نشد.', ok ? 'ok' : 'error'); } }, icon('copy'), 'رونوشت'),
        h('button.sf-btn.sf-btn-soft.sf-btn-sm', { type: 'button', onclick: () => download(`${form.slug || 'form'}.json`, JSON.stringify(form, null, 2)) }, icon('download'), 'دریافت فایل .json'),
        h('button.sf-btn.sf-btn-soft.sf-btn-sm', { type: 'button', onclick: () => file.click() }, icon('upload'), 'بارگذاری فایل'),
        h('button.sf-btn.sf-btn-ghost.sf-btn-sm', { type: 'button', onclick: () => { try { ta.value = JSON.stringify(JSON.parse(ta.value), null, 2); } catch {} } }, icon('code'), 'مرتب‌سازی'),
        file),
      h('div.sf-b-jsongrid', null,
        ta,
        h('aside.sf-b-jsonside', null, status, applyBtn,
          h('div.sf-b-card.sf-b-jsonhelp', null,
            h('h3.sf-b-card-title', null, icon('sparkle'), 'ساخت فرم با هوش مصنوعی'),
            h('p', null, 'از Claude بخواهید فرمی با قالب ', h('code', null, FORMAT), ' بسازد (راهنما: docs/form-schema.md)، سپس JSON را اینجا بچسبانید یا فایل را رها کنید. تغییرات معتبر بی‌درنگ اعمال می‌شوند.'))))));
    check2();
  }

  // ------------------------------------------------------------ save & keys
  async function save() {
    if (!opts.onSave) return;
    saveBtn.disabled = true;
    try { await opts.onSave(clone(form)); if (!opts.saveLabel) toast(root, 'ذخیره شد.', 'ok'); } catch (e) { toast(root, 'ذخیره نشد: ' + (e.message || e), 'error'); } finally { saveBtn.disabled = false; }
  }
  function onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) {
      if (e.key === 'Escape') { issues.hidden = true; root.querySelectorAll('.sf-b-addmenu, .sf-b-typemenu').forEach((m) => { m.hidden = true; }); }
      return;
    }
    const typing = e.target.matches && e.target.matches('input, textarea');
    if (e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
    if (typing || tab === 'preview') return;
    if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
  }
  root.addEventListener('keydown', onKey);
  const outside = (e) => {
    if (!root.isConnected) return;
    if (!issues.hidden && !issues.contains(e.target) && !statusChip.contains(e.target)) issues.hidden = true;
    root.querySelectorAll('.sf-b-addmenu:not([hidden]), .sf-b-typemenu:not([hidden])').forEach((m) => {
      if (!m.parentElement.contains(e.target)) { m.hidden = true; m.parentElement.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'false'); }
    });
  };
  document.addEventListener('pointerdown', outside);

  renderTabs();
  refreshCheck();
  updateUndo();
  renderMain();

  return {
    root,
    getForm: () => clone(form),
    setForm(f) { form = normalizeForm(f); hist = [JSON.stringify(form)]; hi = 0; titleIn.value = form.title; sel = form.questions[0]?.id || 'settings'; updateUndo(); refreshCheck(); renderMain(); },
    select,
    setTab(t) { tab = t; renderTabs(); renderMain(); },
    destroy() { destroyPreviews(); document.removeEventListener('pointerdown', outside); root.remove(); },
  };
}

export { accentStyle };
