// lernen. – Einstieg, Navigation und die ruhigen Übersichtsseiten
import { startRegistration, startAuthentication, browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { $, $$, esc, app, api, LOGO, pref, toast } from './ui.js';
import { TOPICS, TAGS, topicById } from './grammar.js';
import { STUFEN, NIVEAUS, sentenceOfDay, allItems, shuffle } from './tasks.js';
import { topicProgress, allTags, tagVerdict, typoCount, reset as resetStats, raw } from './stats.js';
import { renderPractice } from './practice.js';
import { renderBoardSetup, renderBoardGame } from './board.js';
import { renderVocabIndex, renderVocabEdit, renderVocabList } from './vocab.js';

let me = { auth: false };
const COLORS = { 'present-simple': 'var(--blue)', 'past-simple': 'var(--sage)', nouns: 'var(--rose)', comparison: 'var(--plum)', mix: 'var(--acc)' };

function header(active) {
  return `<header class="top">
    <a href="#/" class="brand">${LOGO(false)}<span>lernen<em>.</em></span></a>
    <nav>
      <a href="#/" class="${active === 'start' ? 'on' : ''}">Englisch</a>
      <a href="#/vokabeln" class="${active === 'vocab' ? 'on' : ''}">Vokabeln</a>
      <a href="#/tafel" class="${active === 'board' ? 'on' : ''}">Tafelmodus</a>
      <a href="#/stand" class="${active === 'stand' ? 'on' : ''}">Mein Stand</a>
    </nav>
    <div class="top-right">${me.auth && !me.setupNeeded ? '<a href="#/einstellungen" class="icon-btn" title="Einstellungen">⚙</a>' : me.setupNeeded ? '<a href="#/einstellungen" class="icon-btn" title="Einstellungen">⚙</a>' : '<a href="#/login" class="login-link">Anmelden</a>'}</div>
  </header>`;
}
function page(active, html) {
  document.body.classList.remove('dark');
  app().innerHTML = header(active) + `<main class="wrap">${html}</main>`;
}
function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Good morning' : h < 17 ? 'Hello' : 'Good evening';
}

// ---------- Start ----------
function renderStart() {
  const sod = sentenceOfDay();
  const sodOpts = shuffle([{ form: sod.correct, ok: true }, ...sod.distractors.slice(0, 2)]);
  page('start', `
    <div class="start">
      <div>
        <h1>${greeting()}<span class="squig">.</span></h1>
        <p class="lead">Was üben wir heute? Thema wählen, Stufe und Niveau passt du selbst an.</p>
        <div class="grid3">
          ${TOPICS.map((t) => {
            const p = topicProgress(t.id);
            const ex = allItems().find((i) => i.topic === t.id && i.stufe === 1);
            return `<a class="tile" href="#/thema/${t.id}">
              <div class="k" style="color:${COLORS[t.id]}">${esc(t.area)}</div>
              <b>${esc(t.title)}</b><small>${esc(t.short)}</small>
              <div class="ex">${esc(ex.before)}<u>${esc(ex.correct)}</u>${esc(ex.after)}</div>
              <div class="bar"><i style="width:${p.pct}%;background:${COLORS[t.id]}"></i></div>
              <span class="state">${p.label}</span></a>`;
          }).join('')}
          <a class="tile" href="#/thema/mix"><div class="k" style="color:var(--acc)">Alles</div><b>Gemischt</b><small>Alle Themen durcheinander, wie im echten Text</small><div class="ex">is · went · mice · better</div></a>
          <a class="tile dashed" href="#/vokabeln"><div class="plus">＋</div><b>Vokabeln</b><small>Liste einfügen, Spiele entstehen von selbst</small></a>
        </div>
      </div>
      <aside>
        <div class="card"><h4>Spielen</h4>
          <a class="mode" href="#/thema/${pref.get('lastTopic', 'present-simple')}"><span class="ic" style="background:var(--blues)">✎</span><span><b>Allein üben</b><small>Handy, Tablet, Laptop – ohne Zeitdruck</small></span></a>
          <a class="mode" href="#/tafel"><span class="ic" style="background:var(--accs)">▦</span><span><b>Tafelmodus</b><small>Klasse in Teams, groß an der Tafel</small></span></a>
        </div>
        <div class="sod"><div class="q">Satz des Tages</div><p>${esc(sod.before)}<span class="blank">___</span>${esc(sod.after)}</p>
          <div class="o">${sodOpts.map((o, i) => `<button data-i="${i}">${esc(o.form)}</button>`).join('')}</div><div class="sod-fb"></div></div>
      </aside>
    </div>`);
  $$('.sod .o button').forEach((b) => (b.onclick = () => {
    const o = sodOpts[+b.dataset.i];
    $$('.sod .o button').forEach((x) => { x.disabled = true; if (sodOpts[+x.dataset.i].ok) x.classList.add('right'); });
    if (!o.ok) b.classList.add('wrong');
    $('.sod-fb').textContent = o.ok ? 'Nice one.' : TAGS[o.tag]?.hint || '';
  }));
}

// ---------- Thema: Regel + Stufe/Niveau wählen ----------
function renderTopic(id) {
  const t = id === 'mix' ? { id: 'mix', title: 'Gemischt', area: 'Alles', rule: '<p>Alle Themen durcheinander. So wie im echten Text: Erst erkennen, welche Regel gefragt ist, dann die Form bilden.</p>' } : topicById(id);
  if (!t) { location.hash = '#/'; return; }
  pref.set('lastTopic', id);
  let stufe = pref.get('stufe', 1); let niveau = pref.get('niveau', 'leicht');
  page('start', `
    <div class="page narrow">
      <a href="#/" class="back">← Start</a>
      <div class="k" style="color:${COLORS[id]}">${esc(t.area)}</div>
      <h1>${esc(t.title)}</h1>
      <div class="rule-card" style="border-color:${COLORS[id]}">${t.rule}</div>
      <div class="card form">
        <label>Stufe <span class="muted">– passt Wortschatz und Themen der Sätze an, nicht die Regel</span></label>
        <div class="seg" data-k="stufe">${Object.entries(STUFEN).map(([k, v]) => `<button data-v="${k}" class="${stufe === +k ? 'on' : ''}">${v}</button>`).join('')}</div>
        <label>Niveau</label>
        <div class="seg big" data-k="niveau">${Object.entries(NIVEAUS).map(([k, v]) => `<button data-v="${k}" class="${niveau === k ? 'on' : ''}"><b>${v.label}</b><small>${v.desc}</small></button>`).join('')}</div>
        <div class="row end gap"><button class="btn sec" id="board">An der Tafel spielen</button><button class="btn pri big" id="go">Allein üben</button></div>
      </div>
    </div>`);
  $$('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', seg).forEach((x) => x.classList.toggle('on', x === b));
    if (seg.dataset.k === 'stufe') { stufe = +b.dataset.v; pref.set('stufe', stufe); } else { niveau = b.dataset.v; pref.set('niveau', niveau); }
  }));
  $('#go').onclick = () => { location.hash = `#/ueben/${id}/${stufe}/${niveau}`; };
  $('#board').onclick = () => { const b = pref.get('board', {}); pref.set('board', { teams: ['Team A', 'Team B', 'Team C'], rounds: 12, timer: 0, ...b, topic: id, stufe, niveau }); location.hash = '#/tafel'; };
}

// ---------- Mein Stand: Verständnis vs. Flüchtigkeit ----------
function renderStand() {
  const tags = allTags();
  const rows = Object.keys(tags).map((t) => ({ t, v: tagVerdict(t), ...tags[t] })).filter((r) => r.v);
  const problems = rows.filter((r) => r.v === 'problem');
  const watch = rows.filter((r) => r.v === 'watch');
  const slips = rows.filter((r) => r.v === 'slip');
  const s = raw();
  page('stand', `
    <div class="page">
      <h1>Mein Stand</h1>
      <p class="lead">Nur hier in diesem Browser gespeichert, ohne Namen. Keine Punkte, keine Rangliste.</p>
      <div class="grid4">${TOPICS.map((t) => { const p = topicProgress(t.id); const x = s.topics[t.id]; return `
        <div class="tile"><div class="k" style="color:${COLORS[t.id]}">${esc(t.area)}</div><b>${esc(t.title)}</b>
        <small>${x ? `${x.firstOk} auf Anhieb richtig · ${Object.keys(x.days).length} Tag(e)` : 'noch nicht geübt'}</small>
        <div class="bar"><i style="width:${p.pct}%;background:${COLORS[t.id]}"></i></div><span class="state">${p.label}</span>
        ${x && x.whyOk + x.whyWrong >= 3 && x.whyWrong > x.whyOk ? '<small class="warn">Antworten oft richtig, Begründung oft nicht – vielleicht eher geraten?</small>' : ''}</div>`; }).join('')}</div>
      <div class="two-col">
        <div class="card"><h3>Verständnisprobleme <span class="muted">(error)</span></h3>
          <p class="muted small">Derselbe Regelfehler mehrmals oder auch im zweiten Versuch. Hier lohnt sich die Regel.</p>
          ${problems.length ? problems.map((r) => `<div class="rule-hint"><b>${esc(TAGS[r.t]?.label || r.t)}</b> · ${r.errors}× nicht verbessert, ${r.mistakes}× selbst verbessert<br>${esc(TAGS[r.t]?.hint || '')}</div>`).join('') : '<p class="calm">Keine. 👍</p>'}
          ${watch.length ? `<p class="muted small">Im Blick (einmal aufgetreten): ${watch.map((r) => esc(TAGS[r.t]?.label || r.t)).join(', ')}</p>` : ''}
        </div>
        <div class="card"><h3>Flüchtigkeit <span class="muted">(mistake)</span></h3>
          <p class="muted small">Fehler, die du beim zweiten Hinschauen selbst verbessert hast, und Tippfehler. Die Regel sitzt – genau lesen hilft.</p>
          ${slips.length ? slips.map((r) => `<div class="slip"><b>${esc(TAGS[r.t]?.label || r.t)}</b> · ${r.mistakes}×</div>`).join('') : ''}
          <div class="slip"><b>Tippfehler</b> · ${typoCount()}×</div>
        </div>
      </div>
      <div class="row end"><button class="btn sec" id="reset">Lernstand zurücksetzen</button></div>
    </div>`);
  $('#reset').onclick = () => { if (confirm('Lernstand in diesem Browser löschen?')) { resetStats(); renderStand(); } };
}

// ---------- Anmelden / Einstellungen ----------
function renderLogin() {
  page('', `
    <div class="page narrow center">
      <h1>Anmelden</h1>
      <p class="lead">Nur zum Eintragen von Vokabellisten nötig. Üben und Tafelmodus gehen ohne Anmeldung.</p>
      <div class="card form">
        ${me.hasPasskeys && browserSupportsWebAuthn() ? '<button class="btn pri big" id="pk">Mit Face ID / Touch ID anmelden</button>' : ''}
        ${me.passwordLogin ? `<label>Passwort</label><input type="password" id="pw" autocomplete="current-password"><button class="btn sec" id="pwgo">Mit Passwort anmelden</button>` : ''}
        <div class="feedback"></div>
      </div>
    </div>`);
  $('#pk') && ($('#pk').onclick = async () => {
    try { const optionsJSON = await api.post('/api/passkey/login/options'); const r = await startAuthentication({ optionsJSON }); await api.post('/api/passkey/login/verify', r); await afterLogin(); }
    catch (e) { $('.feedback').textContent = e.message; }
  });
  const pw = async () => { try { await api.post('/api/login', { password: $('#pw').value }); await afterLogin(); } catch (e) { $('.feedback').textContent = e.message; } };
  $('#pwgo') && ($('#pwgo').onclick = pw);
  $('#pw') && ($('#pw').onkeydown = (e) => e.key === 'Enter' && pw());
}
async function afterLogin() {
  me = await api.get('/api/me');
  location.hash = me.hasPasskeys ? '#/vokabeln' : '#/einstellungen';
}
async function renderSettings() {
  if (!me.auth) { location.hash = '#/login'; return; }
  const keys = await api.get('/api/passkeys').catch(() => []);
  page('', `
    <div class="page narrow">
      <h1>Einstellungen</h1>
      ${me.setupNeeded ? '<div class="rule-hint">Noch kein Schutz eingerichtet: Gerade darf jeder Listen anlegen. Richte jetzt einen Passkey ein (oder setze APP_PASSWORD auf dem Server).</div>' : ''}
      <div class="card">
        <h3>Passkeys</h3>
        <p class="muted small">Anmelden mit Face ID, Touch ID oder Fingerabdruck. Funktioniert nur über die https-Adresse.</p>
        ${keys.map((k) => `<div class="row between pk"><span>${esc(k.name)} <span class="muted small">seit ${esc(k.created_at.slice(0, 10))}</span></span><button class="btn sec small" data-id="${esc(k.id)}">Entfernen</button></div>`).join('')}
        ${me.secureContext && browserSupportsWebAuthn() ? '<button class="btn pri" id="addpk">Dieses Gerät als Passkey hinzufügen</button>' : '<p class="muted small">Passkeys gehen nur über https (z. B. lernen.morten-schulz.de).</p>'}
      </div>
      ${me.setupNeeded ? '' : '<div class="row end"><button class="btn sec" id="logout">Abmelden</button></div>'}
    </div>`);
  $('#addpk') && ($('#addpk').onclick = async () => {
    try {
      const optionsJSON = await api.post('/api/passkey/register/options');
      const response = await startRegistration({ optionsJSON });
      const name = /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document ? 'iPad' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'Gerät';
      await api.post('/api/passkey/register/verify', { response, name });
      me = await api.get('/api/me'); toast('Passkey gespeichert.'); renderSettings();
    } catch (e) { toast(e.message); }
  });
  $$('.pk button').forEach((b) => (b.onclick = async () => { if (confirm('Passkey entfernen?')) { await api.del('/api/passkeys/' + encodeURIComponent(b.dataset.id)); renderSettings(); } }));
  $('#logout') && ($('#logout').onclick = async () => { await api.post('/api/logout'); me = await api.get('/api/me'); location.hash = '#/'; });
}

// ---------- Router ----------
async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  window.scrollTo(0, 0);
  try {
    const [a, b, c, d] = parts;
    if (!a) return renderStart();
    if (a === 'thema') return renderTopic(b);
    if (a === 'ueben') { document.body.classList.remove('dark'); return renderPractice({ topic: b, stufe: +c || 1, niveau: NIVEAUS[d] ? d : 'leicht' }); }
    if (a === 'tafel' && b === 'spiel') return renderBoardGame();
    if (a === 'tafel') { renderBoardSetup(); app().insertAdjacentHTML('afterbegin', header('board')); return; }
    if (a === 'stand') return renderStand();
    if (a === 'login') return renderLogin();
    if (a === 'einstellungen') return renderSettings();
    if (a === 'vokabeln') {
      document.body.classList.remove('dark');
      // Vokabel-Seiten rendern in #app; Kopfzeile danach davor setzen (nicht beim Spielen)
      if (!b) await renderVocabIndex(me);
      else if (b === 'neu') { if (!me.auth) { location.hash = '#/login'; return; } await renderVocabEdit(null); }
      else if (c === 'bearbeiten') { if (!me.auth) { location.hash = '#/login'; return; } await renderVocabEdit(b); }
      else await renderVocabList(b, me, c);
      if (!c || c === 'bearbeiten' || b === 'neu') app().insertAdjacentHTML('afterbegin', header('vocab'));
      return;
    }
    renderStart();
  } catch (e) { console.error(e); app().innerHTML = `<div class="page"><p>Da ist etwas schiefgegangen: ${esc(e.message)}</p><a href="#/">Zur Startseite</a></div>`; }
}

(async () => {
  me = await api.get('/api/me').catch(() => ({ auth: false }));
  window.addEventListener('hashchange', route);
  route();
})();
