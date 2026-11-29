import { phases, stages, parallel, eligible, waiting, stageName, printBlock, demoBooks, fa } from './model.js'

const icons = {
  book: 'M4 19V6a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0 0 4h14M8 8h8M8 12h5',
  board: 'M3 4h18v16H3zM9 4v16M15 4v16',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  plus: 'M12 5v14M5 12h14',
  search: 'M21 21l-5-5M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  filter: 'M4 7h16M7 12h10M10 17h4',
  close: 'M6 6l12 12M18 6 6 18',
  grip: 'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',
  arrow: 'M15 6l-6 6 6 6',
  clock: 'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  permit: 'M6 3h9l4 4v14H5V3h1ZM14 3v5h5M8 14l2 2 5-5',
  print: 'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM16 11h2',
  logout: 'M10 4H4v16h6m4-4 4-4-4-4m-5 4h10',
}
const icon = (name) => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' + icons[name] + '"/></svg>'
const $ = (selector) => document.querySelector(selector)
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const normalize = (value) => value.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,'').toLowerCase()
const isDemo = !location.pathname.split('/').includes('app')
const storageKey = 'chaprah.publisher.demo.00'
const editor = $('#editor')
const login = $('#login')
const board = $('#board')
const formatDate = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeZone: 'Asia/Tehran' })
const isoDay = new Intl.DateTimeFormat('en-CA', { year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Tehran' })
const dateLabel = (date) => formatDate.format(new Date(date.length === 10 ? date + 'T12:00:00Z' : date))
const isLate = (book) => book.due && book.stage !== 'sent' && book.due < isoDay.format(new Date())
let books = []
let revision = 0
let token = ''
let phase = 0
let view = 'board'
let editing = null
let drag = null
let toastTimer
let busy = false

document.querySelectorAll('[data-icon]').forEach((element) => { element.innerHTML = icon(element.dataset.icon) })

const filters = {
  all: () => true,
  waiting: (book) => waiting.includes(book.stage),
  permit: (book) => eligible.includes(book.stage) && book.permit !== 3,
  cover: (book) => eligible.includes(book.stage) && book.cover !== 3,
  urgent: (book) => book.urgent && book.stage !== 'sent',
  late: isLate,
  sent: (book) => book.stage === 'sent',
}

function toast(message) {
  const element = $('#toast')
  element.textContent = message
  element.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { element.hidden = true }, 3800)
}

function matches(book) {
  const query = normalize($('#search').value)
  return filters[$('#filter').value](book) && [book.title, book.author, book.owner].some((value) => normalize(value).includes(query))
}

function chips(book) {
  const tags = []
  if (book.urgent) tags.push('<span class="chip urgent">فوری</span>')
  if (eligible.includes(book.stage)) {
    tags.push('<span class="chip ' + (book.permit === 3 ? 'done' : '') + '">مجوز · ' + parallel.permit[book.permit] + '</span>')
    tags.push('<span class="chip ' + (book.cover === 3 ? 'done' : '') + '">جلد · ' + parallel.cover[book.cover] + '</span>')
  }
  if (book.due) tags.push('<span class="chip ' + (isLate(book) ? 'urgent' : '') + '">' + dateLabel(book.due) + '</span>')
  return tags.join('')
}

function card(book, list = false) {
  return '<article class="book-card" data-id="' + escape(book.id) + '">' +
    '<button class="book-open" type="button" aria-label="' + escape('جزئیات ' + book.title) + '">' +
    '<span class="art art-' + book.art + '" aria-hidden="true"><i></i></span>' +
    '<span class="book-copy"><strong>' + escape(book.title) + '</strong><small>' + escape(book.author) + '</small></span>' +
    '</button>' +
    (list ? '<span class="list-stage">' + stageName(book.stage) + '</span>' : '<button class="grip" type="button" title="جابجایی کتاب" aria-label="جابجایی ' + escape(book.title) + '">' + icon('grip') + '</button>') +
    (chips(book) ? '<div class="chips">' + chips(book) + '</div>' : '') + '</article>'
}

function render() {
  const filtered = books.filter(matches)
  const metrics = [
    ['book','کل کتاب‌ها','all',books.length,'purple'],
    ['clock','نزد مؤلف','waiting',books.filter(filters.waiting).length,'orange'],
    ['permit','پیگیری مجوز','permit',books.filter(filters.permit).length,'blue'],
    ['print','ارسال به چاپخانه','sent',books.filter(filters.sent).length,'mint'],
  ]
  $('#metrics').innerHTML = metrics.map(([symbol, title, filter, count, color]) =>
    '<button type="button" class="metric ' + color + '" data-metric="' + filter + '"><span class="metric-icon">' + icon(symbol) + '</span><span><small>' + title + '</small><strong>' + fa(count) + '</strong></span></button>').join('')
  $('#phases').hidden = view === 'list'
  $('#phases').innerHTML = phases.map((item, index) => '<button type="button" class="phase" data-phase="' + index + '" aria-pressed="' + (index === phase) + '" style="--phase-color:' + item.color + '"><i></i>' + item.name + '<span>' + fa(filtered.filter((book) => item.stages.includes(book.stage)).length) + '</span></button>').join('')
  $('#workspace-title').textContent = view === 'board' ? 'تابلوی تولید کتاب' : 'فهرست کتاب‌ها'
  $('#workspace-help').textContent = view === 'board' ? 'کارت را بکشید یا روی آن بزنید تا مرحلهٔ بعدی را انتخاب کنید.' : 'برای مشاهدهٔ جزئیات یا تغییر مرحله، کتاب را انتخاب کنید.'
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.classList.toggle('selected', view === button.dataset.view)
    button.setAttribute('aria-pressed', String(view === button.dataset.view))
  })
  const active = phases[phase]
  const count = view === 'list' ? filtered.length : filtered.filter((book) => active.stages.includes(book.stage)).length
  $('#shown').textContent = fa(count) + ' کتاب'
  board.classList.toggle('list-view', view === 'list')
  if (view === 'list') {
    board.innerHTML = filtered.map((book) => card(book, true)).join('') || '<p class="empty-list">کتابی با این فیلتر پیدا نشد.</p>'
    return
  }
  board.innerHTML = active.stages.map((stage) => {
    const group = filtered.filter((book) => book.stage === stage)
    return '<section class="column" data-target="' + stage + '" style="--column-color:' + (waiting.includes(stage) ? '#e3af80' : active.color) + '"><h3><i></i>' +
      stageName(stage) + '<span>' + fa(group.length) + '</span></h3><div class="cards">' + (group.map((book) => card(book)).join('') || '<p class="empty-stage">کتابی در این مرحله نیست.</p>') + '</div></section>'
  }).join('')
}

function options(values, selected) {
  return values.map(([value, label]) => '<option value="' + value + '"' + (value === selected ? ' selected' : '') + '>' + escape(label) + '</option>').join('')
}

function openEditor(book = null) {
  editing = book
  $('#edit-heading').textContent = book ? 'پروندهٔ کتاب' : 'ثبت کتاب جدید'
  $('#form-error').textContent = ''
  const entry = book || {stage:'received', permit:0, cover:0, history:[]}
  const field = (title, name, max, required = false) => '<label>' + title + '<input name="' + name + '" maxlength="' + max + '" value="' + escape(entry[name]) + '"' + (required ? ' required' : '') + '></label>'
  const destinations = book ? [book.stage, ...stages[book.stage].slice(1)] : ['received']
  const date = '<label>موعد پیگیری<input name="due" type="date" value="' + escape(entry.due) + '"></label>'
  const flow = '<label>مرحلهٔ تولید<select name="stage">' + options(destinations.map((stage) => [stage, stageName(stage)]), entry.stage) + '</select></label>'
  const tracks = eligible.includes(entry.stage) ? '<fieldset><legend>پیگیری موازی</legend><div class="field-grid">' +
    ['permit', 'cover'].map((key) => '<label>' + (key === 'permit' ? 'مجوز نشر' : 'طراحی جلد') + '<select name="' + key + '"' + (entry.stage === 'sent' ? ' disabled' : '') + '>' + options(parallel[key].map((label, index) => [index, label]), entry[key]) + '</select></label>').join('') + '</div></fieldset>' : ''
  const history = entry.history.length ? '<details><summary>گردش کار (' + fa(entry.history.length) + ')</summary><ol class="history">' +
    [...entry.history].reverse().map((line) => '<li><span>' + escape(line.text) + '</span><time datetime="' + escape(line.at) + '">' + dateLabel(line.at) + '</time></li>').join('') + '</ol></details>' : ''
  $('#book-fields').innerHTML = '<div class="field-grid">' + field('عنوان کتاب','title',140,true) + field('مؤلف','author',100,true) +
    field('مسئول پیگیری','owner',100) + date + flow +
    '<label class="checkbox"><input name="urgent" type="checkbox"' + (entry.urgent ? ' checked' : '') + '> پیگیری فوری</label></div>' + tracks +
    '<label>یادداشت<textarea name="notes" maxlength="2000" rows="3">' + escape(entry.notes) + '</textarea></label>' + history
  editor.showModal()
}

async function exchange(action, body) {
  const response = await fetch('../api/index.php?action=' + action, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : {'Content-Type':'application/json','X-Publisher-CSRF':token},
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || 'ارتباط با میز نشر برقرار نشد.')
    error.status = response.status
    if (response.status === 409 && Array.isArray(data.books)) {
      books = data.books
      revision = data.revision
      render()
    }
    throw error
  }
  return data
}

function record(book, old) {
  const events = []
  if (!old) events.push('ثبت و دریافت کتاب')
  if (old && old.stage !== book.stage) events.push(stageName(old.stage) + ' ← ' + stageName(book.stage))
  for (const [key, label] of [['permit','مجوز'], ['cover','جلد']]) {
    if (old && old[key] !== book[key]) events.push(label + ' · ' + parallel[key][book[key]])
  }
  const at = new Date().toISOString()
  return [...(old?.history || []), ...events.map((text) => ({text, at}))].slice(-100)
}

async function save(book, old) {
  if (busy) throw new Error('در حال ذخیرهٔ تغییر قبلی هستیم.')
  if (book.stage === 'sent' && printBlock(book)) throw new Error(printBlock(book))
  busy = true
  try {
    if (isDemo) {
      book.history = record(book, old)
      const next = old ? books.map((item) => item.id === book.id ? book : item) : [...books, book]
      localStorage.setItem(storageKey, JSON.stringify(next))
      books = next
    } else {
      const data = await exchange('save', {book, revision})
      books = data.books
      revision = data.revision
    }
    if (view === 'board') phase = phases.findIndex((item) => item.stages.includes(book.stage))
    render()
    toast(old && old.stage !== book.stage ? 'کتاب به «' + stageName(book.stage) + '» منتقل شد.' : 'پروندهٔ کتاب ذخیره شد.')
  } finally {
    busy = false
  }
}

$('#book-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const old = editing
  const form = new FormData(event.currentTarget)
  const book = {id: old?.id || crypto.randomUUID(), art: old?.art ?? (books.length % 6)}
  for (const key of ['title','author','owner','due','stage','notes']) book[key] = String(form.get(key) || '').trim()
  book.urgent = form.has('urgent')
  for (const key of ['permit','cover']) book[key] = form.has(key) ? Number(form.get(key)) : (old?.[key] || 0)
  if (!book.title || !book.author) {
    $('#form-error').textContent = 'عنوان و نام مؤلف را وارد کنید.'
    return
  }
  const button = event.currentTarget.querySelector('[type="submit"]')
  button.disabled = true
  $('#form-error').textContent = ''
  try { await save(book, old); editor.close() }
  catch (error) {
    if (error.status === 409) editor.close()
    if (error.status === 401) { editor.close(); showLogin(error.message) }
    if (error.status === 409) toast(error.message)
    $('#form-error').textContent = error.message
  } finally { button.disabled = false }
})

function showLogin(message = '') {
  $('#login-error').textContent = message
  if (!login.open) login.showModal()
}

$('#new-book').onclick = () => openEditor()
$('#close-editor').onclick = $('#cancel-editor').onclick = () => editor.close()
$('#search').addEventListener('input', render)
$('#filter').addEventListener('change', render)
$('#phases').addEventListener('click', (event) => {
  const button = event.target.closest('[data-phase]')
  if (!button) return
  phase = Number(button.dataset.phase)
  board.scrollLeft = 0
  render()
  $('#phases').querySelector('[aria-pressed="true"]').focus()
})
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
  view = button.dataset.view
  if (view === 'board' && $('#filter').value === 'sent') $('#filter').value = 'all'
  render()
}))
$('#metrics').addEventListener('click', (event) => {
  const button = event.target.closest('[data-metric]')
  if (!button) return
  view = 'list'
  $('#filter').value = button.dataset.metric
  render()
  $('#workspace-title').scrollIntoView({block:'nearest'})
})
$('#filter').insertAdjacentHTML('beforeend', '<option value="sent">ارسال به چاپخانه</option>')
board.addEventListener('click', (event) => {
  const button = event.target.closest('.book-open, .grip')
  if (!button) return
  const book = books.find((item) => item.id === button.closest('[data-id]').dataset.id)
  if (book) openEditor(book)
})

function startDrag(event) {
  const grip = event.target.closest('.grip')
  if (!grip || drag || event.button !== 0) return
  const cardNode = grip.closest('[data-id]')
  const book = books.find((item) => item.id === cardNode.dataset.id)
  if (!book || stages[book.stage].length === 1) return
  grip.setPointerCapture(event.pointerId)
  drag = {book, cardNode, startX:event.clientX, startY:event.clientY, pointer:event.pointerId, grip}
}

function moveDrag(event) {
  if (!drag || drag.pointer !== event.pointerId) return
  if (!drag.targets) {
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) return
    const targets = document.createElement('div')
    targets.className = 'drop-tray'
    targets.innerHTML = '<strong>رها کنید و مرحله را تغییر دهید</strong><div>' + stages[drag.book.stage].slice(1).map((stage) => '<span data-target="' + stage + '">' + stageName(stage) + '</span>').join('') + '</div>'
    document.body.append(targets)
    drag.targets = targets
    drag.cardNode.classList.add('dragging')
    board.querySelectorAll('[data-target]').forEach((element) => {
      if (stages[drag.book.stage].slice(1).includes(element.dataset.target)) element.classList.add('available')
    })
    drag.ghost = document.createElement('span')
    drag.ghost.className = 'drag-ghost'
    drag.ghost.textContent = drag.book.title
    document.body.append(drag.ghost)
  }
  drag.ghost.style.left = event.clientX + 'px'
  drag.ghost.style.top = event.clientY + 'px'
  const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-target]')
  const next = hit && stages[drag.book.stage].slice(1).includes(hit.dataset.target) ? hit : null
  if (drag.hit !== next) {
    drag.hit?.classList.remove('drop-hit')
    next?.classList.add('drop-hit')
    drag.hit = next
  }
}

function endDrag(event) {
  if (!drag || event.pointerId !== drag.pointer) return
  const {book, cardNode, targets, hit, ghost, grip} = drag
  drag = null
  if (!targets) return
  grip.addEventListener('click', (click) => click.stopPropagation(), {once:true})
  setTimeout(() => {
    // A new pointer gesture receives a fresh element after the drop.
    if (grip.isConnected && !busy) render()
  }, 0)
  cardNode.classList.remove('dragging')
  board.querySelectorAll('.available, .drop-hit').forEach((element) => element.classList.remove('available','drop-hit'))
  targets.remove()
  ghost.remove()
  if (event.type === 'pointerup' && hit) save({...book, stage:hit.dataset.target}, book).catch((error) => {
    if (error.status === 401) showLogin(error.message)
    toast(error.message)
  })
}

board.addEventListener('pointerdown', startDrag)
board.addEventListener('pointermove', moveDrag)
board.addEventListener('pointerup', endDrag)
board.addEventListener('pointercancel', endDrag)
board.addEventListener('lostpointercapture', endDrag)

async function refresh() {
  const data = await exchange('load')
  token = data.csrf
  revision = data.revision
  books = data.books
  $('#account').hidden = false
  if (login.open) login.close()
  render()
}

login.addEventListener('cancel', (event) => event.preventDefault())
$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const button = event.currentTarget.querySelector('[type="submit"]')
  button.disabled = true
  try {
    await exchange('login', {password:$('#password').value})
    $('#password').value = ''
    await refresh()
  } catch (error) { $('#login-error').textContent = error.message }
  finally { button.disabled = false }
})
$('#account').onclick = async () => {
  try {
    await exchange('logout', {})
    token = ''
    books = []
    $('#account').hidden = true
    render()
    showLogin()
  } catch (error) { toast(error.message) }
}

if (isDemo) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey))
    books = Array.isArray(stored) ? stored : demoBooks()
  } catch { books = demoBooks() }
  render()
} else {
  $('#mode-label').textContent = 'میز کار آنلاین'
  $('#footer-mode').textContent = 'داده‌های این میز کار روی سرور ذخیره می‌شوند.'
  refresh().catch((error) => showLogin(error.status === 401 ? '' : error.message))
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && token && !busy && !editor.open) refresh().catch((error) => {
      if (error.status === 401) showLogin(error.message)
    })
  })
}
