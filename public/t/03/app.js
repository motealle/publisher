import {labels,today,date,fa,isoFromPersian,age,uid,profileKey,getProfile,stageFor,canChange,
  isLate,showParallel,currentProfiles,validateProfile,filteredBooks,report} from './model.js'
import {stationsFor,stationPosition,printBlockers} from './desk.js'
import {catalog,exchange,demoLoad,demoSave,demoFile,fileHref,saveDownload} from './storage.js'

const icons = {
  brand:'M3 19V5c4-2 7-1 9 2 2-3 5-4 9-2v14c-4-2-7-1-9 2-2-3-5-4-9-2ZM12 7v14',
  board:'M3 5h18v14H3zM9 5v14m6-14v14', flow:'M4 5h5v5H4zm11 9h5v5h-5zM7 10v7h8m0-10h5m-2-2 2 2-2 2',
  chart:'M5 19V5m0 14h15M9 15v-4m4 4V8m4 7V5', inbox:'M4 5h16l2 9v5H2v-5l2-9m-2 9h6l2 2h4l2-2h6',
  team:'M16 20v-2c0-2-2-3-4-3H8c-2 0-4 1-4 3v2m19 0v-2c0-2-2-3-4-3M13 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 0c0 1.7-1.3 3-3 3',
  moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z', sun:'M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  plus:'M12 5v14M5 12h14', close:'M6 6l12 12M18 6 6 18', logout:'M10 4H4v16h6m4-4 4-4-4-4m-5 4h10',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', lanes:'M3 4h18v16H3zM3 10h18m0 4H3',
  search:'M21 21l-5-5M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z', filter:'M4 7h16M7 12h10M10 17h4',
  clock:'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', alert:'M12 3 2 20h20L12 3Zm0 6v4m0 3h.01',
  check:'m5 12 4 4L19 6', grip:'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',
  down:'M12 4v13m-5-5 5 5 5-5M4 17v3h16v-3', arrow:'m14 7-5 5 5 5', attach:'M9 12v4a2 2 0 0 0 4 0V7a1 1 0 0 0-2 0v8m5-4v5a5 5 0 0 1-10 0V7a4 4 0 0 1 8 0v8',
  move:'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4',
}
const i = (name) => '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' + icons[name] + '"/></svg>'
const $ = (selector) => document.querySelector(selector)
const esc = (x) => String(x ?? '').replace(/[&<>"']/g,(c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const cmd = (name,title,style = 'soft',icon = '') => '<button class="button ' + style + '" type="button" data-action="' + name + '">' + (icon ? i(icon) : '') + esc(title) + '</button>'
const option = (value,label,selected) => '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>'
const options = (pairs,selected) => pairs.map(([value,name]) => option(value,name,selected)).join('')
const dialog = $('#dialog')
const live = document.documentElement.dataset.mode !== 'demo'
const preferences = {
  get(key,fallback) { try { return localStorage.getItem('chaprah.ui.03.' + key) || fallback } catch { return fallback } },
  set(key,value) { try { localStorage.setItem('chaprah.ui.03.' + key,value) } catch {} },
}

const pages = {
  desk:['میز تولید','مسیر چاپ و اقدام بعدی هر کتاب','board'],
  profiles:['الگوهای نشر','مسیرهای تولید را از الگوی پایه بسازید و برای کارهای جدید بازبینی کنید.','flow'],
  reports:['گزارش تولید','کارهای معطل، تراکم مراحل و موعدهای گذشته را پیگیری کنید.','chart'],
  inbox:['صندوق کار','ارجاع‌ها و موعدهایی که به پیگیری شما نیاز دارند.','inbox'],
  team:['همکاران','اعضای این فضای نشر و سطح دسترسی آن‌ها','team'],
}
let space, spaces = [], user
let page = 'desk'
let layout = preferences.get('layout','table')
let lane = preferences.get('lane','owner')
let theme = preferences.get('theme',matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
let filters = {query:'',profile:'',phase:'',stage:'',owner:'',status:'',track:''}
let activeForm = ''
let activeBook = null
let editedProfile
let sourceProfile = null
let busy = false
let toastTimer
let selectedBook = ''
let stationFilter = null
let deskQuery = ''
let deskScope = 'all'
const tour = $('#tour')
let tourIndex = 0
let tourSeen = preferences.get('tour','') === 'seen'

document.querySelectorAll('[data-icon]').forEach((item) => item.innerHTML = i(item.dataset.icon))
const baseUrl = new URL('../../',import.meta.url)
$('#home-link').href = baseUrl.href
$('#archive-link').href = new URL('t/',baseUrl).href
if (!live && location.hostname === 'appassets.androidplatform.net') {
  $('#home-link').href = location.href
  $('#archive-link').hidden = true
}
$('#demo-link').href = new URL('t/03/',baseUrl).href
$('#mode').textContent = live ? 'میز کار آنلاین' : 'نسخهٔ آزمایشی ۰۳'
$('#today').textContent = date(today())
$('#storage-note').textContent = live ? 'داده‌ها در فضای نشر شما نگهداری می‌شوند.' : 'داده‌های نمونه و تغییرات در همین مرورگر می‌مانند.'
function canEdit() { return user.role === 'manager' || (user.role === 'editor' && currentProfiles(space.profiles).some((p) => canChange(user,p.id,p.stages[0].id))) }
function manage() { return user.role === 'manager' }
function toast(message,error = false) {
  $('#toast').textContent = message
  $('#toast').classList.toggle('bad',error)
  $('#toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { $('#toast').hidden = true },4000)
}
function setTheme() {
  document.documentElement.dataset.theme = theme
  $('#theme').innerHTML = i(theme === 'dark' ? 'sun' : 'moon')
  $('#theme').ariaLabel = theme === 'dark' ? 'پوستهٔ روشن' : 'پوستهٔ تاریک'
  $('#theme').title = $('#theme').ariaLabel
}
setTheme()

function inboxEvents() {
  const events = []
  for (const book of space.books) {
    if (book.status === 'done' || book.username !== user.username) continue
    const lastAssignment = [...book.history].reverse().find((event) => ['handoff','register','change'].includes(event.kind))
    if (lastAssignment) events.push({book,title:'ارجاع یا به‌روزرسانی کار',detail:lastAssignment.note,at:lastAssignment.at,unread:!space.readAt || lastAssignment.at > space.readAt})
    if (isLate(book)) events.push({book,title:'موعد پیگیری گذشته',detail:'موعد ' + date(book.due),at:book.due,unread:false})
  }
  return events.sort((a,b) => b.at.localeCompare(a.at))
}

function applyState(data) {
  spaces = data.spaces
  space = data.space
  user = data.user
  preferences.set('space',space.id)
  $('#tenant').innerHTML = options(spaces.map(({id,name}) => [id,name]),space.id)
  $('#logout').hidden = !live
  if ($('#login').open) $('#login').close()
  render()
  if (!tourSeen && !tour.open && !dialog.open) openTour()
}

async function load(id) {
  applyState(live ? await exchange('load',undefined,id) : await demoLoad(id))
}

async function send(action, input) {
  if (busy) throw new Error('ذخیرهٔ قبلی در حال انجام است.')
  busy = true
  try {
    let payload = input
    if (live) {
      if (payload instanceof FormData) payload.set('revision',String(space.revision))
      else payload = {...input,revision:space.revision}
    }
    const result = live ? await exchange(action,payload,space.id) : await demoSave(space,action,input)
    applyState(result)
  } catch (error) {
    if (error.status === 409) {
      if (dialog.open) dialog.close()
      await load(space.id)
    }
    if (error.status === 401) {
      if (dialog.open) dialog.close()
      showLogin(error.message)
    }
    throw error
  } finally { busy = false }
}

function showLogin(message = '') {
  $('#login-error').textContent = message
  if (!$('#login').open) $('#login').showModal()
}
$('#login').addEventListener('cancel',(event) => event.preventDefault())
$('#login-form').addEventListener('submit',async (event) => {
  event.preventDefault()
  const form = event.currentTarget
  const button = form.querySelector('button')
  button.disabled = true
  try {
    await exchange('login',Object.fromEntries(new FormData(form)))
    form.elements.password.value = ''
    await load(preferences.get('space',''))
  } catch (error) { showLogin(error.message) }
  finally { button.disabled = false }
})

function render() {
  const navButton = (id) => {
    const [label,,icon] = pages[id]
    return '<button type="button" data-page="' + id + '" aria-current="' + (page === id ? 'page' : 'false') + '">' +
      i(icon) + '<span>' + label + '</span>' +
      (id === 'inbox' && inboxEvents().some((event) => event.unread) ? '<b class="unread"></b>' : '') + '</button>'
  }
  $('#nav').innerHTML = navButton('desk') +
    '<details class="nav-menu"><summary>' + i('filter') + 'بیشتر</summary><div>' +
    ['inbox','reports','profiles','team'].map(navButton).join('') +
    '<button type="button" data-page="collection">' + i('list') + 'نمای تفصیلی</button></div></details>'
  const [title,description] = pages[page] || ['نمای تفصیلی','جدول، تابلو و خط‌های کاری']
  $('#page-title').textContent = title
  $('#page-description').textContent = description
  $('#add-book').hidden = !canEdit() || page !== 'desk'
  if (page === 'desk') renderDesk()
  if (page === 'collection' || page === 'reports') renderCollection()
  if (page === 'profiles') renderProfiles()
  if (page === 'inbox') renderInbox()
  if (page === 'team') renderTeam()
}

function deskBooks() {
  const criteria = {query:deskQuery,status:deskScope === 'late' ? 'late' : ''}
  return filteredBooks(space,criteria).filter((book) => {
    if (deskScope === 'mine') return book.username === user.username && book.status !== 'done'
    if (deskScope === 'waiting') return ['waiting','hold'].includes(book.status)
    return true
  }).sort((a,b) => Number(a.status === 'done') - Number(b.status === 'done') ||
    Number(isLate(b)) - Number(isLate(a)) || Number(b.urgent) - Number(a.urgent) ||
    b.updated.localeCompare(a.updated))
}

function deskSelection() {
  const saved = selectedBook || preferences.get('book.' + space.id,'')
  return space.books.find((book) => book.id === saved) || deskBooks()[0] || space.books[0]
}

function renderDesk() {
  $('#view').innerHTML = '<div class="desk-tools"><label class="search">' + i('search') +
    '<input type="search" id="desk-query" aria-label="جست‌وجوی کتاب" placeholder="جست‌وجوی کتاب یا مؤلف" value="' + esc(deskQuery) + '"></label>' +
    '<label><span class="sr">فیلتر کارها</span><select id="desk-scope" aria-label="فیلتر کارها">' +
    options([['all','همهٔ کتاب‌ها'],['mine','کارهای من'],['waiting','منتظر اقدام'],['late','موعد گذشته']],deskScope) +
    '</select></label></div><div class="simple-desk" id="desk-results"></div>'
  renderDeskResults()
}

function renderDeskResults() {
  const listOffset = $('.desk-list ul')?.scrollTop || 0
  const book = deskSelection()
  const profile = book ? getProfile(space,book) : currentProfiles(space.profiles)[0]
  if (!profile) { $('#desk-results').innerHTML = empty('برای شروع، یک الگوی نشر تعریف کنید.'); return }
  const route = stationsFor(profile)
  const filterActive = stationFilter?.profile === profileKey(profile) && route[stationFilter.index]
  const books = deskBooks().filter((item) => !filterActive ||
    (item.flow === profile.id && item.flowVersion === profile.version && filterActive.steps.includes(item.stage)))
  const list = '<section class="surface desk-list" aria-labelledby="desk-list-title"><div class="desk-list-head"><h2 id="desk-list-title">کتاب‌ها</h2><span aria-live="polite">' +
    fa(books.length) + ' کتاب</span></div>' + (filterActive ? '<div class="station-filter"><span>' + esc(filterActive.name) + '</span>' +
    cmd('show-all-stations','حذف فیلتر ایستگاه','plain') + '</div>' : '') + (books.length ? '<ul>' +
    books.map((item) => '<li><button type="button" class="desk-book" data-desk-book="' + esc(item.id) + '" aria-pressed="' + (item.id === book?.id) + '">' +
      '<strong>' + esc(item.title) + '</strong><span>' + esc(formatStep(item)) + '</span>' +
      (isLate(item) ? '<small class="desk-flag">موعد گذشته</small>' : ['hold','waiting'].includes(item.status) ? '<small class="desk-flag">' + labels.status[item.status] + '</small>' : '') +
      '</button></li>').join('') + '</ul>' : empty('کتابی در این فهرست نیست.')) + '</section>'
  const marks = new Set((book?.history || []).map((event) => event.to))
  const track = '<ol class="station-track" aria-label="ایستگاه‌های مسیر چاپ">' + route.map((station,index) => {
    const {row,column,connector} = stationPosition(index,route.length)
    const here = station.steps.includes(book?.stage)
    const visited = station.steps.some((step) => marks.has(step))
    return '<li class="station ' + (here ? 'here' : visited ? 'visited' : '') + '" data-connector="' + connector + '" style="--row:' + row + ';--column:' + column + '"><button type="button" data-station="' +
      index + '" data-flow="' + esc(profileKey(profile)) + '" aria-pressed="' + Boolean(filterActive && stationFilter.index === index) + '"' +
      (here ? ' aria-current="step"' : '') + '><span class="station-number">' + fa(index + 1) + '</span><strong>' +
      esc(station.name) + '</strong>' + (here ? '<small>ایستگاه فعلی</small>' : '') + '</button></li>'
  }).join('') + '</ol>'
  const panel = '<section class="surface desk-route" aria-label="مسیر چاپ"><div class="route-head"><p class="overline">مسیر چاپ</p>' +
    '<h2 id="station-book" tabindex="-1">' + esc(book?.title || 'هنوز کتابی ثبت نشده است') + '</h2>' +
    '<p>' + esc(book ? [book.author,profile.name].join(' · ') : profile.name) + '</p></div>' + track +
    (book ? nextAction(book,profile) : '<div class="next-panel"><p>با ثبت اولین کتاب، ایستگاه فعلی و اقدام بعدی آن اینجا نمایش داده می‌شود.</p></div>') + '</section>'
  $('#desk-results').innerHTML = list + panel
  const visibleList = $('.desk-list ul')
  if (visibleList) visibleList.scrollTop = listOffset
}

function nextAction(book,profile) {
  const step = stageFor(profile,book.stage)
  const flag = book.reason && ['waiting','hold'].includes(book.status) ? book.reason : ''
  const editable = canChange(user,book.flow,book.stage)
  const successors = step.next.map((id) => stageFor(profile,id))
  const final = profile.stages.at(-1).id
  const blockers = step.next.includes(final) ? printBlockers(book,profile) : []
  const details = '<button type="button" data-book="' + esc(book.id) + '" class="button soft">پروندهٔ کتاب</button>'
  const choices = successors.map((next) => {
    if (next.id === final && blockers.length) return cmd('unblock','رفع موانع چاپ','primary')
    return cmd('handoff/' + next.id,'تحویل به ' + next.name,'primary')
  })
  let action = ''
  if (editable && choices.length === 1) action = choices[0]
  if (editable && choices.length > 1) {
    action = '<details class="handoff-menu"><summary class="button primary">انتخاب قدم بعد</summary><div>' + choices.join('') + '</div></details>'
  }
  return '<div class="next-panel"><div class="next-copy"><p class="overline">مرحلهٔ فعلی</p><h3>' + esc(step.name) + '</h3><div class="next-meta">' +
    '<span>مسئول ' + esc(book.owner || 'مشخص نشده') + '</span><span>موعد ' + date(book.due) + '</span>' +
    (isLate(book) ? '<span class="desk-flag">موعد گذشته</span>' : '') + '</div>' +
    (flag ? '<p class="queue-reason">' + esc(flag) + '</p>' : '') +
    (blockers.length ? '<p class="queue-reason">پیش‌نیاز تحویل چاپ: ' + esc(blockers.join('، ')) + '</p>' : '') +
    '</div><div class="next-actions">' + action + details + '</div></div>'
}

const tourSlides = [
  ['یک کتاب را انتخاب کنید','عنوان کتاب را جست‌وجو کنید یا از فهرست کنار مسیر انتخابش کنید.','book'],
  ['ایستگاه فعلی را پیدا کنید','ایستگاه مشخص‌شده جای کتاب را در مسیر چاپ نشان می‌دهد. برای دیدن کتاب‌های یک ایستگاه، روی آن بزنید.','route'],
  ['کار را تحویل دهید','نام مرحله، مسئول و موعد را ببینید. «قدم بعد» فقط انتخاب‌های مجاز را باز می‌کند.','next'],
]
function renderTour() {
  const [title,description,kind] = tourSlides[tourIndex]
  const drawings = {
    book:'<div class="tour-list"><b></b><span></span><span></span></div>',
    route:'<div class="tour-map"><span>۱</span><span>۲</span><span>۳</span><span>۶</span><span>۵</span><span>۴</span></div>',
    next:'<div class="tour-handoff"><span></span><span></span><b>تحویل به مرحلهٔ بعد</b></div>',
  }
  $('#tour-progress').textContent = 'راهنمای کار · ' + fa(tourIndex + 1) + ' از ' + fa(tourSlides.length)
  $('#tour-body').innerHTML = '<div class="tour-drawing" aria-hidden="true">' + drawings[kind] +
    '</div><h2 id="tour-title">' + title + '</h2><p>' + description + '</p>'
  $('#tour-back').hidden = tourIndex === 0
  $('#tour-next').textContent = tourIndex === tourSlides.length - 1 ? 'شروع کار' : 'بعدی'
}
function openTour() {
  tourIndex = 0
  renderTour()
  tour.showModal()
  $('#tour-next').focus()
}
function markTourSeen() {
  tourSeen = true
  preferences.set('tour','seen')
}
function closeTour() {
  markTourSeen()
  tour.close()
}
$('#guide').onclick = () => { if (!tour.open) openTour() }
$('#tour-next').onclick = () => {
  if (tourIndex === tourSlides.length - 1) closeTour()
  else { tourIndex++; renderTour() }
}
$('#tour-back').onclick = () => { tourIndex--; renderTour(); $('#tour-next').focus() }
$('#tour-close').onclick = $('#tour-skip').onclick = closeTour
tour.addEventListener('cancel',markTourSeen)

function metricPanel() {
  const list = [
    ['همهٔ کتاب‌ها',space.books.length,'','brand','green'],
    ['موعد گذشته',space.books.filter((book) => isLate(book)).length,'late','alert','rust'],
    ['منتظر اقدام',space.books.filter((book) => ['waiting','hold'].includes(book.status)).length,'waiting-group','clock','amber'],
    ['تکمیل‌شده',space.books.filter((book) => book.status === 'done').length,'done','check','blue'],
  ]
  return '<div class="metrics">' + list.map(([name,count,filter,icon,color]) =>
    '<button class="metric ' + color + '" type="button" data-status="' + filter + '"><span class="metric-icon">' + i(icon) + '</span><span><small>' + name + '</small><strong>' + fa(count) + '</strong></span></button>').join('') + '</div>'
}

function filterBookList() {
  if (filters.status !== 'waiting-group') return filteredBooks(space,filters)
  return filteredBooks(space,{...filters,status:'',track:''}).filter((book) => ['waiting','hold'].includes(book.status))
}
function formatStep(book) {
  return stageFor(getProfile(space,book),book.stage).name
}

function renderCollection() {
  const profiles = space.profiles.filter((item) => currentProfiles(space.profiles).includes(item) || space.books.some((book) => profileKey(item) === book.flow + ':' + book.flowVersion))
  const steps = (profiles.find((item) => profileKey(item) === filters.profile)?.stages || profiles.flatMap((item) => item.stages))
  const unique = (values) => [...new Map(values).entries()]
  const filter = (id,label,items) => '<label><span class="sr">' + label + '</span><select data-filter="' + id + '" aria-label="' + label + '">' +
    option('',label,filters[id]) + options(items,filters[id]) + '</select></label>'
  const states = [...Object.entries(labels.status),['urgent','فوری'],['late','موعد گذشته'],['waiting-group','منتظر اقدام']]
  const views = [['table','جدول','list'],['board','تابلو','board'],['lanes','خط‌های کاری','lanes']]
  $('#view').innerHTML = metricPanel() + '<section class="work surface"><div class="work-head"><div><h2>' + (page === 'collection' ? 'کتاب‌های در دست تولید' : 'نمای عملکرد تولید') + '</h2><p id="result-count"></p></div>' +
    (page === 'collection' ? '<div class="tabs" aria-label="نمای نمایش">' + views.map(([value,label,icon]) => '<button type="button" data-layout="' + value + '" aria-pressed="' + (layout === value) + '">' + i(icon) + label + '</button>').join('') + '</div>' : cmd('export','خروجی CSV','soft','down')) + '</div>' +
    '<div class="filters"><label class="search">' + i('search') + '<input type="search" id="query" placeholder="جست‌وجوی عنوان، مؤلف یا مسئول" aria-label="جست‌وجو" value="' + esc(filters.query) + '"></label>' +
    filter('profile','همهٔ الگوها',profiles.map((item) => [profileKey(item),item.name + ' · ' + fa(item.version)])) +
    filter('phase','همهٔ بخش‌ها',unique(steps.map((step) => [step.phase,step.phase]))) +
    filter('stage','همهٔ مراحل',unique(steps.filter((step) => !filters.phase || step.phase === filters.phase).map((step) => [step.id,step.name]))) +
    filter('owner','همهٔ مسئولان',unique(space.books.filter((book) => book.owner).map((book) => [book.owner,book.owner]))) +
    filter('status','همهٔ وضعیت‌ها',states) + filter('track','مجوز و جلد',[['permit','مجوز نیازمند پیگیری'],['cover','جلد نیازمند پیگیری']]) + cmd('reset','پاک کردن فیلترها','plain') +
    (page === 'collection' && layout === 'lanes' ? '<label class="lane-label"><span>خط بر اساس</span><select id="laneby" aria-label="نوع خط کاری">' + options([['owner','مسئول'],['role','نقش'],['status','وضعیت']],lane) + '</select></label>' : '') +
    '</div><div id="results"></div></section>'
  renderResults()
}

function badge(book) {
  return '<span class="badge ' + book.status + '">' + labels.status[book.status] + '</span>' +
    (isLate(book) ? '<span class="badge late">موعد گذشته</span>' : '') +
    (book.urgent && book.status !== 'done' ? '<span class="badge urgent">فوری</span>' : '')
}

function empty(text = 'کتابی با این انتخاب پیدا نشد.') {
  return '<p class="empty">' + esc(text) + '</p>'
}
function bookButton(book) {
  return '<button class="book-name" type="button" data-book="' + esc(book.id) + '">' + esc(book.title) + '</button>'
}
function table(books) {
  if (!books.length) return empty()
  return '<div class="table-wrap"><table class="library"><thead><tr><th>عنوان و مؤلف</th><th>مرحلهٔ فعلی</th><th>مسئول</th><th>وضعیت</th><th>موعد پیگیری</th><th>زمان در مرحله</th></tr></thead><tbody>' +
    books.map((book) => '<tr><td data-label="عنوان و مؤلف"><div class="title-cell"><span class="book-icon">' + i('brand') + '</span><span>' + bookButton(book) + '<small>' + esc(book.author) + '</small></span></div></td><td data-label="مرحله"><strong>' + esc(formatStep(book)) + '</strong><small>' + esc(getProfile(space,book).name) + '</small>' + (showParallel(getProfile(space,book),book) ? '<small>مجوز · ' + labels.permit[book.permit] + ' / جلد · ' + labels.cover[book.cover] + '</small>' : '') + '</td><td data-label="مسئول">' + esc(book.owner || 'بدون مسئول') + '</td><td data-label="وضعیت"><span class="badges">' + badge(book) + '</span></td><td data-label="موعد"><time>' + date(book.due) + '</time></td><td data-label="ماندگاری">' + fa(age(book.stageSince)) + ' روز</td></tr>').join('') + '</tbody></table></div>'
}
function card(book) {
  const profile = getProfile(space,book)
  const open = showParallel(profile,book)
  return '<article class="card" data-id="' + esc(book.id) + '">' + bookButton(book) +
    '<div class="card-meta">' + esc(book.author) + '<span>' + esc(book.owner || 'بدون مسئول') + '</span></div><div class="badges">' + badge(book) +
    (book.due ? '<time>' + date(book.due) + '</time>' : '') + '</div>' +
    (open ? '<div class="tracks"><span>مجوز · ' + labels.permit[book.permit] + '</span><span>جلد · ' + labels.cover[book.cover] + '</span></div>' : '') +
    (canChange(user,book.flow,book.stage) && stageFor(profile,book.stage).next.length ? '<button type="button" class="grip icon" data-book="' + esc(book.id) + '" aria-label="جابه‌جایی ' + esc(book.title) + '">' + i('grip') + '</button>' : '') + '</article>'
}
function renderBoard(books) {
  const selected = space.profiles.find((item) => profileKey(item) === filters.profile)
  const groups = selected ? [selected] : currentProfiles(space.profiles).filter((item) => books.some((b) => profileKey(getProfile(space,b)) === profileKey(item)))
  for (const book of books) if (!groups.some((item) => profileKey(item) === profileKey(getProfile(space,book)))) groups.push(getProfile(space,book))
  if (!groups.length) return empty()
  return groups.map((profile) => {
    const own = books.filter((book) => getProfile(space,book) === profile)
    const phases = [...new Set(profile.stages.map((step) => step.phase))]
    return '<div class="board-group"><h3>' + esc(profile.name) + ' <small>بازبینی ' + fa(profile.version) + '</small></h3>' +
      '<div class="phase-bar">' + phases.map((phase) => '<button class="button ' + (phase === filters.phase ? 'soft selected' : 'plain') + '" type="button" data-phase="' + esc(phase) + '">' + esc(phase) + '</button>').join('') + '</div>' +
      '<div class="board" tabindex="0" aria-label="ستون‌های مراحل">' + profile.stages.filter((stage) => !filters.phase || stage.phase === filters.phase).map((stage) => {
        const rows = own.filter((book) => book.stage === stage.id)
        return '<section class="column" data-step="' + esc(stage.id) + '" data-profile="' + profileKey(profile) + '"><h4>' + esc(stage.name) + '<span>' + fa(rows.length) + '</span></h4>' + (rows.map(card).join('') || '<p class="column-empty">بدون کتاب</p>') + '</section>'
      }).join('') + '</div></div>'
  }).join('')
}
function renderLanes(books) {
  if (!books.length) return empty()
  const byProfile = Map.groupBy ? Map.groupBy(books,(book) => getProfile(space,book)) : new Map([...new Set(books.map((book) => getProfile(space,book)))].map((p) => [p,books.filter((book) => getProfile(space,book) === p)]))
  return [...byProfile].map(([profile,own]) => {
    const stages = profile.stages.filter((step) => own.some((book) => book.stage === step.id))
    const lanes = new Map()
    for (const book of own) {
      const title = lane === 'status' ? labels.status[book.status] : lane === 'role' ? stageFor(profile,book.stage).role : book.owner || 'بدون مسئول'
      if (!lanes.has(title)) lanes.set(title,[])
      lanes.get(title).push(book)
    }
    const grid = ' style="--stage-count:' + stages.length + '"'
    return '<div class="board-group"><h3>' + esc(profile.name) + '</h3><div class="swim-scroll" tabindex="0" aria-label="خط‌های کاری بر حسب مرحله"><div class="swim-grid"' + grid + '><div class="swim-row swim-caption"><span>خط کاری</span>' +
      stages.map((step) => '<strong>' + esc(step.name) + '</strong>').join('') + '</div>' +
      [...lanes].map(([title,items]) => '<div class="swim-row"><div class="lane-head"><h4>' + esc(title) + '</h4><span>' + fa(items.length) + ' کتاب</span></div>' +
        stages.map((step) => '<div class="swim-cell" data-step="' + esc(step.id) + '" data-profile="' + profileKey(profile) + '">' + items.filter((book) => book.stage === step.id).map(card).join('') + '</div>').join('') + '</div>').join('') + '</div></div></div>'
  }).join('')
}
function renderReport(books) {
  const rows = report(space,books)
  const maximum = Math.max(1,...rows.map((row) => row.count))
  return '<div class="report-grid"><section><h3>گلوگاه‌های فعلی</h3><p class="muted">مراحل با دیرکرد بیشتر در ابتدای گزارش دیده می‌شوند.</p>' +
    (rows.length ? '<div class="report-rows">' + rows.map((row) => '<article><div><strong>' + esc(row.name) + '</strong><small>' + esc(row.profile) + '</small></div><div class="bar" aria-label="' + fa(row.count) + ' کتاب"><span style="width:' + Math.round(row.count / maximum*100) + '%"></span></div><p>' + fa(row.count) + ' کتاب · ' + fa(row.late) + ' دیرکرد · ' + fa(row.waiting) + ' انتظار یا تعلیق</p><p>بیشترین ماندگاری ' + fa(row.maxAge) + ' روز</p></article>').join('') + '</div>' : empty('موردی برای گزارش گلوگاه وجود ندارد.')) +
    '</section><section><h3>موعدهای گذشته</h3>' + table(books.filter((book) => isLate(book))) + '</section></div>'
}
function renderResults() {
  const books = filterBookList().sort((a,b) => Number(isLate(b)) - Number(isLate(a)) || Number(b.urgent) - Number(a.urgent) || b.updated.localeCompare(a.updated))
  $('#result-count').textContent = fa(books.length) + ' کتاب در این نما'
  $('#results').innerHTML = page === 'reports' ? renderReport(books) : layout === 'board' ? renderBoard(books) : layout === 'lanes' ? renderLanes(books) : table(books)
}
function renderProfiles() {
  $('#view').innerHTML = '<section class="surface work"><div class="work-head"><div><h2>الگوهای این نشر</h2><p>هر کتاب با بازبینی مشخصی از الگو به گردش می‌افتد.</p></div>' + (manage() ? cmd('new-profile','ساخت الگو از پایه','primary','plus') : '') + '</div><div class="profiles">' +
    currentProfiles(space.profiles).map((profile) => '<article class="profile-card"><div class="profile-icon">' + i('flow') + '</div><h3>' + esc(profile.name) + '</h3><p>' + fa(profile.stages.length) + ' مرحله · بازبینی ' + fa(profile.version) + '</p><div class="phase-labels">' +
      [...new Set(profile.stages.map((step) => step.phase))].map((phase) => '<span>' + esc(phase) + '</span>').join('') +
      '</div><div class="actions">' + (manage() ? cmd('revise/' + profile.id,'بازبینی الگو') + cmd('clone/' + profile.id,'ساخت کپی','plain') : cmd('inspect/' + profile.id,'مشاهدهٔ الگو')) + '</div></article>').join('') + '</div></section>'
}
function renderTeam() {
  $('#view').innerHTML = '<section class="surface work"><div class="work-head"><div><h2>افراد این فضای نشر</h2><p>ناظر می‌بیند، همکار پرونده‌ها را به‌روز می‌کند و مدیر الگو و اعضا را مدیریت می‌کند.</p></div><div class="actions">' +
    (manage() ? cmd('member','افزودن همکار','primary','plus') : '') + (user.root ? cmd('workspace','فضای نشر تازه','soft','plus') : '') + '</div></div><div class="people">' + space.members.map((person) =>
      '<article class="person"><div class="avatar">' + esc(person.name[0]) + '</div><div><strong>' + esc(person.name) + '</strong><small>' + esc(person.username) + ' · ' + labels.roles[person.role] + (person.role === 'editor' ? ' · ' + fa((person.grants || []).length) + ' مرحلهٔ مجاز' : '') + '</small></div>' + (manage() && person.username !== 'admin' ? cmd('member-edit/' + person.username,'ویرایش','plain') : '') + '</article>').join('') + '</div></section>'
}
function renderInbox() {
  const events = inboxEvents()
  $('#view').innerHTML = '<section class="surface work"><div class="work-head"><div><h2>کارهای من</h2><p>' + esc(user.name) + ' · ' + fa(events.length) + ' مورد</p></div>' + (events.some((event) => event.unread) ? cmd('read','علامت‌گذاری خوانده‌شده') : '') +
    '</div><div class="inbox">' + (events.map(({book,title,detail,at,unread}) => '<article><span class="metric-icon">' + i(unread ? 'inbox' : 'clock') + '</span><div><strong>' + esc(title) + '</strong><p>' + bookButton(book) + (detail ? ' · ' + esc(detail) : '') + '</p></div><time>' + date(at) + '</time></article>').join('') || empty('برای شما کار نیازمند پیگیری ثبت نشده است.')) + '</div></section>'
}

function showModal(title,kicker,html,type) {
  $('#modal-title').textContent = title
  $('#modal-kicker').textContent = kicker
  $('#modal-body').innerHTML = html
  activeForm = type
  if (!dialog.open) dialog.showModal()
}
const field = (label,name,value,extra = '') => '<label>' + label + '<input name="' + name + '" value="' + esc(value) + '" ' + extra + '></label>'
const select = (label,name,list,current) => '<label>' + label + '<select name="' + name + '">' + options(list,current) + '</select></label>'
const formEnd = (label) => '<p class="error" id="form-error" role="alert"></p><div class="dialog-actions"><button class="button primary" type="submit">' + label + '</button>' + cmd('close','بستن') + '</div></form>'
const stageChoices = (profile,book) => book ? [book.stage,...stageFor(profile,book.stage).next] : [profile.stages[0].id]

function showBook(book, destination = null, selected = null, draft = {}) {
  activeBook = book
  const profiles = currentProfiles(space.profiles).filter((p) => book || canChange(user,p.id,p.stages[0].id))
  const profile = book ? getProfile(space,book) : profiles.find((item) => profileKey(item) === selected) || profiles.find((item) => item.id === space.id) || profiles[0]
  if (!canEdit() && !book) return
  const locked = book ? !canChange(user,book.flow,book.stage) : !canEdit()
  const record = book || {title:'',author:'',stage:profile.stages[0].id,username:'',status:'active',urgent:false,reason:'',notes:'',due:'',permit:0,cover:0,files:[],history:[]}
  const choice = destination || record.stage
  const next = stageFor(profile,choice)
  const handoff = choice !== record.stage
  const tracks = showParallel(profile,record) || next.parallel
  const timeline = record.history.length ? '<section class="book-sub"><h3>خط زمان کتاب</h3><ol class="timeline">' + [...record.history].reverse().map((entry) => '<li><div><strong>' +
    esc(stageFor(profile,entry.to)?.name || 'به‌روزرسانی پرونده') + '</strong><span>' + date(entry.at) + '</span></div><small>' +
    esc(entry.actor) + (entry.owner ? ' · ' + esc(entry.owner) : '') + (entry.note ? ' · ' + esc(entry.note) : '') + '</small></li>').join('') + '</ol></section>' : ''
  const files = book ? '<section class="book-sub"><div class="sub-head"><h3>پیوست‌های کتاب</h3>' + (!locked ? '<label class="button soft attach">' + i('attach') + 'افزودن پیوست<input id="attachment" type="file" accept=".pdf,.docx,.odt,.txt,.png,.jpg,.jpeg,.webp,.zip" aria-label="افزودن پیوست"></label>' : '') + '</div>' +
    (record.files.map((file) => '<button class="file-link" type="button" data-file="' + esc(file.id) + '">' + i('down') + esc(file.name) + ' · ' + esc(stageFor(profile,file.stage)?.name || 'پیوست پرونده') + '</button>').join('') || '<p class="muted">پیوستی ثبت نشده است.</p>') + '<p class="error" id="file-error" role="alert"></p></section>' : ''
  const corrections = book ? '<section class="book-sub"><h3>فهرست اصلاحات تأییدشده</h3>' +
    '<p class="muted">اصلاحاتی را که باید اعمال شوند ثبت کنید و هنگام بررسی، موارد تکمیل‌شده را علامت بزنید.</p><div class="corrections">' +
    (record.checks || []).map((item) => '<label><input type="checkbox" name="completed" value="' + esc(item.id) + '"' +
      ((draft.completed || (record.checks || []).filter((check) => check.done).map((check) => check.id)).includes(item.id) ? ' checked' : '') +
      '> <span>' + esc(item.text) + '<small>' + esc(stageFor(profile,item.stage)?.name || '') + ' · ' + esc(item.actor) +
      (item.checkedBy ? ' · کنترل ' + esc(item.checkedBy) : '') + '</small></span></label>').join('') + '</div>' +
    (!locked && record.status !== 'done' ? field('اصلاح تازه','newCheck',draft.newCheck,'maxlength="300" placeholder="مثلاً ص. ۲۵، سرصفحهٔ شروع فصل حذف شود"') : '') + '</section>' : ''
  const choices = space.members.filter((member) => canChange(member,profile.id,next.id) || (!handoff && member.username === record.username)).map((member) => [member.username,member.name])
  const phone = space.members.find((member) => member.username === record.username)?.phone
  const sms = phone && book && locked === false ? '<a class="button soft" href="' + esc('sms:' + phone + '?body=' + encodeURIComponent('چاپ‌راه – «' + book.title + '» · ' + formatStep(book) + (book.due ? ' · موعد پیگیری ' + date(book.due) : ''))) + '">آماده‌سازی پیامک</a>' : ''
  const statuses = Object.entries(labels.status).filter(([id]) => id !== 'done' || record.status === 'done')
  const profileSelect = !book ? select('الگوی تولید','profile',profiles.map((item) => [profileKey(item),item.name + ' · بازبینی ' + fa(item.version)]),profileKey(profile)) : ''
  const summary = book ? '<div class="book-summary"><span>شروع ' + date(book.started) + '</span><span>ورود به مرحله ' + date(book.stageSince) + '</span><span>' + fa(age(book.stageSince)) + ' روز در مرحله</span>' + sms + '</div>' : ''
  const identity = field('عنوان کتاب','title',draft.title ?? record.title,'maxlength="140" required') +
    field('نام مؤلف','author',draft.author ?? record.author,'maxlength="100" required')
  const stageField = select('مرحلهٔ تولید','stage',stageChoices(profile,book).map((id) => [id,stageFor(profile,id).name]),choice)
  const ownership = select('مسئول پیگیری','username',[['','بدون مسئول'],...choices],draft.username ?? (handoff && !choices.some(([username]) => username === record.username) ? '' : record.username)) +
    field('موعد پیگیری شمسی','due',draft.due ?? (handoff || !book ? '' : record.due ? date(record.due) : ''),'inputmode="text" placeholder="' + (next.days ? ('خودکار · ' + fa(next.days) + ' روز') : '۱۴۰۵/۰۹/۱۵') + '" maxlength="10"')
  const notes = field(handoff ? 'یادداشت تحویل یا دلیل بازگشت' : 'افزودن نظر به خط زمان','moveNote',draft.moveNote,'maxlength="400"')
  const optionsArea = '<details class="book-option"' + (draft.expanded ? ' open' : '') + '><summary>' +
    (book ? 'جزئیات و پیش‌نیازهای پرونده' : 'تنظیمات کتاب') + '</summary><div class="form-grid">' +
    (book ? identity : profileSelect) + (!handoff ? stageField + notes : '') +
    select('وضعیت کار','status',statuses,draft.status ?? (handoff ? 'active' : record.status)) +
    field('دلیل انتظار یا تعلیق','reason',draft.reason ?? (handoff ? '' : record.reason),'maxlength="220"') +
    '<label class="flag"><input type="checkbox" name="urgent"' + ((draft.urgent !== undefined ? draft.urgent : record.urgent) ? ' checked' : '') + '> پیگیری فوری</label>' +
    (tracks ? select('مجوز نشر','permit',labels.permit.map((x,j) => [String(j),x]),String(draft.permit ?? record.permit)) +
      select('طراحی جلد','cover',labels.cover.map((x,j) => [String(j),x]),String(draft.cover ?? record.cover)) : '') +
    '</div><label>یادداشت پرونده<textarea name="notes" rows="3" maxlength="2000">' + esc(draft.notes ?? record.notes) + '</textarea></label>' +
    corrections + '</details>'
  const activity = files || timeline ? '<details class="book-option"><summary>پیوست‌ها و خط زمان</summary>' + files + timeline + '</details>' : ''
  showModal(book ? book.title : 'ثبت کتاب تازه',book ? profile.name + ' · بازبینی ' + fa(profile.version) : 'پروندهٔ تولید',
    (book && !handoff ? summary : '') + '<form id="book-form"><fieldset' + (locked ? ' disabled' : '') + '><div class="form-grid">' +
    (!book ? identity : '') + (handoff ? stageField + notes : '') + ownership + '</div>' + optionsArea +
    '</fieldset>' + (locked ? '</form>' : formEnd(book ? (handoff ? 'ثبت تحویل' : 'ذخیرهٔ پرونده') : 'ثبت کتاب')) + activity,'book')
  $('#book-form').dataset.profile = profileKey(profile)
}

function profileFields(profile,readonly) {
  const selectTargets = (step) => profile.stages.filter((target) => target.id !== step.id).map((target) =>
    '<label><input type="checkbox" name="route-' + esc(step.id) + '" value="' + esc(target.id) + '"' + (step.next.includes(target.id) ? ' checked' : '') + '> ' + esc(target.name) + '</label>').join('')
  return '<form id="profile-form"><fieldset' + (readonly ? ' disabled' : '') + '>' + field('نام الگو','name',profile.name,'required maxlength="100"') +
    '<div class="gate-options"><label><input type="checkbox" name="requirePermit"' + (profile.requirePermit ? ' checked' : '') + '> مجوز برای تحویل الزامی است</label><label><input type="checkbox" name="requireCover"' + (profile.requireCover ? ' checked' : '') + '> تأیید جلد برای تحویل الزامی است</label></div>' +
    '<p class="muted">مرحلهٔ اول نقطهٔ شروع و مرحلهٔ آخر نقطهٔ تحویل است. برای شاخه‌ها و برگشت‌ها، مقصدهای هر مرحله را انتخاب کنید.</p><div class="steps">' +
    profile.stages.map((step,index) => '<section class="step-edit"><div class="sub-head"><h3>' + fa(index+1) + '. ' + esc(step.name) + '</h3>' +
      (!readonly ? '<div class="actions">' + (index > 0 ? cmd('up/' + step.id,'بالاتر','plain') : '') + (index < profile.stages.length-1 ? cmd('down/' + step.id,'پایین‌تر','plain') : '') + cmd('remove/' + step.id,'حذف','plain') + '</div>' : '') +
      '</div><div class="form-grid">' + field('نام مرحله','name-' + step.id,step.name,'required maxlength="75"') + field('بخش','phase-' + step.id,step.phase,'required maxlength="75"') +
      field('نقش پیش‌فرض','role-' + step.id,step.role,'required maxlength="75"') + field('مهلت پیش‌فرض (روز)','days-' + step.id,step.days,'type="number" min="0" max="365" required') +
      '</div><label class="flag"><input type="checkbox" name="parallel-' + step.id + '"' + (step.parallel ? ' checked' : '') + '> در این مرحله پیگیری مجوز و جلد آغاز می‌شود</label>' +
      '<details><summary>مقصدهای مجاز · ' + fa(step.next.length) + '</summary><div class="routes">' + selectTargets(step) + '</div></details></section>').join('') +
    '</div>' + (!readonly ? cmd('add-step','افزودن مرحله','soft','plus') : '') + '</fieldset>' + (readonly ? '</form>' : formEnd('انتشار بازبینی'))
}
function openProfile(profile, mode) {
  sourceProfile = mode === 'revise' ? profile.id : null
  editedProfile = structuredClone(profile)
  if (mode === 'clone' || mode === 'new') {
    editedProfile.id = uid()
    editedProfile.name = mode === 'new' ? '' : profile.name + ' · کپی'
  }
  showModal(mode === 'revise' ? 'بازبینی الگو' : mode === 'inspect' ? profile.name : 'ساخت الگوی نشر','الگوهای نشر',profileFields(editedProfile,mode === 'inspect'),'profile')
}
function readProfile() {
  const data = new FormData($('#profile-form'))
  return {...editedProfile,name:String(data.get('name') || '').trim(),requireCover:data.has('requireCover'),requirePermit:data.has('requirePermit'),
    stages:editedProfile.stages.map((step) => ({
      id:step.id, name:String(data.get('name-' + step.id) || '').trim(),phase:String(data.get('phase-' + step.id) || '').trim(),
      role:String(data.get('role-' + step.id) || '').trim(),days:Number(data.get('days-' + step.id)),parallel:data.has('parallel-' + step.id),
      next:data.getAll('route-' + step.id),
    }))}
}
function editSteps(action,id) {
  editedProfile = readProfile()
  const next = editedProfile.stages
  const index = next.findIndex((step) => step.id === id)
  if (action === 'add-step') {
    if (next.length >= 32) return toast('سقف هر الگو ۳۲ مرحله است.',true)
    const newId = uid()
    const previous = next.at(-2)
    if (previous.next.includes(next.at(-1).id)) previous.next = previous.next.map((target) => target === next.at(-1).id ? newId : target)
    else previous.next.push(newId)
    next.splice(-1,0,{id:newId,name:'مرحلهٔ تازه',phase:previous.phase,role:previous.role,days:2,next:[next.at(-1).id]})
  } else if (action === 'remove') {
    if (next.length <= 2) return toast('الگو باید دست‌کم دو مرحله داشته باشد.',true)
    next.splice(index,1)
    for (const step of next) step.next = step.next.filter((target) => target !== id)
  } else {
    const destination = index + (action === 'up' ? -1 : 1)
    const [step] = next.splice(index,1)
    next.splice(destination,0,step)
  }
  const heading = $('#modal-title').textContent
  const scroll = dialog.scrollTop
  showModal(heading,'الگوهای نشر',profileFields(editedProfile,false),'profile')
  dialog.scrollTop = scroll
}

function openMember(person = null) {
  const roles = Object.entries(labels.roles)
  const grants = currentProfiles(space.profiles).map((profile) => '<details><summary>' + esc(profile.name) + '</summary><div class="routes">' +
    profile.stages.map((step) => {
      const key = profile.id + '/' + step.id
      return '<label><input type="checkbox" name="grants" value="' + esc(key) + '"' + ((person?.grants || []).includes(key) ? ' checked' : '') + '> ' + esc(step.name) + '</label>'
    }).join('') + '</div></details>').join('')
  showModal(person ? 'ویرایش همکار' : 'افزودن همکار','همکاران','<form id="member-form" data-editing="' + Boolean(person) + '"><div class="form-grid">' +
    field('نام نمایشی','name',person?.name,'required maxlength="100"') + field('نام کاربری','username',person?.username,'required dir="ltr" pattern="[a-zA-Z0-9._-]{3,40}"' + (person ? ' readonly' : '')) +
    select('سطح دسترسی','role',roles,person?.role || 'editor') + field('شمارهٔ همراه برای پیامک','phone',person?.phone,'dir="ltr" type="tel" placeholder="09120000000" maxlength="16"') +
    (live ? field(person ? 'گذرواژهٔ تازه در صورت نیاز' : 'گذرواژهٔ اولیه','password','','type="password" minlength="12" maxlength="72" autocomplete="new-password"' + (person ? '' : ' required')) : '') +
    '</div><div class="book-sub"><h3>مراحل قابل‌ویرایش برای همکار تولید</h3><p class="muted">همکار فقط در مرحله‌های منتخب می‌تواند پرونده یا پیوست را تغییر دهد. مدیر دسترسی کامل و ناظر دسترسی مشاهده دارد.</p>' + grants + '</div>' + formEnd('ثبت همکار'),'member')
}
function openWorkspace() {
  showModal('فضای نشر تازه','فضاهای نشر','<form id="workspace-form">' +
    field('نام انتشارات','name','','required maxlength="100"') + '<p class="muted">فضا با الگوی نشر استاندارد آغاز می‌شود و اعضا و کتاب‌های مستقل دارد.</p>' + formEnd('ایجاد فضا'),'workspace')
}

function exportReport() {
  const clean = (x) => {
    const value = String(x ?? '')
    return '"' + (/^[\s]*[=+@-]/.test(value) ? "'" : '') + value.replaceAll('"','""') + '"'
  }
  const rows = [['عنوان','مؤلف','الگو','بازبینی','مرحله','مسئول','وضعیت','فوری','موعد گذشته','شروع','ورود به مرحله','موعد','روز در مرحله','مجوز','جلد']]
  for (const book of filterBookList()) rows.push([book.title,book.author,getProfile(space,book).name,fa(book.flowVersion),formatStep(book),book.owner,labels.status[book.status],book.urgent?'بله':'خیر',isLate(book)?'بله':'خیر',date(book.started),date(book.stageSince),date(book.due),fa(age(book.stageSince)),labels.permit[book.permit],labels.cover[book.cover]])
  const blob = new Blob(['\ufeff' + rows.map((row) => row.map(clean).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
  saveDownload(URL.createObjectURL(blob),'chaprah-' + today() + '.csv',true)
}

function errors(error) {
  const field = $('#form-error')
  if (dialog.open && field) field.textContent = error.message
  else toast(error.message,true)
}

document.addEventListener('submit',async (event) => {
  const form = event.target.closest('#modal-body form')
  if (!form) return
  event.preventDefault()
  const submit = form.querySelector('button[type="submit"],button:not([type])')
  if (!submit || busy) return
  submit.disabled = true
  $('#form-error').textContent = ''
  try {
    const fields = new FormData(form)
    const input = Object.fromEntries(fields)
    if (activeForm === 'book') {
      const flow = space.profiles.find((p) => profileKey(p) === form.dataset.profile)
      const person = space.members.find((member) => member.username === input.username)
      const book = {id:activeBook?.id || uid(),flow:flow.id,flowVersion:flow.version,stage:input.stage,
        title:input.title.trim(),author:input.author.trim(),username:input.username,owner:person?.name || '',
        due:isoFromPersian(input.due),status:input.status,urgent:input.urgent === 'on',reason:input.reason.trim(),
        moveNote:input.moveNote?.trim() || '',newCheck:input.newCheck?.trim() || '',completed:fields.getAll('completed'),notes:input.notes.trim(),permit:Number(input.permit || 0),cover:Number(input.cover || 0)}
      await send('book',{book})
      selectedBook = book.id
      preferences.set('book.' + space.id,book.id)
    } else if (activeForm === 'profile') {
      const profile = readProfile()
      if (sourceProfile) profile.id = sourceProfile
      validateProfile(profile)
      await send('profile',{profile})
    } else {
      if (activeForm === 'member') { input.grants = fields.getAll('grants'); input.editing = form.dataset.editing === 'true' }
      if (input.phone) input.phone = input.phone.replace(/[۰-۹٠-٩]/g,(c) => String(c.charCodeAt(0) & 15)).trim()
      input.name = input.name.trim()
      if (!input.name) throw new Error('نام را وارد کنید.')
      if (input.phone && !/^\+?\d{8,15}$/.test(input.phone)) throw new Error('شمارهٔ همراه معتبر نیست.')
      await send(activeForm,input)
    }
    if (activeForm === 'book' && page === 'desk') renderDesk()
    dialog.close()
    toast('تغییر ثبت شد.')
  } catch (error) { errors(error) }
  finally { submit.disabled = false }
})

document.addEventListener('click',async (event) => {
  const button = event.target.closest('button')
  if (!button) return
  const data = button.dataset
  if (data.page) { page = data.page; render(); return }
  if (data.deskBook) {
    selectedBook = data.deskBook
    preferences.set('book.' + space.id,selectedBook)
    renderDeskResults()
    $('#station-book')?.focus({preventScroll:true})
    if (matchMedia('(max-width: 760px)').matches) $('#station-book')?.scrollIntoView({block:'start'})
    return
  }
  if (data.station !== undefined) {
    const index = Number(data.station)
    stationFilter = stationFilter?.index === index && stationFilter.profile === data.flow ? null : {index,profile:data.flow}
    renderDeskResults()
    $('#desk-results [data-station="' + index + '"]')?.focus({preventScroll:true})
    return
  }
  if (data.layout) { layout = data.layout; preferences.set('layout',layout); renderCollection(); return }
  if (data.status !== undefined) { filters.status = data.status; renderCollection(); return }
  if (data.phase) { filters.phase = filters.phase === data.phase ? '' : data.phase; filters.stage = ''; renderCollection(); return }
  if (data.book) { const book = space.books.find((item) => item.id === data.book); if (book) showBook(book); return }
  if (data.file) {
    const file = activeBook.files.find((item) => item.id === data.file)
    if (!file) return
    try { if (live) saveDownload(fileHref(space.id,activeBook.id,file.id),file.name); else await demoFile(file) }
    catch (error) { toast(error.message,true) }
    return
  }
  if (!data.action) return
  const [action,id] = data.action.split('/')
  if (action === 'export') exportReport()
  if (action === 'show-all-stations') { stationFilter = null; renderDeskResults() }
  if (action === 'unblock') { const book = deskSelection(); if (book) showBook(book,null,null,{expanded:true}) }
  if (action === 'handoff') {
    const book = deskSelection()
    if (book && canChange(user,book.flow,book.stage) && stageFor(getProfile(space,book),book.stage).next.includes(id)) showBook(book,id)
  }
  if (action === 'close') dialog.close()
  if (action === 'reset') { filters = {query:'',profile:'',phase:'',stage:'',owner:'',status:'',track:''}; renderCollection() }
  if (action === 'read') send('read',{}).then(() => toast('اعلان‌ها خوانده شدند.')).catch((error) => toast(error.message,true))
  if (action === 'member') openMember()
  if (action === 'member-edit') openMember(space.members.find((person) => person.username === id))
  if (action === 'workspace') openWorkspace()
  if (action === 'new-profile') openProfile(catalog[0],'new')
  if (['revise','clone','inspect'].includes(action)) openProfile(currentProfiles(space.profiles).find((item) => item.id === id),action)
  if (['add-step','up','down','remove'].includes(action)) editSteps(action,id)
})
document.addEventListener('input',(event) => {
  if (event.target.id === 'desk-query') { deskQuery = event.target.value; renderDeskResults(); return }
  if (event.target.id === 'query') { filters.query = event.target.value; renderResults() }
})
document.addEventListener('change',async (event) => {
  const {target} = event
  if (target.id === 'desk-scope') { deskScope = target.value; renderDeskResults(); return }
  if (target.dataset.filter) {
    filters[target.dataset.filter] = target.value
    if (target.dataset.filter === 'profile') { filters.phase = ''; filters.stage = '' }
    if (target.dataset.filter === 'phase') filters.stage = ''
    renderCollection()
    return
  }
  if (target.id === 'laneby') { lane = target.value; preferences.set('lane',lane); renderResults() }
  if (target.closest('#book-form') && ['stage','profile'].includes(target.name)) {
    const draft = Object.fromEntries(new FormData(target.form))
    draft.completed = new FormData(target.form).getAll('completed')
    draft.urgent = target.form.elements.urgent.checked
    draft.expanded = Boolean(target.form.querySelector('details.book-option')?.open || (target.name === 'stage' && target.value === activeBook?.stage))
    if (target.name === 'stage') delete draft.username
    if (target.name === 'stage') { delete draft.due; delete draft.status; delete draft.reason }
    showBook(activeBook,target.name === 'stage' ? target.value : null,target.name === 'profile' ? target.value : null,draft)
    $('#book-form').elements[target.name].focus()
  }
  if (target.id !== 'attachment' || !target.files[0]) return
  const file = target.files[0]
  const error = $('#file-error')
  if (!file.size || file.size > 5 * 1024 * 1024 || !/\.(pdf|docx|odt|txt|png|jpe?g|webp|zip)$/i.test(file.name)) {
    error.textContent = 'فایل PDF، Word، تصویر، متن یا ZIP تا ۵ مگابایت انتخاب کنید.'
    return
  }
  const data = new FormData()
  data.set('book',activeBook.id)
  data.set('file',file)
  try {
    await send('file',data)
    showBook(space.books.find((item) => item.id === activeBook.id))
    const activity = $('#attachment')?.closest('details')
    if (activity) activity.open = true
    toast('پیوست ثبت شد.')
  } catch (problem) { error.textContent = problem.message; toast(problem.message,true) }
})

$('#tenant').addEventListener('change',async (event) => {
  stationFilter = null; selectedBook = ''; deskQuery = ''; deskScope = 'all'
  filters = {query:'',profile:'',phase:'',stage:'',owner:'',status:'',track:''}
  try { await load(event.target.value) }
  catch (error) { toast(error.message,true); $('#tenant').value = space.id }
})
$('#add-book').onclick = () => showBook(null)
$('#close').onclick = () => dialog.close()
$('#theme').onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; preferences.set('theme',theme); setTheme() }
$('#logout').onclick = async () => {
  try {
    await exchange('logout',{})
    $('#view').innerHTML = ''
    showLogin()
  } catch (error) { toast(error.message,true) }
}

let drag
let suppressedGrip
document.addEventListener('pointerdown',(event) => {
  const handle = event.target.closest('.grip')
  if (!handle || event.button !== 0 || drag) return
  const book = space.books.find((item) => item.id === handle.dataset.book)
  handle.setPointerCapture(event.pointerId)
  drag = {handle,book,profile:getProfile(space,book),id:event.pointerId,x:event.clientX,y:event.clientY}
})
document.addEventListener('pointermove',(event) => {
  if (!drag || drag.id !== event.pointerId) return
  const allowed = stageFor(drag.profile,drag.book.stage).next
  if (!drag.tray) {
    if (Math.hypot(event.clientX-drag.x,event.clientY-drag.y) < 8) return
    const tray = document.createElement('div')
    tray.className = 'drop-tray'
    tray.innerHTML = '<strong>برای تحویل، روی مقصد رها کنید</strong><div>' + allowed.map((id) => '<span data-step="' + id + '" data-profile="' + profileKey(drag.profile) + '">' + esc(stageFor(drag.profile,id).name) + '</span>').join('') + '</div>'
    document.body.append(tray)
    drag.tray = tray
  }
  const hit = document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-step]')
  drag.target?.classList.remove('drop-hover')
  drag.target = hit && hit.dataset.profile === profileKey(drag.profile) && allowed.includes(hit.dataset.step) ? hit : null
  drag.target?.classList.add('drop-hover')
})
function endDrag(event) {
  if (!drag || event.pointerId !== drag.id) return
  const state = drag
  drag = null
  if (!state.tray) return
  suppressedGrip = state.handle
  setTimeout(() => { suppressedGrip = null },200)
  state.target?.classList.remove('drop-hover')
  state.tray.remove()
  if (event.type === 'pointerup' && state.target) showBook(state.book,state.target.dataset.step)
}
for (const event of ['pointerup','pointercancel','lostpointercapture']) document.addEventListener(event,endDrag)
document.addEventListener('click',(event) => {
  if (suppressedGrip && event.target.closest('.grip') === suppressedGrip) event.stopImmediatePropagation()
},true)

try { await load(preferences.get('space','')) }
catch (error) { if (live) showLogin(error.status === 401 ? '' : error.message); else toast(error.message,true) }

if (live) {
  const refresh = () => {
    if (!document.hidden && space && !busy && !dialog.open && !$('#login').open) load(space.id).catch((error) => {
      if (error.status === 401) showLogin(error.message)
    })
  }
  window.addEventListener('focus',refresh)
  setInterval(refresh,60000)
  if ('serviceWorker' in navigator && document.documentElement.dataset.mode === 'live') {
    navigator.serviceWorker.register(new URL('app/sw.js',baseUrl)).catch(() => {})
  }
  if (document.documentElement.dataset.mode === 'eitaa') {
    const sdk = window.Eitaa?.WebApp || window.Eitaa?.App
    sdk?.ready?.()
    sdk?.expand?.()
  }
}
