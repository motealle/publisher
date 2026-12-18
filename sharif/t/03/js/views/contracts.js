// Contracts & money (03): every amount of a program in one ledger — what we receive, what we pay,
// under which contract, how much is settled and what is still open. Rows come from where the data
// already lives (budget lines, faculty fees, team fees) so nothing is entered twice.
import { h, icon, fa, jshort, money, moneyShort, num, toEn, chip, select, input, empty, privacy } from '../ui.js';
import { BUDGET_CATS, REVENUE_CATS, roleOf, stageOf, DEAL_STEPS, dealIndex } from '../catalog.js';
import { focusProgram } from '../model.js';

export const CSTATUS = [['none', 'بی‌قرارداد'], ['draft', 'پیش‌نویس'], ['sent', 'فرستاده شد'], ['signed', 'امضا شد'], ['done', 'تسویه شد']];
const numParse = (v) => Number(toEn(String(v)).replace(/[^\d]/g, '')) || 0;
const catTitle = (kind, k) => (kind === 'revenue' ? REVENUE_CATS : BUDGET_CATS).find((c) => c[0] === k)?.[1] || k || '—';

export function ledgerRows(store, pid) {
  const rows = [];
  for (const l of store.list('budget', { pid })) {
    rows.push({ col: 'budget', rec: l, dir: l.kind === 'revenue' ? 'in' : 'out', title: l.title || catTitle(l.kind, l.cat), cat: catTitle(l.kind, l.cat),
      party: l.party || '', total: (Number(l.amount) || 0) * (Number(l.qty) || 1) });
  }
  for (const s of store.list('speakers', (x) => x.pid === pid && !x.declined && Number(x.fee))) {
    rows.push({ col: 'speakers', rec: s, dir: 'out', title: 'حق‌الزحمه‌ی ' + s.name, cat: 'اساتید', party: s.name, total: Number(s.fee) || 0 });
  }
  for (const t of store.list('team', (x) => x.pid === pid && Number(x.fee))) {
    rows.push({ col: 'team', rec: t, dir: 'out', title: roleOf(t.role).title + (t.name ? ' — ' + t.name : ''), cat: 'تیم اجرا', party: t.name || '', total: Number(t.fee) || 0 });
  }
  return rows.map((r) => ({ ...r, paid: Number(r.rec.paid) || 0, cstatus: r.rec.cstatus || (r.rec.status === 'paid' ? 'done' : r.rec.status === 'committed' ? 'signed' : 'none'), due: r.rec.payDue || '' }));
}

export function ledgerTotals(rows) {
  const t = { in: 0, inPaid: 0, out: 0, outPaid: 0, unsigned: 0 };
  for (const r of rows) {
    if (r.dir === 'in') { t.in += r.total; t.inPaid += Math.min(r.paid, r.total); } else { t.out += r.total; t.outPaid += Math.min(r.paid, r.total); }
    if (r.total && ['none', 'draft', 'sent'].includes(r.cstatus)) t.unsigned++;
  }
  t.margin = t.in - t.out;
  t.cash = t.inPaid - t.outPaid;
  return t;
}

export function contractsLedger(store, p) {
  const rows = ledgerRows(store, p.id);
  const t = ledgerTotals(rows);
  const color = stageOf('deal').color;
  const kpi = (label, value, sub, cls = '') => h('div.lk' + cls, h('small', label), h('b', privacy.hideMoney ? '•••' : moneyShort(value)), sub ? h('span', sub) : null);
  const head = h('div.ledger-kpis',
    kpi('دریافتنی', t.in, 'دریافت شد: ' + (privacy.hideMoney ? '•••' : moneyShort(t.inPaid))),
    kpi('پرداختنی', t.out, 'پرداخت شد: ' + (privacy.hideMoney ? '•••' : moneyShort(t.outPaid))),
    kpi('حاشیه‌ی پیش‌بینی', t.margin, t.in ? fa(Math.round((t.margin / t.in) * 100)) + '٪ از دریافتنی' : 'درآمدی ثبت نشده', t.margin < 0 ? '.neg' : '.pos'),
    kpi('موجودی نقد برنامه', t.cash, 'دریافت‌شده منهای پرداخت‌شده'),
    h('div.lk' + (t.unsigned ? '.warn' : '.pos'), h('small', 'بی‌قرارداد یا امضانشده'), h('b', fa(t.unsigned)), h('span', t.unsigned ? 'پیش از اجرا تکلیفشان روشن شود' : 'همه قرارداد دارند')));

  const save = (r, fields) => store.patch(r.col, r.rec.id, fields, { log: 'دفتر مالی: ' + r.title });
  const line = (r) => {
    const left = Math.max(0, r.total - r.paid);
    const st = select(CSTATUS, r.cstatus, { class: 'inp inp-sm', 'aria-label': 'وضعیت قرارداد ' + r.title, onchange: (e) => save(r, { cstatus: e.target.value }) });
    const paid = input({ class: 'inp inp-sm num', value: privacy.hideMoney ? '•••' : r.paid ? num(r.paid) : '', inputmode: 'numeric', 'aria-label': (r.dir === 'in' ? 'دریافت‌شده' : 'پرداخت‌شده') + ' ' + r.title,
      disabled: privacy.hideMoney ? true : null, onchange: (e) => save(r, { paid: numParse(e.target.value) }) });
    paid.dataset.bind = r.rec.id + ':paid';
    const party = input({ class: 'inp inp-sm', value: r.party, placeholder: r.dir === 'in' ? 'کارفرما' : 'گیرنده', 'aria-label': 'طرف حساب ' + r.title, onchange: (e) => save(r, { party: e.target.value.trim() }) });
    party.dataset.bind = r.rec.id + ':party';
    const due = input({ class: 'inp inp-sm', type: 'date', value: r.due, 'aria-label': 'سررسید ' + r.title, onchange: (e) => save(r, { payDue: e.target.value }) });
    return h('div.lrow.' + r.dir + (left === 0 && r.total ? '.settled' : ''), { role: 'row' },
      h('span.l-title', h('i.l-dir', r.dir === 'in' ? '↓' : '↑'), h('span', h('b', r.title), h('small', r.cat))),
      h('span.l-party', r.col === 'budget' ? party : h('small', r.party || '—')),
      h('span.l-total.num', privacy.hideMoney ? '•••' : money(r.total)),
      h('span.l-st', st),
      h('span.l-paid', paid),
      h('span.l-left.num', privacy.hideMoney ? '•••' : left ? moneyShort(left) : h('span.ok', icon('check', 14), 'تسویه')),
      h('span.l-due', due));
  };
  const group = (dir, title) => {
    const list = rows.filter((r) => r.dir === dir);
    return h('div.lgroup',
      h('div.lgroup-h', h('b', title), h('small', fa(list.length) + ' ردیف')),
      list.length ? list.map(line) : h('p.muted.small', dir === 'in' ? 'درآمدی ثبت نشده؛ از «بودجه» ردیف درآمد بسازید.' : 'هزینه‌ای ثبت نشده.'));
  };
  return h('section.card.ledger', { style: { '--c': color } },
    h('div.card-head', icon('wallet'), h('h3', 'قراردادها و مبالغ'), h('a.btn.btn-sm.more', { href: '#/p/' + p.id + '/budget' }, icon('plus', 14), 'ردیف در بودجه')),
    head,
    h('div.ltable', { role: 'table' },
      h('div.lrow.lhead', { role: 'row' }, ['شرح', 'طرف حساب', 'مبلغ', 'قرارداد', 'پرداخت/دریافت‌شده', 'مانده', 'سررسید'].map((x) => h('span', x))),
      group('in', 'دریافتی‌ها'),
      group('out', 'پرداختی‌ها')),
    h('p.hint', 'حق‌الزحمه‌ی اساتید و تیم از پرونده‌هایشان می‌آید؛ مبلغ را همان‌جا تغییر دهید. کسورات قانونی و مالیات را پیش از توافق با مسئول مالی مرکز هماهنگ کنید.'));
}

/** Portfolio: every program's money in one glance (route #/money). */
export default function moneyView({ store }) {
  const programs = store.list('programs', (p) => p.status !== 'archived').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const focus = focusProgram(store);
  const all = programs.map((p) => ({ p, t: ledgerTotals(ledgerRows(store, p.id)), d: p.deal || {} }));
  const sum = all.reduce((a, x) => ({ in: a.in + x.t.in, out: a.out + x.t.out, inPaid: a.inPaid + x.t.inPaid, outPaid: a.outPaid + x.t.outPaid, unsigned: a.unsigned + x.t.unsigned }), { in: 0, out: 0, inPaid: 0, outPaid: 0, unsigned: 0 });
  const el = h('div.stack',
    h('div.ledger-kpis',
      h('div.lk', h('small', 'دریافتنی همه‌ی برنامه‌ها'), h('b', moneyShort(sum.in)), h('span', 'دریافت شد: ' + moneyShort(sum.inPaid))),
      h('div.lk', h('small', 'پرداختنی'), h('b', moneyShort(sum.out)), h('span', 'پرداخت شد: ' + moneyShort(sum.outPaid))),
      h('div.lk' + (sum.in - sum.out < 0 ? '.neg' : '.pos'), h('small', 'حاشیه‌ی پیش‌بینی'), h('b', moneyShort(sum.in - sum.out))),
      h('div.lk' + (sum.unsigned ? '.warn' : '.pos'), h('small', 'ردیف بی‌قرارداد'), h('b', fa(sum.unsigned)))),
    all.length ? h('div.card', h('div.list', all.map(({ p, t, d }) => h('a.li', { href: '#/p/' + p.id + '/budget' },
      h('span.li-main', h('b', p.title), h('small', 'قرارداد کارفرما: ' + (DEAL_STEPS[dealIndex(d.step)]?.title || 'شروع نشده') + (d.amount ? ' · ' + money(d.amount) : ''))),
      h('span.money-mini', h('small', 'دریافتنی ' + moneyShort(t.in)), h('small', 'پرداختنی ' + moneyShort(t.out)), h('b' + (t.margin < 0 ? '.neg' : ''), 'حاشیه ' + moneyShort(t.margin))),
      t.unsigned ? chip(fa(t.unsigned) + ' بی‌قرارداد', 'danger') : chip('قراردادها روشن', 'ok'))))) : h('div.card', empty('برنامه‌ای نیست')),
    focus ? contractsLedger(store, focus) : null);
  return { el, title: 'قراردادها و مبالغ' };
}
