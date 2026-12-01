import {seed, uid, makeBook, currentProfiles, validateProfile} from './model.js'

const base = new URL('./',import.meta.url)
export const catalog = await fetch(new URL('catalog.json',base)).then((response) => {
  if (!response.ok) throw new Error('خواندن الگوهای پایه ممکن نشد.')
  return response.json()
})
const api = new URL('../../api/v01.php',base)
const key = 'chaprah.sample.02'
let memory
let csrf
let dbHandle

function demoData() {
  if (memory) return memory
  try { memory = JSON.parse(localStorage.getItem(key)) || seed(catalog) }
  catch { memory = seed(catalog) }
  return memory
}
const persist = (current) => { localStorage.setItem(key,JSON.stringify(current)); memory = current }

function blobStore() {
  if (!dbHandle) dbHandle = new Promise((resolve,reject) => {
    const req = indexedDB.open('chaprah-demo-02',1)
    req.onupgradeneeded = () => req.result.createObjectStore('files')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbHandle
}
async function blobOperation(mode, operation) {
  const db = await blobStore()
  return new Promise((resolve,reject) => {
    const transaction = db.transaction('files',mode)
    const request = operation(transaction.objectStore('files'))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = transaction.onabort = () => reject(transaction.error)
  })
}

export async function exchange(action, data = undefined, workspace = '') {
  const url = new URL(api)
  url.searchParams.set('action',action)
  if (workspace) url.searchParams.set('workspace',workspace)
  const multipart = data instanceof FormData
  const headers = data === undefined ? {} : {'X-Chaprah-CSRF':csrf || ''}
  if (data !== undefined && !multipart) headers['Content-Type'] = 'application/json'
  const response = await fetch(url,{method:data === undefined ? 'GET' : 'POST', cache:'no-store',
    headers, body:data === undefined ? undefined : multipart ? data : JSON.stringify(data)})
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload.error || 'ارتباط با میز نشر برقرار نشد.')
    error.status = response.status
    throw error
  }
  if (payload.csrf) csrf = payload.csrf
  return payload
}

export const fileHref = (space, book, file) => {
  const href = new URL(api)
  href.search = new URLSearchParams({action:'download',workspace:space,book,file})
  return href.href
}

export async function demoLoad(id) {
  const spaces = demoData()
  return {spaces:spaces.map(({id,name}) => ({id,name})),space:spaces.find((s) => s.id === id) || spaces[0],
    user:{username:'admin',name:'مدیر نشر',role:'manager',root:true}}
}

export async function demoSave(space, action, input) {
  const spaces = structuredClone(demoData())
  const target = spaces.find((s) => s.id === space.id)
  if (action === 'book') {
    const old = target.books.find((item) => item.id === input.book.id)
    const profile = target.profiles.find((item) => item.id === input.book.flow && item.version === input.book.flowVersion)
    const item = makeBook(input.book,old,profile,'مدیر نشر')
    target.books = old ? target.books.map((book) => book.id === item.id ? item : book) : [...target.books,item]
  } else if (action === 'profile') {
    const profile = input.profile
    const latest = currentProfiles(target.profiles).find((p) => p.id === profile.id)
    profile.version = (latest?.version || 0) + 1
    validateProfile(profile)
    target.profiles.push(profile)
  } else if (action === 'member') {
    const {name,role,phone,grants} = input
    const username = input.username.toLowerCase()
    const pos = target.members.findIndex((item) => item.username === username)
    if (pos >= 0 && !input.editing) throw new Error('این نام کاربری قبلاً ثبت شده است.')
    target.members[pos < 0 ? target.members.length : pos] = {username,name,role,phone,grants}
  } else if (action === 'workspace') {
    const id = uid()
    spaces.push({id,name:input.name,revision:0,profiles:structuredClone(catalog.slice(0,1)),books:[],members:[{username:'admin',name:'مدیر نشر',role:'manager'}]})
    persist(spaces)
    return demoLoad(id)
  } else if (action === 'file') {
    const book = target.books.find((book) => book.id === input.get('book'))
    const file = input.get('file')
    if (!book || !file?.size || file.size > 5 * 1024 * 1024) throw new Error('اندازهٔ هر پیوست باید حداکثر ۵ مگابایت باشد.')
    const id = uid()
    await blobOperation('readwrite',(store) => store.add(file,id))
    book.files.push({id,name:file.name,size:file.size,at:new Date().toISOString(),stage:book.stage,actor:'مدیر نشر'})
  } else if (action === 'read') {
    const current = new Date().toISOString()
    target.readAt = current
  }
  target.revision++
  persist(spaces)
  return demoLoad(target.id)
}

export async function demoFile(file) {
  const contents = await blobOperation('readonly',(store) => store.get(file.id))
  if (!contents) throw new Error('این پیوست در مرورگر پیدا نشد.')
  saveDownload(URL.createObjectURL(contents),file.name,true)
}
export function saveDownload(url, name, revoke = false) {
  const link = document.createElement('a')
  link.download = name
  link.href = url
  document.body.append(link)
  link.click()
  link.remove()
  if (revoke) setTimeout(() => URL.revokeObjectURL(url), 5000)
}
