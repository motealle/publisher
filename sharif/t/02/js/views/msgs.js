// Ready-made messages for the focused program, grouped by stage; copy and paste into any messenger.
import { h, icon, fa, toast, copyText, empty } from '../ui.js';
import { STAGES, MESSAGES, RESPONDENTS } from '../catalog.js';
import { focusProgram, fillMessage, currentStage } from '../model.js';

let who = '';

export default function msgs({ store, render }) {
  const p = focusProgram(store);
  if (!p) return { el: h('div.card', empty('برنامه‌ای انتخاب نشده')), title: 'پیام‌های آماده' };
  const cur = currentStage(store, p.id);
  const filter = h('div.seg', { role: 'group', 'aria-label': 'گیرنده' },
    [['', 'همه'], ...Object.entries(RESPONDENTS).filter(([k]) => MESSAGES.some((m) => m.to === k)).map(([k, r]) => [k, r.short])].map(([k, t]) =>
      h('button' + (who === k ? '.on' : ''), { 'aria-pressed': String(who === k), onclick: () => { who = k; render(); } }, t)));
  const el = h('div.stack',
    h('p.muted', 'متن‌ها با اطلاعات «' + p.title + '» پر شده‌اند. «کپی» را بزنید و در ایتا، بله، پیامک یا ایمیل بچسبانید؛ نیازی به اتصال سامانه‌ی پیامک نیست.'),
    filter,
    STAGES.map((s) => {
      const list = MESSAGES.filter((m) => m.stage === s.key && (!who || m.to === who));
      if (!list.length) return null;
      return h('section.msg-group' + (s.key === cur.key ? '.cur' : ''), { style: { '--c': s.color } },
        h('h2', h('span.spp-n.sm', fa(s.n)), s.title, s.key === cur.key ? h('small.now-chip', 'مرحله‌ی فعلی') : null),
        h('div.msg-grid', list.map((m) => {
          const text = fillMessage(store, p, m.key);
          return h('article.msg',
            h('header', h('b', m.title), h('small', 'برای: ' + RESPONDENTS[m.to].title)),
            h('pre', text),
            h('button.btn.btn-sm', { onclick: async () => { await copyText(text); toast('کپی شد', 'ok'); } }, icon('copy', 16), 'کپی متن'));
        })));
    }));
  return { el, title: 'پیام‌های آماده' };
}
