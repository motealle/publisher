// AI exchange: (1) a complete, plain-Persian status prompt of the focused program, copied with one tap;
// (2) a box to paste the AI's code block back — questionnaires (sharif-form/v1) become real forms with a
// suggested respondent, and change sets (sharif-ops/v1) are applied to the data.
import { h, icon, fa, jdate, isoDay, daysUntil, relDay, toast, copyText, money, privacy, empty } from '../ui.js';
import { STAGES, RESPONDENTS, DEAL_STEPS, dealIndex, roleOf, formatOf, SPEAKER_STEPS, stepIndex } from '../catalog.js';
import { focusProgram, stageProgress, currentStage, currentTask, pathTasks, taskActive, formRespondent, formLink, budgetSummary } from '../model.js';
import { normalizeForm, validateForm, TYPES } from '../forms/core.js';

export function statusPrompt(store, p) {
  const today = isoDay(new Date());
  const s = store.settings();
  const st = stageProgress(store, p.id);
  const cur = currentStage(store, p.id);
  const now = currentTask(store, p.id);
  const tasks = pathTasks(store, p.id).filter((t) => taskActive(t, p));
  const d = p.deal || {};
  const lines = [];
  const L = (x = '') => lines.push(x);
  L(`تو مشاور باتجربه‌ی طراحی و برگزاری دوره و کارگاه برای سازمان‌ها هستی. وضعیت امروز (${jdate(today)}) برنامه‌ی ما در «${s.appTitle || 'سامانه‌ی مدیریت فرایند برگزاری کارگاه'}» این است:`);
  L();
  L('## برنامه');
  L(`- عنوان: ${p.title}${p.subtitle ? ' — ' + p.subtitle : ''}`);
  L(`- قالب: ${formatOf(p.format).title} · سازمان هدف: ${p.org || '—'} · مخاطب: ${p.audience || '—'}`);
  L(`- روز اجرا: ${jdate(p.date)} (${relDay(daysUntil(p.date))})${p.time ? ' · ' + p.time : ''} · محل: ${p.venue?.name || 'نامعلوم'}`);
  if (p.problems?.length) L(`- مسئله‌های سازمان: ${p.problems.join('؛ ')}`);
  if (p.outcomes?.length) L(`- خروجی‌های یادگیری: ${p.outcomes.join('؛ ')}`);
  L(`- تصویربرداری: ${{ yes: 'تأیید شده', no: 'ندارد', pending: 'منتظر تأیید مسئول دفتر' }[p.filming || 'pending']}`);
  L();
  L('## مسیر ۹ مرحله‌ای (انجام‌شده از کارهای ضروری)');
  for (const x of st) L(`${fa(x.n)}. ${x.title}: ${fa(x.done)} از ${fa(x.ess)}${x.key === cur.key ? '  ← مرحله‌ی فعلی' : ''}`);
  if (now) L(`کار الان: «${now.title}» (${now.owner || roleOf(now.role).title}، موعد ${jdate(now.due)})`);
  L();
  const late = tasks.filter((t) => t.status !== 'done' && t.due < today);
  const soon = tasks.filter((t) => t.status !== 'done' && t.due >= today && daysUntil(t.due) <= 14);
  L('## کارهای عقب‌افتاده');
  L(late.length ? late.map((t) => `- ${t.title} (${t.owner || roleOf(t.role).title}، موعد ${jdate(t.due)})`).join('\n') : '- ندارد');
  L('## کارهای ۱۴ روز آینده');
  L(soon.length ? soon.map((t) => `- ${t.title} (${t.owner || roleOf(t.role).title}، ${jdate(t.due)}${t.status === 'review' ? '، منتظر تأیید' : ''})`).join('\n') : '- ندارد');
  L();
  L('## پیشنهاد و قرارداد');
  L(`- گام فعلی: ${DEAL_STEPS[dealIndex(d.step)]?.title || 'شروع نشده'}`);
  L(`- سرپل: ${[d.contact?.name, d.contact?.title].filter(Boolean).join('، ') || 'نامعلوم'}`);
  L(`- جلسات: ${d.sessions || '—'} · ظرفیت: ${d.capacity ? fa(d.capacity) : '—'}${privacy.hideMoney ? '' : ' · مبلغ: ' + money(d.amount)}`);
  if (d.notes) L(`- یادداشت: ${d.notes}`);
  if (!privacy.hideMoney) { const b = budgetSummary(store, p.id); L(`- بودجه: هزینه ${money(b.cost)} · درآمد ${money(b.revenue)} · حاشیه ${money(b.margin)}`); }
  L();
  const sp = store.list('speakers', (x) => x.pid === p.id && !x.declined);
  L('## اساتید');
  L(sp.length ? sp.map((x) => `- ${x.name}: ${x.topic || ''} — گام: ${SPEAKER_STEPS[stepIndex(x.step)]?.title || x.step}`).join('\n') : '- هنوز کسی ثبت نشده');
  L();
  const forms = store.list('forms', { pid: p.id });
  L('## فرم‌ها');
  L(forms.length ? forms.map((f) => `- ${f.title} — پرکننده: ${RESPONDENTS[formRespondent(f)]?.title || '—'} — ${f.status === 'open' ? 'باز' : f.status === 'draft' ? 'پیش‌نویس' : 'بسته'} — ${fa(store.list('responses', { formId: f.id }).length)} پاسخ`).join('\n') : '- ندارد');
  const dec = store.list('decisions', { pid: p.id });
  if (dec.length) {
    L('## پرسش‌های مهم');
    for (const x of dec) L(`- ${x.question}: ${x.status === 'decided' ? 'پاسخ: ' + (x.options?.find((o) => o.key === x.choice)?.label || '') : 'بی‌پاسخ'}`);
  }
  L();
  L('## آنچه از تو می‌خواهم');
  L('۱. وضعیت را در ۵ خط تحلیل کن: کجا عقبیم، بزرگ‌ترین ریسک چیست.');
  L('۲. پنج اقدام بعدی را به ترتیب اولویت، با مسئول و موعد پیشنهادی بنویس.');
  L('۳. اگر باید به کسی پیام بدهیم (استاد، سرپل سازمان، مسئول دفتر، تیم)، متن کوتاه و محترمانه‌ی آماده بنویس.');
  L('۴. اگر برای جلو رفتن کار پرسشنامه لازم است، آن را فقط در یک code block با زبان json و دقیقاً با این قالب بده (می‌تواند آرایه‌ای از چند فرم باشد):');
  L('```json');
  L(JSON.stringify({
    format: 'sharif-form/v1', title: 'عنوان فرم', description: 'یک جمله برای پرکننده',
    respondent: 'office | lead | client | speaker | participant | team', respondentNote: 'چرا این شخص باید پر کند',
    kind: 'survey | decision | intake | feedback | registration | quiz | poll',
    questions: [
      { id: 'q1', type: 'choice', title: 'پرسش', required: true, options: [{ value: 'a', label: 'گزینه (پیشنهاد تیم)' }, { value: 'b', label: 'گزینه' }] },
      { id: 'q2', type: 'textarea', title: 'پرسش باز' },
    ],
  }, null, 2));
  L('```');
  L(`نوع‌های مجاز پرسش: ${TYPES.join(', ')}. مرجع پاسخ (respondent): office = ${RESPONDENTS.office.title}، lead = ${RESPONDENTS.lead.title}، client = ${RESPONDENTS.client.title}، speaker = ${RESPONDENTS.speaker.title}، participant = ${RESPONDENTS.participant.title}، team = ${RESPONDENTS.team.title}. در گزینه‌ها، پیشنهاد خودت را با «(پیشنهاد تیم)» مشخص کن.`);
  L('نام اشخاص را در متن فرم‌ها نیاور؛ نقش‌ها را بنویس.');
  return lines.join('\n');
}

/** Pull JSON objects out of an AI answer: fenced ```json blocks first, else the whole text. */
export function extractJson(text) {
  const blocks = [...String(text).matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]);
  const sources = blocks.length ? blocks : [text];
  const out = [];
  for (const src of sources) {
    try {
      const v = JSON.parse(src.trim());
      if (Array.isArray(v)) out.push(...v);
      else if (v && Array.isArray(v.forms)) out.push(...v.forms);
      else out.push(v);
    } catch { /* not JSON */ }
  }
  return out;
}

export default function ai({ store }) {
  const p = focusProgram(store);
  if (!p) return { el: h('div.card', empty('برنامه‌ای انتخاب نشده')), title: 'گفت‌وگو با هوش مصنوعی' };
  const prompt = statusPrompt(store, p);
  const area = h('textarea.inp', { rows: 9, dir: 'auto', placeholder: 'پاسخ هوش مصنوعی را کامل یا فقط بخش کد را این‌جا بچسبانید' });
  const out = h('div.stack');
  const apply = () => {
    const items = extractJson(area.value);
    if (!items.length) { toast('کد JSON پیدا نشد', 'error'); return; }
    out.replaceChildren();
    for (const it of items) {
      if (it?.format === 'sharif-ops/v1') {
        try { const sum = store.applyChanges(it); out.append(h('div.side-card', h('b', 'تغییرات اعمال شد: '), fa(sum.put + sum.patch + sum.remove) + ' مورد')); }
        catch (e) { out.append(h('div.side-card', h('b', 'خطا: '), e.message)); }
        continue;
      }
      const f = normalizeForm(it);
      const v = validateForm(f);
      if (v.errors?.length) { out.append(h('div.side-card.err', h('b', (f.title || 'فرم') + ': '), v.errors.join('؛ '))); continue; }
      const respondent = RESPONDENTS[f.respondent] ? f.respondent : 'team';
      delete f.id;
      const rec = store.put('forms', { ...f, pid: p.id, status: 'open', respondent, slug: (p.slug || 'p') + '-' + Math.random().toString(36).slice(2, 7), source: 'ai' }, { log: 'فرم از پاسخ هوش مصنوعی ساخته شد: ' + f.title });
      out.append(h('div.side-card.made',
        h('b', rec.title), h('small', 'پرکننده‌ی پیشنهادی: ' + RESPONDENTS[respondent].title + (f.respondentNote ? ' — ' + f.respondentNote : '') + ' · ' + fa(rec.questions.length) + ' پرسش'),
        h('div.row.wrap',
          h('button.btn.btn-sm.btn-primary', { onclick: async () => { await copyText(formLink(rec)); toast('پیوند کپی شد', 'ok'); } }, icon('link', 16), 'کپی پیوند'),
          h('a.btn.btn-sm', { href: '#/forms/' + rec.id }, icon('edit', 16), 'بازبینی و ویرایش'))));
    }
  };
  const el = h('div.layout.two',
    h('section.card',
      h('div.card-head', icon('copy'), h('h3', '۱. پرامپت وضعیت امروز')),
      h('p.muted.small', 'همه‌ی اطلاعات لازم برای تحلیل: مرحله، کارهای عقب و پیش رو، قرارداد، اساتید، فرم‌ها و پرسش‌های مهم. ' + (privacy.hideMoney ? 'مبالغ برای نقش شما حذف شده‌اند.' : '')),
      h('pre.prompt-box', prompt),
      h('button.btn.btn-primary', { onclick: async () => { await copyText(prompt); toast('کپی شد', 'ok'); } }, icon('copy', 18), 'کپی پرامپت')),
    h('section.card',
      h('div.card-head', icon('sparkle'), h('h3', '۲. درج پاسخ در سامانه')),
      h('p.muted.small', 'اگر پاسخ، پرسشنامه (sharif-form/v1) داشت، فرم با پرکننده‌ی پیشنهادی ساخته می‌شود و پیوندش آماده‌ی ارسال است. تغییر داده (sharif-ops/v1) هم پذیرفته می‌شود.'),
      area,
      h('button.btn.btn-primary', { onclick: apply }, icon('plus', 18), 'ساخت از روی کد'),
      out));
  return { el, title: 'گفت‌وگو با هوش مصنوعی' };
}
