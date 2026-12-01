import assert from 'node:assert/strict'
import fs from 'node:fs'
import {date,isoFromPersian,validateProfile,makeBook,seed,filteredBooks,report} from '../public/t/01/model.js'

const catalog = JSON.parse(fs.readFileSync(new URL('../public/t/01/catalog.json',import.meta.url)))
for (const flow of catalog) validateProfile(flow)
assert.equal(isoFromPersian('۱۴۰۵/۰۹/۱۰'),'2026-12-01')
assert.equal(date('2026-12-01'),'۱۴۰۵/۰۹/۱۰')
assert.throws(() => isoFromPersian('۱۴۰۵/۱۲/۳۱'))

const broken = structuredClone(catalog[0])
broken.stages[0].next.push('sent')
assert.throws(() => validateProfile(broken),/آغاز پیگیری مجوز/)
const [space,empty] = seed(catalog)
assert.equal(empty.books.length,0)
assert(filteredBooks(space,{query:'جغرافياي يک خاطره'}).some((book) => book.title === 'جغرافیای یک خاطره'))
assert(report(space,space.books).some((row) => row.late > 0))

const flow = catalog[1]
const final = space.books.find((book) => book.stage === 'final')
const route = {...final,stage:'sent',moveNote:'',reason:''}
assert.throws(() => makeBook({...route,permit:0},final,flow,'مدیر'),/پیش‌نیازهای مجوز/)
const correction = {...final,checks:[{id:'review-note',done:false}]}
assert.throws(() => makeBook(route,correction,flow,'مدیر'),/اصلاحات ثبت‌شده/)
const submitted = makeBook({...route,completed:['review-note']},correction,flow,'مدیر')
assert.equal(submitted.status,'done')
assert.equal(submitted.due,'')
assert.equal(submitted.checks[0].checkedBy,'مدیر')

const waiting = space.books.find((book) => book.stage === 'author')
assert.throws(() => makeBook({...waiting,moveNote:'',reason:''},waiting,flow,'مدیر'),/دلیل پیگیری/)
console.log('Version 01 publishing model checks passed.')
