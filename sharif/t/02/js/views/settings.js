// Site administration: office identity, contact numbers, channels, intake services, team accounts.
import { h, icon, fa, field, input, textarea, select, toast, modal, confirmBox, chip, empty } from '../ui.js';
import { api, IS_LAB } from '../api.js';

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
            h('p.hint', 'نشان دانشگاه: فایل رسمی را با نام assets/sharif-logo.svg جایگزین کنید (فعلاً یک نشان موقت قرار دارد).'))),
        h('div.card', h('div.card-head', icon('phone'), h('h3', 'تماس')),
          h('div.stack', listBlock('phones', 'شماره‌ها', 'عنوان (مثلاً دفتر)', 'شماره'), field('ایمیل', bind('email', input({ dir: 'ltr' }))), field('نشانی', bind('address', textarea({ rows: 2 }))))),
        h('div.card', h('div.card-head', icon('link'), h('h3', 'کانال‌ها و صفحه‌ها')), h('div.grid-2', chInputs))),
      h('div.stack',
        h('div.card', h('div.card-head', icon('inbox'), h('h3', 'فرم جذب پروژه')),
          h('div.stack', listBlock('services', 'خدمات قابل درخواست', 'عنوان خدمت', 'کلید لاتین'),
            h('div.grid-2', field('پیشوند شماره‌ی پیگیری', bind('intakePrefix', input({ dir: 'ltr' }))), field('شروع شماره', bind('intakeStart', input({ inputmode: 'numeric' })))))),
        users(store))));
  return { el, title: 'مدیریت سایت' };
}

const ROLES = [['admin', 'مدیر سامانه'], ['manager', 'مدیر برنامه'], ['director', 'مسئول دفتر'], ['team', 'عضو تیم'], ['viewer', 'فقط مشاهده']];

function users(store) {
  const card = h('div.card', h('div.card-head', icon('lock'), h('h3', 'حساب‌های تیم')));
  if (IS_LAB || store.mode !== 'online') {
    card.append(h('p.muted.small', 'حساب‌ها روی سرور ساخته می‌شوند. پس از ورود با حساب مدیر سامانه، برای مسئول دفتر و هر عضو تیم حساب و نقش بسازید. هر نقش فقط آنچه لازم دارد را تغییر می‌دهد.'),
      h('div.list', ROLES.map(([, t]) => h('div.li', h('span.li-ic', icon('users', 16)), h('span.li-main', h('b', t))))));
    return card;
  }
  if (store.user?.role !== 'admin') { card.append(h('p.muted', 'فقط مدیر سامانه حساب‌ها را مدیریت می‌کند.')); return card; }
  const list = h('div.list', h('p.muted.small', 'در حال بارگیری…'));
  const load = async () => {
    try {
      const r = await api('users.list');
      list.replaceChildren(...(r.users.length ? r.users.map((u) => h('div.li', h('span.li-main', h('b', u.display || u.name), h('small.ltr', u.name)), chip(ROLES.find((x) => x[0] === u.role)?.[1] || u.role, 'brand'),
        u.name !== 'admin' ? h('button.icon-btn.sm', { 'aria-label': 'حذف', onclick: async () => { if (await confirmBox('حساب ' + u.name + ' حذف شود؟', { ok: 'حذف', danger: true })) { await api('users.delete', { name: u.name }); load(); } } }, icon('trash', 16)) : null))
        : [empty('حسابی نیست')]));
    } catch (e) { list.replaceChildren(h('p.form-error', e.message)); }
  };
  load();
  card.append(list, h('button.btn.btn-sm', { style: { marginTop: '10px' }, onclick: () => {
    const name = input({ dir: 'ltr', placeholder: 'office' }); const display = input({ placeholder: 'مسئول دفتر' }); const role = select(ROLES, 'team'); const pass = input({ dir: 'ltr', type: 'text', placeholder: 'حداقل ۶ نویسه' });
    modal({ title: 'حساب تازه / تغییر گذرواژه', body: h('div.stack', field('نام کاربری (لاتین)', name), field('نام نمایشی', display), field('نقش', role), field('گذرواژه', pass, 'اگر نام کاربری موجود باشد، گذرواژه و نقشش به‌روز می‌شود.')),
      actions: [{ label: 'انصراف' }, { label: 'ذخیره', kind: 'primary', onClick: async () => {
        try { await api('users.save', { name: name.value.trim(), display: display.value.trim(), role: role.value, password: pass.value }); toast('ذخیره شد', 'ok'); load(); }
        catch (e) { toast(e.message, 'error'); return false; }
      } }] });
  } }, icon('plus', 16), 'حساب تازه'));
  return card;
}
