// Public-site data (03): the bridge between the management portal and the public landing page.
// The portal decides what is public: settings.site (texts, people) + programs whose `siteMode`
// is 'teaser' (title, stage and progress only) or 'full' (also participant page and registration).
// Online root → api v2 `site.get`; lab (/t/NN/) or offline → the same shape computed from the local store.
import { api, IS_LAB, pageUrl } from './api.js';
import { store } from './store.js';
import { seed } from './seed.js';
import { STAGES, formatOf } from './catalog.js';

export const SITE_FIELDS = ['officeName', 'officeShort', 'parent', 'tagline', 'intro', 'mission', 'email', 'phones', 'address', 'channels', 'sitePeople', 'siteStats'];

/** Same shape the server returns. Used by the portal preview, the lab and as offline fallback. */
export function publicSiteFrom(st) {
  const s = st.settings();
  const site = Object.fromEntries(SITE_FIELDS.filter((k) => s[k] != null).map((k) => [k, s[k]]));
  const programs = st.list('programs', (p) => p.status !== 'archived' && (p.siteMode === 'teaser' || p.siteMode === 'full'))
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .map((p) => programCard(st, p));
  return { site, programs };
}

function programCard(st, p) {
  const tasks = st.list('tasks', { pid: p.id }).filter((t) => t.opt !== 'filming' || p.filming === 'yes');
  const ess = tasks.filter((t) => t.ess);
  const base = ess.length ? ess : tasks;
  const progress = base.length ? Math.round((base.filter((t) => t.status === 'done').length / base.length) * 100) : 0;
  let stage = STAGES[STAGES.length - 1];
  for (const s of STAGES) {
    const sTasks = tasks.filter((t) => t.stage === s.key && (t.ess || !tasks.some((x) => x.stage === s.key && x.ess)));
    if (sTasks.some((t) => t.status !== 'done')) { stage = s; break; }
  }
  const card = {
    slug: p.slug || '', title: p.title, subtitle: p.subtitle || '', format: p.format, formatTitle: formatOf(p.format).title,
    date: p.date || '', time: p.time || '', mode: p.siteMode, progress,
    stage: { key: stage.key, n: stage.n, title: stage.title, color: stage.color },
    valueLine: p.valueLine || '',
  };
  if (p.siteMode === 'full') {
    Object.assign(card, {
      org: p.org || '', audience: p.audience || '', outcomes: p.outcomes || [], venue: p.venue?.name || '',
      speakers: st.list('speakers', (x) => x.pid === p.id && !x.declined && x.public !== false)
        .map((x) => ({ name: x.name, affiliation: x.affiliation || '', topic: x.topic || x.sessionTitle || '', photo: x.photo || '' })),
    });
  }
  return card;
}

/** Load the public site. Never throws: falls back to the local store. */
export async function loadSite() {
  let data = null;
  let source = 'local';
  if (!IS_LAB) {
    try { data = await api('site.get', {}, { auth: false, timeout: 8000 }); source = 'server'; } catch { data = null; }
  }
  if (!data) {
    await store.boot(seed);
    data = publicSiteFrom(store);
  }
  for (const p of data.programs || []) {
    p.pageUrl = p.mode === 'full' && p.slug ? pageUrl('p.html', { p: p.slug }) : '';
  }
  data.source = source;
  data.portalUrl = pageUrl('app.html');
  data.intakeUrl = pageUrl('form.html', { f: 'project-intake' });
  data.stages = STAGES.map(({ key, n, title, short, color }) => ({ key, n, title, short, color }));
  return data;
}
