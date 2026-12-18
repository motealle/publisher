// Site administration: office identity, contact numbers, channels, intake services, team accounts.
import { h, icon, fa, field, input, textarea, select, toast, modal, confirmBox, chip, empty } from '../ui.js';
import { api, IS_LAB, pageUrl } from '../api.js';
import { invitesCard, workspaceDialog } from '../share.js';

export default function settings({ store }) {
  const s = { id: 'site', ...store.settings() };
  const save = (fields) => { store.put('settings', { ...store.settings(), id: 'site', ...fields }, { log: 'تنظیمات سایت به‌روز شد' }); toast('ذخیره شد', 'ok', 1500); };
  const bind = (key, el) => { el.value = s[key] ?? ''; el.dataset.bind = 'site:' + key; el.onchange = () => save({ [key]: el.value.trim() }); return el; };

  const listBlock = (key, title, labelPh, valuePh) => {
    const items = (s[key] || []).map((x) => ({ ...x }));
    const wrap = h('div.stack', { style: { gap: '8px' } });
    const draw = () => wrap.replaceChildren(...items.map((it, i) => {
      const a = input({ value: it.label || it.title || '', placeholder: labelPh }); const b = input({ value: it.value || it.key || '', placeholder: valuePh, dir: 'ltr' });
      a.dataset.bind = `site:${key}:${i}:a`; b.dataset.bind = `site:${key}:${i}:b`;
      const commit = () => { items[i] = key === 'services' ? { title: a.value.trim(), key: b.value.trim() || 's' + i } : { label: a.value.trim(), value: b.value.trim() }; save({ [key]: items }); };
      a.onchange = b.onchange = commit;
      return h('div.row', { style: { flexWrap: 'nowrap' } }, h('div.grow', a), h('div', { style: { width: '42%' } }, b), h('button.icon-btn.sm', { 'aria-label': 'حذف', onclick: () => { items.splice(i, 1); save({ [key]: items }); draw(); } }, icon('close', 16)));
    }), h('button.btn.btn-sm.btn-ghost', { style: { justifySelf: 'start' }, onclick: () => { items.push(key === 'services' ? { title: '', key: '' } : { label: '', value: '' }); draw(); } }, icon('plus', 16), 'افزودن'));
    draw();
    return h('div.field', h('label', title), wrap);
  };

  const ch = { ...(s.channels || {}) };
  const chInputs = [['eitaa', 'ایتا'], ['bale', 'بله'], ['telegram', 'تلگرام'], ['instagram', 'اینستاگرام'], ['linkedin', 'لینکدین'], ['site', 'وب‌سایت']].map(([k, t]) => {
    const i = input({ value: ch[k] || '', dir: 'ltr', placeholder: 'https://…' }); i.dataset.bind = 'site:ch:' + k;
    i.onchange = () => save({ channels: { ...(store.settings().channels || {}), [k]: i.value.trim() } });
    return field(t, i);
  });

  const el = h('div',
    h('div.page-head', h('div', h('h2', 'مدیریت سایت'), h('p', 'عنوان‌ها، شماره‌ها، نشانی‌ها و کانال‌ها از این‌جا در همه‌ی صفحه‌ها و فرم‌های عمومی به‌روز می‌شوند.'))),
    h('div.layout.two',
      h('div.stack',
        h('div.card', h('div.card-head', icon('home'), h('h3', 'هویت دفتر')),
          h('div.stack', field('نام دفتر', bind('officeName', input())), field('نهاد بالادست', bind('parent', input())),
            h('div.grid-2', field('عنوان مسئول دفتر', bind('directorName', input())), field('عنوان', bind('directorTitle', input())), field('نام شما (برای امضای پیام‌ها)', bind('operatorName', input()))),
            field('شعار / توضیح کوتاه', bind('tagline', textarea({ rows: 2 }))),
            h('p.hint', 'نشان دانشگاه از فایل پیوست مالک بازترسیم شده است (assets/sharif-logo.svg).'))),
        siteCard(store, s, bind, save),
        h('div.card', h('div.card-head', icon('phone'), h('h3', 'تماس')),
          h('div.stack', listBlock('phones', 'شماره‌ها', 'عنوان (مثلاً دفتر)', 'شماره'), field('ایمیل', bind('email', input({ dir: 'ltr' }))), field('نشانی', bind('address', textarea({ rows: 2 }))))),
        h('div.card', h('div.card-head', icon('link'), h('h3', 'کانال‌ها و صفحه‌ها')), h('div.grid-2', chInputs))),
      h('div.stack',
        h('div.card', h('div.card-head', icon('inbox'), h('h3', 'فرم جذب پروژه')),
          h('div.stack', listBlock('services', 'خدمات قابل درخواست', 'عنوان خدمت', 'کلید لاتین'),
            h('div.grid-2', field('پیشوند شماره‌ی پیگیری', bind('intakePrefix', input({ dir: 'ltr' }))), field('شروع شماره', bind('intakeStart', input({ inputmode: 'numeric' })))))),
        invitesCard(store))));
  return { el, title: 'مدیریت سایت' };
}

// ---------------------------------------------------------------- public site
const SITE_MODES = [['hidden', 'دیده نشود'], ['teaser', 'فقط عنوان و پیشرفت'], ['full', 'صفحه‌ی کامل']];

function siteCard(store, s, bind, save) {
  const programs = store.list('programs', (p) => p.status !== 'archived').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const people = (s.sitePeople || []).map((x) => ({ ...x }));
  const peopleBox = h('div.stack', { style: { gap: '8px' } });
  const drawPeople = () => peopleBox.replaceChildren(...people.map((p, i) => {
    const mk = (k, ph, w) => { const el = input({ value: p[k] || '', placeholder: ph }); el.dataset.bind = 'site:people:' + i + ':' + k; el.onchange = () => { people[i][k] = el.value.trim(); save({ sitePeople: people }); }; return h('div', { style: w ? { width: w } : { flex: 1 } }, el); };
    return h('div.row', { style: { flexWrap: 'wrap', gap: '6px' } }, mk('name', 'نام'), mk('role', 'نقش در دفتر'), mk('affiliation', 'وابستگی'),
      h('button.icon-btn.sm', { 'aria-label': 'حذف', onclick: () => { people.splice(i, 1); save({ sitePeople: people }); drawPeople(); } }, icon('close', 16)));
  }), h('button.btn.btn-sm.btn-ghost', { style: { justifySelf: 'start' }, onclick: () => { people.push({ name: '', role: '', affiliation: '', kind: 'team' }); drawPeople(); } }, icon('plus', 16), 'افزودن نفر'));
  drawPeople();
  return h('div.card', h('div.card-head', icon('globe'), h('h3', 'سایت عمومی دفتر'), h('a.btn.btn-sm.more', { href: pageUrl('index.html'), target: '_blank', rel: 'noopener' }, icon('external', 14), 'دیدن سایت')),
    h('div.stack',
      h('div.grid-2', field('نام کوتاه (سرصفحه‌ی گوشی)', bind('officeShort', input({ placeholder: 'آینده‌پژوهی شریف' })))),
      field('معرفی یک‌جمله‌ای', bind('intro', textarea({ rows: 2 }))),
      field('مأموریت', bind('mission', textarea({ rows: 2 }))),
      h('div.field', h('label', 'کدام برنامه‌ها در سایت دیده شوند؟'),
        programs.length ? h('div.list', programs.map((p) => h('div.li', h('span.li-main', h('b', p.title), h('small', p.org || '')),
          select(SITE_MODES, p.siteMode || 'hidden', { class: 'inp', style: 'width:auto', 'aria-label': 'نمایش در سایت: ' + p.title,
            onchange: (e) => store.patch('programs', p.id, { siteMode: e.target.value }, { log: 'نمایش در سایت: ' + p.title }) })))) : h('p.muted.small', 'برنامه‌ای نیست'),
        h('small.hint', '«فقط عنوان و پیشرفت» برای برنامه‌های درون‌سازمانی مناسب است: مردم می‌بینند دفتر فعال است، بی‌آن‌که جزئیات کارفرما فاش شود.')),
      h('div.field', h('label', 'اعضای تیم در سایت (اختیاری)'), peopleBox,
        h('small.hint', 'تا وقتی خالی است، سایت به‌جای نام افراد، تخصص‌های تیم را نشان می‌دهد. نام مسئول دفتر را فقط با اجازه‌ی خودشان بیاورید.'))));
}
