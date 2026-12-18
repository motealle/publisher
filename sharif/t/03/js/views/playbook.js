// Playbook: formats and their differences, lifecycle, roles, quality, catering, blind spots.
import { h, icon, fa, chip } from '../ui.js';
import { FORMATS, STAGES, ROLES, TASKS, RUBRIC, RUBRIC_PASS, CATERING, CATERING_QUALITY, BLIND_SPOTS, AGILE_TEAM, roleOf, stageOf } from '../catalog.js';
import { roleDialog } from './program-more.js';

const SECTIONS = [['formats', 'قالب‌ها و تفاوت‌ها'], ['flow', 'مسیر ۸ مرحله‌ای'], ['roles', 'نقش‌ها و دستورالعمل'], ['quality', 'تضمین کیفیت محتوا'], ['catering', 'پذیرایی'], ['blind', 'نقاط کور']];

export default function playbook({ query }) {
  const s = query.get('s') || 'formats';
  const body = { formats, flow, roles, quality, catering, blind }[s]?.() || formats();
  const el = h('div',
    h('div.page-head', h('div', h('h2', 'راهنمای برگزاری'), h('p', 'دانش مشترک تیم: هر نقش و هر مرحله دستورالعمل روشن دارد. سامانه کارها را از همین دانش می‌سازد.'))),
    h('nav.tabs', SECTIONS.map(([k, t]) => h('a' + (k === s ? '.active' : ''), { href: '#/playbook?s=' + k }, t))),
    body);
  return { el, title: 'راهنمای برگزاری' };
}

function formats() {
  return h('div.stack',
    h('div.table-wrap', h('table.tbl', h('thead', h('tr', ['قالب', 'اندازه', 'مدت', 'تعامل', 'خروجی', 'آماده‌سازی'].map((x) => h('th', x)))),
      h('tbody', FORMATS.map((f) => h('tr', h('td', h('b', f.icon + ' ' + f.title)), h('td', f.size), h('td', f.duration), h('td', f.interaction), h('td', f.output), h('td.num', fa(f.lead) + ' روز')))))),
    h('div.cards', FORMATS.map((f) => h('div.format-card', h('span.big', f.icon), h('h3', f.title), h('p', f.gist), h('small.muted', '💰 ' + f.pricing)))),
    h('div.card', h('div.card-head', icon('info'), h('h3', 'قاعده‌ی سرانگشتی انتخاب')),
      h('ul', h('li', 'می‌خواهید بفهمند؟ ', h('b', 'سمینار / وبینار')), h('li', 'می‌خواهید بتوانند؟ ', h('b', 'کارگاه / دوره')), h('li', 'می‌خواهید تصمیم بگیرند یا اجماع بسازند؟ ', h('b', 'نشست تخصصی / دلفی')),
        h('li', 'می‌خواهید دیده شوید و شبکه بسازید؟ ', h('b', 'همایش')), h('li', 'می‌خواهید نتیجه بگیرند؟ ', h('b', 'کارگاه + منتورینگ پس از آن')))));
}

function flow() {
  const span = 75 + 30;
  const pos = (d) => ((d + 75) / span) * 100;
  return h('div.stack',
    h('div.card', h('div.card-head', icon('route'), h('h3', 'گاه‌شمار مراحل نسبت به روز اجرا (D)')),
      h('div.gantt', STAGES.map((s) => h('div.gantt-row', h('span', s.title), h('div.gantt-track', h('i', { style: { insetInlineStart: pos(s.from) + '%', width: Math.max(1.2, pos(s.to) - pos(s.from)) + '%' } }), h('span.d0', { style: { insetInlineStart: pos(0) + '%' } }))))),
      h('p.hint', 'خط قرمز روز اجراست. برای قالب‌های کوتاه‌تر (مثل سمینار) زمان‌ها فشرده و برای همایش کشیده می‌شوند.')),
    STAGES.map((s, i) => h('div.card', h('div.card-head', h('span.chip.chip-brand', fa(i + 1)), h('h3', s.title)), h('p.goal', s.goal),
      h('div.list', TASKS.filter((t) => t.stage === s.key).map((t) => h('div.li', h('span.li-ic' + (t.approval ? '.warn' : ''), icon(t.approval ? 'gavel' : t.ess ? 'flag' : 'check', 16)),
        h('span.li-main', h('b', t.title), h('small', roleOf(t.role).title + ' · ' + (t.off === 0 ? 'روز اجرا' : t.off < 0 ? 'D-' + fa(-t.off) : 'D+' + fa(t.off)) + (t.ess ? ' · ضروری' : '')))))))));
}

function roles() {
  return h('div.stack',
    h('div.card', h('div.card-head', icon('bolt'), h('h3', 'تیم چابک پیشنهادی')),
      h('p.muted', 'برای دفتری با نیروی کم، ۴ نفر ثابت + مسئول دفتر کافی است. هر نفر چند «کلاه» دارد و نیروهای پروژه‌ای (مجری، فنی، عکاس، داوطلب) فقط در روزهای آخر اضافه می‌شوند. نظم پلتفرمی جای کمبود نیرو را پر می‌کند: هر کار مالک، موعد و تعریف «انجام‌شده» دارد.'),
      h('div.cards', AGILE_TEAM.map((t) => h('div.role', h('b', t.who), h('div.row', { style: { gap: '4px' } }, t.hats.map((k) => chip(roleOf(k).icon + ' ' + roleOf(k).title, 'brand'))))))),
    h('div.cards', ROLES.map((r) => h('div.role',
      h('div.role-top', h('span.role-emoji', r.icon), h('div', h('h3', r.title), r.core ? chip('هسته', 'ok') : chip('پروژه‌ای'))),
      h('p.small', r.mission),
      h('dl', h('dt', 'بازه'), h('dd', `D${r.from < 0 ? '-' + fa(-r.from) : '+' + fa(r.from)} تا D+${fa(r.to)}`), h('dt', 'حق‌الزحمه'), h('dd', r.pay), h('dt', 'پوشش'), h('dd', r.dress)),
      h('button.btn.btn-sm', { style: { justifySelf: 'start' }, onclick: () => roleDialog(r) }, 'دستورالعمل کامل')))));
}

function quality() {
  return h('div.stack',
    h('div.card', h('div.card-head', icon('shield'), h('h3', 'معیار ۶گانه‌ی سنجش سرفصل')),
      h('p.muted', `هر معیار ۰ تا ۲. پذیرش: حداقل ${fa(RUBRIC_PASS)} از ۱۲ و هیچ معیار صفر نباشد. دبیر علمی می‌سنجد و بازخورد محترمانه می‌دهد.`),
      h('div.list', RUBRIC.map((c, i) => h('div.li', h('span.li-ic', fa(i + 1)), h('span.li-main', h('b', c.title), h('small', c.q)))))),
    h('div.card', h('div.card-head', icon('route'), h('h3', 'سه جلسه‌ی پیش از اجرا')),
      h('div.list',
        h('div.li', h('span.li-ic', 'D-۲۱'), h('span.li-main', h('b', 'هم‌راستایی'), h('small', 'همه‌ی اساتید: سهم زمانی، پرهیز از هم‌پوشانی، یک مسئله‌ی مشترک.'))),
        h('div.li', h('span.li-ic', 'D-۱۴'), h('span.li-main', h('b', 'مرور تمرین‌ها'), h('small', 'هر تمرین روی یک نمونه‌ی واقعی سازمان هدف آزموده شود.'))),
        h('div.li', h('span.li-ic', 'D-۷'), h('span.li-main', h('b', 'تمرین کامل (Dry-run)'), h('small', 'با زمان‌سنج، اسلاید نهایی، لپ‌تاپ دوم و نسخه‌ی آفلاین.'))))),
    h('div.card', h('div.card-head', icon('chat'), h('h3', 'پیگیری با احترام')),
      h('ul', h('li', 'موعدها از ابتدا در «راهنمای استاد» گفته شود؛ پیگیری بعدی یادآوری توافق است، نه فشار.'), h('li', 'هر پیام یک پیشنهاد کمک دارد (نسخه‌ی اولیه هم کافی است).'), h('li', 'بازخورد سرفصل مشخص و با مثال باشد، نه کلی.'), h('li', 'پس از اجرا، نتیجه‌ی نظرسنجی همان جلسه برای استاد فرستاده شود.'))));
}

function catering() {
  return h('div.stack',
    h('div.table-wrap', h('table.tbl', h('thead', h('tr', ['زمان', 'اقلام', 'مقدار', 'نکته'].map((x) => h('th', x)))), h('tbody', CATERING.map((c) => h('tr', h('td', h('b', c.when)), h('td', c.items), h('td', c.per), h('td', c.note)))))),
    h('div.card', h('div.card-head', icon('shield'), h('h3', 'معیار کیفیت و محل تأمین')), h('div.list', CATERING_QUALITY.map((q) => h('div.li', h('span.li-ic.ok', icon('check', 16)), h('span.li-main', h('b', q))))),
      h('p.hint', 'پیشنهاد: از رستوران یا آشپزخانه‌ی طرف قرارداد دانشگاه با سابقه‌ی پذیرایی همایش استفاده کنید و دو تأمین‌کننده‌ی جایگزین در فهرست داشته باشید.')));
}

function blind() {
  return h('div.card', h('div.card-head', icon('alert'), h('h3', 'آنچه معمولاً دیده نمی‌شود و بعداً پشیمانی می‌آورد')),
    h('div.list', BLIND_SPOTS.map((b) => h('div.li', h('span.li-ic.warn', icon('alert', 16)), h('span.li-main', h('b', b))))));
}
