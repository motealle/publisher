// Record store. One flat model for local (localStorage) and online (SQLite via api.js).
// Every record: { id, rev, updated, ...fields }. Program-scoped records carry `pid`.
import { api, IS_LAB, LAB_VERSION, session, ApiError } from './api.js';

export const COLLECTIONS = [
  'programs', 'tasks', 'speakers', 'team', 'budget', 'agenda', 'decisions',
  'contacts', 'forms', 'responses', 'inquiries', 'materials', 'log', 'settings',
];

export const LOCAL_KEY = IS_LAB ? `sharif-lab-${LAB_VERSION}` : 'sharif-main-local-02';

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
  }

  // ---------- lifecycle ----------
  async boot(seedFn) {
    if (!IS_LAB && session.token) {
      try { await this.pull(); return; } catch (e) {
        if (e instanceof ApiError && e.status === 401) session.token = '';
        this.lastError = e;
      }
    }
    this.mode = 'local';
    this.loadLocal();
    if (!Object.keys(this.db.records.programs).length && seedFn && !this.db.seeded) {
      seedFn(this);
      this.db.seeded = true;
      this.saveLocal();
    }
  }

  loadLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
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
    this.user = null;
    this.mode = 'local';
    this.db = emptyDb();
    this.loadLocal();
    this.emit({ type: 'reset' });
  }

  async pull() {
    const res = await api('pull');
    const db = emptyDb();
    for (const r of res.records || []) {
      if (db.records[r.collection]) db.records[r.collection][r.id] = { ...r.data, id: r.id, rev: r.rev, updated: r.updated };
    }
    this.db = db;
    this.mode = 'online';
    this.user = res.user;
    this.emit({ type: 'reset' });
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
