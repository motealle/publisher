// Serpentine process map: the whole program as one ribbon of U-shaped rows.
// Each stage is one colour (a full turn of the colour wheel, red = live day). Small numbered dots are
// tasks; the blinking dot is where the work is now; the ink marker under the ribbon is today.
import { STAGES } from '../catalog.js';
import { fa, isoDay, jdate, daysUntil } from '../ui.js';
import { taskActive } from '../model.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
};

/**
 * @param {object} o
 * @param {number} o.width   available width in px
 * @param {object} o.prog    program
 * @param {Array}  o.tasks   tasks in path order
 * @param {Array}  o.stages  stageProgress() result
 * @param {string} o.currentTaskId
 * @param {string} o.selected stage key
 * @param {(stage:string, task?:string)=>void} o.onSelect
 */
export function drawSpiral({ width, prog, tasks, stages, currentTaskId, selected, onSelect }) {
  const W = Math.max(300, width);
  const narrow = W < 640;
  const rowH = narrow ? 74 : 92;
  const R = rowH / 2;
  const padX = 6;
  const top = narrow ? 34 : 38;
  const left = padX + R, right = W - padX - R;
  const L = right - left;

  // items: a stage node followed by its tasks
  const items = [];
  const byStage = Object.fromEntries(STAGES.map((s) => [s.key, []]));
  for (const t of tasks) (byStage[t.stage] || byStage.discover).push(t);
  let num = 0;
  for (const s of STAGES) {
    items.push({ kind: 'node', stage: s, adv: 34 });
    for (const t of byStage[s.key]) items.push({ kind: 'task', stage: s, task: t, n: ++num, adv: 24, active: taskActive(t, prog) });
  }
  const minTotal = items.reduce((a, it) => a + it.adv, 0);
  let rows = Math.ceil(minTotal / L);
  if (!narrow) rows = Math.max(rows, W > 1300 ? 3 : 3);
  const scale = Math.max(1, (rows * L - 30) / minTotal);

  // walk the ribbon
  let row = 0, cur = 0;
  for (const it of items) {
    const adv = it.adv * scale;
    if (cur + adv / 2 > L && cur > 0) { row++; cur = 0; }
    const dir = row % 2 === 0 ? -1 : 1; // RTL: first row runs right → left
    const x = dir < 0 ? right - cur - adv / 2 : left + cur + adv / 2;
    Object.assign(it, { row, x, y: top + row * rowH + R });
    cur += adv;
  }
  const rowsUsed = row + 1;
  const H = top + rowsUsed * rowH + 20;

  const today = isoDay(new Date());
  const stageInfo = Object.fromEntries(stages.map((s) => [s.key, s]));
  const done = (it) => it.kind === 'node' ? stageInfo[it.stage.key]?.complete && stageInfo[it.stage.key]?.total > 0 : it.task.status === 'done' || !it.active;

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'spiral', role: 'group', 'aria-label': 'نقشه‌ی مارپیچ فرایند برگزاری' });
  const gPath = svg('g', { class: 'sp-path' });
  const gDots = svg('g', { class: 'sp-dots' });
  root.append(gPath, gDots);

  // ribbon segments between consecutive items
  const segment = (a, b) => {
    if (a.row === b.row) return `M${a.x} ${a.y}L${b.x} ${b.y}`;
    const endX = a.row % 2 === 0 ? left : right;
    const sweep = a.row % 2 === 0 ? 0 : 1;
    return `M${a.x} ${a.y}L${endX} ${a.y}A${R} ${R} 0 0 ${sweep} ${endX} ${b.y}L${b.x} ${b.y}`;
  };
  for (let i = 0; i < items.length - 1; i++) {
    const a = items[i], b = items[i + 1];
    const col = b.kind === 'node' ? a.stage.color : a.stage.color;
    const isDone = done(a) && done(b);
    gPath.append(svg('path', { d: segment(a, b), stroke: col, class: 'sp-seg' + (isDone ? ' done' : ''), 'data-stage': a.stage.key }));
  }
  // finish cap
  const last = items[items.length - 1];
  gPath.append(svg('circle', { cx: last.x + (last.row % 2 === 0 ? -16 : 16), cy: last.y, r: 4, fill: last.stage.color, class: 'sp-end' }));

  // today marker: under the first task due today or later
  const todayIt = items.find((it) => it.kind === 'task' && it.active && (it.task.due || '') >= today);
  if (todayIt) {
    gDots.append(svg('g', { class: 'sp-today', transform: `translate(${todayIt.x} ${todayIt.y + 15})` },
      svg('path', { d: 'M0 0l-5 7h10z' }), svg('text', { y: 19, 'text-anchor': 'middle' }, 'امروز')));
  }

  for (const it of items) {
    const s = it.stage;
    const info = stageInfo[s.key] || {};
    const sel = selected === s.key;
    if (it.kind === 'node') {
      const isDone = done(it);
      const isCur = !isDone && stages.find((x) => !x.complete)?.key === s.key;
      const g = svg('g', { class: 'sp-node' + (sel ? ' sel' : '') + (isCur ? ' cur' : ''), transform: `translate(${it.x} ${it.y})`, tabindex: 0, role: 'button',
        'aria-label': `مرحله‌ی ${fa(s.n)}: ${s.title}، ${fa(info.done || 0)} از ${fa(info.ess || 0)} کار ضروری` , 'data-stage': s.key, style: `--c:${s.color}` },
      svg('title', {}, `${fa(s.n)}. ${s.title}`),
      sel ? svg('circle', { r: 19, class: 'sp-sel' }) : null,
      svg('circle', { r: 13, class: 'sp-node-c' + (isDone || isCur ? ' fill' : '') }),
      svg('text', { class: 'sp-node-n', dy: '.35em', 'text-anchor': 'middle' }, fa(s.n)),
      svg('text', { class: 'sp-label', y: -21, 'text-anchor': 'middle' }, s.short));
      gDots.append(g);
    } else {
      const t = it.task;
      const late = it.active && t.status !== 'done' && t.due && t.due < today;
      const state = !it.active ? 'skip' : t.status === 'done' ? 'done' : late ? 'late' : t.status === 'review' ? 'review' : t.status === 'doing' ? 'doing' : 'todo';
      const isNow = t.id === currentTaskId;
      const d = daysUntil(t.due);
      const g = svg('g', { class: `sp-dot ${state}` + (isNow ? ' now' : '') + (sel ? ' in-sel' : ''), transform: `translate(${it.x} ${it.y})`, tabindex: 0, role: 'button',
        'aria-label': `کار ${fa(it.n)}: ${t.title}`, 'data-stage': s.key, 'data-task': t.id, style: `--c:${s.color}` },
      svg('title', {}, `${fa(it.n)}. ${t.title}\n${t.owner || ''} · موعد ${jdate(t.due)}${d != null && t.status !== 'done' ? (d < 0 ? ` (${fa(-d)} روز گذشته)` : '') : ''}${state === 'skip' ? '\n(فقط در صورت تأیید تصویربرداری)' : ''}`),
      isNow ? svg('circle', { r: 9, class: 'sp-pulse' }) : null,
      isNow ? svg('circle', { r: 9, class: 'sp-pulse p2' }) : null,
      svg('circle', { r: 9, class: 'sp-dot-c' }),
      svg('text', { dy: '.36em', 'text-anchor': 'middle' }, fa(it.n)));
      gDots.append(g);
    }
  }

  const pick = (e) => {
    const g = e.target.closest('[data-stage]');
    if (!g || !root.contains(g) || g.tagName === 'path') return;
    onSelect(g.dataset.stage, g.dataset.task);
  };
  root.addEventListener('click', pick);
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
  return root;
}

/** Legend: colours are stages; shapes are states. */
export function legend() {
  const wrap = document.createElement('div');
  wrap.className = 'sp-legend';
  wrap.innerHTML = `
    <div class="lg-stages">${STAGES.map((s) => `<span style="--c:${s.color}"><i></i>${fa(s.n)} ${s.short}</span>`).join('')}</div>
    <div class="lg-states">
      <span><i class="st done"></i>انجام شد</span>
      <span><i class="st todo"></i>مانده</span>
      <span><i class="st review"></i>منتظر تأیید</span>
      <span><i class="st late"></i>عقب‌افتاده</span>
      <span><i class="st now"></i>الان این‌جاییم</span>
      <span><i class="st today"></i>امروز</span>
    </div>`;
  return wrap;
}

/**
 * Simple map (03): only the nine stages, each a numbered node with "done / total" under it.
 * Wide screens: one row; phones: a 3×3 serpentine (two U-turns). Same colours and states as the full map.
 */
export function drawSimple({ width, stages, current, selected, onSelect }) {
  const W = Math.max(300, width);
  const cols = W < 560 ? 3 : W < 900 ? 5 : 9;
  const rows = Math.ceil(stages.length / cols);
  const r = cols === 3 ? 19 : 17;
  const rowH = cols === 3 ? 104 : 96;
  const padX = cols === 3 ? 44 : 40;
  const top = 34;
  const H = top + rows * rowH - 6;
  const step = cols > 1 ? (W - padX * 2) / (cols - 1) : 0;
  const pts = stages.map((s, i) => {
    const row = Math.floor(i / cols), k = i % cols;
    const col = row % 2 === 0 ? k : cols - 1 - k;          // serpentine
    return { s, x: W - padX - col * step, y: top + row * rowH, row };   // RTL: start at the right
  });
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'spiral simple', role: 'group', 'aria-label': 'نقشه‌ی ساده‌ی مراحل برگزاری' });
  const gPath = svg('g', { class: 'sp-path' });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    let d;
    if (a.row === b.row) d = `M${a.x} ${a.y}L${b.x} ${b.y}`;
    else { const side = a.x < W / 2 ? -1 : 1; const ex = a.x + side * (padX - 10); d = `M${a.x} ${a.y}C${ex} ${a.y} ${ex} ${b.y} ${b.x} ${b.y}`; }
    gPath.append(svg('path', { d, stroke: a.s.color, class: 'sp-seg' + (a.s.complete ? ' done' : '') }));
  }
  root.append(gPath);
  for (const p of pts) {
    const s = p.s;
    const isCur = s.key === current;
    const sel = s.key === selected;
    const C = 2 * Math.PI * (r + 4);
    const g = svg('g', { class: 'sp-node big' + (sel ? ' sel' : '') + (isCur ? ' cur' : ''), transform: `translate(${p.x} ${p.y})`, tabindex: 0, role: 'button',
      'aria-label': `مرحله‌ی ${s.n}: ${s.title}، ${s.done} از ${s.ess || s.total} کار ضروری انجام شده`, style: `--c:${s.color}` },
      isCur ? svg('circle', { r: r + 4, class: 'sp-pulse' }) : null,
      svg('circle', { r: r + 4, class: 'sp-ring-bg' }),
      svg('circle', { r: r + 4, class: 'sp-ring', 'stroke-dasharray': `${(C * s.pct) / 100} ${C}`, transform: 'rotate(-90)' }),
      svg('circle', { r, class: 'sp-node-c' + (s.complete ? ' fill' : '') }),
      svg('text', { class: 'sp-node-n', dy: '.36em', 'text-anchor': 'middle' }, fa(s.n)),
      svg('text', { class: 'sp-label', y: r + 19, 'text-anchor': 'middle' }, s.short),
      svg('text', { class: 'sp-count', y: r + 34, 'text-anchor': 'middle' }, fa(s.ess ? s.done : s.allDone) + ' از ' + fa(s.ess || s.total)));
    g.addEventListener('click', () => onSelect(s.key));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(s.key); } });
    root.append(g);
  }
  return root;
}
