export const phases = [
  { name: 'دریافت و ارزیابی', color: '#ae97ff', stages: ['received','review','author','recheck','repair'] },
  { name: 'ویرایش', color: '#83b0ff', stages: ['edit','editCheck','authorEdit','editReturn'] },
  { name: 'صفحه‌آرایی و نمونه‌خوانی', color: '#e3af80', stages: ['layout','layoutCheck','proof','proofCheck','applyProof'] },
  { name: 'ماکت و چاپ', color: '#74cdb1', stages: ['mock','mockCheck','applyMock','pdf','printCheck','sent'] },
]
export const stages = {
  received: ['دریافت کتاب', 'review'],
  review: ['ارزیابی اولیه', 'edit', 'author'],
  author: ['نزد مؤلف', 'recheck'],
  recheck: ['ارزیابی مجدد', 'edit', 'repair', 'author'],
  repair: ['ترمیم متن', 'recheck', 'edit', 'author'],
  edit: ['ویرایش', 'editCheck'],
  editCheck: ['کنترل ویرایش', 'layout', 'edit', 'authorEdit'],
  authorEdit: ['اصلاح مؤلف پس از ویرایش', 'editReturn'],
  editReturn: ['دریافت مجدد ویرایش', 'editCheck', 'edit'],
  layout: ['صفحه‌آرایی', 'layoutCheck'],
  layoutCheck: ['کنترل صفحه‌آرایی', 'proof', 'layout'],
  proof: ['نمونه‌خوانی نسخهٔ کاغذی', 'proofCheck'],
  proofCheck: ['کنترل نمونه‌خوانی', 'applyProof', 'proof'],
  applyProof: ['اعمال اصلاحات نمونه', 'mock', 'proofCheck'],
  mock: ['چاپ ماکت', 'mockCheck'],
  mockCheck: ['کنترل ماکت', 'applyMock', 'pdf'],
  applyMock: ['اصلاحات ماکت', 'pdf', 'mock'],
  pdf: ['پی‌دی‌اف نهایی', 'printCheck'],
  printCheck: ['کنترل چاپ', 'sent', 'pdf', 'mock'],
  sent: ['ارسال به چاپخانه'],
}
export const parallel = {
  permit: ['درخواست نشده', 'ارسال به ارشاد', 'نیازمند اصلاح', 'مجوز صادر شد'],
  cover: ['درخواست نشده', 'در حال طراحی', 'در حال بازبینی', 'جلد تأیید شد'],
}
export const eligible = Object.keys(stages).slice(Object.keys(stages).indexOf('layout'))
export const waiting = ['author', 'authorEdit']
export const stageName = (stage) => stages[stage][0]
export const fa = (number) => new Intl.NumberFormat('fa-IR').format(number)

export function printBlock(book) {
  if (book.permit !== 3) return 'برای ارسال به چاپخانه، وضعیت مجوز را به «مجوز صادر شد» تغییر دهید.'
  if (book.cover !== 3) return 'برای ارسال به چاپخانه، وضعیت جلد را به «جلد تأیید شد» تغییر دهید.'
  return ''
}

export function demoBooks() {
  const rows = [
    ['اطلس شهرهای خاموش','مریم رستگار','received',0,0,0],
    ['درختی در حاشیهٔ کویر','رضا نوبهار','received',1,0,0],
    ['گفت‌وگو با فردا','لیلا پارسا','review',2,0,0,true],
    ['جغرافیای یک خاطره','محمد فاضلی','review',3,0,0],
    ['باغ‌های بی‌زمان','سمیه ادب‌پور','author',4,0,0,true],
    ['نقشهٔ راه خانه','علیرضا آموزگار','author',5,0,0],
    ['آن سوی تپه‌های آبی','نرگس تقوی','recheck',1,0,0],
    ['خوشه‌های نور','فاطمه سالک','recheck',0,0,0],
    ['روزهایی که باد می‌آمد','احسان معینی','repair',5,0,0],
    ['روایت‌های یک میدان','سارا حکیمی','repair',3,0,0],
    ['معماری زندگی','امیر مدنی','edit',3,0,0],
    ['قصهٔ گذرهای قدیمی','مهسا موسوی','edit',0,0,0],
    ['از کارگاه تا بازار','حسین رفیعی','editCheck',1,0,0],
    ['سپیده‌دم کلمات','صدف نامدار','authorEdit',4,0,0],
    ['آذر در ایوان','طیبه شریفی','editReturn',2,0,0],
    ['سایه‌های روشن','مونا کریمی','layout',1,1,1],
    ['پایان یک مسیر','بهار یزدانی','layoutCheck',4,2,2,true],
    ['صدای سنگ و آب','رسول جهانبخش','proof',3,3,1],
    ['کارنامهٔ یک شهر','مصطفی امیدبخش','proofCheck',5,1,2],
    ['سفر تا جنوب','پریسا میرزایی','applyProof',0,3,2],
    ['دریچه‌ای به باغ','امیرحسین نعمتی','mock',1,3,3],
    ['دستنوشته‌های یک معلم','محمد نایبی','mockCheck',2,3,3],
    ['آفتاب در کتابخانه','دوست‌محمد زارع','applyMock',3,3,2],
    ['نخستین گام','الهام شاکری','pdf',4,3,3],
    ['چند سطر از باران','نیلوفر هادی','printCheck',5,3,3],
    ['جاده‌های دور','عباس افشار','sent',2,3,3],
  ]
  return rows.map(([title, author, stage, art, permit, cover, urgent], i) => ({
    id: 'demo-' + (i + 1), title, author, stage, art, permit, cover, urgent: Boolean(urgent),
    owner: '', due: '', notes: '', history: [],
  }))
}
