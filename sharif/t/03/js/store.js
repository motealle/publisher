// Record store. One flat model for local (localStorage) and online (SQLite via api.js).
// Every record: { id, rev, updated, ...fields }. Program-scoped records carry `pid`.
import { api, IS_LAB, LAB_VERSION, session, ApiError } from './api.js';

export const COLLECTIONS = [
  'programs', 'tasks', 'speakers', 'team', 'budget', 'agenda', 'decisions',
  'contacts', 'forms', 'responses', 'inquiries', 'materials', 'log', 'settings', 'chat',
];

export const LOCAL_KEY = IS_LAB ? `sharif-lab-${LAB_VERSION}` : 'sharif-main-local';
// Root data saved by 02 in this browser is carried over once (the owner may already have worked there).
const LEGACY_KEYS = IS_LAB ? [] : ['sharif-main-local-02'];
const POLL_MS = 20000;

export function uid(prefix = '') {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return prefix + Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
}

const now = () => new Date().toISOString();
const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

function emptyDb() {
  const records = {};
  for (const c of COLLECTIONS) records[c] = {};
  return { schema: 1, records };
}

class Store {
  constructor() {
    this.db = emptyDb();
    this.mode = 'local';          // 'local' | 'online'
    this.user = null;             // online: { name, role, display }
    this.listeners = new Set();
    this.pending = 0;
    this.lastError = null;
    this.server = { checked: false, reachable: false, claimed: false };
    this.recoveryKey = null;      // shown once right after the workspace is created
    this.pollTimer = null;
    this.fingerprint = '';
  }

  // ---------- lifecycle ----------
  async boot(seedFn) {
    if (!IS_LAB) {
      // Invite link: …/app.html#join=CODE → this device joins the shared workspace, no password.
      const m = location.hash.match(/[#&]join=([A-Za-z0-9_-]{16,64})/);
      if (m) {
        history.replaceState(null, '', location.pathname + location.search + '#/');
        try { const r = await api('join', { code: m[1] }, { auth: false }); session.token = r.token; this.joined = r.user; }
        catch (e) { this.lastError = e; this.joinError = e.message; }
      }
      if (session.token) {
        try { await this.pull(); this.server = { checked: true, reachable: true, claimed: true }; this.startPolling(); return; } catch (e) {
          if (e instanceof ApiError && e.status === 401) session.token = '';
          this.lastError = e;
        }
      }
      this.checkServer();
    }
    this.mode = 'local';
    this.loadLocal();
    if (!Object.keys(this.db.records.programs).length && seedFn && !this.db.seeded) {
      seedFn(this);
      this.db.seeded = true;
      this.saveLocal();
    }
  }

  async checkServer() {
    try {
      const r = await api('hello', {}, { auth: false, timeout: 8000 });
      this.server = { checked: true, reachable: true, claimed: !!r.claimed };
    } catch { this.server = { checked: true, reachable: false, claimed: false }; }
    this.emit({ type: 'server' });
  }

  /** First run on the server: create the shared workspace and move this browser's data into it. */
  async claim(display) {
    const r = await api('claim', { display }, { auth: false });
    session.token = r.token;
    this.recoveryKey = r.key;
    await this.uploadLocalThenPull();
    return r;
  }

  async recover(key, display) {
    const r = await api('recover', { key, display }, { auth: false });
    session.token = r.token;
    await this.uploadLocalThenPull({ onlyIfEmpty: true });
    return r;
  }

  async uploadLocalThenPull({ onlyIfEmpty = false } = {}) {
    const local = clone(this.db.records);
    await this.pull();
    const empty = !Object.keys(this.db.records.programs).length;
    if (!onlyIfEmpty || empty) {
      for (const c of COLLECTIONS) {
        for (const rec of Object.values(local[c] || {})) {
          if (this.db.records[c][rec.id]) continue;
          const { id, rev, updated, ...data } = rec;
          await api('put', { collection: c, id, data, base: 0 });
        }
      }
      await this.pull();
    }
    this.server = { checked: true, reachable: true, claimed: true };
    this.startPolling();
  }

  startPolling() {
    clearInterval(this.pollTimer);
    this.pollTimer = setInterval(() => {
      if (this.mode !== 'online' || this.pending || document.hidden) return;
      this.pull({ quiet: true }).catch(() => {});
    }, POLL_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.mode === 'online' && !this.pending) this.pull({ quiet: true }).catch(() => {});
    });
  }

  loadLocal() {
    try {
      let raw = localStorage.getItem(LOCAL_KEY);
      if (!raw) for (const k of LEGACY_KEYS) { raw = localStorage.getItem(k); if (raw) break; }
      if (raw) {
        const parsed = JSON.parse(raw);
        this.db = emptyDb();
        this.db.seeded = parsed.seeded;
        for (const c of COLLECTIONS) Object.assign(this.db.records[c], parsed.records?.[c] || {});
      }
    } catch { this.db = emptyDb(); }
  }

  saveLocal() {
    if (this.mode !== 'local') return;
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(this.db)); }
    catch { this.emit({ type: 'error', message: 'حافظه‌ی مرورگر پر است؛ از داده خروجی بگیرید.' }); }
  }

  async login(user, password) {
    const res = await api('login', { user, password }, { auth: false });
    session.token = res.token;
    await this.pull();
    return res;
  }

  async logout() {
    try { await api('logout'); } catch {}
    session.token = '';
    clearInterval(this.pollTimer);
    this.user = null;
    this.mode = 'local';
    this.db = emptyDb();
    this.loadLocal();
    this.emit({ type: 'reset' });
  }

  async pull({ quiet = false } = {}) {
    const res = await api('pull');
    const fp = (res.records || []).map((r) => r.collection + r.id + r.rev).sort().join('|');
    if (quiet && fp === this.fingerprint) return false;
    const db = emptyDb();
    for (const r of res.records || []) {
      if (db.records[r.collection]) db.records[r.collection][r.id] = { ...r.data, id: r.id, rev: r.rev, updated: r.updated };
    }
    this.db = db;
    this.fingerprint = fp;
    this.mode = 'online';
    this.user = res.user;
    this.emit({ type: 'reset', remote: quiet });
    return true;
  }

  // ---------- reading ----------
  list(col, filter) {
    const all = Object.values(this.db.records[col] || {});
    if (!filter) return all;
    if (typeof filter === 'function') return all.filter(filter);
    return all.filter((r) => Object.entries(filter).every(([k, v]) => r[k] === v));
  }
  get(col, id) { return this.db.records[col]?.[id] || null; }
  settings() { return this.get('settings', 'site') || {}; }

  // ---------- writing ----------
  put(col, rec, { silent = false, log } = {}) {
    if (!this.db.records[col]) throw new Error('Unknown collection ' + col);
    const prev = rec.id ? this.db.records[col][rec.id] : null;
    const next = { ...clone(prev || {}), ...clone(rec) };
    if (!next.id) next.id = uid(col.slice(0, 2) + '_');
    if (!next.created) next.created = now();
    next.updated = now();
    const baseRev = prev?.rev || 0;
    next.rev = baseRev + 1;
    this.db.records[col][next.id] = next;
    if (log) this.addLog(log, next.pid);
    this.persist(col, next, baseRev);
    if (col === 'responses' && !prev && this.mode === 'local') this.afterLocalResponse(next);
    if (!silent) this.emit({ type: 'put', col, rec: next });
    return next;
  }

  patch(col, id, fields, opts) {
    const cur = this.get(col, id);
    if (!cur) return null;
    return this.put(col, { ...cur, ...fields }, opts);
  }

  remove(col, id, { log } = {}) {
    const prev = this.get(col, id);
    if (!prev) return;
    delete this.db.records[col][id];
    if (log) this.addLog(log, prev.pid);
    if (this.mode === 'online') {
      this.track(api('del', { collection: col, id }));
    } else this.saveLocal();
    this.emit({ type: 'remove', col, id });
  }

  // Local mirror of the server rule: an intake-form response becomes a numbered inquiry.
  afterLocalResponse(resp) {
    const form = this.get('forms', resp.formId);
    if (!form || form.kind !== 'intake') return;
    const a = resp.answers || {};
    const pick = (...keys) => { for (const k of keys) if (a[k] != null) return Array.isArray(a[k]) ? a[k].join('، ') : String(a[k]); return ''; };
    this.put('inquiries', { code: resp.meta?.code || null, status: 'new', service: pick('service'), name: pick('name'), org: pick('org'), phone: pick('phone'), email: pick('email'), message: pick('message', 'notes', 'details', 'description', 'tr_topic', 'fs_topic'), answers: a, source: 'form:' + form.slug }, { silent: true });
  }

  addLog(text, pid) {
    const entry = { id: uid('lg_'), pid: pid || null, text, who: this.whoami(), at: now(), created: now(), updated: now(), rev: 1 };
    this.db.records.log[entry.id] = entry;
    this.persist('log', entry, 0);
  }

  whoami() {
    if (this.mode === 'online' && this.user) return this.user.display || this.user.name;
    return this.settings().operatorName || 'مدیر برنامه';
  }

  persist(col, rec, baseRev) {
    if (this.mode === 'online') {
      const { id, rev, updated, ...data } = rec;
      this.track(
        api('put', { collection: col, id, data, base: baseRev }).then((r) => {
          const cur = this.db.records[col][id];
          if (cur) { cur.rev = r.rev; cur.updated = r.updated; }
        }).catch(async (e) => {
          if (e.status === 409) {
            this.emit({ type: 'error', message: 'این مورد هم‌زمان در جای دیگری تغییر کرده بود؛ آخرین نسخه بارگیری شد.' });
            await this.pull();
          } else throw e;
        }),
      );
    } else this.saveLocal();
  }

  track(promise) {
    this.pending++;
    this.emit({ type: 'sync', pending: this.pending });
    promise.catch((e) => {
      this.lastError = e;
      this.emit({ type: 'error', message: e.message || 'ذخیره روی سرور انجام نشد.' });
    }).finally(() => {
      this.pending--;
      this.emit({ type: 'sync', pending: this.pending });
    });
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(evt) { for (const fn of this.listeners) { try { fn(evt); } catch (e) { console.error(e); } } }

  // ---------- exchange (Claude bridge) ----------
  exportJSON() {
    return {
      format: 'sharif-office/v1',
      exported: now(),
      mode: this.mode,
      records: clone(this.db.records),
    };
  }

  /**
   * Apply a change set. Accepts either a full export ({format, records}) or
   * { format: 'sharif-ops/v1', ops: [{ op: 'put'|'patch'|'remove', collection, id?, data? }] }.
   * Returns a summary { put, patch, remove, skipped }.
   */
  applyChanges(input, { replace = false } = {}) {
    const sum = { put: 0, patch: 0, remove: 0, skipped: 0 };
    if (input?.format === 'sharif-office/v1' && input.records) {
      if (replace && this.mode === 'local') { this.db = emptyDb(); this.db.seeded = true; }
      for (const c of COLLECTIONS) {
        for (const rec of Object.values(input.records[c] || {})) {
          const { rev, ...rest } = rec;
          this.put(c, rest, { silent: true }); sum.put++;
        }
      }
    } else if (input?.format === 'sharif-ops/v1' && Array.isArray(input.ops)) {
      for (const op of input.ops) {
        if (!COLLECTIONS.includes(op.collection)) { sum.skipped++; continue; }
        if (op.op === 'remove' && op.id) { this.remove(op.collection, op.id); sum.remove++; }
        else if (op.op === 'patch' && op.id && this.get(op.collection, op.id)) { this.patch(op.collection, op.id, op.data || {}, { silent: true }); sum.patch++; }
        else if (op.op === 'put' || op.op === 'patch') { this.put(op.collection, { ...(op.data || {}), ...(op.id ? { id: op.id } : {}) }, { silent: true }); sum.put++; }
        else sum.skipped++;
      }
      if (input.note) this.addLog('تغییر از راه تبادل داده: ' + String(input.note).slice(0, 200));
    } else {
      throw new Error('قالب فایل شناخته نشد. باید sharif-office/v1 یا sharif-ops/v1 باشد.');
    }
    this.emit({ type: 'reset' });
    return sum;
  }

  resetLocal(seedFn) {
    if (this.mode !== 'local') return;
    this.db = emptyDb();
    if (seedFn) seedFn(this);
    this.db.seeded = true;
    this.saveLocal();
    this.emit({ type: 'reset' });
  }
}

export const store = new Store();
