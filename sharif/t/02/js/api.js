// API client for /sharif/api/v1.php (SQLite on the server).
// The numbered lab (/sharif/t/NN/) is local-only; the root (/sharif/) can go online.

const labMatch = location.pathname.match(/\/t\/(\d{2,})\//);
export const IS_LAB = Boolean(labMatch);
export const LAB_VERSION = labMatch ? labMatch[1] : null;
export const APP_VERSION = '02';

// Root of the Sharif site (folder that contains api/ and t/).
export const SITE_ROOT = IS_LAB
  ? location.pathname.slice(0, labMatch.index + 1)
  : location.pathname.replace(/[^/]*$/, '');
export const API_URL = SITE_ROOT + 'api/v1.php';

const TOKEN_KEY = 'sharif-session-v1';
export const session = {
  get token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } },
  set token(v) { try { v ? localStorage.setItem(TOKEN_KEY, v) : localStorage.removeItem(TOKEN_KEY); } catch {} },
};

export class ApiError extends Error {
  constructor(message, status, data) { super(message); this.status = status; this.data = data; }
}

export async function api(action, payload = {}, { auth = true, timeout = 20000 } = {}) {
  if (IS_LAB && auth) throw new ApiError('نسخه‌ی آزمایشی فقط داده‌ی محلی دارد.', 0);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  const headers = { 'Content-Type': 'application/json' };
  if (auth && session.token) headers.Authorization = 'Bearer ' + session.token;
  let res;
  try {
    res = await fetch(API_URL, { method: 'POST', headers, body: JSON.stringify({ action, ...payload }), signal: ctrl.signal, credentials: 'omit' });
  } catch (e) {
    throw new ApiError(e.name === 'AbortError' ? 'پاسخ سرور دیر رسید.' : 'اتصال به سرور برقرار نشد.', 0);
  } finally { clearTimeout(timer); }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok || !data || data.error) {
    throw new ApiError((data && data.error) || 'خطای سرور (' + res.status + ')', res.status, data);
  }
  return data;
}

// Folder of this snapshot (…/t/NN/). Use for assets and sibling pages so the root view works too.
export const BASE = new URL('../', import.meta.url).href;
export const asset = (name) => BASE + 'assets/' + name;
export const pageUrl = (page, params = {}) => {
  // Lab pages stay inside the snapshot; the root view links to root pages (online-capable).
  const u = new URL((IS_LAB ? BASE : location.origin + SITE_ROOT) + page);
  for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, v);
  return u.href;
};
