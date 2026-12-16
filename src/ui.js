// Kleine Helfer für Oberfläche und Server
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const app = () => document.getElementById('app');

async function req(method, url, body) {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error || r.statusText); e.status = r.status; throw e; }
  return data;
}
export const api = {
  get: (u) => req('GET', u), post: (u, b = {}) => req('POST', u, b), put: (u, b) => req('PUT', u, b), del: (u) => req('DELETE', u),
};

export const LOGO = (dark) => `<svg class="logo-mark" width="30" height="30" viewBox="0 0 34 34" aria-hidden="true"><rect x="2" y="3" width="30" height="23" rx="8" fill="${dark ? '#e9e6df' : '#22293a'}"/><path d="M9 26 L9 32 L16 26Z" fill="${dark ? '#e9e6df' : '#22293a'}"/><circle cx="12" cy="14.5" r="2.3" fill="${dark ? '#262d3d' : '#fff'}"/><circle cx="22" cy="14.5" r="2.3" fill="${dark ? '#262d3d' : '#fff'}"/><path d="M12.5 19.5 Q17 22.5 21.5 19.5" stroke="#d9893b" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`;

export const pref = {
  get: (k, d) => { try { const v = localStorage.getItem('lernen.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => localStorage.setItem('lernen.' + k, JSON.stringify(v)),
};
export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}
// kleine, ruhige Lob-Sätze – Abwechslung statt Punkte
const PRAISE = ['Nice one.', 'Genau.', 'Sauber.', 'Well done.', 'Richtig.', 'Passt.', 'Spot on.'];
export const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];
