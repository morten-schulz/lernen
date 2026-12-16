// lernen. – kleiner selbst gehosteter Server
// Spielen ist ohne Anmeldung möglich. Eintragen (Vokabellisten) nur angemeldet (Passkey, Passwort als Rückfall).
// Der Lernstand liegt anonym im Browser (localStorage), nicht auf dem Server.
const express = require('express');
const Database = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PASSWORD = process.env.APP_PASSWORD || '';
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'lernen.db'));
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS vocab_lists (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, note TEXT DEFAULT '', items TEXT NOT NULL DEFAULT '[]',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS passkeys (
  id TEXT PRIMARY KEY, public_key BLOB NOT NULL, counter INTEGER DEFAULT 0, transports TEXT,
  name TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, last_used TEXT);
CREATE TABLE IF NOT EXISTS auth_sessions (
  token TEXT PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP, last_seen TEXT DEFAULT CURRENT_TIMESTAMP);
`);

const app = express();
app.use(express.json({ limit: '2mb' }));
app.set('trust proxy', true);
app.use((req, res, next) => {
  const h = req.hostname || '';
  const local = h === 'localhost' || /^[\d.]+$/.test(h) || h.endsWith('.local');
  if (!local && !req.secure) return res.redirect(301, `https://${h}${req.originalUrl}`);
  next();
});

// ---------- Anmeldung ----------
const {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} = require('@simplewebauthn/server');
const SESSION_DAYS = 365;
const COOKIE = 'lernen_session';
const hasPasskeys = () => db.prepare('SELECT count(*) AS n FROM passkeys').get().n > 0;
const authOff = () => !PASSWORD && !hasPasskeys();
function cookieToken(req) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]+)`));
  return m ? m[1] : null;
}
function hasAuth(req) {
  if (authOff()) return true;
  const t = cookieToken(req);
  if (!t) return false;
  const row = db.prepare("SELECT token FROM auth_sessions WHERE token=? AND created_at > datetime('now', ?)").get(t, `-${SESSION_DAYS} days`);
  if (row) db.prepare('UPDATE auth_sessions SET last_seen=CURRENT_TIMESTAMP WHERE token=?').run(t);
  return !!row;
}
function startSession(req, res) {
  const t = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO auth_sessions (token) VALUES (?)').run(t);
  const secure = req.secure ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`);
}
function rp(req) {
  const host = req.hostname;
  const port = req.get('host')?.split(':')[1];
  return { rpID: host, origin: `${req.protocol}://${host}${port && !['80', '443'].includes(port) ? ':' + port : ''}` };
}
const challenges = new Map();
function rememberChallenge(c) {
  const now = Date.now();
  for (const [k, exp] of challenges) if (exp < now) challenges.delete(k);
  challenges.set(c, now + 5 * 60 * 1000);
}
const checkChallenge = (c) => { const ok = (challenges.get(c) || 0) > Date.now(); challenges.delete(c); return ok; };
const requireAuth = (req, res, next) => (hasAuth(req) ? next() : res.status(401).json({ error: 'login' }));

app.get('/api/me', (req, res) => res.json({
  auth: hasAuth(req), setupNeeded: authOff(), hasPasskeys: hasPasskeys(), passwordLogin: !!PASSWORD,
  secureContext: req.secure || req.hostname === 'localhost',
}));
app.post('/api/login', (req, res) => {
  if (PASSWORD && req.body.password === PASSWORD) { startSession(req, res); return res.json({ ok: true }); }
  res.status(401).json({ error: 'Falsches Passwort' });
});
app.post('/api/logout', (req, res) => {
  const t = cookieToken(req);
  if (t) db.prepare('DELETE FROM auth_sessions WHERE token=?').run(t);
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0`);
  res.json({ ok: true });
});
app.post('/api/passkey/login/options', async (req, res) => {
  const opts = await generateAuthenticationOptions({ rpID: rp(req).rpID, userVerification: 'required', allowCredentials: [] });
  rememberChallenge(opts.challenge);
  res.json(opts);
});
app.post('/api/passkey/login/verify', async (req, res) => {
  try {
    const body = req.body;
    const pk = db.prepare('SELECT * FROM passkeys WHERE id=?').get(body.id);
    if (!pk) return res.status(400).json({ error: 'Dieser Passkey ist hier nicht bekannt.' });
    const { rpID, origin } = rp(req);
    const v = await verifyAuthenticationResponse({
      response: body, expectedChallenge: checkChallenge, expectedOrigin: origin, expectedRPID: rpID,
      credential: { id: pk.id, publicKey: new Uint8Array(pk.public_key), counter: pk.counter, transports: pk.transports ? JSON.parse(pk.transports) : undefined },
      requireUserVerification: true,
    });
    if (!v.verified) return res.status(401).json({ error: 'Anmeldung fehlgeschlagen' });
    db.prepare('UPDATE passkeys SET counter=?, last_used=CURRENT_TIMESTAMP WHERE id=?').run(v.authenticationInfo.newCounter, pk.id);
    startSession(req, res);
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(400).json({ error: e.message }); }
});
app.get('/api/passkeys', requireAuth, (req, res) => res.json(db.prepare('SELECT id, name, created_at, last_used FROM passkeys ORDER BY created_at').all()));
app.delete('/api/passkeys/:id', requireAuth, (req, res) => { db.prepare('DELETE FROM passkeys WHERE id=?').run(req.params.id); res.json({ ok: true }); });
app.post('/api/passkey/register/options', requireAuth, async (req, res) => {
  const existing = db.prepare('SELECT id, transports FROM passkeys').all();
  const opts = await generateRegistrationOptions({
    rpName: 'lernen.', rpID: rp(req).rpID, userName: 'Morten', userDisplayName: 'lernen.',
    userID: new TextEncoder().encode('lernen-owner'), attestationType: 'none',
    excludeCredentials: existing.map((c) => ({ id: c.id, transports: c.transports ? JSON.parse(c.transports) : undefined })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
  rememberChallenge(opts.challenge);
  res.json(opts);
});
app.post('/api/passkey/register/verify', requireAuth, async (req, res) => {
  try {
    const { rpID, origin } = rp(req);
    const v = await verifyRegistrationResponse({
      response: req.body.response, expectedChallenge: checkChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
    });
    if (!v.verified) return res.status(400).json({ error: 'Passkey konnte nicht geprüft werden' });
    const c = v.registrationInfo.credential;
    db.prepare('INSERT OR REPLACE INTO passkeys (id, public_key, counter, transports, name) VALUES (?,?,?,?,?)')
      .run(c.id, Buffer.from(c.publicKey), c.counter, JSON.stringify(c.transports || []), (req.body.name || 'Passkey').slice(0, 60));
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(400).json({ error: e.message }); }
});

// ---------- Vokabellisten ----------
// Lesen darf jeder (zum Spielen per Link), Ändern nur angemeldet.
const listOut = (r) => r && { id: r.id, title: r.title, note: r.note, items: JSON.parse(r.items), updated_at: r.updated_at };
function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 500).map((i) => ({
    en: String(i.en || '').trim().slice(0, 120), de: String(i.de || '').trim().slice(0, 160),
    type: ['verb', 'noun', 'adj', 'other'].includes(i.type) ? i.type : 'other',
  })).filter((i) => i.en && i.de);
}
app.get('/api/lists', (req, res) => {
  res.json(db.prepare('SELECT * FROM vocab_lists ORDER BY updated_at DESC').all().map((r) => {
    const o = listOut(r); return { id: o.id, title: o.title, note: o.note, count: o.items.length, updated_at: o.updated_at };
  }));
});
app.get('/api/lists/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM vocab_lists WHERE id=?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Liste nicht gefunden' });
  res.json(listOut(r));
});
app.post('/api/lists', requireAuth, (req, res) => {
  const id = crypto.randomBytes(4).toString('hex');
  db.prepare('INSERT INTO vocab_lists (id, title, note, items) VALUES (?,?,?,?)')
    .run(id, String(req.body.title || 'Neue Liste').slice(0, 120), String(req.body.note || '').slice(0, 300), JSON.stringify(cleanItems(req.body.items)));
  res.json({ id });
});
app.put('/api/lists/:id', requireAuth, (req, res) => {
  const r = db.prepare('SELECT id FROM vocab_lists WHERE id=?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Liste nicht gefunden' });
  db.prepare('UPDATE vocab_lists SET title=?, note=?, items=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
    .run(String(req.body.title || 'Liste').slice(0, 120), String(req.body.note || '').slice(0, 300), JSON.stringify(cleanItems(req.body.items)), req.params.id);
  res.json({ ok: true });
});
app.delete('/api/lists/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM vocab_lists WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));
app.use((req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`lernen. läuft auf http://localhost:${PORT}`));
