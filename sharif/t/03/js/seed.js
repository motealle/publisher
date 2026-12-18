// Sample data for the lab and first run (02): a simulated, realistic course for the staff of
// Soore cinema organisation, at the "important questions → proposal → contract" point.
// All names, numbers and contacts are samples, marked with «(نمونه)».
import { createProgram } from './model.js';
import { addDays } from './ui.js';
import { templateForm } from './forms/engine.js';

const o = (value, label) => ({ value, label });

export function seed(store) {
  const today = new Date();
  store.put('settings', {
    id: 'site',
    officeName: 'دفتر آینده‌پژوهی و نوآوری‌های اجتماعی شریف',
    officeShort: 'آینده‌پژوهی شریف',
    intro: 'دفتری در دانشگاه صنعتی شریف که با روش‌های آینده‌پژوهی و نوآوری اجتماعی، به سازمان‌ها کمک می‌کند آینده را روشن‌تر ببینند و امروز بهتر تصمیم بگیرند.',
    mission: 'پیوند دانش دانشگاهی با تصمیم‌های واقعی سازمان‌ها و جامعه، از راه دوره‌های توانمندسازی، پروژه‌های آینده‌نگاری و آزمایشگاه‌های نوآوری اجتماعی.',
    sitePeople: [],
    parent: 'مرکز خدمات فناوری دانشگاه صنعتی شریف',
    directorName: 'مسئول دفتر',
    directorTitle: 'مسئول دفتر آینده‌پژوهی',
    operatorName: 'مسئول برگزاری',
    appTitle: 'سامانه‌ی مدیریت فرایند برگزاری کارگاه',
    tagline: 'هر برنامه یک چرخه‌ی نُه‌مرحله‌ای؛ سامانه نشان می‌دهد کجاییم و قدم بعد چیست.',
    phones: [{ label: 'دفتر', value: '۰۲۱-۰۰۰۰۰۰۰۰ (نمونه)' }],
    email: 'info@example.ir',
    address: 'تهران، خیابان آزادی، دانشگاه صنعتی شریف، مرکز خدمات فناوری',
    channels: { eitaa: '', bale: '', telegram: '', instagram: '', linkedin: '', site: '' },
    services: [
      { key: 'training', title: 'دوره‌ی توانمندسازی (کلاس، کارگاه، نشست…)' },
      { key: 'foresight', title: 'پروژه‌ی آینده‌پژوهی سازمانی' },
    ],
    intakePrefix: 'SFI-', intakeStart: 1001,
    showMoneyToAll: false,
  });

  // 1) Soore — the first real course, simulated at day D-58.
  const date = addDays(today, 58);
  const p1 = createProgram(store, {
    title: 'آینده‌پژوهی و نوآوری در تولید محتوای تصویری',
    subtitle: 'دوره‌ی توانمندسازی کادر سازمان سینمایی سوره (شبیه‌سازی)',
    format: 'course', date, time: 'سه‌شنبه‌ها ۹ تا ۱۳',
    org: 'سازمان سینمایی سوره', audience: 'کادر مدیریتی و کارشناسی: مدیران تولید، کارشناسان توسعه‌ی محتوا، روابط عمومی',
    problems: ['تغییر سریع ذائقه‌ی مخاطب و سکوهای نمایش', 'ورود هوش مصنوعی مولد به زنجیره‌ی تولید', 'تصمیم سرمایه‌گذاری بدون تصویر روشن از آینده'],
    outcomes: ['سه سناریوی آینده‌ی مصرف محتوای تصویری تا ۱۴۱۰', 'نقشه‌ی فرصت هوش مصنوعی در زنجیره‌ی تولید سوره', 'برنامه‌ی اقدام ۹۰ روزه برای یک پروژه‌ی واقعی'],
    valueLine: 'در سه جلسه، کادر سوره آینده‌ی مخاطب را می‌بیند و برای یک پروژه‌ی واقعی برنامه‌ی اقدام می‌نویسد.',
    pricing: { model: 'package', package: 420000000, seat: 0, seats: 20, min: 12 },
    venue: { name: 'سالن آموزش سازمان سوره (پیشنهادی)', address: 'تهران', capacity: 30, map: '' },
    filming: 'pending',
    deal: {
      contact: { name: 'سرپل سازمان (نمونه)', title: 'مدیر آموزش و توسعه‌ی منابع انسانی', phone: '' },
      amount: 420000000, sessions: '۳ جلسه‌ی ۴ ساعته', hours: 12, capacity: 20,
      step: 'meeting', steps: { contact: addDays(today, -12), meeting: addDays(today, -5) },
      notes: 'مبلغ، پیشنهاد اولیه‌ی تیم است و پس از پاسخ «پرسش‌های مهم» نهایی می‌شود. طرف قرارداد احتمالاً مرکز خدمات فناوری دانشگاه.',
    },
  });
  Object.assign(store.get('programs', p1.id), {
    whyAttend: ['تصمیم‌های تولید را با تصویر روشن‌تری از آینده بگیرید', 'روی پروژه‌ی واقعی سوره تمرین کنید، نه مثال کتابی', 'زبان مشترک آینده‌نگاری در کادر سازمان'],
    bring: ['یک پروژه‌ی در دست تولید یا ایده‌ی در حال بررسی'],
    faq: [{ q: 'گواهی داده می‌شود؟', a: 'بله، گواهی دانشگاه برای حضور در هر سه جلسه.' }],
    slug: 'soore-staff-course', siteMode: 'teaser',
  });
  const done = /سرپل ارتباطی|جلسه‌ی آشنایی|جمع‌بندی مسئله/;
  for (const t of store.list('tasks', { pid: p1.id })) {
    if (t.stage === 'discover' && done.test(t.title)) t.status = 'done';
    if (/ارسال پرسش‌های مهم/.test(t.title)) t.status = 'doing';
    if (/پیش‌نویس سرفصل/.test(t.title)) t.status = 'doing';
  }
  const owners = { lead: 'مسئول برگزاری', chair: 'دبیر علمی (نمونه)', liaison: 'مسئول برگزاری', finance: 'مرکز خدمات فناوری', director: 'مسئول دفتر', ops: 'مسئول اجرایی (نمونه)', marketing: 'مسئول محتوا (نمونه)' };
  for (const t of store.list('tasks', { pid: p1.id })) t.owner = owners[t.role] || '';

  const sp = (x) => store.put('speakers', { pid: p1.id, rubric: {}, history: [], ...x });
  sp({ name: 'دکتر حمید کریمی (نمونه)', affiliation: 'پژوهشگر آینده‌پژوهی رسانه', topic: 'سناریوهای آینده‌ی مصرف محتوای تصویری', reason: 'سابقه‌ی مطالعات مخاطب و پروژه‌ی سناریونویسی برای نهادهای فرهنگی', step: 'candidate', fee: 0 });
  sp({ name: 'مهندس لیلا صادقی (نمونه)', affiliation: 'مدیر نوآوری یک استودیوی پساتولید', topic: 'هوش مصنوعی مولد در زنجیره‌ی تولید', reason: 'تجربه‌ی عملی به‌کارگیری ابزارهای هوش مصنوعی در تدوین و جلوه‌های ویژه', step: 'candidate', fee: 0 });

  const b = (x) => store.put('budget', { pid: p1.id, qty: 1, status: 'estimate', ...x });
  b({ kind: 'revenue', cat: 'package', title: 'قرارداد سازمانی سوره (پیشنهادی)', amount: 420000000 });
  b({ kind: 'cost', cat: 'fee', title: 'حق‌الزحمه‌ی اساتید (۱۲ ساعت)', qty: 12, amount: 8000000 });
  b({ kind: 'cost', cat: 'catering', title: 'پذیرایی ۲۲ نفر × ۳ نوبت', qty: 66, amount: 450000 });
  b({ kind: 'cost', cat: 'tech', title: 'تصویربرداری (در صورت تأیید)', amount: 35000000 });
  b({ kind: 'cost', cat: 'print', title: 'جزوه و کارت حضور', amount: 8000000 });
  b({ kind: 'cost', cat: 'cert', title: 'صدور گواهی', qty: 20, amount: 300000 });

  const ag = (x) => store.put('agenda', { pid: p1.id, day: 1, ...x });
  ag({ start: '08:45', dur: 15, kind: 'break', title: 'پذیرش و پذیرایی استقبال' });
  ag({ start: '09:00', dur: 15, kind: 'opening', title: 'خوشامد و هدف دوره' });
  ag({ start: '09:15', dur: 75, kind: 'talk', title: 'آینده‌ی مخاطب: روندها و عدم‌قطعیت‌ها' });
  ag({ start: '10:30', dur: 20, kind: 'break', title: 'میان‌وعده' });
  ag({ start: '10:50', dur: 100, kind: 'workshop', title: 'تمرین: سه سناریو برای ۱۴۱۰ روی پروژه‌ی واقعی' });
  ag({ start: '12:30', dur: 30, kind: 'qa', title: 'جمع‌بندی، پرسش و پاسخ و نظرسنجی' });

  // Forms of the Soore course, each with its respondent.
  const mk = (key, extra) => { const f = templateForm(key); delete f.id; return store.put('forms', { ...f, templateKey: key, ...extra }); };
  const iq = templateForm('important');
  iq.questions.unshift(
    { id: 'focus', type: 'choice', section: 'هدف', goesTo: 'طراحی برنامه ← محور و سرفصل', title: 'موضوع محوری دوره‌ی سوره کدام باشد؟', required: true, other: true,
      options: [o('audience', 'آینده‌ی روایت و مخاطب'), o('ai', 'هوش مصنوعی مولد در زنجیره‌ی تولید'), o('both', 'ترکیب هر دو، با تمرین روی پروژه‌ی واقعی سوره (پیشنهاد تیم)')] },
    { id: 'contact', type: 'choice', section: 'هدف', goesTo: 'پیشنهاد و قرارداد ← سرپل', title: 'سرپل ارتباطی با سوره', required: true,
      options: [o('you', 'خودم معرفی می‌کنم'), o('team', 'تیم از مسیر آموزش سوره پیدا کند (پیشنهاد تیم)'), o('person', 'فرد مشخصی را در نظر دارم')] },
    { id: 'contact_name', type: 'text', section: 'هدف', goesTo: 'افراد و ارتباطات', title: 'نام و سمت آن فرد', required: true, when: { all: [{ q: 'contact', op: 'eq', value: 'person' }] } },
    { id: 'timing', type: 'choice', section: 'قالب و زمان', goesTo: 'پرونده‌ی برنامه ← تاریخ (همه‌ی موعدها جابه‌جا می‌شوند)', title: 'بازه‌ی برگزاری', required: true,
      options: [o('bahman', 'بهمن ۱۴۰۵ (پیشنهاد تیم)'), o('esfand', 'اسفند ۱۴۰۵'), o('farvardin', 'پس از نوروز ۱۴۰۶')] },
    { id: 'venue', type: 'choice', section: 'قالب و زمان', goesTo: 'آماده‌سازی اجرا ← محل', title: 'محل برگزاری', required: true,
      options: [o('soore', 'سازمان سوره؛ حضور کادر آسان‌تر است (پیشنهاد تیم)'), o('sharif', 'دانشگاه شریف'), o('mix', 'جلسه‌ی اول شریف، بقیه سوره')] },
  );
  // Keep the paper order: goal → format and time → faculty → money → media → way of working.
  const order = ['goal', 'focus', 'contact', 'contact_name', 'format', 'timing', 'venue', 'capacity'];
  iq.questions.sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
  const iqForm = store.put('forms', { ...iq, id: undefined, templateKey: 'important', respondent: 'office', pid: p1.id, status: 'draft', slug: 'soore-decisions',
    title: 'فرم تصمیم‌گیری کلی: دوره‌ی کادر سازمان سینمایی سوره',
    description: 'برای شروع رسمی دوره‌ی کادر سوره، به نظر شما درباره‌ی چند موضوع کلیدی نیاز داریم تا پیشنهاد و قرارداد آماده شود. گزینه‌ی «پیشنهاد تیم» جمع‌بندی ماست؛ اگر موافقید همان را انتخاب کنید.' });
  mk('needs-assessment', { pid: p1.id, status: 'open', slug: 'soore-needs', respondent: 'client', title: 'نیازسنجی دوره: سازمان سینمایی سوره' });
  mk('speaker-onboarding', { pid: p1.id, status: 'open', slug: 'soore-speaker-onboarding', respondent: 'speaker', title: 'آماده‌سازی استاد: دوره‌ی کادر سوره' });
  mk('course-registration', { pid: p1.id, status: 'draft', slug: 'soore-registration', respondent: 'participant', title: 'ثبت‌نام: دوره‌ی کادر سوره' });
  mk('course-feedback', { pid: p1.id, status: 'draft', slug: 'soore-feedback', respondent: 'participant', title: 'نظرسنجی پایان دوره‌ی کادر سوره' });
  void iqForm;

  const c = (x) => store.put('contacts', { tags: [], ...x });
  c({ name: 'سرپل سازمان سوره (نمونه)', org: 'سازمان سینمایی سوره', role: 'مدیر آموزش', stage: 'lead', phone: '', tags: ['سوره', 'سرپل'] });

  // Team conversation (sample).
  const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
  const chat = (x) => store.put('chat', { pid: p1.id, ...x });
  chat({ who: 'مسئول برگزاری', text: 'فرم تصمیم‌گیری کلی دوره‌ی سوره آماده‌ی بازبینی است. بعد از بازبینی پیوندش را برای مسئول دفتر می‌فرستم.', at: ago(190) });
  chat({ who: 'دبیر علمی (نمونه)', text: 'پیش‌نویس سرفصل جلسه‌ی دوم را در کارها گذاشتم؛ لطفاً تا پنجشنبه نظر بدهید.', at: ago(75) });

  // 2) An early idea, to show switching programs.
  const p2 = createProgram(store, {
    title: 'آینده‌ی مالیات در عصر داده', subtitle: 'کارگاه آینده‌نگاری برای مدیران حوزه‌ی مالیاتی (ایده)',
    format: 'workshop', date: addDays(today, 95), time: '۹ تا ۱۶',
    org: 'یک مجموعه‌ی مالیاتی و حقوقی (نمونه)', audience: 'مدیران میانی و کارشناسان ارشد',
    pricing: { model: 'package', package: 0, seat: 0, seats: 30, min: 15 },
  });
  for (const t of store.list('tasks', { pid: p2.id })) if (/سرپل ارتباطی/.test(t.title)) t.status = 'doing';

  const nf = templateForm('project-intake');
  store.put('forms', { ...nf, id: undefined, status: 'open', slug: 'project-intake', templateKey: 'project-intake', respondent: 'client', settings: { ...nf.settings, numbering: { prefix: 'SFI-', start: 1001 } } });

  for (const col of ['tasks', 'team', 'programs']) for (const r of store.list(col)) store.put(col, r, { silent: true });
}
