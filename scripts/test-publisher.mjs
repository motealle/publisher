import assert from 'node:assert/strict'
import fs from 'node:fs'
const {version} = JSON.parse(fs.readFileSync(new URL('../public/release.json',import.meta.url)))
const {date,isoFromPersian,validateProfile,makeBook,seed,filteredBooks,report} = await import('../public/t/' + version + '/model.js')

const catalog = JSON.parse(fs.readFileSync(new URL('../public/t/' + version + '/catalog.json',import.meta.url)))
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
const desk = new URL('../public/t/' + version + '/desk.js',import.meta.url)
if (fs.existsSync(desk)) {
  const {stationsFor,stationPosition,printBlockers} = await import(desk)
  for (const profile of catalog) {
    const stations = stationsFor(profile)
    assert.equal(stations.length,6)
    assert.deepEqual(stations.flatMap((station) => station.steps),profile.stages.map((step) => step.id))
  }
  assert.deepEqual(Array.from({length:6},(_,index) => stationPosition(index,6).column),[1,2,3,3,2,1])
  assert.equal(stationPosition(2,6).connector,'down')
  assert.equal(stationPosition(5,6).connector,'')
  const custom = {...catalog[0],id:'custom',stages:[
    {id:'receive',phase:'ورودی'}, {id:'copy',phase:'متن'}, {id:'deliver',phase:'متن'}
  ]}
  assert.deepEqual(stationsFor(custom).map((station) => station.steps),[['receive'],['copy','deliver']])
  assert.deepEqual(printBlockers({permit:0,cover:3,checks:[{done:false}]},catalog[0]),['مجوز نشر','اصلاحات تکمیل‌نشده'])
}
console.log('Publishing model checks passed.')
