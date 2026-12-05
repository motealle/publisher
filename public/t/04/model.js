const iran = 'Asia/Tehran'
const iso = new Intl.DateTimeFormat('en-CA', {timeZone: iran, year:'numeric', month:'2-digit', day:'2-digit'})
const persian = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {timeZone: iran, year:'numeric', month:'2-digit', day:'2-digit'})
const faNumber = new Intl.NumberFormat('fa-IR', {useGrouping:false})
const day = 86400000

export const labels = {
  status:{active:'در جریان', waiting:'در انتظار', hold:'معلق', done:'تکمیل‌شده'},
  permit:['درخواست نشده','ارسال به ارشاد','نیازمند اصلاح','مجوز صادر شد'],
  cover:['درخواست نشده','در حال طراحی','در حال بازبینی','جلد تأیید شد'],
  roles:{manager:'مدیر نشر',editor:'همکار تولید',viewer:'ناظر'},
}
export const today = () => iso.format(new Date())
export const fa = (value) => faNumber.format(value)
export const uid = () => globalThis.crypto?.randomUUID?.() || ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16))
export const normalize = (value) => String(value ?? '').normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,'').toLowerCase()
export const latinDigits = (value) => String(value).replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) & 15))
export const date = (value) => value ? persian.format(new Date(value.length === 10 ? value + 'T12:00:00Z' : value)) : '—'
export const daysAfter = (value, n) => new Date(Date.parse(value.slice(0,10) + 'T12:00:00Z') + n * day).toISOString().slice(0,10)
export const daysBetween = (from, to) => Math.round((Date.parse(to.slice(0,10)) - Date.parse(from.slice(0,10))) / day)
export const age = (value, at = today()) => Math.max(0, daysBetween(value.length === 10 ? value : iso.format(new Date(value)), at))

export function isoFromPersian(input) {
  if (!input.trim()) return ''
  const parts = latinDigits(input).trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/)
  if (!parts) throw new Error('موعد شمسی را مانند ۱۴۰۵/۰۹/۱۵ وارد کنید.')
  const [year, month, dayOfMonth] = parts.slice(1).map(Number)
  if (year < 1300 || year > 1550 || month < 1 || month > 12 || dayOfMonth < 1 || dayOfMonth > 31) throw new Error('تاریخ شمسی معتبر نیست.')
  const guess = new Date(Date.UTC(year + 621, 2, 20 + (month - 1) * 30 + dayOfMonth, 12))
  for (let offset = -10; offset <= 10; offset++) {
    const candidate = new Date(guess.getTime() + offset * day)
    const p = Object.fromEntries(persian.formatToParts(candidate).map(({type,value}) => [type,Number(latinDigits(value))]))
    if (p.year === year && p.month === month && p.day === dayOfMonth) return candidate.toISOString().slice(0,10)
  }
  throw new Error('این روز در تقویم شمسی وجود ندارد.')
}

export const profileKey = (profile) => profile.id + ':' + profile.version
export const getProfile = (space, book) => space.profiles.find((item) => item.id === book.flow && item.version === book.flowVersion)
export const stageFor = (profile, id) => profile?.stages.find((step) => step.id === id)
export const finalStage = (profile) => profile.stages.at(-1)
export const isLate = (book, at = today()) => Boolean(book.due && book.due < at && book.status !== 'done')
export const canChange = (person,flow,stage) => person?.role === 'manager' || (person?.role === 'editor' && (person.grants || []).includes(flow + '/' + stage))
export const showParallel = (profile, book) => Boolean(book.parallelOpen || stageFor(profile, book.stage)?.parallel)

export function currentProfiles(profiles) {
  const result = new Map()
  for (const profile of profiles) if (profile.version > (result.get(profile.id)?.version || 0)) result.set(profile.id,profile)
  return [...result.values()]
}

export function validateProfile(profile) {
  const {stages} = profile
  if (!profile.name?.trim() || profile.name.length > 100 || !Array.isArray(stages) || stages.length < 2 || stages.length > 32) throw new Error('نام الگو و ۲ تا ۳۲ مرحله لازم است.')
  const ids = new Set(stages.map((step) => step.id))
  if (ids.size !== stages.length) throw new Error('شناسهٔ مراحل باید یکتا باشد.')
  for (const step of stages) {
    if (!/^[a-z0-9-]{1,36}$/.test(step.id) || !step.name?.trim() || !step.phase?.trim() || !step.role?.trim() || [step.name,step.phase,step.role].some((x) => x.length > 75) || !Number.isInteger(step.days) || step.days < 0 || step.days > 365) throw new Error('نام، بخش، نقش و مهلت هر مرحله را بررسی کنید.')
    if (!Array.isArray(step.next) || new Set(step.next).size !== step.next.length || step.next.some((id) => !ids.has(id) || id === step.id)) throw new Error('مقصد مرحله باید موجود و با خود مرحله متفاوت باشد.')
  }
  const last = finalStage(profile)
  if (last.next.length || stages.slice(0,-1).some((step) => !step.next.length)) throw new Error('فقط مرحلهٔ نهایی باید بدون مقصد باشد.')
  const reachable = (start) => {
    const visited = new Set([start])
    for (const id of visited) for (const next of stageFor(profile,id).next) visited.add(next)
    return visited
  }
  if (reachable(stages[0].id).size !== ids.size || stages.some((step) => !reachable(step.id).has(last.id))) throw new Error('همهٔ مراحل باید از دریافت قابل دسترس باشند و راهی به پایان داشته باشند.')
  if ((profile.requirePermit || profile.requireCover) && !stages.slice(0,-1).some((step) => step.parallel)) throw new Error('برای شرط چاپ، آغاز پیگیری مجوز و جلد را مشخص کنید.')
  if ((profile.requirePermit || profile.requireCover) && !stages[0].parallel) {
    const beforeTracks = new Set([stages[0].id])
    for (const id of beforeTracks) for (const next of stageFor(profile,id).next) if (!stageFor(profile,next).parallel) beforeTracks.add(next)
    if (beforeTracks.has(last.id)) throw new Error('هر مسیر رسیدن به چاپ باید از یک مرحلهٔ آغاز پیگیری مجوز و جلد بگذرد.')
  }
}

export function makeBook(input, old, profile, actor, dateNow = new Date()) {
  const now = dateNow.toISOString()
  const dayNow = iso.format(dateNow)
  const origin = old?.stage || profile.stages[0].id
  const destination = stageFor(profile,input.stage)
  if (!destination || (old && origin !== destination.id && !stageFor(profile,origin).next.includes(destination.id)) || (!old && origin !== destination.id)) throw new Error('گذار به این مرحله در الگوی کتاب مجاز نیست.')
  if (!input.title.trim() || !input.author.trim()) throw new Error('عنوان کتاب و نام مؤلف را وارد کنید.')
  const moves = Boolean(old && old.stage !== destination.id)
  const done = destination.id === finalStage(profile).id
  const parallelOpen = Boolean(old?.parallelOpen || destination.parallel)
  const permit = parallelOpen ? Number(input.permit || 0) : 0
  const cover = parallelOpen ? Number(input.cover || 0) : 0
  if (done && ((profile.requirePermit && permit !== 3) || (profile.requireCover && cover !== 3))) throw new Error('پیش‌نیازهای مجوز و جلد را قبل از تحویل کامل کنید.')
  const checks = (old?.checks || []).map((item) => {
    const marked = (input.completed || []).includes(item.id)
    return marked === item.done ? item : {...item,done:marked,checkedBy:actor,checkedAt:now}
  })
  if (input.newCheck) {
    if (checks.length >= 30) throw new Error('سقف فهرست اصلاحات ۳۰ مورد است.')
    checks.push({id:uid(),text:input.newCheck,stage:destination.id,at:now,actor,done:false})
  }
  if (done && checks.some((item) => !item.done)) throw new Error('اصلاحات ثبت‌شده را پیش از تحویل تکمیل کنید.')
  const changedChecks = JSON.stringify(checks) !== JSON.stringify(old?.checks || [])
  const status = done ? 'done' : input.status === 'done' ? 'active' : input.status
  if (['waiting','hold'].includes(status) && !input.reason.trim()) throw new Error('برای انتظار یا تعلیق، دلیل پیگیری را ثبت کنید.')
  if (moves && profile.stages.indexOf(destination) < profile.stages.findIndex((s) => s.id === origin) && !input.moveNote.trim()) throw new Error('برای بازگشت، توضیح کوتاهی ثبت کنید.')
  const due = !done && (input.due || (moves || !old ? destination.days && daysAfter(dayNow,destination.days) : old.due)) || ''
  const history = [...(old?.history || [])]
  if (!old || moves || old.owner !== input.owner || old.status !== status || old.permit !== permit || old.cover !== cover || input.moveNote || changedChecks) {
    history.push({id:uid(), at:now, actor, from:old?.stage || '', to:destination.id, owner:input.owner, status, permit, cover, note:input.moveNote || (changedChecks ? 'فهرست اصلاحات به‌روزرسانی شد.' : input.reason || ''), kind:!old ? 'register' : moves ? 'handoff' : 'change'})
  }
  return {...input, permit, cover, parallelOpen, status, due, flow:profile.id, flowVersion:profile.version,
    started:old?.started || now, stageSince:!old || moves ? now : old.stageSince, updated:now,
    history, checks, files:old?.files || []}
}

export function filteredBooks(space, filters, at = today()) {
  const query = normalize(filters.query)
  return space.books.filter((book) => {
    const profile = getProfile(space,book)
    const stage = stageFor(profile,book.stage)
    return (!filters.profile || profileKey(profile) === filters.profile) &&
      (!filters.stage || book.stage === filters.stage) && (!filters.owner || book.owner === filters.owner) &&
      (!filters.phase || stage?.phase === filters.phase) &&
      (!filters.track || (showParallel(profile,book) && (filters.track === 'permit' ? book.permit !== 3 : book.cover !== 3))) &&
      (!filters.status || (filters.status === 'late' ? isLate(book,at) : filters.status === 'urgent' ? book.urgent && book.status !== 'done' : book.status === filters.status)) &&
      (!query || [book.title,book.author,book.owner,stage?.name].some((field) => normalize(field).includes(query)))
  })
}

export function report(space, books) {
  const by = new Map()
  for (const book of books) {
    const profile = getProfile(space,book)
    const stage = stageFor(profile,book.stage)
    if (book.status === 'done') continue
    const key = profileKey(profile)+ '/' + stage.id
    const item = by.get(key) || {name:stage.name, profile:profile.name, count:0, late:0, waiting:0, maxAge:0}
    item.count++
    if (isLate(book)) item.late++
    if (['waiting','hold'].includes(book.status)) item.waiting++
    item.maxAge = Math.max(item.maxAge,age(book.stageSince))
    by.set(key,item)
  }
  return [...by.values()].sort((a,b) => b.late - a.late || b.maxAge - a.maxAge || b.count - a.count)
}

export function seed(catalog) {
  const members = [
    {username:'admin',name:'مدیر نشر',role:'manager'},
    {username:'reza',name:'رضا نوبهار',role:'editor',grants:catalog.flatMap(p=>p.stages.filter(s=>s.role !== 'مؤلف').map(s=>p.id+'/'+s.id))},
    {username:'ali',name:'علی پارسا',role:'editor',grants:catalog.flatMap(p=>p.stages.map(s=>p.id+'/'+s.id))},
    {username:'hasan',name:'حسن مدنی',role:'viewer'},
  ]
  const rows = [
    ['اطلس شهرهای خاموش','امیر رستگار','intake','reza',1],
    ['باغ‌های بی‌زمان','حمید ادب‌پور','author','ali',12,'waiting',true],
    ['جغرافیای یک خاطره','محمد فاضلی','review','ali',6],
    ['درختی در حاشیهٔ کویر','رضا دهقان','intake','reza',0],
    ['آن سوی تپه‌های آبی','نادر تقوی','recheck','reza',2],
    ['روایت‌های یک میدان','صالح حکیمی','repair','ali',5,'hold'],
    ['معماری زندگی','احسان مدنی','edit','reza',3],
    ['سپیده‌دم کلمات','صادق نامدار','author2','ali',7,'waiting'],
    ['از کارگاه تا بازار','حسین رفیعی','editcheck','admin',2],
    ['سایه‌های روشن','امیرحسین نعمتی','layout','ali',4],
    ['صدای سنگ و آب','رسول جهانبخش','proof','reza',3],
    ['کارنامهٔ یک شهر','مصطفی امیدبخش','proofcheck','reza',3],
    ['دستنوشته‌های یک معلم','محمد نایبی','mockauthor','ali',4],
    ['آفتاب در کتابخانه','دوست‌محمد زارع','fixmock','reza',3],
    ['چند سطر از باران','علیرضا هادی','final','reza',2,'active',true],
    ['جاده‌های دور','عباس افشار','sent','admin',1,'done'],
  ]
  const books = rows.map(([title,author,stage,username,ageDays,status = 'active',urgent = false], i) => {
    const started = daysAfter(today(), -ageDays - (i < 4 ? 1 : 19)) + 'T08:30:00Z'
    const stageSince = daysAfter(today(), -ageDays) + 'T09:00:00Z'
    const current = stageFor(catalog[1],stage)
    const parallelOpen = catalog[1].stages.indexOf(current) >= 9
    const owner = members.find((member) => member.username === username).name
    return { id:'sample-' + i, title, author, stage, username, owner, flow:'farda',flowVersion:1,
      stageSince,started,updated:stageSince,status,urgent,parallelOpen, permit:parallelOpen ? (i > 12 ? 3 : 1) : 0,
      cover:parallelOpen ? (i > 12 ? 3 : 2) : 0,
      due:current.days ? daysAfter(stageSince,current.days) : '',notes:'',
      reason:status === 'waiting' ? 'در انتظار دریافت نسخهٔ اصلاح‌شدهٔ مؤلف' : status === 'hold' ? 'رفع ابهام در متن فصل دوم' : '',
      files:[],history:[{id:'event-'+i,kind:'register',at:started,actor:'مدیر نشر',from:'',to:'intake',owner,status:'active',permit:0,cover:0,note:''},
        ...(stage !== 'intake' ? [{id:'route-'+i,kind:'handoff',at:stageSince,actor:'مدیر نشر',from:'',to:stage,owner,status,permit:0,cover:0,note:''}] : [])]}
  })
  return [{id:'farda',name:'کتاب فردا',revision:0,profiles:structuredClone(catalog),books,members},
    {id:'sample-pub',name:'نشر نمونه',revision:0,profiles:structuredClone(catalog.filter((item) => item.id !== 'farda')),books:[],members:structuredClone(members.slice(0,1))}]
}
