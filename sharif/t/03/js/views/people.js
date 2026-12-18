// Agile CRM: one list of people — clients, participants, alumni, instructors, partners.
import { h, icon, fa, chip, empty, avatar, modal, field, input, textarea, select, toast, confirmBox, download } from '../ui.js';

const STAGES = [['lead', 'علاقه‌مند', 'accent'], ['client', 'کارفرما', 'brand'], ['participant', 'شرکت‌کننده', 'teal'], ['alumni', 'دانش‌آموخته', 'ok'], ['speaker', 'استاد', 'violet'], ['partner', 'همکار', '']];

export default function people({ store, query }) {
  const q = (query.get('q') || '').trim();
  const st = query.get('s') || '';
  let list = store.list('contacts').sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fa'));
  // instructors from programs are people too
  const speakers = store.list('speakers').filter((s) => !list.some((c) => c.name === s.name)).map((s) => ({ id: 'sp:' + s.id, name: s.name, org: s.affiliation, stage: 'speaker', tags: [store.get('programs', s.pid)?.title].filter(Boolean), phone: s.phone, email: s.email, virtual: true }));
  list = [...list, ...speakers];
  if (st) list = list.filter((c) => c.stage === st);
  if (q) list = list.filter((c) => [c.name, c.org, c.phone, c.email, ...(c.tags || [])].join(' ').includes(q));
  const search = input({ value: q, placeholder: 'جست‌وجو در نام، سازمان، برچسب…', type: 'search' });
  search.onchange = () => { const u = new URLSearchParams(query); search.value ? u.set('q', search.value) : u.delete('q'); location.hash = '#/people?' + u; };
  const el = h('div',
    h('div.page-head', h('div', h('h2', 'افراد و ارتباطات'), h('p', 'CRM چابک: هر کس که با دفتر در تماس بوده، با برچسب و مرحله. پایه‌ی فروش دوره‌های بعد.')),
      h('div.actions', h('button.btn', { onclick: () => exportCsv(list) }, icon('download', 18), 'خروجی CSV'), h('button.btn.btn-primary', { onclick: () => personDialog(store, { stage: 'lead', tags: [] }) }, icon('plus', 18), 'فرد تازه'))),
    h('div.row', { style: { marginBottom: '14px' } }, h('div.grow', search),
      h('div.seg', [['', 'همه'], ...STAGES.map(([k, t]) => [k, t])].map(([k, t]) => h('button' + (k === st ? '.on' : ''), { onclick: () => { const u = new URLSearchParams(query); k ? u.set('s', k) : u.delete('s'); location.hash = '#/people?' + u; } }, t)))),
    list.length ? h('div.table-wrap', h('table.tbl', h('thead', h('tr', ['نام', 'سازمان', 'مرحله', 'برچسب‌ها', 'تماس'].map((x) => h('th', x)))),
      h('tbody', list.map((c) => { const s = STAGES.find((x) => x[0] === c.stage) || STAGES[0];
        return h('tr', { style: { cursor: 'pointer' }, onclick: () => (c.virtual ? toast('پرونده‌ی استاد را از بخش اساتید برنامه ویرایش کنید') : personDialog(store, c)) },
          h('td', h('div.row', { style: { flexWrap: 'nowrap' } }, avatar(c.name, null, 30), h('b', c.name))), h('td', c.org || '—'), h('td', chip(s[1], s[2])),
          h('td', h('div.row', { style: { gap: '4px' } }, (c.tags || []).map((t) => chip(t)))), h('td.ltr', c.phone || c.email || '—')); }))))
      : h('div.card', empty('کسی پیدا نشد', 'افراد را دستی اضافه کنید یا از بخش پسانشست هر برنامه، شرکت‌کنندگان را منتقل کنید.')));
  return { el, title: 'افراد و ارتباطات' };
}

function personDialog(store, c) {
  const r = { ...c };
  const els = { name: input({ value: r.name || '' }), org: input({ value: r.org || '' }), role: input({ value: r.role || '', placeholder: 'سمت' }), phone: input({ value: r.phone || '', dir: 'ltr' }), email: input({ value: r.email || '', dir: 'ltr' }), tags: input({ value: (r.tags || []).join('، '), placeholder: 'با ویرگول جدا کنید' }), notes: textarea({ rows: 3, value: r.notes || '', placeholder: 'علاقه‌ها، گفت‌وگوها، فرصت بعدی' }), next: input({ type: 'date', value: r.next || '' }) };
  const stage = select(STAGES.map(([k, t]) => [k, t]), r.stage || 'lead');
  const actions = [{ label: 'انصراف' }];
  if (r.id) actions.unshift({ label: 'حذف', kind: 'ghost', onClick: async () => { if (await confirmBox('حذف شود؟', { ok: 'حذف', danger: true })) { store.remove('contacts', r.id); return true; } return false; } });
  actions.push({ label: 'ذخیره', kind: 'primary', onClick: () => {
    if (!els.name.value.trim()) { toast('نام لازم است', 'error'); return false; }
    store.put('contacts', { ...r, name: els.name.value.trim(), org: els.org.value.trim(), role: els.role.value.trim(), phone: els.phone.value.trim(), email: els.email.value.trim(), tags: els.tags.value.split(/[،,]/).map((x) => x.trim()).filter(Boolean), notes: els.notes.value, next: els.next.value, stage: stage.value });
  } });
  modal({ title: r.id ? r.name : 'فرد تازه', body: h('div.stack', h('div.grid-2', field('نام', els.name), field('سازمان', els.org), field('سمت', els.role), field('مرحله', stage), field('تلفن', els.phone), field('ایمیل', els.email)), field('برچسب‌ها', els.tags), field('یادداشت', els.notes), field('پیگیری بعدی', els.next)), actions });
}

function exportCsv(list) {
  const rows = [['name', 'org', 'stage', 'tags', 'phone', 'email'], ...list.map((c) => [c.name, c.org, c.stage, (c.tags || []).join('|'), c.phone, c.email])];
  const csv = '﻿' + rows.map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
  download('sharif-contacts.csv', csv, 'text/csv');
}
