// Domain knowledge of the office: formats, lifecycle stages, roles, task templates,
// speaker pipeline, quality rubric, approvals, catering and promotion kit.
// Offsets are days relative to the event day (D = 0). Baseline lead time = 60 days;
// tasks are scaled to each format's lead time (see scaleOffset).

export const FORMATS = [
  { key: 'workshop', title: 'کارگاه', icon: '🛠️', lead: 45, size: '۱۲ تا ۳۰ نفر', duration: '۴ تا ۱۶ ساعت (۱ تا ۲ روز)', interaction: 'خیلی زیاد',
    gist: 'یادگیری با انجام دادن. شرکت‌کننده روی مسئله‌ی واقعی خودش تمرین می‌کند و با یک خروجی ملموس بیرون می‌رود.',
    output: 'بوم، نقشه، طرح اقدام یا نمونه‌ی ساخته‌شده', pricing: 'بسته‌ی سازمانی یا هر نفر؛ بالاترین ارزش به‌ازای ساعت' },
  { key: 'seminar', title: 'سمینار', icon: '🎤', lead: 30, size: '۳۰ تا ۱۵۰ نفر', duration: '۲ تا ۴ ساعت', interaction: 'کم تا متوسط (پرسش و پاسخ)',
    gist: 'انتقال بینش و چارچوب از یک یا چند متخصص. تمرکز روی فهم و الهام است، نه مهارت عملی.',
    output: 'فهم مشترک، اسلایدها و جمع‌بندی', pricing: 'ارزان یا رایگان؛ ابزار جذب مخاطب برای دوره‌های بعد' },
  { key: 'conference', title: 'همایش', icon: '🏛️', lead: 90, size: '۱۵۰ نفر به بالا', duration: '۱ تا ۲ روز، چند پنل موازی یا پیاپی',
    interaction: 'شبکه‌سازی و پنل', gist: 'رویداد بزرگ با چند سخنران، پنل و بخش شبکه‌سازی. برای اعتبار برند و جمع کردن ذی‌نفعان یک حوزه.',
    output: 'بیانیه، کتابچه، شبکه‌ی ارتباطی و پوشش رسانه‌ای', pricing: 'حامی مالی + بلیت؛ پرهزینه‌ترین قالب' },
  { key: 'course', title: 'دوره', icon: '📚', lead: 45, size: '۱۵ تا ۴۰ نفر', duration: 'چند جلسه در چند هفته (۱۲ تا ۴۰ ساعت)', interaction: 'زیاد، با تکلیف',
    gist: 'مسیر یادگیری چندجلسه‌ای با سرفصل منسجم، تکلیف بین جلسات و ارزیابی پایانی. مناسب توانمندسازی سازمان‌ها.',
    output: 'مهارت پایدار، پروژه‌ی پایانی و گواهی', pricing: 'بسته‌ی سازمانی؛ پایه‌ی اصلی درآمد' },
  { key: 'class', title: 'کلاس', icon: '🧑‍🏫', lead: 21, size: '۱۰ تا ۳۰ نفر', duration: 'یک جلسه‌ی ۱.۵ تا ۳ ساعته (معمولاً عضوی از یک دوره)', interaction: 'متوسط',
    gist: 'واحد آموزشی یک‌جلسه‌ای با هدف یادگیری مشخص. چند کلاس پشت‌سرهم یک دوره می‌سازند.',
    output: 'یک مهارت یا مفهوم مشخص', pricing: 'به‌عنوان بخشی از دوره' },
  { key: 'webinar', title: 'وبینار', icon: '💻', lead: 21, size: 'نامحدود (معمولاً ۵۰ تا ۵۰۰)', duration: '۱ تا ۲ ساعت', interaction: 'کم (چت و نظرسنجی)',
    gist: 'سمینار برخط. کم‌هزینه و سریع، برای معرفی یک موضوع و جذب ثبت‌نام دوره‌های حضوری.',
    output: 'ضبط جلسه و فهرست علاقه‌مندان', pricing: 'رایگان یا ارزان' },
  { key: 'roundtable', title: 'نشست تخصصی / میزگرد', icon: '🗣️', lead: 21, size: '۸ تا ۲۰ نفر', duration: '۲ تا ۳ ساعت', interaction: 'گفت‌وگوی برابر',
    gist: 'گفت‌وگوی هدایت‌شده میان صاحب‌نظران و مدیران درباره‌ی یک مسئله یا آینده‌ی یک حوزه. مناسب دلفی و سناریونویسی.',
    output: 'گزارش سیاستی، سناریو یا اجماع', pricing: 'دعوتی؛ ارزش در شبکه و گزارش است' },
  { key: 'bootcamp', title: 'بوت‌کمپ', icon: '⚡', lead: 60, size: '۲۰ تا ۶۰ نفر', duration: '۳ تا ۱۰ روز فشرده', interaction: 'بسیار زیاد',
    gist: 'دوره‌ی فشرده‌ی تمام‌وقت با منتورها و پروژه‌ی تیمی. برای تحول سریع مهارت یک گروه.',
    output: 'پروژه‌ی تیمی و ارائه‌ی پایانی', pricing: 'بالا؛ نیاز به منتور و فضای چندروزه' },
  { key: 'school', title: 'مدرسه‌ی فصلی', icon: '🏫', lead: 75, size: '۳۰ تا ۸۰ نفر', duration: '۳ تا ۷ روز', interaction: 'ترکیبی',
    gist: 'ترکیب درس، کارگاه، بازدید و شبکه‌سازی حول یک موضوع کلان در یک بازه‌ی فشرده.',
    output: 'گواهی، شبکه‌ی هم‌دوره‌ای‌ها و پروژه', pricing: 'متوسط تا بالا؛ حامی مالی مفید است' },
  { key: 'mentoring', title: 'منتورینگ / کلینیک', icon: '🧭', lead: 14, size: '۱ تا ۸ نفر در هر نوبت', duration: 'نوبت‌های ۴۵ تا ۹۰ دقیقه', interaction: 'فردی',
    gist: 'هم‌نشینی فرد یا تیم با متخصص روی مسئله‌ی خودشان. بهترین ادامه‌ی پس از کارگاه.',
    output: 'راه‌حل یا نقشه‌ی راه اختصاصی', pricing: 'ساعتی یا بسته؛ حاشیه‌ی سود خوب' },
];
export const formatOf = (key) => FORMATS.find((f) => f.key === key) || FORMATS[0];

// Nine stages = one full turn of the colour wheel. Each colour means one stage and nothing else;
// red is reserved for the live day. Status is never shown by hue (done = filled, late = ink, waiting = dashed).
export const STAGES = [
  { key: 'discover', n: 1, title: 'ارتباط و نیازسنجی', short: 'نیازسنجی', icon: 'target', from: -80, to: -62, color: '#6e4ee0',
    goal: 'سرپل ارتباطی در سازمان هدف پیدا شود، مسئله‌ی واقعی آن‌ها روشن شود و ارزش دوره در یک جمله قابل گفتن باشد.' },
  { key: 'design', n: 2, title: 'طراحی و پرسش‌های مهم', short: 'طراحی', icon: 'sparkle', from: -64, to: -52, color: '#1f78d1',
    goal: 'عنوان، قالب، سرفصل، مبلغ، زمان و تصویربرداری با پاسخ مسئول دفتر به «پرسش‌های مهم» روشن شود.' },
  { key: 'deal', n: 3, title: 'پیشنهاد و قرارداد', short: 'قرارداد', icon: 'wallet', from: -54, to: -40, color: '#0b93a6',
    goal: 'پیشنهاد رسمی (سرفصل، مبلغ، زمان) ارسال، نامه‌ی درخواست برگزاری دریافت و قرارداد امضا شود.' },
  { key: 'faculty', n: 4, title: 'اساتید و آنبوردینگ', short: 'اساتید', icon: 'mic', from: -48, to: -30, color: '#0e9a6c',
    goal: 'اساتید تأیید شده‌اند، حق‌الزحمه توافق شده و فرم آنبوردینگ (پروفایل، نیازمندی‌ها، فایل‌ها) پر شده است.' },
  { key: 'content', n: 5, title: 'محتوا و کیفیت', short: 'محتوا', icon: 'shield', from: -32, to: -7, color: '#5f9d16',
    goal: 'سرفصل‌ها با معیار کیفیت تأیید، اسلایدها دریافت و جلسه‌ی تمرین برگزار شده است.' },
  { key: 'promo', n: 6, title: 'اطلاع‌رسانی و ثبت‌نام', short: 'ثبت‌نام', icon: 'megaphone', from: -30, to: -1, color: '#cf9a00',
    goal: 'فهرست شرکت‌کنندگان از سازمان رسیده یا ثبت‌نام به حداقل ظرفیت رسیده و یادآوری‌ها رفته است.' },
  { key: 'ready', n: 7, title: 'آماده‌سازی اجرا', short: 'آماده‌سازی', icon: 'checks', from: -14, to: -1, color: '#e8670e',
    goal: 'محل، پذیرایی، فنی، تصویربرداری، تیم اجرا و برنامه‌ی دقیقه‌به‌دقیقه آماده و تمرین شده است.' },
  { key: 'live', n: 8, title: 'روز اجرا', short: 'اجرا', icon: 'flag', from: 0, to: 0, color: '#dc1f33',
    goal: 'برنامه سر وقت و با کیفیت اجرا و بازخورد گرفته شد.' },
  { key: 'after', n: 9, title: 'پسانشست و تسویه', short: 'پسانشست', icon: 'award', from: 1, to: 30, color: '#b02f9b',
    goal: 'گواهی و جزوه تحویل، بازخورد تحلیل، قرارداد تسویه و پیشنهاد ادامه‌ی همکاری ارسال شد.' },
];
export const stageOf = (key) => STAGES.find((s) => s.key === key) || STAGES[0];

// ---------------------------------------------------------------------------
// Roles. `core` = minimum agile team (5 people wear all hats).
export const ROLES = [
  { key: 'director', title: 'مسئول دفتر آینده‌پژوهی', icon: '🎓', core: true, from: -75, to: 30, 
    mission: 'تصمیم‌های کلیدی را می‌گیرد، کیفیت را تضمین و دوره را در شبکه‌ی خود معرفی می‌کند.',
    duties: ['تأیید عنوان، قالب، قیمت و اساتید', 'تأیید بودجه و پوستر', 'افتتاحیه یا اختتامیه‌ی کوتاه', 'معرفی دوره به مدیران سازمان هدف'],
    pay: 'بدون حق‌الزحمه‌ی اجرایی؛ در صورت تدریس، طبق نرخ استاد', dress: 'رسمی', needs: ['میز تصمیم در سامانه', 'خلاصه‌ی یک‌صفحه‌ای هر دوره'], mergeWith: [] },
  { key: 'lead', title: 'مسئول برگزاری', icon: '🧭', core: true, from: -75, to: 30,
    mission: 'مالک کل فرایند از ایده تا پسانشست؛ زمان‌بندی، تیم، بودجه و ارتباط با مسئول دفتر و سازمان هدف.',
    duties: ['طراحی مشترک با مسئول دفتر', 'پیگیری روزانه‌ی کانبان', 'مذاکره با سازمان هدف', 'جلسه‌ی هفتگی ۲۰ دقیقه‌ای تیم', 'گزارش وضعیت به مسئول دفتر'],
    pay: 'درصدی از حاشیه‌ی سود (پیشنهاد: ۱۰ تا ۱۵٪) یا مبلغ ثابت به‌ازای هر دوره', dress: 'رسمی-راحت', needs: ['دسترسی کامل سامانه', 'خط تلفن پاسخگو'], mergeWith: ['finance'] },
  { key: 'chair', title: 'دبیر علمی', icon: '🧠', core: true, from: -60, to: 7,
    mission: 'کیفیت محتوا را مهندسی می‌کند: سرفصل‌ها را با معیار می‌سنجد، اساتید را هم‌راستا و جلسه‌ی تمرین را هدایت می‌کند.',
    duties: ['نوشتن مسئله و خروجی یادگیری', 'پیشنهاد اساتید و دلیل انتخاب', 'ارزیابی سرفصل با معیار ۶گانه', 'هدایت جلسه‌ی هم‌راستایی و تمرین', 'طراحی آزمون/نظرسنجی'],
    pay: 'مبلغ ثابت به‌ازای هر دوره + ۱۰٪ حق‌الزحمه‌ی تدریس در صورت ارائه', dress: 'رسمی', needs: ['دسترسی به پرونده‌ی اساتید', 'فرم‌ساز'], mergeWith: ['liaison', 'host'] },
  { key: 'liaison', title: 'مسئول ارتباط با اساتید', icon: '🤝', core: false, from: -50, to: 7,
    mission: 'تماس محترمانه و پیگیری منظم با اساتید تا تأیید، قرارداد، دریافت سرفصل، اسلاید و حضور.',
    duties: ['تماس اول و ارسال دعوت‌نامه', 'پیگیری سرفصل و اسلاید طبق موعد', 'ارسال راهنمای استاد', 'هماهنگی ایاب‌وذهاب و پذیرایی استاد'],
    pay: 'ساعتی یا ثابت؛ معمولاً با دبیر علمی ادغام می‌شود', dress: 'رسمی-راحت', needs: ['قالب پیام‌های محترمانه', 'وضعیت هر استاد'], mergeWith: ['chair', 'lead'] },
  { key: 'ops', title: 'مسئول اجرایی', icon: '📦', core: true, from: -30, to: 3,
    mission: 'هر چیزی که فیزیکی است: محل، پذیرایی، چاپ، تجهیزات، تیم روز اجرا و برنامه‌ی دقیقه‌به‌دقیقه.',
    duties: ['رزرو و بازدید محل', 'انتخاب و تست پذیرایی', 'چاپ کارت، بنر و گواهی', 'چیدمان سالن', 'هدایت تیم روز اجرا'],
    pay: 'ثابت به‌ازای هر رویداد (بسته به تعداد روز)', dress: 'یکدست تیم (پیراهن/مانتوی سرمه‌ای + کارت شناسایی)', needs: ['فهرست تأمین‌کنندگان', 'تنخواه'], mergeWith: ['catering', 'av'] },
  { key: 'marketing', title: 'مسئول تبلیغات و محتوا', icon: '📣', core: true, from: -35, to: 14,
    mission: 'داستان دوره را می‌سازد: متن، پوستر، کلیپ، صفحه‌ی دوره و انتشار در کانال‌ها و پیگیری ثبت‌نام.',
    duties: ['نوشتن متن معرفی و کپشن‌ها', 'سفارش پوستر و کلیپ', 'انتشار برنامه‌ریزی‌شده (D-21, D-7, D-3, D-1)', 'گزارش ثبت‌نام روزانه', 'پوشش و جمع‌بندی پس از رویداد'],
    pay: 'ثابت + پاداش در صورت عبور از هدف ثبت‌نام', dress: 'یکدست تیم', needs: ['هویت بصری دفتر', 'دسترسی کانال‌ها'], mergeWith: ['designer', 'registrar'] },
  { key: 'designer', title: 'طراح گرافیک', icon: '🎨', core: false, from: -30, to: -7,
    mission: 'پوستر، استوری، کارت استاد، بنر، اسلاید قالب و گواهی را با هویت بصری یکدست طراحی می‌کند.',
    duties: ['پوستر مربع و استوری', 'کارت معرفی هر استاد', 'قالب اسلاید', 'طرح گواهی'], pay: 'بسته‌ای (پروژه‌ای)', dress: '—', needs: ['متن نهایی و عکس باکیفیت اساتید'], mergeWith: ['marketing'] },
  { key: 'registrar', title: 'مسئول ثبت‌نام و پاسخگویی', icon: '☎️', core: false, from: -30, to: 30,
    mission: 'پاسخ به پرسش‌ها، ثبت‌نام، پیگیری پرداخت، یادآوری، پذیرش روز اجرا و پیگیری گواهی.',
    duties: ['پاسخ در کمتر از ۴ ساعت کاری', 'یادآوری D-3 و D-1', 'میز پذیرش', 'ثبت حضور', 'پیگیری صدور گواهی'],
    pay: 'ساعتی یا ثابت', dress: 'یکدست تیم', needs: ['فهرست ثبت‌نام', 'پاسخ پرسش‌های پرتکرار'], mergeWith: ['marketing', 'ops'] },
  { key: 'host', title: 'مجری', icon: '🎙️', core: false, from: -7, to: 0,
    mission: 'ریتم برنامه را نگه می‌دارد، اساتید را معرفی می‌کند و زمان را مدیریت می‌کند.',
    duties: ['متن معرفی هر استاد', 'اعلام قوانین و برنامه', 'مدیریت پرسش و پاسخ', 'اعلام نظرسنجی پایانی'], pay: 'ثابت به‌ازای هر نوبت', dress: 'رسمی', needs: ['برنامه‌ی دقیقه‌به‌دقیقه', 'میکروفون بی‌سیم', 'زمان‌سنج'], mergeWith: ['chair'] },
  { key: 'av', title: 'مسئول فنی صوت و تصویر', icon: '🔌', core: false, from: -3, to: 0,
    mission: 'پروژکتور، صدا، اینترنت، ضبط و پخش برخط بدون خطا.',
    duties: ['تست کامل D-1', 'لپ‌تاپ دوم و نسخه‌ی آفلاین اسلایدها', 'ضبط جلسه', 'کنترل صدا در طول برنامه'], pay: 'ثابت روزانه', dress: 'مشکی ساده', needs: ['فهرست تجهیزات', 'برق اضطراری'], mergeWith: ['ops'] },
  { key: 'media', title: 'عکاس / فیلم‌بردار', icon: '📷', core: false, from: 0, to: 3,
    mission: 'ثبت لحظه‌های کلیدی برای گزارش، کلیپ جمع‌بندی و تبلیغ دوره‌ی بعد.',
    duties: ['فهرست نماهای لازم', 'عکس از هر استاد و میز کار گروهی', 'ارسال منتخب تا D+2'], pay: 'روزانه یا پروژه‌ای', dress: 'مشکی ساده', needs: ['رضایت‌نامه‌ی تصویربرداری'], mergeWith: [] },
  { key: 'catering', title: 'مسئول پذیرایی', icon: '☕', core: false, from: -10, to: 0,
    mission: 'پذیرایی به‌موقع، تمیز و متناسب با برنامه؛ هماهنگ با تأمین‌کننده‌ی مطمئن.',
    duties: ['انتخاب منو و تست نمونه', 'سفارش و تأیید تعداد D-2', 'تحویل T-30 دقیقه', 'جمع‌آوری'], pay: 'معمولاً با مسئول اجرایی ادغام', dress: 'یکدست تیم', needs: ['فهرست رژیم‌های خاص'], mergeWith: ['ops'] },
  { key: 'finance', title: 'مسئول مالی و قرارداد', icon: '🧾', core: false, from: -45, to: 30,
    mission: 'قرارداد اساتید و سازمان هدف، فاکتور، کسورات و پرداخت‌ها.',
    duties: ['قرارداد با سازمان هدف', 'قرارداد/تفاهم با اساتید', 'صدور فاکتور', 'پرداخت حق‌الزحمه تا D+15'], pay: 'از کادر مرکز خدمات فناوری', dress: '—', needs: ['اطلاعات حساب و کد ملی اساتید (محرمانه)'], mergeWith: ['lead'] },
  { key: 'facilitator', title: 'تسهیلگر / منتور', icon: '🧩', core: false, from: -7, to: 7,
    mission: 'هدایت کار گروهی در کارگاه، کمک به تیم‌ها و پیگیری پروژه پس از دوره.',
    duties: ['آشنایی با تمرین‌ها در جلسه‌ی تمرین', 'هدایت یک میز', 'بازخورد به تیم‌ها'], pay: 'ساعتی', dress: 'رسمی-راحت', needs: ['راهنمای تمرین'], mergeWith: [] },
  { key: 'usher', title: 'راهنما / داوطلب', icon: '🙋', core: false, from: -1, to: 0,
    mission: 'خوشامد، راهنمایی، کمک به پذیرش و نظم سالن.', duties: ['خوشامد در ورودی', 'راهنمایی به سالن', 'توزیع بسته'], pay: 'داوطلبانه + گواهی همکاری', dress: 'یکدست تیم', needs: ['توجیه ۱۵ دقیقه‌ای'], mergeWith: [] },
];
export const roleOf = (key) => ROLES.find((r) => r.key === key) || { key, title: key, icon: '•' };

// Agile coverage: who wears which hats when the team is small.
export const AGILE_TEAM = [
  { who: 'مدیر برنامه', hats: ['lead', 'finance', 'liaison'] },
  { who: 'دبیر علمی', hats: ['chair', 'host', 'facilitator'] },
  { who: 'مسئول اجرایی', hats: ['ops', 'catering', 'av', 'usher'] },
  { who: 'مسئول تبلیغات', hats: ['marketing', 'designer', 'registrar', 'media'] },
  { who: 'مسئول دفتر', hats: ['director'] },
];

// ---------------------------------------------------------------------------
// Task templates. off = due day relative to D. ess = essential (gate).
// form = form template the task is done with (who fills it: RESPONDENTS); go = section of the app to open;
// opt = 'filming' tasks only count when filming is approved.
export const TASKS = [
  // 1 discover
  { stage: 'discover', title: 'یافتن سرپل ارتباطی در سازمان هدف (نام، سمت، راه تماس)', role: 'lead', off: -78, ess: true, go: 'deal', msg: 'contact-intro' },
  { stage: 'discover', title: 'جلسه‌ی آشنایی و گفت‌وگوی نیازسنجی با سرپل', role: 'lead', off: -74, ess: true, msg: 'meeting-request' },
  { stage: 'discover', title: 'فرم نیازسنجی برای مدیران سازمان هدف', role: 'chair', off: -70, ess: false, form: 'needs-assessment' },
  { stage: 'discover', title: 'جمع‌بندی مسئله و «ارزش دوره در یک جمله»', role: 'chair', off: -65, ess: true, go: 'p:design' },
  // 2 design
  { stage: 'design', title: 'ارسال پرسش‌های مهم برای مسئول دفتر', role: 'lead', off: -63, ess: true, form: 'important', msg: 'iq-send', go: 'desk' },
  { stage: 'design', title: 'جلسه‌ی همفکری با مسئول دفتر (عنوان، قالب، اساتید)', role: 'lead', off: -60, ess: true, go: 'desk' },
  { stage: 'design', title: 'پیش‌نویس سرفصل و خروجی‌های یادگیری', role: 'chair', off: -58, ess: true, go: 'p:design' },
  { stage: 'design', title: 'برآورد بودجه و سناریوی مبلغ', role: 'lead', off: -57, ess: true, go: 'p:budget' },
  { stage: 'design', title: 'تصمیم تصویربرداری (نیاز به تأیید مسئول دفتر)', role: 'director', off: -55, ess: true, approval: true, go: 'desk' },
  { stage: 'design', title: 'تأیید عنوان، سرفصل، مبلغ و زمان', role: 'director', off: -53, ess: true, approval: true, go: 'desk' },
  // 3 deal
  { stage: 'deal', title: 'ارسال پیشنهاد رسمی: سرفصل، مبلغ، زمان و ظرفیت', role: 'lead', off: -52, ess: true, go: 'deal', msg: 'proposal' },
  { stage: 'deal', title: 'پیگیری پاسخ سازمان و اصلاح پیشنهاد', role: 'lead', off: -49, ess: true, go: 'deal', msg: 'proposal-nudge' },
  { stage: 'deal', title: 'دریافت نامه‌ی درخواست برگزاری از سازمان', role: 'lead', off: -47, ess: true, go: 'deal', msg: 'request-letter' },
  { stage: 'deal', title: 'تعیین تاریخ «برو/نرو» و شرط لغو', role: 'lead', off: -46, ess: false, go: 'deal' },
  { stage: 'deal', title: 'پیش‌نویس قرارداد (طرف دانشگاه)', role: 'finance', off: -45, ess: true, go: 'deal' },
  { stage: 'deal', title: 'امضای قرارداد', role: 'finance', off: -42, ess: true, go: 'deal', msg: 'contract-nudge' },
  { stage: 'deal', title: 'دریافت پیش‌پرداخت یا تعهد پرداخت', role: 'finance', off: -40, ess: false, go: 'deal' },
  // 4 faculty
  { stage: 'faculty', title: 'فهرست کوتاه اساتید با دلیل انتخاب', role: 'chair', off: -50, ess: true, go: 'p:faculty' },
  { stage: 'faculty', title: 'تأیید فهرست اساتید', role: 'director', off: -47, ess: true, approval: true, go: 'desk' },
  { stage: 'faculty', title: 'تماس اول و دعوت‌نامه‌ی رسمی', role: 'liaison', off: -45, ess: true, go: 'p:faculty', msg: 'invite' },
  { stage: 'faculty', title: 'توافق حق‌الزحمه و ثبت در بودجه', role: 'lead', off: -40, ess: true, go: 'p:faculty' },
  { stage: 'faculty', title: 'فرم آنبوردینگ استاد: پروفایل کارگاه، نیازمندی‌ها، فایل‌ها', role: 'liaison', off: -38, ess: true, form: 'speaker-onboarding', msg: 'onboarding' },
  { stage: 'faculty', title: 'دریافت رزومه، عکس باکیفیت و معرفی کوتاه', role: 'liaison', off: -35, ess: true, go: 'p:faculty' },
  // 5 content
  { stage: 'content', title: 'دریافت سرفصل اولیه از همه‌ی اساتید', role: 'liaison', off: -30, ess: true, go: 'p:faculty', msg: 'nudge' },
  { stage: 'content', title: 'ارزیابی سرفصل‌ها با معیار ۶گانه', role: 'chair', off: -27, ess: true, go: 'p:faculty' },
  { stage: 'content', title: 'جلسه‌ی هم‌راستایی اساتید (پرهیز از هم‌پوشانی)', role: 'chair', off: -21, ess: true },
  { stage: 'content', title: 'دریافت اسلاید و جزوه‌ی نهایی', role: 'liaison', off: -10, ess: true, msg: 'files-nudge' },
  { stage: 'content', title: 'آزمون یا نظرسنجی‌های خلال دوره', role: 'chair', off: -9, ess: false, go: 'p:forms' },
  { stage: 'content', title: 'جلسه‌ی تمرین (Dry-run) با زمان‌سنج', role: 'chair', off: -7, ess: true },
  // 6 promo
  { stage: 'promo', title: 'متن معرفی، «چرا شرکت کنم» و پرسش‌های پرتکرار', role: 'marketing', off: -30, ess: true, go: 'p:promo' },
  { stage: 'promo', title: 'پوستر و کارت معرفی اساتید', role: 'designer', off: -26, ess: true, go: 'p:promo' },
  { stage: 'promo', title: 'تأیید پوستر و متن', role: 'director', off: -24, ess: true, approval: true, go: 'desk' },
  { stage: 'promo', title: 'فرم ثبت‌نام و صفحه‌ی شرکت‌کنندگان', role: 'marketing', off: -22, ess: true, form: 'course-registration', go: 'p:page' },
  { stage: 'promo', title: 'ارسال فرم ثبت‌نام برای منابع انسانی سازمان', role: 'lead', off: -20, ess: true, msg: 'hr-registration' },
  { stage: 'promo', title: 'بررسی حداقل ظرفیت و تصمیم برو/نرو', role: 'lead', off: -10, ess: true },
  { stage: 'promo', title: 'یادآوری D-3 و D-1 به شرکت‌کنندگان', role: 'registrar', off: -1, ess: true, msg: 'reminder' },
  // 7 ready
  { stage: 'ready', title: 'بازدید محل و تأیید چیدمان', role: 'ops', off: -14, ess: true },
  { stage: 'ready', title: 'پذیرایی: انتخاب و تست نمونه', role: 'ops', off: -10, ess: true },
  { stage: 'ready', title: 'تصویربرداری: فیلم‌بردار، فهرست نماها و رضایت‌نامه', role: 'media', off: -8, ess: true, opt: 'filming', msg: 'filming' },
  { stage: 'ready', title: 'برنامه‌ی دقیقه‌به‌دقیقه (Run of show)', role: 'lead', off: -7, ess: true, go: 'p:agenda' },
  { stage: 'ready', title: 'تأیید برنامه‌ی نهایی', role: 'director', off: -6, ess: true, approval: true, go: 'desk' },
  { stage: 'ready', title: 'چاپ کارت حضور، بنر و گواهی', role: 'ops', off: -4, ess: false },
  { stage: 'ready', title: 'توجیه تیم اجرا (نقش، پوشش، زمان حضور)', role: 'ops', off: -2, ess: true, msg: 'team-brief' },
  { stage: 'ready', title: 'تست فنی کامل در محل', role: 'av', off: -1, ess: true },
  // 8 live
  { stage: 'live', title: 'حضور تیم T-90 دقیقه و چک‌لیست صبح', role: 'ops', off: 0, ess: true },
  { stage: 'live', title: 'پذیرش و ثبت حضور', role: 'registrar', off: 0, ess: true },
  { stage: 'live', title: 'تصویربرداری طبق فهرست نماها', role: 'media', off: 0, ess: true, opt: 'filming' },
  { stage: 'live', title: 'نظرسنجی پایانی (QR روی پرده)', role: 'host', off: 0, ess: true, form: 'course-feedback' },
  // 9 after
  { stage: 'after', title: 'پیام تشکر، اسلایدها و جزوه', role: 'registrar', off: 1, ess: true, msg: 'thanks-participants' },
  { stage: 'after', title: 'تحلیل نظرسنجی و گزارش یک‌صفحه‌ای', role: 'chair', off: 5, ess: true, go: 'p:after' },
  { stage: 'after', title: 'تشکر رسمی از اساتید و پرداخت حق‌الزحمه', role: 'finance', off: 7, ess: true, msg: 'thanks' },
  { stage: 'after', title: 'تدوین و تحویل فیلم', role: 'media', off: 10, ess: true, opt: 'filming' },
  { stage: 'after', title: 'صدور و تحویل گواهی', role: 'registrar', off: 10, ess: true },
  { stage: 'after', title: 'صورت‌حساب نهایی و تسویه‌ی قرارداد', role: 'finance', off: 14, ess: true, go: 'deal', msg: 'invoice' },
  { stage: 'after', title: 'پیشنهاد گام بعد به سازمان (دوره‌ی پیشرفته / منتورینگ)', role: 'lead', off: 16, ess: true, msg: 'next-offer' },
];

// Who fills a form. Shown on every form, in the stage panel and on the A4 checklist.
export const RESPONDENTS = {
  office: { title: 'مسئول دفتر آینده‌پژوهی', short: 'مسئول دفتر' },
  lead: { title: 'مسئول برگزاری', short: 'مسئول برگزاری' },
  client: { title: 'سرپل سازمان کارفرما', short: 'سرپل سازمان' },
  speaker: { title: 'استاد', short: 'استاد' },
  participant: { title: 'شرکت‌کنندگان', short: 'شرکت‌کننده' },
  team: { title: 'تیم اجرا', short: 'تیم' },
};
export const FORM_RESPONDENT = {
  'important': 'office', 'needs-assessment': 'client', 'speaker-onboarding': 'speaker',
  'course-registration': 'participant', 'course-feedback': 'participant',
};

// Contract track: the essentials that must stay in sight until the contract is signed.
export const DEAL_STEPS = [
  { key: 'contact', title: 'سرپل ارتباطی پیدا شد' },
  { key: 'meeting', title: 'جلسه‌ی نیازسنجی' },
  { key: 'syllabus', title: 'پیشنهاد سرفصل آماده' },
  { key: 'price', title: 'مبلغ تعیین شد' },
  { key: 'proposal', title: 'پیشنهاد رسمی ارسال شد' },
  { key: 'request', title: 'نامه‌ی درخواست رسید' },
  { key: 'draft', title: 'پیش‌نویس قرارداد' },
  { key: 'signed', title: 'قرارداد امضا شد' },
  { key: 'prepay', title: 'پیش‌پرداخت' },
];
export const dealIndex = (k) => DEAL_STEPS.findIndex((s) => s.key === k);

// Ready-to-copy messages. Placeholders are filled from the focused program (see model.fillMessage).
export const MESSAGES = [
  { key: 'contact-intro', stage: 'discover', to: 'client', title: 'معرفی و درخواست آشنایی با سرپل سازمان',
    text: 'سلام و احترام،\nاز {office} تماس می‌گیرم. در حال طراحی یک دوره‌ی کاربردی آینده‌پژوهی و نوآوری برای {org} هستیم و دوست داریم پیش از هر چیز نیاز واقعی همکاران شما را بشنویم. اگر صلاح بدانید، یک گفت‌وگوی ۳۰ دقیقه‌ای حضوری یا تلفنی در روزهای آینده داشته باشیم.\nبا سپاس، {sender}' },
  { key: 'meeting-request', stage: 'discover', to: 'client', title: 'تأیید جلسه‌ی نیازسنجی',
    text: 'سلام مجدد،\nسپاس از وقتی که گذاشتید. برای جلسه‌ی نیازسنجی سه پرسش را همراه می‌آورم:\n۱) مهم‌ترین مسئله‌ی امروز همکاران شما چیست؟\n۲) پس از دوره، چه کاری را باید بهتر انجام دهند؟\n۳) چه کسانی و چند نفر در دوره شرکت می‌کنند؟\nزمان پیشنهادی: {meetingDate}. اگر مناسب نیست، بفرمایید.' },
  { key: 'iq-send', stage: 'design', to: 'office', title: 'ارسال پرسش‌های مهم برای مسئول دفتر',
    text: 'سلام و احترام،\nبرای شروع رسمی «{program}» به نظر شما درباره‌ی چند موضوع کلیدی نیاز داریم. پیشنهاد تیم کنار هر پرسش آمده است؛ اگر موافقید، همان را انتخاب کنید. چند دقیقه بیشتر وقت نمی‌گیرد:\n{link}\nسپاسگزارم، {sender}' },
  { key: 'proposal', stage: 'deal', to: 'client', title: 'ارسال پیشنهاد رسمی به سازمان',
    text: 'سلام و احترام،\nپیرو گفت‌وگوی قبلی، پیشنهاد {office} برای برگزاری «{program}» به شرح زیر تقدیم می‌شود:\n• مخاطب: {audience}\n• قالب و زمان: {sessions}، {when}\n• ظرفیت: {capacity} نفر\n• مبلغ کل: {amount}\n• گواهی: {cert}\nسرفصل پیشنهادی پیوست است. خوشحال می‌شویم اگر نظر یا اصلاحی دارید بفرمایید تا نامه‌ی درخواست برگزاری و قرارداد را آماده کنیم.\nبا سپاس، {sender}' },
  { key: 'proposal-nudge', stage: 'deal', to: 'client', title: 'پیگیری محترمانه‌ی پیشنهاد',
    text: 'سلام، وقت بخیر.\nخواستم بپرسم پیشنهاد «{program}» به دستتان رسید و آیا نکته یا پرسشی هست که تکمیلش کنیم؟ برای اینکه زمان {when} برای همکاران شما محفوظ بماند، اگر تا {replyBy} خبر بدهید ممنون می‌شوم.' },
  { key: 'request-letter', stage: 'deal', to: 'client', title: 'درخواست نامه‌ی رسمی برگزاری',
    text: 'سلام و احترام،\nسپاس از تأیید شما. برای شروع کار اداری، لطفاً نامه‌ی درخواست برگزاری «{program}» را خطاب به {office} (با ذکر عنوان، زمان، تعداد نفرات و مبلغ {amount}) ارسال بفرمایید. پیش‌نویس قرارداد بلافاصله پس از دریافت نامه آماده می‌شود.' },
  { key: 'contract-nudge', stage: 'deal', to: 'client', title: 'پیگیری امضای قرارداد',
    text: 'سلام، وقت بخیر.\nپیش‌نویس قرارداد «{program}» خدمتتان ارسال شده است. اگر اصلاحی لازم است بفرمایید؛ در غیر این صورت، با امضای آن تا {replyBy} برنامه‌ریزی اساتید و محل قطعی می‌شود.' },
  { key: 'invite', stage: 'faculty', to: 'speaker', title: 'دعوت از استاد',
    text: 'سلام و احترام،\n{office} در حال طراحی «{program}» برای {org} است. با توجه به تجربه‌ی ارزشمند شما، بسیار خوشحال می‌شویم ارائه‌ی بخشی از این برنامه را بپذیرید. زمان پیشنهادی {when} است. اگر اجازه بدهید، توضیح کامل را تلفنی عرض کنم.\nبا سپاس، {sender}' },
  { key: 'onboarding', stage: 'faculty', to: 'speaker', title: 'ارسال فرم آنبوردینگ استاد',
    text: 'سلام و احترام،\nسپاس از پذیرش شما. برای اینکه همه‌چیز با آرامش آماده شود، لطفاً این فرم کوتاه را پر بفرمایید (پروفایل کارگاه، نیازمندی‌های فنی و پیوند فایل ارائه):\n{link}\nموعد سرفصل اولیه: {outlineDue} · موعد فایل نهایی: {contentDue}\nهر زمان مناسب نبود، بفرمایید تا هماهنگ کنیم.' },
  { key: 'nudge', stage: 'content', to: 'speaker', title: 'یادآوری محترمانه‌ی سرفصل',
    text: 'سلام، وقت بخیر.\nفقط برای هماهنگی تیم یادآوری می‌کنم که سرفصل جلسه‌ی شما برای «{program}» را تا {outlineDue} لازم داریم تا با سایر بخش‌ها هم‌راستا شود. اگر نسخه‌ی اولیه هم آماده باشد، کمک بزرگی است. سپاسگزارم.' },
  { key: 'files-nudge', stage: 'content', to: 'speaker', title: 'یادآوری فایل نهایی ارائه',
    text: 'سلام، وقت بخیر.\nبرای چاپ جزوه و آماده‌سازی سالن، فایل نهایی ارائه‌ی شما را تا {contentDue} لازم داریم. پیوند بارگذاری در همان فرم آنبوردینگ است:\n{link}\nسپاس از همراهی شما.' },
  { key: 'hr-registration', stage: 'promo', to: 'client', title: 'ارسال فرم ثبت‌نام برای منابع انسانی',
    text: 'سلام و احترام،\nفرم ثبت‌نام «{program}» آماده است. لطفاً برای همکاران معرفی‌شده ارسال بفرمایید تا اطلاعات و نیازهایشان پیش از دوره به دست ما برسد:\n{link}\nزمان: {when} · محل: {venue}' },
  { key: 'reminder', stage: 'promo', to: 'participant', title: 'یادآوری به شرکت‌کنندگان',
    text: 'سلام، وقت بخیر.\nیادآوری «{program}»: {when}، {venue}.\nلطفاً ۱۵ دقیقه زودتر تشریف بیاورید. یک مسئله یا پروژه‌ی واقعی از کارتان را همراه داشته باشید؛ تمرین‌ها روی همان انجام می‌شود.\nمنتظر دیدارتان هستیم.' },
  { key: 'filming', stage: 'ready', to: 'team', title: 'هماهنگی تصویربرداری',
    text: 'سلام،\nبرای «{program}» در {when} تصویربرداری داریم (با تأیید مسئول دفتر). فهرست نماها: افتتاحیه، هر استاد (۲ دقیقه)، کار گروهی، جمع‌بندی و عکس گروهی. رضایت‌نامه‌ی تصویر پیش از شروع از اساتید گرفته می‌شود. لطفاً ساعت حضور و تجهیزات را تأیید کنید.' },
  { key: 'team-brief', stage: 'ready', to: 'team', title: 'توجیه تیم اجرا',
    text: 'سلام دوستان،\nبرنامه‌ی «{program}» در {when}، {venue}.\nحضور تیم: ۹۰ دقیقه پیش از شروع. پوشش: یکدست تیم با کارت شناسایی. هر نفر نقش خودش را در برنامه‌ی دقیقه‌به‌دقیقه ببیند. هر مشکلی پیش آمد، اول به مسئول اجرایی خبر بدهید.' },
  { key: 'thanks-participants', stage: 'after', to: 'participant', title: 'تشکر و ارسال جزوه',
    text: 'سلام،\nاز همراهی شما در «{program}» سپاسگزاریم. اسلایدها و جزوه از این پیوند در دسترس است: {link}\nگواهی‌ها پس از صدور اطلاع‌رسانی می‌شود.' },
  { key: 'thanks', stage: 'after', to: 'speaker', title: 'تشکر از استاد',
    text: 'سلام و احترام،\nاز ارائه‌ی ارزشمند شما در «{program}» صمیمانه سپاسگزاریم. خلاصه‌ی بازخورد شرکت‌کنندگان را به‌زودی خدمتتان می‌فرستیم. امیدواریم همکاری ادامه پیدا کند.' },
  { key: 'invoice', stage: 'after', to: 'client', title: 'ارسال صورت‌حساب نهایی',
    text: 'سلام و احترام،\nبا سپاس از همکاری، صورت‌حساب نهایی «{program}» به مبلغ {amount} و گزارش برگزاری پیوست است. خواهشمندیم ترتیب تسویه را طبق قرارداد بدهید.' },
  { key: 'next-offer', stage: 'after', to: 'client', title: 'پیشنهاد گام بعد',
    text: 'سلام و احترام،\nبر اساس بازخورد همکاران شما در «{program}»، دو گام بعدی پیشنهاد می‌کنیم: (۱) کلینیک منتورینگ برای اجرای برنامه‌های اقدام، (۲) دوره‌ی پیشرفته‌ی سناریونویسی. اگر مایل باشید، جلسه‌ی کوتاهی برای بررسی هماهنگ کنیم.' },
];

export function scaleOffset(off, lead = 60) {
  if (off >= 0) return off;
  return Math.round(off * Math.min(1.5, Math.max(0.35, lead / 60)));
}

// ---------------------------------------------------------------------------
export const SPEAKER_STEPS = [
  { key: 'candidate', title: 'نامزد', hint: 'دلیل انتخاب را بنویسید' },
  { key: 'approached', title: 'تماس اول', hint: 'دعوت‌نامه ارسال شد' },
  { key: 'agreed', title: 'موافقت', hint: 'حق‌الزحمه و زمان توافق شد' },
  { key: 'outline', title: 'سرفصل', hint: 'سرفصل رسید' },
  { key: 'reviewed', title: 'تأیید کیفیت', hint: 'امتیاز معیار ۶گانه ثبت شد' },
  { key: 'content', title: 'محتوا', hint: 'اسلاید و جزوه بارگذاری شد' },
  { key: 'rehearsed', title: 'تمرین', hint: 'در جلسه‌ی تمرین ارائه داد' },
  { key: 'ready', title: 'آماده', hint: 'همه‌چیز برای روز اجرا آماده است' },
];
export const stepIndex = (k) => SPEAKER_STEPS.findIndex((s) => s.key === k);

export const RUBRIC = [
  { key: 'useful', title: 'کاربردی', q: 'شرکت‌کننده فردا صبح چه کاری را بهتر انجام می‌دهد؟' },
  { key: 'insight', title: 'بینش و آینده', q: 'آیا روندها و آینده‌ی موضوع را روشن می‌کند و فهم عمیق می‌سازد؟' },
  { key: 'fit', title: 'تناسب با مسئله', q: 'آیا مستقیماً به مسئله‌های اعلام‌شده‌ی سازمان هدف وصل است؟' },
  { key: 'evidence', title: 'شواهد و مثال بومی', q: 'داده، مطالعه‌ی موردی یا مثال ایرانی دارد؟' },
  { key: 'practice', title: 'تمرین و تعامل', q: 'حداقل یک تمرین روی مسئله‌ی واقعی دارد؟' },
  { key: 'output', title: 'خروجی ملموس', q: 'شرکت‌کننده با یک ابزار، بوم یا برنامه‌ی اقدام بیرون می‌رود؟' },
];
export const RUBRIC_PASS = 9; // out of 12, and no zero

// Respectful follow-up messages for instructors.
export const SPEAKER_MESSAGES = [
  { key: 'invite', title: 'دعوت اول', text: 'سلام و احترام جناب {name}،\nدفتر آینده‌پژوهی و نوآوری‌های اجتماعی شریف در حال طراحی «{program}» برای {org} است. با توجه به تجربه‌ی ارزشمند شما در {topic}، بسیار خوشحال می‌شویم ارائه‌ی بخشی از این برنامه را بپذیرید. زمان پیشنهادی {date} است. اگر اجازه بدهید، توضیح کامل را تلفنی خدمتتان عرض کنم.\nبا سپاس، {sender}' },
  { key: 'guide', title: 'ارسال راهنمای استاد', text: 'جناب {name}، سپاس از پذیرش شما.\nبرای اینکه همه‌چیز با آرامش پیش برود، راهنمای کوتاه استاد و موعدهای پیشنهادی را می‌فرستم:\n• سرفصل اولیه تا {outlineDue}\n• اسلاید نهایی تا {contentDue}\n• جلسه‌ی تمرین کوتاه {rehearsal}\nهر زمان که مناسب شما نبود، بفرمایید تا هماهنگ کنیم.' },
  { key: 'nudge', title: 'یادآوری محترمانه', text: 'سلام جناب {name}، وقت بخیر.\nفقط برای هماهنگی تیم طراحی یادآوری می‌کنم که سرفصل جلسه‌ی شما برای {program} را تا {due} لازم داریم تا با سایر بخش‌ها هم‌راستا شود. اگر نسخه‌ی اولیه هم آماده باشد، کمک بزرگی است. سپاسگزارم.' },
  { key: 'thanks', title: 'تشکر پس از اجرا', text: 'جناب {name}، از ارائه‌ی ارزشمند شما در «{program}» صمیمانه سپاسگزاریم. میانگین رضایت شرکت‌کنندگان از جلسه‌ی شما {score} بود. خلاصه‌ی بازخوردها را پیوست کرده‌ام. امیدواریم همکاری ادامه پیدا کند.' },
];

// ---------------------------------------------------------------------------
export const BUDGET_CATS = [
  ['fee', 'حق‌الزحمه‌ی اساتید'], ['team', 'تیم اجرا'], ['venue', 'محل'], ['catering', 'پذیرایی'],
  ['print', 'چاپ و اقلام'], ['promo', 'تبلیغات و طراحی'], ['tech', 'فنی و ضبط'], ['cert', 'گواهی'], ['other', 'سایر'],
];
export const REVENUE_CATS = [['package', 'قرارداد سازمانی'], ['seats', 'فروش صندلی'], ['sponsor', 'حامی مالی'], ['other', 'سایر']];

export const CATERING = [
  { when: 'استقبال (T-30)', items: 'چای و قهوه‌ی دمی، آب، خرما', per: 'هر نفر ۱ لیوان + ۲ عدد خرما', note: 'گرم و آماده پیش از ورود اولین نفر' },
  { when: 'میان‌وعده‌ی صبح (۱۵ دقیقه)', items: 'میوه‌ی فصل، شیرینی خشک کم‌شیرین، آجیل ساده', per: 'هر نفر ۱ پیش‌دستی', note: 'دور از پرده؛ مسیر رفت‌وبرگشت باز' },
  { when: 'ناهار (برای برنامه‌های بیش از ۴ ساعت)', items: 'غذای سبک و کم‌چرب (مثلاً جوجه یا خوراک سبزیجات با برنج کم، سالاد، دوغ کم‌نمک)، حتماً گزینه‌ی گیاهی', per: 'هر نفر ۱ پرس + ۱۰٪ اضافه', note: 'از غذای سنگین پیش از جلسه‌ی بعدازظهر پرهیز شود' },
  { when: 'میان‌وعده‌ی عصر', items: 'چای، کیک خانگی یا بیسکویت سبوس‌دار، میوه', per: 'هر نفر ۱ پیش‌دستی', note: 'برای حفظ انرژی بخش تمرین' },
  { when: 'اساتید و مهمانان ویژه', items: 'پذیرایی در اتاق انتظار + آب روی میز ارائه', per: '—', note: 'لیوان شیشه‌ای، نه پلاستیکی' },
];
export const CATERING_QUALITY = [
  'تأمین‌کننده دارای مجوز بهداشت و سابقه‌ی همکاری با دانشگاه',
  'تست نمونه‌ی منو حداقل ۷ روز پیش از اجرا',
  'تأیید نهایی تعداد ۲ روز پیش از اجرا (+۱۰٪)',
  'تحویل ۳۰ دقیقه پیش از هر پذیرایی',
  'برچسب حساسیت غذایی و گزینه‌ی گیاهی',
  'ظرف کاغذی یا قابل‌شست‌وشو؛ کمترین پلاستیک',
];

export const PROMO_KIT = [
  { key: 'page', title: 'صفحه‌ی اختصاصی دوره', role: 'marketing' },
  { key: 'form', title: 'فرم ثبت‌نام', role: 'marketing' },
  { key: 'poster', title: 'پوستر مربع ۱۰۸۰×۱۰۸۰', role: 'designer' },
  { key: 'story', title: 'استوری ۱۰۸۰×۱۹۲۰', role: 'designer' },
  { key: 'cards', title: 'کارت معرفی اساتید', role: 'designer' },
  { key: 'clip', title: 'کلیپ معرفی ۳۰ تا ۶۰ ثانیه', role: 'marketing' },
  { key: 'caption', title: 'متن کانال‌ها (کوتاه + بلند)', role: 'marketing' },
  { key: 'letter', title: 'نامه‌ی رسمی به منابع انسانی سازمان هدف', role: 'lead' },
  { key: 'sms', title: 'متن پیامک یادآوری', role: 'registrar' },
  { key: 'recap', title: 'گزارش تصویری پس از رویداد', role: 'marketing' },
];
export const CHANNELS = ['کانال ایتا', 'کانال بله', 'تلگرام', 'اینستاگرام', 'لینکدین', 'وب‌سایت دانشگاه', 'پیامک', 'ایمیل منابع انسانی'];

export const AFTER_KIT = [
  { key: 'thanks', title: 'پیام تشکر و ارسال جزوه' },
  { key: 'materials', title: 'دسترسی به اسلاید، جزوه و ضبط' },
  { key: 'community', title: 'گروه/کانال هم‌دوره‌ای‌ها' },
  { key: 'survey', title: 'تحلیل نظرسنجی و گزارش' },
  { key: 'cert', title: 'صدور گواهی' },
  { key: 'offer', title: 'پیشنهاد ادامه‌ی همکاری' },
  { key: 'impact', title: 'سنجش کاربست (D+30)' },
];

export const REVENUE_IDEAS = [
  { title: 'دوره‌ی پیشرفته برای همان سازمان', why: 'کم‌هزینه‌ترین فروش؛ اعتماد ساخته شده است.' },
  { title: 'منتورینگ/کلینیک تیم‌ها پس از کارگاه', why: 'تبدیل یادگیری به نتیجه، با حاشیه‌ی سود بالا.' },
  { title: 'پروژه‌ی آینده‌پژوهی سازمانی', why: 'کارگاه بهترین درِ ورود به پروژه‌های بزرگ‌تر است.' },
  { title: 'بسته‌ی محتوای ضبط‌شده (با رضایت استاد)', why: 'درآمد تکرارشونده از یک بار تولید.' },
  { title: 'شبکه‌ی دانش‌آموختگان و رویداد سالانه', why: 'جامعه‌ای که دوره‌های بعد را می‌خرد و معرفی می‌کند.' },
];

export const STATUS = {
  todo: { title: 'باید انجام شود', color: 'ink' },
  doing: { title: 'در حال انجام', color: 'brand' },
  review: { title: 'منتظر تأیید', color: 'accent' },
  done: { title: 'انجام شد', color: 'ok' },
};

// Things that can be regretted later if ignored (shown in the playbook).
export const BLIND_SPOTS = [
  'قرارداد سازمانی پیش از هزینه‌کرد، با شرط لغو و حداقل نفرات',
  'تاریخ «برو/نرو» از پیش معلوم باشد تا لغو دیرهنگام شرمندگی نیاورد',
  'استاد جایگزین یا تمرین جایگزین برای هر جلسه (طرح ب)',
  'رضایت‌نامه‌ی ضبط و انتشار عکس/صدا از اساتید و شرکت‌کنندگان',
  'مالکیت فکری اسلایدها و مجوز انتشار جزوه',
  'مرجع رسمی صدور گواهی و شماره‌ی پیگیری آن',
  'کسورات قانونی و مالیات حق‌الزحمه پیش از توافق مبلغ',
  'حریم خصوصی داده‌ی شرکت‌کنندگان (فقط داده‌ی لازم)',
  'دسترس‌پذیری محل و محتوا (کم‌توان، اندازه‌ی قلم اسلاید)',
  'سنجش پیش و پس از دوره برای اثبات اثر به سازمان خریدار',
];
