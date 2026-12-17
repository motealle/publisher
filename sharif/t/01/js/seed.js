// Sample data for the lab and first run. Names of instructors are fictional samples.
import { createProgram } from './model.js';
import { addDays, isoDay } from './ui.js';
import { templateForm } from './forms/engine.js';

export function seed(store) {
  const today = new Date();
  store.put('settings', {
    id: 'site',
    officeName: 'دفتر آینده‌پژوهی و نوآوری اجتماعی شریف',
    parent: 'مرکز خدمات فناوری دانشگاه صنعتی شریف',
    directorName: 'دکتر مصطفی تقوی',
    directorTitle: 'رئیس دفتر',
    operatorName: 'مدیر برنامه',
    tagline: 'دوره‌هایی که آینده را قابل‌فهم و قابل‌اقدام می‌کنند',
    phones: [{ label: 'دفتر', value: '۰۲۱-۰۰۰۰۰۰۰۰' }, { label: 'پاسخگوی ثبت‌نام', value: '۰۹۰۰۰۰۰۰۰۰۰' }],
    email: 'info@example.ir',
    address: 'تهران، خیابان آزادی، دانشگاه صنعتی شریف، مرکز خدمات فناوری',
    channels: { eitaa: '', bale: '', telegram: '', instagram: '', linkedin: '', site: '' },
    services: [
      { key: 'web', title: 'طراحی و توسعه‌ی سایت و سامانه' },
      { key: 'foresight', title: 'پروژه‌ی آینده‌پژوهی سازمانی' },
      { key: 'training', title: 'دوره‌ی توانمندسازی (کلاس، کارگاه، نشست…)' },
    ],
    intakePrefix: 'SFI-', intakeStart: 1001,
  });

  // 1) Surah cinema centre — main sample, mid-way.
  const p1 = createProgram(store, {
    title: 'آینده‌ی روایت: توانمندسازی مدیران تولید',
    subtitle: 'دوره‌ی سه‌جلسه‌ای آینده‌پژوهی و نوآوری در صنعت تصویر',
    format: 'course', date: addDays(today, 34), time: 'سه‌شنبه‌ها ۹ تا ۱۳',
    org: 'مرکز سینمایی سوره', audience: 'مدیران تولید، تهیه‌کنندگان و کارشناسان توسعه‌ی محتوا',
    problems: ['تغییر سریع ذائقه‌ی مخاطب و سکوهای نمایش', 'ورود هوش مصنوعی مولد به زنجیره‌ی تولید', 'تصمیم‌گیری سرمایه‌گذاری بدون تصویر روشن از آینده'],
    outcomes: ['ترسیم سه سناریوی آینده‌ی مصرف محتوای تصویری تا ۱۴۱۰', 'نقشه‌ی فرصت هوش مصنوعی در زنجیره‌ی تولید سوره', 'برنامه‌ی اقدام ۹۰ روزه برای یک پروژه‌ی واقعی'],
    valueLine: 'در سه جلسه، تیم تولید سوره آینده‌ی مخاطب را می‌بیند و برای یک پروژه‌ی واقعی برنامه‌ی اقدام می‌نویسد.',
    pricing: { model: 'package', package: 480000000, seat: 0, seats: 24, min: 15 },
    venue: { name: 'سالن جلسات مرکز خدمات فناوری شریف', address: 'دانشگاه صنعتی شریف', capacity: 30, map: '' },
    hue: 214,
  });
  Object.assign(store.get('programs', p1.id), {
    whyAttend: ['با چارچوب‌های روز آینده‌پژوهی، تصمیم‌های تولید را کم‌ریسک‌تر کنید', 'با پروژه‌ی واقعی خودتان تمرین کنید، نه مثال کتابی', 'با استادانی که هم در دانشگاه و هم در صنعت کار کرده‌اند گفت‌وگو کنید'],
    bring: ['یک پروژه‌ی در دست تولید یا ایده‌ی در حال بررسی', 'لپ‌تاپ یا تبلت (اختیاری)'],
    faq: [{ q: 'آیا گواهی داده می‌شود؟', a: 'بله، گواهی معتبر از مرکز خدمات فناوری دانشگاه صنعتی شریف برای حضور در هر سه جلسه.' }, { q: 'اگر یک جلسه غایب باشم؟', a: 'ضبط جلسه و جزوه در اختیارتان قرار می‌گیرد، اما گواهی نیاز به حضور کامل دارد.' }],
    published: true, slug: 'surah-future-narrative',
  });
  // progress: discover + design done, faculty half done
  const t1 = store.list('tasks', { pid: p1.id });
  for (const t of t1) {
    if (t.stage === 'discover' || t.stage === 'design') t.status = 'done';
    if (t.stage === 'faculty' && /فهرست کوتاه|تماس اول|تأیید فهرست/.test(t.title)) t.status = 'done';
    if (t.stage === 'faculty' && /حق‌الزحمه/.test(t.title)) t.status = 'doing';
    if (t.stage === 'promo' && /متن معرفی/.test(t.title)) t.status = 'doing';
    if (t.stage === 'promo' && /تأیید پوستر/.test(t.title)) t.status = 'review';
  }
  const owners = { lead: 'مدیر برنامه', chair: 'دکتر سارا امینی (دبیر علمی)', liaison: 'مدیر برنامه', ops: 'علی رضایی', marketing: 'نگار موسوی', designer: 'نگار موسوی', registrar: 'نگار موسوی', director: 'دکتر تقوی', finance: 'مدیر برنامه' };
  for (const t of t1) t.owner = owners[t.role] || '';
  const team1 = store.list('team', { pid: p1.id });
  const names = { lead: ['مدیر برنامه', 'confirmed'], chair: ['دکتر سارا امینی', 'confirmed'], ops: ['علی رضایی', 'confirmed'], marketing: ['نگار موسوی', 'asked'] };
  for (const m of team1) { const n = names[m.role]; if (n) { m.name = n[0]; m.status = n[1]; } }
  store.put('team', { pid: p1.id, role: 'host', name: '', status: 'needed', fee: 0 });

  const sp = (o) => store.put('speakers', { pid: p1.id, rubric: {}, history: [], ...o });
  sp({ name: 'دکتر حمید کریمی (نمونه)', affiliation: 'پژوهشگر آینده‌پژوهی رسانه', topic: 'سناریوهای آینده‌ی مصرف محتوای تصویری', reason: 'سابقه‌ی ۱۰ ساله در مطالعات مخاطب و دو پروژه‌ی سناریونویسی برای سازمان‌های رسانه‌ای', step: 'reviewed', fee: 60000000, rubric: { useful: 2, insight: 2, fit: 2, evidence: 1, practice: 2, output: 2 }, outline: 'روندهای کلان مخاطب\nعدم‌قطعیت‌های کلیدی\nتمرین ساخت سناریو\nپیامدها برای سبد تولید', sessionTitle: 'جلسه‌ی اول: آینده‌ی مخاطب' });
  sp({ name: 'مهندس لیلا صادقی (نمونه)', affiliation: 'مدیر نوآوری یک استودیوی پسا‌تولید', topic: 'هوش مصنوعی مولد در زنجیره‌ی تولید', reason: 'تجربه‌ی عملی پیاده‌سازی ابزارهای هوش مصنوعی در سه پروژه‌ی سینمایی', step: 'outline', fee: 50000000, outline: 'ابزارهای امروز\nنقشه‌ی زنجیره‌ی ارزش\nریسک‌های حقوقی و اخلاقی', sessionTitle: 'جلسه‌ی دوم: هوش مصنوعی و تولید' });
  sp({ name: 'دکتر رضا نوری (نمونه)', affiliation: 'مدرس نوآوری اجتماعی', topic: 'از بینش تا برنامه‌ی اقدام', reason: 'تسهیلگر کارگاه‌های طراحی راهبرد در چند نهاد فرهنگی', step: 'approached', fee: 45000000, nextFollow: addDays(today, -2), sessionTitle: 'جلسه‌ی سوم: برنامه‌ی اقدام ۹۰ روزه' });

  const b = (o) => store.put('budget', { pid: p1.id, qty: 1, status: 'estimate', ...o });
  b({ kind: 'revenue', cat: 'package', title: 'قرارداد سازمانی سوره', amount: 480000000, status: 'committed' });
  b({ kind: 'cost', cat: 'venue', title: 'سالن (۳ نوبت)', qty: 3, amount: 12000000 });
  b({ kind: 'cost', cat: 'catering', title: 'پذیرایی ۲۶ نفر × ۳ نوبت', qty: 78, amount: 450000 });
  b({ kind: 'cost', cat: 'promo', title: 'طراحی پوستر و کارت‌ها', amount: 15000000 });
  b({ kind: 'cost', cat: 'print', title: 'چاپ جزوه و کارت حضور', amount: 9000000 });
  b({ kind: 'cost', cat: 'cert', title: 'صدور گواهی', qty: 24, amount: 300000 });

  const ag = (o) => store.put('agenda', { pid: p1.id, day: 1, ...o });
  ag({ start: '08:30', dur: 30, kind: 'break', title: 'پذیرش و پذیرایی استقبال' });
  ag({ start: '09:00', dur: 15, kind: 'opening', title: 'خوشامد و هدف دوره — دکتر تقوی' });
  ag({ start: '09:15', dur: 75, kind: 'talk', title: 'آینده‌ی مخاطب: روندها و عدم‌قطعیت‌ها' });
  ag({ start: '10:30', dur: 20, kind: 'break', title: 'میان‌وعده' });
  ag({ start: '10:50', dur: 90, kind: 'workshop', title: 'تمرین: سه سناریو برای ۱۴۱۰' });
  ag({ start: '12:20', dur: 25, kind: 'poll', title: 'دلفی سریع و جمع‌بندی' });
  ag({ start: '12:45', dur: 15, kind: 'qa', title: 'پرسش و پاسخ و نظرسنجی پایانی' });

  store.put('decisions', { pid: p1.id, question: 'برای جلسه‌ی سوم کدام قالب را ترجیح می‌دهید؟', context: 'جلسه‌ی سوم خروجی اصلی دوره است. دو مسیر داریم.', options: [{ key: 'a', label: 'کارگاه تیمی روی پروژه‌ی واقعی سوره', note: 'خروجی ملموس؛ نیاز به ۲ تسهیلگر' }, { key: 'b', label: 'میزگرد با دو مدیر موفق صنعت', note: 'الهام‌بخش؛ خروجی کمتر' }], status: 'open', asked: isoDay(today) });
  store.put('decisions', { pid: p1.id, question: 'مبلغ قرارداد سازمانی', context: 'برآورد هزینه حدود ۲۲۰ میلیون تومان است.', options: [{ key: 'a', label: '۳۹۰ میلیون' }, { key: 'b', label: '۴۸۰ میلیون' }, { key: 'c', label: '۵۵۰ میلیون' }], status: 'decided', choice: 'b', comment: 'با گزینه‌ی دوم موافقم، به شرط گواهی معتبر.', decided: isoDay(addDays(today, -10)) });

  // 2) Tax & legal — early idea stage (suggested by the director).
  const p2 = createProgram(store, {
    title: 'آینده‌ی مالیات در عصر داده',
    subtitle: 'کارگاه آینده‌نگاری برای مدیران حوزه‌ی مالیاتی و حقوقی',
    format: 'workshop', date: addDays(today, 72), time: '۹ تا ۱۶',
    org: 'مجموعه‌ی مالیاتی و حقوقی (پیشنهاد دکتر)', audience: 'مدیران میانی، کارشناسان ارشد حقوقی و مالیاتی',
    problems: ['هوشمندسازی نظام مالیاتی و تغییر نقش کارشناس', 'ریسک‌های حقوقی داده و حریم خصوصی'],
    outcomes: ['نقشه‌ی روندهای تحول دیجیتال مالیات', 'سبد سه پروژه‌ی آزمایشی کم‌ریسک'],
    pricing: { model: 'package', package: 0, seat: 0, seats: 30, min: 15 },
    hue: 158,
  });
  store.put('decisions', { pid: p2.id, question: 'سازمان هدف دوم کدام باشد؟', context: 'سه گزینه در حوزه‌ی مالیات و حقوق داریم.', options: [{ key: 'a', label: 'سازمان امور مالیاتی (واحد آموزش)' }, { key: 'b', label: 'یک مؤسسه‌ی حقوقی بزرگ خصوصی' }, { key: 'c', label: 'معاونت حقوقی یک وزارتخانه' }], status: 'open', asked: isoDay(today) });
  for (const t of store.list('tasks', { pid: p2.id })) if (/گفت‌وگوی اکتشافی/.test(t.title)) t.status = 'doing';

  // 3) A finished webinar — shows the post-event stage.
  const p3 = createProgram(store, {
    title: 'آینده‌پژوهی برای مدیران: از روند تا تصمیم', subtitle: 'وبینار معرفی', format: 'webinar', date: addDays(today, -12), time: '۱۸ تا ۱۹:۳۰',
    org: 'عموم مدیران', audience: 'مدیران و کارشناسان برنامه‌ریزی', hue: 32,
  });
  for (const t of store.list('tasks', { pid: p3.id })) if (t.stage !== 'after' || /تشکر|تحلیل/.test(t.title)) t.status = 'done';
  store.patch('programs', p3.id, { manualSeats: 146, after: { thanks: 'done', materials: 'done', survey: 'doing' } }, { silent: true });

  // CRM
  const c = (o) => store.put('contacts', { tags: [], ...o });
  c({ name: 'مدیر آموزش سوره (نمونه)', org: 'مرکز سینمایی سوره', role: 'کارفرما', stage: 'client', phone: '', tags: ['سوره', 'تصمیم‌گیر'] });
  c({ name: 'مریم احمدی (نمونه)', org: 'شرکت دانش‌بنیان', role: 'شرکت‌کننده‌ی وبینار', stage: 'alumni', tags: ['آینده‌پژوهی'], notes: 'علاقه‌مند به دوره‌ی پیشرفته' });

  store.put('inquiries', { code: 'SFI-1001', service: 'training', name: 'حسین مرادی (نمونه)', org: 'یک بانک خصوصی', phone: '۰۹۱۲۰۰۰۰۰۰۰', message: 'برای ۴۰ مدیر میانی دوره‌ی آینده‌نگاری بانکداری می‌خواهیم.', status: 'new' });

  // Forms: public project intake, registration for Surah, end-of-course feedback for the webinar.
  const mk = (key, extra) => { const f = templateForm(key); delete f.id; return store.put('forms', { ...f, ...extra }); };
  mk('project-intake', { status: 'open', slug: 'project-intake', settings: { ...templateForm('project-intake').settings, numbering: { prefix: 'SFI-', start: 1002 } } });
  const reg = mk('course-registration', { pid: p1.id, status: 'open', slug: 'surah-registration', title: 'ثبت‌نام: آینده‌ی روایت' });
  const people = ['سینا کاظمی', 'الهام رستمی', 'پویا نادری', 'زهرا شریفی', 'محسن یزدانی', 'نیلوفر قاسمی', 'آرش فلاحی', 'مهسا توکلی', 'رضا اکبری'];
  people.forEach((n, i) => store.put('responses', { formId: reg.id, pid: p1.id, created: addDays(today, -9 + i) + 'T10:00:00Z', answers: { full_name: n + ' (نمونه)', mobile: '0912000000' + i, mode: i % 4 ? 'onsite' : 'online', certificate: 'yes' }, meta: {} }, { silent: true }));
  const fb = mk('course-feedback', { pid: p3.id, status: 'closed', slug: 'webinar-feedback', title: 'نظرسنجی وبینار آینده‌پژوهی' });
  [[5, 5, 10], [4, 4, 9], [5, 4, 9], [4, 3, 8], [3, 3, 6], [5, 5, 10], [4, 5, 9], [4, 4, 7], [5, 4, 10], [2, 3, 5], [4, 4, 8], [5, 5, 9]]
    .forEach(([a, b, n], i) => store.put('responses', { formId: fb.id, pid: p3.id, answers: { satisfaction: a, relevance: b, nps: n, keep_me: i % 3 ? 'yes' : 'no' }, meta: {} }, { silent: true }));

  for (const col of ['tasks', 'team', 'programs']) for (const r of store.list(col)) store.put(col, r, { silent: true });
}
