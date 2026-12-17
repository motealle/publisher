// Results dashboard: KPI tiles, animated bar charts, table, CSV, live/projector, Delphi rounds.
import {
  normalizeForm, summarize, toCSV, faDigits, fmtNum, answerText, optionLabel, visibleQuestions, isEmpty,
  isQuizLike, roundsOf, responseRound, OPTION_TYPES, NUMERIC_TYPES, TYPE_META, KIND_META, STATUS_META, isCorrect,
} from './core.js';
import { h, icon, countUp, download, reducedMotion } from './dom.js';
import { accentStyle } from './player.js';

const int = (x) => fmtNum(Math.round(x), 0);
const dec = (x) => fmtNum(x, 1);
const pctFmt = (x) => fmtNum(x, 0) + '٪';
const signed = (x) => '\u2066' + (x > 0 ? '+' : x < 0 ? '−' : '') + int(Math.abs(x)) + '\u2069';

function relTime(iso) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '–';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 45) return 'همین حالا';
  if (s < 3600) return `${faDigits(Math.round(s / 60))} دقیقه پیش`;
  if (s < 86400) return `${faDigits(Math.round(s / 3600))} ساعت پیش`;
  return fmtDate(iso);
}
function fmtDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '–';
  try { return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(d); } catch { return d.toLocaleString(); }
}
function fmtDur(sec) {
  if (sec == null) return '–';
  return sec < 90 ? `${fmtNum(sec, 0)} ثانیه` : `${fmtNum(sec / 60, 1)} دقیقه`;
}

/**
 * renderResults(el, form, responses, {live, onRefresh, projector, onNextRound, interval, round})
 * Returns {root, update(responses, form?), destroy(), setTab(name)}.
 */
export function renderResults(el, formIn, responsesIn, opts = {}) {
  const o = { live: false, onRefresh: null, projector: false, onNextRound: null, interval: 4000, ...opts };
  let form = normalizeForm(formIn);
  let responses = Array.isArray(responsesIn) ? responsesIn.slice() : [];
  let tab = 'summary';
  const delphi = form.kind === 'delphi';
  let round = o.round ?? (delphi ? Math.max(...roundsOf(form, responses)) : null);
  let sort = { col: 'created', dir: -1 };
  const memory = new Map();
  let lastCount = responses.length;
  let timer = 0;
  let confirmArm = 0;

  const root = h('div.sf.sf-results', { dir: 'rtl', lang: 'fa', class: o.projector ? 'sf-projector' : null, style: accentStyle(form.settings.accent) });
  el.replaceChildren(root);

  const head = h('header.sf-r-head');
  const body = h('div.sf-r-body');
  root.append(head, body);

  function filtered() { return delphi && round != null ? responses.filter((r) => responseRound(r) === round) : responses; }

  // ------------------------------------------------------------ header
  function renderHead() {
    const tabs = h('div.sf-seg', { role: 'tablist', 'aria-label': 'نمای نتایج' },
      segBtn('summary', 'خلاصه', 'chart'), segBtn('table', 'جدول پاسخ‌ها', 'table'));
    const csv = h('button.sf-btn.sf-btn-soft', { type: 'button', onclick: () => download(`${form.slug || 'form'}-responses.csv`, toCSV(form, responses), 'text/csv') }, icon('download'), h('span', null, 'خروجی CSV'));
    const refresh = o.onRefresh && !o.live ? h('button.sf-btn.sf-btn-soft', { type: 'button', onclick: () => tick(true) }, icon('refresh'), h('span', null, 'به‌روزرسانی')) : null;
    const liveBadge = o.live ? h('span.sf-live', { title: 'به‌روزرسانی خودکار هر چند ثانیه' }, h('i'), 'زنده') : null;
    head.replaceChildren(...[
      h('div.sf-r-titlebar', null,
        h('div.sf-r-titles', null,
          h('div.sf-chips', null,
            h('span.sf-chip', null, icon('k_' + form.kind), KIND_META[form.kind]?.label || ''),
            h('span.sf-chip', { 'data-status': form.status }, STATUS_META[form.status]?.label || form.status),
            liveBadge),
          h('h1.sf-r-title', null, form.title || 'فرم بدون عنوان')),
        h('div.sf-r-actions', null, refresh, o.projector ? null : csv)),
      o.projector ? null : h('div.sf-r-toolbar', null, tabs, delphi ? roundBar() : null)].filter(Boolean));
    function segBtn(name, label, ic) {
      return h('button.sf-seg-btn', { type: 'button', role: 'tab', 'aria-selected': tab === name ? 'true' : 'false', onclick: () => { tab = name; renderHead(); renderBody(); } }, icon(ic), h('span', null, label));
    }
  }

  function roundBar() {
    const rounds = roundsOf(form, responses);
    const sel = h('div.sf-seg.sf-seg-sm', { role: 'group', 'aria-label': 'دور دلفی' },
      rounds.map((r) => h('button.sf-seg-btn', { type: 'button', 'aria-pressed': r === round ? 'true' : 'false', onclick: () => { round = r; memory.clear(); renderHead(); renderBody(); } },
        `دور ${faDigits(r)}`, h('small', null, ` (${faDigits(responses.filter((x) => responseRound(x) === r).length)})`))));
    let nextBtn = null;
    if (o.onNextRound) {
      const curRound = Number(form.settings.round) || 1;
      nextBtn = h('button.sf-btn.sf-btn-primary.sf-btn-sm', { type: 'button', disabled: round !== curRound },
        icon('arrowLeft'), h('span', null, 'بستن دور و شروع دور بعد'));
      nextBtn.title = round !== curRound ? 'فقط دور جاری را می‌توان بست.' : 'آمار این دور به‌عنوان بازخورد در دور بعد نمایش داده می‌شود.';
      nextBtn.addEventListener('click', async () => {
        if (!confirmArm) {
          confirmArm = 1;
          nextBtn.classList.add('sf-armed');
          nextBtn.lastChild.textContent = 'مطمئنید؟ دوباره بزنید';
          setTimeout(() => { if (confirmArm) { confirmArm = 0; nextBtn.classList.remove('sf-armed'); nextBtn.lastChild.textContent = 'بستن دور و شروع دور بعد'; } }, 3500);
          return;
        }
        confirmArm = 0;
        const stats = summarize(form, responses, { round: curRound });
        nextBtn.disabled = true;
        try { await o.onNextRound(stats); } finally { nextBtn.disabled = false; }
      });
    }
    return h('div.sf-r-rounds', null, sel, nextBtn);
  }

  // ------------------------------------------------------------ body
  const anims = [];
  function queue(fn) { anims.push(fn); }
  function flush() {
    const run = () => { while (anims.length) anims.shift()(); };
    if (reducedMotion()) return run();
    requestAnimationFrame(() => requestAnimationFrame(run));
  }

  function renderBody() {
    anims.length = 0;
    if (tab === 'table' && !o.projector) body.replaceChildren(tableView());
    else body.replaceChildren(summaryView());
    flush();
  }

  function kpi(key, label, value, fmt, sub, ic, tone) {
    const prev = memory.get('k:' + key);
    const num = h('span.sf-kpi-num');
    const delta = prev != null && value > prev && key === 'count' ? h('span.sf-kpi-delta', null, '+' + faDigits(Math.round(value - prev))) : null;
    const tile = h('div.sf-kpi', { 'data-tone': tone || null }, h('div.sf-kpi-label', null, icon(ic), label), h('div.sf-kpi-value', null, num, delta), sub ? h('div.sf-kpi-sub', null, sub) : null);
    if (value == null || !Number.isFinite(value)) num.textContent = '–';
    else queue(() => countUp(num, prev ?? 0, value, fmt, 1000));
    memory.set('k:' + key, value);
    return tile;
  }

  function summaryView() {
    const rs = filtered();
    const st = summarize(form, rs, delphi ? { round } : {});
    const frag = h('div.sf-r-summary');
    // KPIs
    const tiles = [kpi('count', 'پاسخ‌ها', st.count, int, rs.length ? 'آخرین: ' + relTime(rs.map((r) => r.created).filter(Boolean).sort().pop()) : 'هنوز پاسخی نیامده', 'users', 'brand')];
    if (rs.length) {
      const comp = rs.map((r) => {
        const vis = visibleQuestions(form, r.answers || {}).filter((q) => q.type !== 'statement');
        return vis.length ? vis.filter((q) => !isEmpty(r.answers?.[q.id])).length / vis.length : 1;
      });
      tiles.push(kpi('comp', 'میانگین تکمیل', (comp.reduce((a, b) => a + b, 0) / comp.length) * 100, pctFmt, 'سهم پرسش‌های پاسخ‌داده', 'check', 'ok'));
    }
    const npsQ = form.questions.find((q) => q.type === 'nps');
    if (npsQ && st.questions[npsQ.id]?.nps?.score != null) {
      const n = st.questions[npsQ.id].nps;
      tiles.push(kpi('nps', 'شاخص NPS', n.score, signed, `${faDigits(n.promoters)} مروّج · ${faDigits(n.detractors)} منتقد`, 't_nps', n.score >= 30 ? 'ok' : n.score < 0 ? 'danger' : 'warn'));
    }
    const rateQ = form.questions.find((q) => (q.type === 'rating' || q.type === 'scale') && st.questions[q.id]?.mean != null);
    if (rateQ && form.kind !== 'delphi') {
      const s = st.questions[rateQ.id];
      tiles.push(kpi('avg', 'میانگین امتیاز', s.mean, dec, `از ${faDigits(rateQ.max)} — «${rateQ.title.slice(0, 24)}${rateQ.title.length > 24 ? '…' : ''}»`, 'star', 'accent'));
    }
    if (st.score) tiles.push(kpi('score', 'میانگین نمره', st.score.mean, dec, st.score.max ? `از ${fmtNum(st.score.max)} · ${pctFmt((st.score.ratio || 0) * 100)}` : '', 'k_quiz', 'violet'));
    if (st.durationSec && tiles.length < 5) tiles.push(kpi('dur', 'زمان پاسخ (میانه)', st.durationSec.median, (x) => fmtDur(Math.round(x)), null, 'clock', 'teal'));
    if (!o.projector) frag.append(h('div.sf-kpis', null, tiles));
    else frag.append(h('div.sf-kpis.sf-kpis-proj', null, tiles.slice(0, 1)));

    if (!rs.length) {
      frag.append(h('div.sf-empty', null, icon(o.live ? 'broadcast' : 'chart'),
        h('h3', null, o.live ? 'منتظر نخستین پاسخ‌ها…' : 'هنوز پاسخی ثبت نشده'),
        h('p', null, o.live ? 'این صفحه هر چند ثانیه خودکار به‌روز می‌شود.' : 'پس از ثبت نخستین پاسخ، نمودارها اینجا ظاهر می‌شوند.')));
      return frag;
    }
    const grid = h('div.sf-rgrid');
    let n = 0;
    for (const q of form.questions) {
      if (q.type === 'statement') continue;
      n++;
      grid.append(questionCard(q, st.questions[q.id], n, rs));
    }
    frag.append(grid);
    return frag;
  }

  function barRow(key, label, count, total, { lead = false, correct = false, sub = null } = {}) {
    const pct = total ? count / total : 0;
    const prev = memory.get(key) || { pct: 0, count: 0 };
    const fill = h('i.sf-bar-fill', { style: { width: (prev.pct * 100).toFixed(2) + '%' } });
    const cnt = h('span.sf-bar-count');
    const pe = h('span.sf-bar-pct');
    const row = h('div.sf-bar', { class: [lead ? 'sf-bar-lead' : '', correct ? 'sf-bar-correct' : ''].join(' ').trim() || null },
      h('div.sf-bar-label', null, correct ? icon('check') : null, h('span', null, label), sub ? h('small', null, sub) : null),
      h('div.sf-bar-track', null, fill),
      h('div.sf-bar-val', null, pe, cnt));
    queue(() => {
      fill.style.width = (pct * 100).toFixed(2) + '%';
      countUp(pe, prev.pct * 100, pct * 100, pctFmt, 900);
      countUp(cnt, prev.count, count, int, 900);
      if (count > prev.count && memory.has(key + ':seen')) { row.classList.remove('sf-bump'); void row.offsetWidth; row.classList.add('sf-bump'); }
    });
    memory.set(key, { pct, count });
    memory.set(key + ':seen', 1);
    return row;
  }

  function questionCard(q, s, n, rs) {
    const meta = TYPE_META[q.type] || { label: q.type };
    const head = h('header.sf-rcard-head', null,
      h('span.sf-rnum', null, faDigits(n)),
      h('h3.sf-rcard-title', null, q.title),
      h('div.sf-rcard-meta', null,
        h('span.sf-tchip', null, icon('t_' + q.type), meta.label),
        h('span.sf-rcard-n', null, `${faDigits(s.answered)} پاسخ`),
        s.correctRate != null ? h('span.sf-tchip.sf-tchip-ok', null, icon('check'), `${pctFmt(s.correctRate * 100)} درست`) : null,
        q.when ? h('span.sf-tchip', { title: 'فقط برای برخی نمایش داده شده' }, icon('branch'), 'شرطی') : null));
    const card = h('article.sf-rcard', { 'data-type': q.type }, head);
    const bodyEl = h('div.sf-rcard-body');
    card.append(bodyEl);
    if (!s.answered) { bodyEl.append(h('p.sf-muted', null, 'پاسخی برای این پرسش نیست.')); return card; }

    if (OPTION_TYPES.has(q.type) || q.type === 'yesno') {
      const opts = q.type === 'yesno' ? [{ value: 'yes', label: 'بله' }, { value: 'no', label: 'خیر' }] : q.options;
      if (q.type === 'ranking') {
        const rows = opts.map((op) => ({ op, avg: s.avgRank?.[op.value], pts: s.distribution[op.value] || 0 })).sort((a, b) => (a.avg ?? 99) - (b.avg ?? 99));
        const maxPts = Math.max(1, ...rows.map((r) => r.pts));
        bodyEl.append(h('div.sf-bars', null, rows.map((r, i) => barRow(`${q.id}:${r.op.value}`, `${faDigits(i + 1)}. ${r.op.label}`, r.pts, maxPts, { lead: i === 0, sub: r.avg != null ? `میانگین رتبه ${fmtNum(r.avg, 1)}` : null }))));
        bodyEl.append(h('p.sf-muted.sf-small', null, 'طول نوار: امتیاز رتبه‌بندی (رتبهٔ اول بیشترین امتیاز را می‌گیرد).'));
      } else {
        const entries = opts.map((op) => [op.value, op.label]);
        if (s.distribution.other) entries.push(['other', 'سایر']);
        const max = Math.max(...entries.map(([v]) => s.distribution[v] || 0));
        const correctSet = new Set(q.correct !== undefined ? (Array.isArray(q.correct) ? q.correct : [q.correct]).map(String) : []);
        bodyEl.append(h('div.sf-bars', null, entries.map(([v, label]) => barRow(`${q.id}:${v}`, label, s.distribution[v] || 0, s.answered,
          { lead: max > 0 && (s.distribution[v] || 0) === max, correct: correctSet.has(String(v)) }))));
        if (q.type === 'multi') bodyEl.append(h('p.sf-muted.sf-small', null, 'درصدها از کل پاسخ‌دهندگان است؛ هر نفر می‌توانست چند گزینه بزند.'));
        if (s.others && s.others.length) bodyEl.append(textList(s.others, 'پاسخ‌های «سایر»'));
      }
    } else if (NUMERIC_TYPES.has(q.type)) {
      bodyEl.append(statRow(q, s));
      if (q.type === 'nps' && s.nps) bodyEl.append(npsBlock(q, s));
      const keys = Object.keys(s.distribution).map(Number).sort((a, b) => a - b);
      let bins;
      if (keys.length <= 12) bins = keys.map((k) => ({ label: faDigits(k) + (k === q.min && q.minLabel ? ` · ${q.minLabel}` : k === q.max && q.maxLabel ? ` · ${q.maxLabel}` : ''), count: s.distribution[k], key: String(k) }));
      else {
        const lo = keys[0]; const hi = keys[keys.length - 1]; const w = (hi - lo) / 8;
        bins = Array.from({ length: 8 }, (_, i) => ({ lo: lo + i * w, hi: lo + (i + 1) * w, count: 0 }));
        for (const k of keys) { const i = Math.min(7, Math.floor((k - lo) / (w || 1))); bins[i].count += s.distribution[k]; }
        bins = bins.map((b, i) => ({ label: `${fmtNum(b.lo, 1)} تا ${fmtNum(b.hi, 1)}`, count: b.count, key: 'b' + i }));
      }
      const max = Math.max(...bins.map((b) => b.count));
      const cls = q.type === 'rating' ? 'sf-bars sf-bars-compact sf-bars-rating' : 'sf-bars sf-bars-compact';
      bodyEl.append(h('div', { class: cls }, bins.map((b) => barRow(`${q.id}:${b.key}`, b.label, b.count, s.answered, { lead: max > 0 && b.count === max }))));
    } else {
      bodyEl.append(textList(s.texts || [], null, rs, q));
    }
    return card;
  }

  function statRow(q, s) {
    const item = (label, v, k) => {
      const el = h('b');
      const prev = memory.get(`${q.id}:st:${k}`);
      queue(() => countUp(el, prev ?? v ?? 0, v, dec, 900));
      memory.set(`${q.id}:st:${k}`, v);
      return h('div.sf-stat', null, h('span', null, label), el);
    };
    const lo = q.min ?? s.min; const hi = q.max ?? s.max; const span = (hi - lo) || 1;
    const pos = (x) => Math.max(0, Math.min(100, ((x - lo) / span) * 100));
    const box = s.median != null ? h('div.sf-box', { 'aria-hidden': 'true' },
      h('span.sf-box-whisker', { style: { insetInlineStart: pos(s.min) + '%', width: (pos(s.max) - pos(s.min)) + '%' } }),
      h('span.sf-box-iqr', { style: { insetInlineStart: pos(s.q1) + '%', width: Math.max(1, pos(s.q3) - pos(s.q1)) + '%' } }),
      h('span.sf-box-med', { style: { insetInlineStart: pos(s.median) + '%' } }),
      h('span.sf-box-end', { style: { insetInlineStart: '0%' } }, fmtNum(lo, 1)),
      h('span.sf-box-end', { style: { insetInlineStart: '100%' } }, fmtNum(hi, 1))) : null;
    return h('div.sf-statwrap', null,
      h('div.sf-stats', null, item('میانگین', s.mean, 'mean'), item('میانه', s.median, 'med'),
        h('div.sf-stat', null, h('span', null, 'دامنهٔ میان‌چارکی'), h('b', null, `${dec(s.q1)} – ${dec(s.q3)}`)),
        h('div.sf-stat', null, h('span', null, 'انحراف معیار'), h('b', null, dec(s.sd)))),
      box);
  }

  function npsBlock(q, s) {
    const n = s.nps; const tot = s.answered || 1;
    const seg = (cls, c, label) => h('span', { class: 'sf-nps-seg ' + cls, style: { flexGrow: String(c || 0.0001) }, title: `${label}: ${faDigits(c)}` }, c / tot >= 0.12 ? pctFmt((c / tot) * 100) : '');
    return h('div.sf-nps', null,
      h('div.sf-nps-score', { 'data-tone': n.score >= 30 ? 'ok' : n.score < 0 ? 'danger' : 'warn' }, h('span', null, 'NPS'), h('b', null, signed(n.score))),
      h('div.sf-nps-main', null,
        h('div.sf-nps-bar', null, seg('sf-nps-d', n.detractors, 'منتقد'), seg('sf-nps-p', n.passives, 'خنثی'), seg('sf-nps-r', n.promoters, 'مروّج')),
        h('div.sf-nps-legend', null,
          h('span', null, h('i.sf-nps-d'), `منتقد (۰–۶): ${faDigits(n.detractors)}`),
          h('span', null, h('i.sf-nps-p'), `خنثی (۷–۸): ${faDigits(n.passives)}`),
          h('span', null, h('i.sf-nps-r'), `مروّج (۹–۱۰): ${faDigits(n.promoters)}`))));
  }

  function textList(texts, title, rs, q) {
    let items = texts.slice().reverse();
    if (rs && q) items = rs.slice().sort((a, b) => String(b.created || '').localeCompare(String(a.created || ''))).map((r) => r.answers?.[q.id]).filter((v) => !isEmpty(v)).map(String);
    const LIMIT = o.projector ? 6 : 5;
    const ul = h('ul.sf-texts');
    const draw = (all) => ul.replaceChildren(...(all ? items : items.slice(0, LIMIT)).map((t) => h('li', null, t)));
    draw(false);
    const more = items.length > LIMIT ? h('button.sf-linkbtn', { type: 'button', onclick: () => { const open = more.dataset.open !== '1'; more.dataset.open = open ? '1' : '0'; draw(open); more.textContent = open ? 'نمایش کمتر' : `نمایش همهٔ ${faDigits(items.length)} پاسخ`; } }, `نمایش همهٔ ${faDigits(items.length)} پاسخ`) : null;
    return h('div.sf-textwrap', null, title ? h('div.sf-small.sf-muted', null, title) : null, ul, more);
  }

  // ------------------------------------------------------------ table
  function tableView() {
    const rs = filtered();
    const qs = form.questions.filter((q) => q.type !== 'statement');
    const quiz = isQuizLike(form);
    const cols = [
      { key: 'created', label: 'زمان ثبت', get: (r) => r.created || '', fmt: (r) => fmtDate(r.created) },
      { key: 'code', label: 'کد پیگیری', get: (r) => r.meta?.code || '', fmt: (r) => r.meta?.code || '—', ltr: true },
      ...(delphi ? [{ key: 'round', label: 'دور', get: (r) => responseRound(r), fmt: (r) => faDigits(responseRound(r)) }] : []),
      ...(quiz ? [{ key: 'score', label: 'نمره', get: (r) => r.meta?.score ?? -1, fmt: (r) => (r.meta?.score != null ? `${fmtNum(r.meta.score)} / ${fmtNum(r.meta.max)}` : '—') }] : []),
      ...qs.map((q) => ({
        key: 'q:' + q.id, label: q.title || q.id, q,
        get: (r) => { const v = r.answers?.[q.id]; return NUMERIC_TYPES.has(q.type) && v != null ? Number(v) : answerText(q, v); },
        fmt: (r) => { const v = r.answers?.[q.id]; const t = answerText(q, v); return t ? (NUMERIC_TYPES.has(q.type) ? faDigits(t) : t) : ''; },
        mark: (r) => (q.correct !== undefined && !isEmpty(r.answers?.[q.id]) ? (isCorrect(q, r.answers[q.id]) ? 'ok' : 'no') : null),
      })),
    ];
    const col = cols.find((c) => c.key === sort.col) || cols[0];
    const rows = rs.slice().sort((a, b) => {
      const x = col.get(a); const y = col.get(b);
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fa')) * sort.dir;
    });
    if (!rs.length) return h('div.sf-empty', null, icon('table'), h('h3', null, 'هنوز پاسخی ثبت نشده'), h('p', null, 'پاسخ‌ها پس از ثبت در این جدول می‌آیند.'));
    const th = (c) => h('th', { scope: 'col', 'aria-sort': sort.col === c.key ? (sort.dir > 0 ? 'ascending' : 'descending') : null },
      h('button.sf-th', { type: 'button', title: 'مرتب‌سازی', onclick: () => { sort = { col: c.key, dir: sort.col === c.key ? -sort.dir : c.key === 'created' ? -1 : 1 }; renderBody(); } },
        h('span', null, c.label), icon(sort.col === c.key ? (sort.dir > 0 ? 'chevUp' : 'chevDown') : 'chevDown', sort.col === c.key ? 'sf-sort-on' : 'sf-sort-off')));
    return h('div.sf-tablewrap', null,
      h('div.sf-small.sf-muted.sf-table-note', null, `${faDigits(rs.length)} پاسخ${delphi ? ` در دور ${faDigits(round)}` : ''} — برای مرتب‌سازی روی سرستون بزنید.`),
      h('div.sf-tablescroll', { tabindex: '0', role: 'region', 'aria-label': 'جدول پاسخ‌ها' },
        h('table.sf-table', null,
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, '#'), cols.map(th))),
          h('tbody', null, rows.map((r, i) => h('tr', null, h('td.sf-td-n', null, faDigits(i + 1)),
            cols.map((c) => { const m = c.mark && c.mark(r); return h('td', { dir: c.ltr ? 'ltr' : null, 'data-mark': m, title: c.q ? c.fmt(r) : null }, c.fmt(r)); })))))));
  }

  // ------------------------------------------------------------ live
  async function tick(manual) {
    if (!o.onRefresh) return;
    if (!manual && typeof document !== 'undefined' && document.hidden) return;
    try {
      const r = await o.onRefresh();
      if (Array.isArray(r)) update(r);
      else if (r && Array.isArray(r.responses)) update(r.responses, r.form);
    } catch (e) {
      root.classList.add('sf-offline');
      setTimeout(() => root.classList.remove('sf-offline'), 2000);
    }
  }

  function update(next, nextForm) {
    if (nextForm) {
      const f = normalizeForm(nextForm);
      const roundChanged = f.settings.round !== form.settings.round;
      form = f;
      if (roundChanged && delphi) round = Number(f.settings.round) || 1;
    }
    responses = Array.isArray(next) ? next.slice() : responses;
    const changed = responses.length !== lastCount || nextForm;
    lastCount = responses.length;
    if (changed || !o.live) { renderHead(); renderBody(); }
  }

  renderHead();
  renderBody();
  if (o.live && o.onRefresh) timer = setInterval(() => tick(false), o.interval);

  return {
    root,
    update,
    setTab(name) { tab = name; renderHead(); renderBody(); },
    destroy() { clearInterval(timer); root.remove(); },
  };
}
