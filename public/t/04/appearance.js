// Each row contains canvas, surface, recessed surface, ink, muted ink,
// accent, and text on accent. Chrome and outlines are derived from those colors.
export const palettes = [
  ['graphite','گرافیت', ['#f8f8f8','#ffffff','#efefef','#191919','#585858','#262626','#ffffff'], ['#161616','#2b2b2b','#1f1f1f','#f3f3f3','#b7b7b7','#ededed','#202020']],
  ['ink','جوهر نیمه‌شب', ['#f5f5fb','#ffffff','#ebebf6','#212237','#545771','#414583','#ffffff'], ['#171820','#232532','#1c1e2a','#eff0fb','#b5b8d2','#bfc4ff','#1c2246']],
  ['ultramarine','لاجورد', ['#f2f6ff','#ffffff','#e9efff','#142647','#4c5c7f','#2450ad','#ffffff'], ['#121a2a','#1e2b43','#172237','#eef3ff','#adbfdf','#a6c4ff','#152747']],
  ['glacier','یخچال', ['#edf7fb','#fcfeff','#e1eff5','#1a3945','#50616b','#20637d','#ffffff'], ['#132229','#20343e','#192b34','#edf8ff','#b3c9d2','#a5ddec','#153743']],
  ['jade','یشمی', ['#f0f7f3','#fdfffd','#e5f0e9','#17372c','#4d6056','#205b46','#ffffff'], ['#14241e','#22382d','#1b2c24','#edf7ef','#b3cbbd','#abdcca','#17372c']],
  ['olive','زیتونی', ['#f5f6ed','#fffff8','#eaecd9','#313720','#5b604a','#535d2b','#ffffff'], ['#1d2118','#2b3223','#24291e','#f2f4e7','#c1c9ac','#c3d599','#2e381e']],
  ['lavender','اسطوخودوس', ['#f7f3fb','#fffdff','#eee6f6','#332442','#655973','#654593','#ffffff'], ['#221b2c','#342741','#2a2136','#faf0ff','#cdbada','#ddbef9','#39254b']],
  ['rose','رُز دودی', ['#fbf2f5','#fffcfd','#f5e6ed','#472c39','#725462','#8a4062','#ffffff'], ['#291d24','#3d2935','#32242c','#fbeef5','#ddbacd','#ffc0df','#452b3b']],
  ['clay','خاک رس', ['#fbf3ef','#fffdfb','#f4e8e0','#432c22','#745849','#8b4936','#ffffff'], ['#2b201b','#403027','#33261e','#fff3ea','#dec3b2','#ffc9b0','#462c22']],
  ['sand','شن طلایی', ['#fbf7ee','#fffefa','#f1e9d8','#3a2f1e','#695a42','#715324','#ffffff'], ['#272219','#3a3225','#2e281e','#faf2e2','#d0c0a3','#efd095','#3a2c17']],
]

export const defaults = Object.freeze({palette:'graphite',mode:'system',font:'vazirmatn'})
const modes = [['system','سیستم'],['light','روشن'],['dark','تاریک']]
const fonts = [['vazirmatn','وزیرمتن'],['sahel','ساحل']]
const strip = (value) => value.slice(1).match(/../g).map((part) => parseInt(part,16))
const mix = (color,other,ratio) => {
  const b = strip(other)
  return '#' + strip(color).map((x,i) => Math.round(x*(1-ratio)+b[i]*ratio).toString(16).padStart(2,'0')).join('')
}
export function normalizeAppearance(value) {
  return {
    palette:palettes.some(([id]) => id === value?.palette) ? value.palette : defaults.palette,
    mode:modes.some(([id]) => id === value?.mode) ? value.mode : defaults.mode,
    font:fonts.some(([id]) => id === value?.font) ? value.font : defaults.font,
  }
}
export function tokens(colors,mode,graphite) {
  const [canvas,surface,recessed,ink,muted,accent,onAccent] = colors
  const dark = mode === 'dark'
  return {
    bg:canvas,surface,soft:recessed,text:ink,muted,green:accent,'green-ink':onAccent,
    'green-soft':mix(surface,accent,dark ? .14 : .075),'green-text':dark ? accent : mix(accent,ink,.2),
    line:mix(surface,ink,dark ? .105 : .095),'line-strong':mix(surface,ink,dark ? .23 : .21),
    'amber-bg':graphite ? mix(surface,ink,.085) : dark ? '#4a3927' : '#f5e8d0',
    amber:graphite ? ink : dark ? '#f5d6a5' : '#6e450a',
    'route-link':mix(muted,surface,.22),showcase:recessed,
    shadow:dark ? '0 12px 36px #00000028' : '0 12px 36px #1717170b',
    overlay:dark ? '#070707a8' : '#17171766',
  }
}

export function setupAppearance(preferences,icon) {
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  const settings = document.querySelector('#appearance')
  const form = document.querySelector('#appearance-form')
  const quick = document.querySelector('#theme')
  const fromStorage = () => {
    try { return normalizeAppearance(JSON.parse(preferences.get('appearance','null'))) }
    catch { return {...defaults} }
  }
  let saved = fromStorage()
  let draft = {...saved}
  const currentMode = (mode) => mode === 'system' ? (system.matches ? 'dark' : 'light') : mode
  function apply(value) {
    const mode = currentMode(value.mode)
    const palette = palettes.find(([id]) => id === value.palette)
    root.dataset.theme = mode
    root.dataset.palette = value.palette
    root.dataset.font = value.font
    for (const [key,color] of Object.entries(tokens(palette[mode === 'light' ? 2 : 3],mode,value.palette === 'graphite'))) {
      root.style.setProperty('--' + key,color)
    }
    const label = mode === 'dark' ? 'پوستهٔ روشن' : 'پوستهٔ تاریک'
    quick.setAttribute('aria-label',label)
    quick.title = label
    quick.innerHTML = icon(mode === 'dark' ? 'sun' : 'moon')
    document.querySelector('meta[name=theme-color]').content = palette[mode === 'light' ? 2 : 3][0]
  }
  function save() {
    saved = {...draft}
    preferences.set('appearance',JSON.stringify(saved))
    apply(saved)
  }
  const radio = (name,id,label) => '<label><input type="radio" name="' + name + '" value="' + id + '"><span>' + label + '</span></label>'
  document.querySelector('#appearance-modes').innerHTML = modes.map(([id,label]) => radio('mode',id,label)).join('')
  document.querySelector('#appearance-fonts').innerHTML = fonts.map(([id,label]) => radio('font',id,label)).join('')
  const face = ([canvas,surface,recessed,, ,accent],mode) => '<span class="palette-face" data-face="' + mode +
    '" style="--sw-canvas:' + canvas + ';--sw-panel:' + surface + ';--sw-recessed:' + recessed + ';--sw-accent:' + accent + '"><i></i><b></b></span>'
  document.querySelector('#appearance-palettes').innerHTML = palettes.map(([id,label,light,dark]) =>
    '<label class="palette-option"><input type="radio" name="palette" value="' + id + '"><span class="palette-card"><span class="palette-preview" aria-hidden="true">' +
    face(light,'light') + face(dark,'dark') + '</span><strong>' + label + '</strong></span></label>').join('')
  function updateForm() {
    for (const key of Object.keys(defaults)) form.elements[key].value = draft[key]
  }
  function open() {
    if (settings.open) return
    draft = {...saved}
    updateForm()
    settings.showModal()
  }
  form.addEventListener('change',() => {
    draft = normalizeAppearance(Object.fromEntries(new FormData(form)))
    apply(draft)
  })
  form.addEventListener('submit',(event) => {
    event.preventDefault()
    save()
    settings.close()
  })
  settings.addEventListener('close',() => apply(saved))
  document.querySelectorAll('[data-appearance-dismiss]').forEach((button) => {
    button.addEventListener('click',() => settings.close())
  })
  document.querySelector('#appearance-default').addEventListener('click',() => {
    draft = {...defaults}
    updateForm()
    apply(draft)
  })
  quick.addEventListener('click',() => {
    draft = {...saved,mode:currentMode(saved.mode) === 'dark' ? 'light' : 'dark'}
    save()
  })
  system.addEventListener('change',() => apply(settings.open ? draft : saved))
  apply(saved)
  return open
}
