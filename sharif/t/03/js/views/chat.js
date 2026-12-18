// Team conversation (03): one channel per program plus «عمومی». Messages sync through the shared
// workspace (polled every 20 s); in a lab/local browser they stay on this device.
import { h, icon, fa, avatar, timeAgo, jdate, toast, empty } from '../ui.js';
import { IS_LAB } from '../api.js';
import { focusProgram } from '../model.js';
import { stageOf } from '../catalog.js';

const SEEN_KEY = 'sharif-chat-seen';

export function unreadCount(store) {
  let seen = '';
  try { seen = localStorage.getItem(SEEN_KEY) || ''; } catch {}
  const me = store.whoami();
  return store.list('chat', (m) => (m.at || '') > seen && m.who !== me).length;
}

export default function chat({ store, parts, render }) {
  const focus = focusProgram(store);
  const channel = parts[1] || focus?.id || 'all';
  const programs = store.list('programs', (p) => p.status !== 'archived').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const msgs = store.list('chat', (m) => (channel === 'all' ? !m.pid : m.pid === channel)).sort((a, b) => (a.at || '').localeCompare(b.at || ''));
  try { localStorage.setItem(SEEN_KEY, new Date().toISOString()); } catch {}
  const me = store.whoami();

  const chan = (id, title, sub, color) => {
    const n = store.list('chat', (m) => (id === 'all' ? !m.pid : m.pid === id)).length;
    return h('a.chan' + (id === channel ? '.on' : ''), { href: '#/chat/' + id, style: color ? { '--c': color } : null },
      h('i.chan-dot'), h('span', h('b', title), sub ? h('small', sub) : null), n ? h('em', fa(n)) : null);
  };
  const list = h('nav.chan-list', { 'aria-label': 'گفت‌وگوها' },
    chan('all', 'عمومی', 'همه‌ی تیم'),
    programs.map((p) => chan(p.id, p.title, p.org || '', null)));

  let lastDay = '';
  const thread = h('div.chat-thread', { 'aria-live': 'polite' },
    msgs.length ? msgs.map((m) => {
      const day = (m.at || '').slice(0, 10);
      const sep = day !== lastDay ? h('div.chat-day', jdate(day)) : null;
      lastDay = day;
      const task = m.task ? store.get('tasks', m.task) : null;
      return [sep, h('div.cmsg' + (m.who === me ? '.mine' : ''),
        m.who === me ? null : avatar(m.who, null, 30),
        h('div.cbubble',
          m.who === me ? null : h('b', m.who),
          h('p', m.text),
          task ? h('a.ctask', { href: '#/p/' + task.pid + '/tasks', style: { '--c': stageOf(task.stage).color } }, icon('kanban', 12), task.title) : null,
          h('small', timeAgo(m.at))))];
    }) : h('div.chat-empty', empty('هنوز پیامی نیست', 'اولین پیام را بنویسید: یک خبر، یک پرسش یا یک «انجام شد».')));

  const box = h('textarea.inp.chat-input', { rows: 1, placeholder: 'پیام به ' + (channel === 'all' ? 'همه‌ی تیم' : 'تیم این برنامه') + '…', 'aria-label': 'متن پیام', 'data-bind': 'chat-box' });
  const send = () => {
    const text = box.value.trim();
    if (!text) return;
    store.put('chat', { pid: channel === 'all' ? null : channel, who: me, text: text.slice(0, 2000), at: new Date().toISOString() });
    box.value = '';
  };
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  box.addEventListener('input', () => { box.style.height = 'auto'; box.style.height = Math.min(160, box.scrollHeight) + 'px'; });

  const note = IS_LAB || store.mode !== 'online'
    ? h('p.chat-note', icon('info', 14), 'پیام‌ها فعلاً فقط روی همین دستگاه ذخیره می‌شوند. با روشن کردن «فضای کار مشترک»، همه‌ی تیم آن‌ها را می‌بینند.')
    : h('p.chat-note', icon('check', 14), 'همه‌ی اعضای فضای کار این گفت‌وگو را می‌بینند. هر ۲۰ ثانیه به‌روز می‌شود.');

  const cur = channel === 'all' ? null : store.get('programs', channel);
  const el = h('div.chat',
    list,
    h('section.chat-main',
      h('header.chat-head', h('b', cur ? cur.title : 'عمومی'), h('small', fa(msgs.length) + ' پیام')),
      thread,
      h('div.chat-compose', box, h('button.btn.btn-primary', { onclick: send, 'aria-label': 'فرستادن' }, icon('send', 18))),
      note));
  return {
    el, title: 'گفت‌وگوی تیم', noTitle: true,
    mounted: () => { thread.scrollTop = thread.scrollHeight; },
  };
}
