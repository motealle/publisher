// Shared workspace and links (03). Policy for now (only the owner and the office head use it):
// as little friction as possible. No passwords to type:
//  • the owner creates the workspace with one click and keeps a recovery key;
//  • everyone else joins with an invite link (…/app.html#join=CODE) that logs the device in for a year;
//  • the office head never needs to log in at all: decision forms are plain links.
import { h, icon, fa, modal, field, input, select, toast, copyText, confirmBox, jshort } from './ui.js';
import { api, IS_LAB, pageUrl } from './api.js';

export const ROLE_TITLES = { admin: 'مدیر سامانه', manager: 'مدیر برنامه', director: 'مسئول دفتر', team: 'عضو تیم', viewer: 'فقط مشاهده' };

export const isShared = (store) => !IS_LAB && store.mode === 'online';

/** Open link for a form: online slug when shared; otherwise the copy in this browser. */
export function formUrl(store, form, extra = {}) {
  if (!form) return '';
  return pageUrl('form.html', isShared(store) ? { f: form.slug, ...extra } : { local: form.id, ...extra });
}

/**
 * Copy a form link for someone else. Guards the three ways it used to break:
 * the workspace isn't shared yet (link would 404 on the server), the form is still a draft,
 * or it has not been reviewed by the owner.
 */
export async function shareForm(store, form, { message } = {}) {
  if (!form) return false;
  if (!isShared(store)) { workspaceDialog(store, { reason: 'form' }); return false; }
  if (form.kind === 'decision' && !form.review?.at) {
    toast('اول فرم را بازبینی و تأیید کنید؛ بعد پیوندش آماده‌ی ارسال است.', 'info', 4500);
    location.hash = '#/desk';
    return false;
  }
  if (form.status !== 'open') {
    if (!(await confirmBox('این فرم هنوز «باز» نیست و پاسخ نمی‌پذیرد. باز شود؟', { ok: 'باز کن' }))) return false;
    store.patch('forms', form.id, { status: 'open' }, { log: 'فرم باز شد: ' + form.title });
  }
  const url = new URL(formUrl(store, form), location.href).href;
  await copyText(message ? message.replace('[پیوند]', url) : url);
  return url;
}

/** One dialog for every "go shared" situation. */
export function workspaceDialog(store, { reason } = {}) {
  if (IS_LAB) {
    modal({ title: 'این نسخه‌ی آزمایشی است', body: h('div.stack',
      h('p', 'نسخه‌های شماره‌دار فقط برای دیدن و آزمودن‌اند و داده‌شان در همین مرورگر می‌ماند.'),
      h('p', 'برای کار واقعی و فرستادن فرم به دیگران، نشانی اصلی سامانه را باز کنید.'),
      h('a.btn.btn-primary', { href: new URL('../../app.html', location.href).href }, icon('external', 16), 'رفتن به نشانی اصلی')), actions: [{ label: 'بستن' }] });
    return;
  }
  const s = store.server || {};
  const why = reason === 'form'
    ? h('p.notice', icon('info', 16), 'پیوند فرم وقتی برای دیگران باز می‌شود که فرم روی سرور باشد. یک بار «فضای کار مشترک» را روشن کنید؛ بعد هر پیوندی که کپی کنید همه‌جا کار می‌کند.')
    : null;
  if (!s.reachable && s.checked) {
    modal({ title: 'سرور در دسترس نیست', body: h('div.stack', why, h('p', 'اتصال به سرور سامانه برقرار نشد. اینترنت را بررسی کنید و دوباره تلاش کنید.')),
      actions: [{ label: 'بستن' }, { label: 'تلاش دوباره', kind: 'primary', onClick: async () => { await store.checkServer(); workspaceDialog(store, { reason }); } }] });
    return;
  }
  if (!s.claimed) {
    const name = input({ value: store.settings().operatorName || 'مسئول برگزاری', 'aria-label': 'نام شما' });
    const err = h('p.form-error', { role: 'alert' });
    modal({ title: 'روشن کردن فضای کار مشترک', body: h('div.stack',
      why,
      h('p', 'با یک کلیک، داده‌ی همین مرورگر (برنامه‌ها، کارها، فرم‌ها) روی سرور دانشگاه می‌رود و از این به بعد:'),
      h('ul.ticks', h('li', 'پیوند فرم‌ها برای مسئول دفتر و دیگران باز می‌شود، بی‌گذرواژه.'), h('li', 'پاسخ‌ها خودکار در «پرسش‌های مهم» جمع می‌شوند.'), h('li', 'هم‌تیمی‌ها با یک پیوند دعوت وارد می‌شوند و گفت‌وگوی تیم مشترک می‌شود.')),
      field('نام شما در سامانه', name),
      h('p.muted.small', 'یک «کلید بازیابی» به شما نشان داده می‌شود؛ آن را جایی امن نگه دارید تا روی دستگاه دیگر هم وارد شوید.'), err),
    actions: [{ label: 'بعداً' }, { label: 'روشن کن', kind: 'primary', onClick: async () => {
      err.textContent = '';
      try { await store.claim(name.value.trim()); }
      catch (e) { err.textContent = e.message; if (e.status === 409) { store.server.claimed = true; } return false; }
      setTimeout(() => showRecoveryKey(store), 250);
    } }] });
    return;
  }
  // Claimed, but this device is not in: invite link or recovery key.
  const key = input({ dir: 'ltr', placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX یا پیوند دعوت', 'aria-label': 'کلید یا پیوند دعوت' });
  const err = h('p.form-error', { role: 'alert' });
  modal({ title: 'ورود این دستگاه به فضای کار', body: h('div.stack', why,
    h('p', 'فضای کار مشترک ساخته شده است. پیوند دعوتی را که مدیر فرستاده باز کنید، یا کلید بازیابی مدیر را این‌جا بچسبانید.'),
    field('کلید بازیابی یا پیوند دعوت', key), err),
  actions: [{ label: 'انصراف' }, { label: 'ورود', kind: 'primary', onClick: async () => {
    err.textContent = '';
    const v = key.value.trim();
    const m = v.match(/join=([A-Za-z0-9_-]{16,64})/);
    try {
      if (m) { location.hash = '#join=' + m[1]; location.reload(); return true; }
      await store.recover(v, store.settings().operatorName || 'مدیر');
      toast('این دستگاه وارد فضای کار شد', 'ok');
    } catch (e) { err.textContent = e.message; return false; }
  } }] });
}

export function showRecoveryKey(store) {
  const k = store.recoveryKey;
  if (!k) return;
  modal({ title: 'فضای کار مشترک روشن شد', body: h('div.stack',
    h('p', 'این کلید بازیابی شماست. فقط همین یک بار نشان داده می‌شود. آن را در جای امنی (مثلاً یادداشت رمزدار گوشی) نگه دارید.'),
    h('div.keybox', h('code', { dir: 'ltr' }, k), h('button.btn.btn-sm', { onclick: () => copyText(k) }, icon('copy', 14), 'کپی')),
    h('p.muted.small', 'برای آوردن مسئول دفتر یا هم‌تیمی‌ها لازم نیست کلید را بدهید: از «تنظیمات و اعضا» برایشان پیوند دعوت بسازید.')),
  actions: [{ label: 'نگه داشتم', kind: 'primary' }], onClose: () => { store.recoveryKey = null; } });
}

/** Invite links card (settings). */
export function invitesCard(store) {
  const card = h('div.card', h('div.card-head', icon('users'), h('h3', 'اعضا و پیوند دعوت')));
  if (IS_LAB || store.mode !== 'online') {
    card.append(h('p.muted.small', 'وقتی فضای کار مشترک روشن شود، برای هر نفر یک پیوند دعوت می‌سازید. با باز کردن پیوند، دستگاهش یک سال وارد می‌ماند؛ گذرواژه‌ای در کار نیست.'),
      h('button.btn.btn-primary.btn-sm', { onclick: () => workspaceDialog(store) }, icon('globe', 16), 'روشن کردن فضای کار مشترک'));
    return card;
  }
  if (!['admin', 'manager'].includes(store.user?.role)) { card.append(h('p.muted', 'پیوند دعوت را مدیر سامانه می‌سازد.')); return card; }
  const list = h('div.list', h('p.muted.small', 'در حال بارگیری…'));
  const load = async () => {
    try {
      const r = await api('invite.list');
      list.replaceChildren(...(r.invites.length ? r.invites.map((iv) => h('div.li',
        h('span.li-main', h('b', iv.display), h('small', ROLE_TITLES[iv.role] + ' · ساخته‌شده ' + jshort(iv.created) + (iv.used ? ' · ' + fa(iv.used) + ' بار باز شده' : ' · هنوز باز نشده'))),
        h('button.icon-btn.sm', { 'aria-label': 'باطل کردن', title: 'باطل کردن پیوند و خارج کردن دستگاه‌ها', onclick: async () => {
          if (await confirmBox('پیوند «' + iv.display + '» باطل و دستگاه‌هایش خارج شوند؟', { ok: 'باطل کن', danger: true })) { await api('invite.revoke', { id: iv.id }); load(); }
        } }, icon('trash', 16))))
        : [h('p.muted.small', 'هنوز دعوتی نساخته‌اید.')]));
    } catch (e) { list.replaceChildren(h('p.form-error', e.message)); }
  };
  load();
  card.append(list, h('button.btn.btn-sm', { style: { marginTop: '10px' }, onclick: () => {
    const display = input({ placeholder: 'مثلاً: مسئول دفتر، یا نام هم‌تیمی' });
    const role = select([['director', 'مسئول دفتر (تأیید و تصمیم)'], ['team', 'عضو تیم'], ['manager', 'مدیر برنامه'], ['viewer', 'فقط مشاهده']], 'team');
    modal({ title: 'پیوند دعوت تازه', body: h('div.stack', field('نام نمایشی', display), field('نقش', role),
      h('p.muted.small', 'پیوند را فقط برای همان شخص بفرستید. هر وقت خواستید، باطلش کنید.')),
    actions: [{ label: 'انصراف' }, { label: 'ساخت و کپی پیوند', kind: 'primary', onClick: async () => {
      try {
        const r = await api('invite.create', { display: display.value.trim(), role: role.value });
        const url = new URL(pageUrl('app.html'), location.href).href + '#join=' + r.code;
        await copyText(url);
        toast('پیوند دعوت کپی شد', 'ok');
        load();
      } catch (e) { toast(e.message, 'error'); return false; }
    } }] });
  } }, icon('plus', 16), 'پیوند دعوت تازه'));
  return card;
}
