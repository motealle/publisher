const milestones = {
  farda: [
    ['دریافت','intake'],
    ['ارزیابی','review','author','recheck','repair'],
    ['ویرایش','edit','editcheck','author2','editcheck2'],
    ['صفحه‌آرایی','layout','layoutcheck'],
    ['نمونه و ماکت','proof','proofcheck','fixproof','mock','mockauthor','mockcheck','fixmock'],
    ['تحویل چاپ','pdf','final','sent'],
  ],
  standard: [
    ['دریافت','intake'],
    ['ارزیابی','review','author','recheck'],
    ['ویرایش','edit','editcheck','author2'],
    ['صفحه‌آرایی','layout'],
    ['نمونه و ماکت','proof','mock'],
    ['تحویل چاپ','final','sent'],
  ],
}

export function stationsFor(profile) {
  const builtIn = profile.version === 1 && Object.hasOwn(milestones,profile.id) && milestones[profile.id]
  if (builtIn && builtIn.flatMap((group) => group.slice(1)).join() === profile.stages.map((step) => step.id).join()) {
    return builtIn.map(([name,...steps]) => ({name,steps}))
  }
  const groups = []
  for (const step of profile.stages) {
    const group = groups.at(-1)
    if (group?.name === step.phase) group.steps.push(step.id)
    else groups.push({name:step.phase,steps:[step.id]})
  }
  if (groups.length === 1) return profile.stages.map((step) => ({name:step.name,steps:[step.id]}))
  return groups
}

export function stationPosition(index,count) {
  const row = Math.floor(index / 3)
  const slot = index % 3
  const column = row % 2 ? 3 - slot : 1 + slot
  const connector = index === count - 1 ? '' : slot === 2 ? 'down' : row % 2 ? 'left' : 'right'
  return {row:row + 1,column,connector}
}

export function printBlockers(book,profile) {
  return [
    profile.requirePermit && book.permit !== 3 ? 'مجوز نشر' : '',
    profile.requireCover && book.cover !== 3 ? 'تأیید جلد' : '',
    book.checks?.some((item) => !item.done) ? 'اصلاحات تکمیل‌نشده' : '',
  ].filter(Boolean)
}
