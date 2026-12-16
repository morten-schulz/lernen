// Tafelmodus: groß, dunkel, Teams spielen nacheinander. Die Lehrkraft tippt die Antwort des Teams an.
// Kein Zeitdruck (optional einschaltbar). Am Ende: was der Klasse schwerfiel.
import { $, $$, esc, app, LOGO, pref } from './ui.js';
import { TOPICS, TAGS, topicById, fullSentence } from './grammar.js';
import { makeQueue, buildChunks, huntTokens, shuffle, STUFEN, NIVEAUS, canBuild } from './tasks.js';
import { norm } from './morph.js';

const TEAM_COLORS = ['#d9893b', '#7fa0c4', '#8db59e', '#b89ac9'];

export function renderBoardSetup(preset = {}) {
  const last = pref.get('board', { topic: 'present-simple', stufe: 1, niveau: 'leicht', teams: ['Team A', 'Team B', 'Team C'], rounds: 12, timer: 0 });
  const s = { ...last, ...preset };
  document.body.classList.remove('dark');
  app().innerHTML = `
    <div class="page narrow">
      <a href="#/" class="back">← Start</a>
      <h1>Tafelmodus</h1>
      <p class="lead">Für das Smartboard oder den Beamer. Die Teams sind abwechselnd dran, du tippst ihre Antwort an.</p>
      <div class="card form">
        <label>Thema</label>
        <div class="seg wrap" data-k="topic">${[...TOPICS.map((t) => [t.id, t.title]), ['mix', 'Gemischt']].map(([id, n]) => `<button data-v="${id}" class="${s.topic === id ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>
        <label>Stufe <span class="muted">(nur Inhalt und Sprache)</span></label>
        <div class="seg" data-k="stufe">${Object.entries(STUFEN).map(([k, v]) => `<button data-v="${k}" class="${+s.stufe === +k ? 'on' : ''}">${v}</button>`).join('')}</div>
        <label>Niveau</label>
        <div class="seg" data-k="niveau">${Object.entries(NIVEAUS).map(([k, v]) => `<button data-v="${k}" class="${s.niveau === k ? 'on' : ''}">${v.label}</button>`).join('')}</div>
        <label>Teams</label>
        <div class="teams-edit">${[0, 1, 2, 3].map((i) => `<input data-t="${i}" value="${esc(s.teams[i] || '')}" placeholder="${i < 2 ? 'Team ' + 'ABCD'[i] : '(optional)'}">`).join('')}</div>
        <label>Runden</label>
        <div class="seg" data-k="rounds">${[8, 12, 16, 20].map((n) => `<button data-v="${n}" class="${+s.rounds === n ? 'on' : ''}">${n}</button>`).join('')}</div>
        <label>Zeit pro Aufgabe</label>
        <div class="seg" data-k="timer">${[[0, 'ohne'], [30, '30 s'], [60, '60 s']].map(([v, n]) => `<button data-v="${v}" class="${+s.timer === v ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="row end"><button class="btn accb big" id="go">Spiel starten</button></div>
      </div>
    </div>`;
  $$('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', seg).forEach((x) => x.classList.toggle('on', x === b));
    const k = seg.dataset.k; s[k] = ['stufe', 'rounds', 'timer'].includes(k) ? +b.dataset.v : b.dataset.v;
  }));
  $('#go').onclick = () => {
    s.teams = $$('.teams-edit input').map((i) => i.value.trim()).filter(Boolean);
    if (s.teams.length < 2) s.teams = ['Team A', 'Team B'];
    pref.set('board', s);
    location.hash = '#/tafel/spiel';
  };
}

export function renderBoardGame() {
  const s = pref.get('board', null);
  if (!s) { location.hash = '#/tafel'; return; }
  document.body.classList.add('dark');
  const topicIds = s.topic === 'mix' ? TOPICS.map((t) => t.id) : [s.topic];
  const queue = makeQueue(topicIds, s.stufe, s.niveau, s.rounds).map((q) => {
    // an der Tafel nicht tippen: leicht = auswählen, mittel = auswählen/bauen, schwer = Fehlerjagd/bauen
    let type = 'choice';
    if (s.niveau === 'mittel') type = Math.random() < 0.45 && canBuild(q.it) ? 'build' : 'choice';
    if (s.niveau === 'schwer') type = Math.random() < 0.35 && canBuild(q.it) ? 'build' : 'hunt';
    return { it: q.it, type };
  });
  const g = { idx: 0, scores: s.teams.map(() => 0), tags: {}, turn: 0, timer: null };
  const title = s.topic === 'mix' ? 'Gemischt' : topicById(s.topic).title;

  app().innerHTML = `
    <div class="board">
      <div class="b-top">
        <div class="b-brand">${LOGO(true)} <b>lernen<em>.</em></b> <span>${esc(title)} · Stufe ${STUFEN[s.stufe]} · ${NIVEAUS[s.niveau].label}</span></div>
        <div class="b-teams">${s.teams.map((t, i) => `<div class="b-team" data-i="${i}"><i style="background:${TEAM_COLORS[i]}"></i>${esc(t)} <span>0</span></div>`).join('')}</div>
        <a href="#/tafel" class="b-exit" title="Beenden">✕</a>
      </div>
      <div class="b-main"></div>
      <div class="b-foot"><div class="b-info"></div><div class="b-btns"></div></div>
    </div>`;

  function setTurn() {
    $$('.b-team').forEach((el) => el.classList.toggle('on', +el.dataset.i === g.turn));
    $$('.b-team').forEach((el, i) => ($('span', el).textContent = g.scores[i]));
  }
  function foot(info, btns) { $('.b-info').innerHTML = info; $('.b-btns').innerHTML = btns; }
  function startTimer() {
    clearInterval(g.timer);
    if (!s.timer) return;
    let left = s.timer;
    const el = document.createElement('div'); el.className = 'b-timer'; el.textContent = left;
    $('.b-main').append(el);
    g.timer = setInterval(() => { left--; el.textContent = left; if (left <= 0) { clearInterval(g.timer); el.classList.add('over'); } }, 1000);
  }
  function step() {
    clearInterval(g.timer);
    if (g.idx >= queue.length) return end();
    const q = queue[g.idx]; q.attempt = 0;
    setTurn();
    const team = s.teams[g.turn];
    ({ choice: boardChoice, build: boardBuild, hunt: boardHunt })[q.type](q, team);
    startTimer();
  }
  function award(q, ok, tagId) {
    clearInterval(g.timer);
    if (tagId) g.tags[tagId] = (g.tags[tagId] || 0) + 1;
    if (ok) g.scores[g.turn] += q.attempt === 0 ? 2 : 1;
    setTurn();
    const msg = ok ? (q.attempt === 0 ? `+2 für ${esc(s.teams[g.turn])}` : `+1 für ${esc(s.teams[g.turn])}`) : 'Diesmal kein Punkt.';
    const hint = !ok && tagId && TAGS[tagId] ? `<span class="b-rule">${esc(TAGS[tagId].hint)}</span>` : '';
    foot(`<b>${msg}</b> ${hint}`, '<button class="btn accb" id="nx">Weiter →</button>');
    $('#nx').onclick = () => { g.idx++; g.turn = (g.turn + 1) % s.teams.length; step(); };
  }
  const head = (team, text) => `<p class="b-who"><b style="color:${TEAM_COLORS[g.turn]}">${esc(team)}</b> ist dran. ${text}</p>`;

  function boardChoice(q, team) {
    const it = q.it;
    const opts = shuffle([{ form: it.correct, ok: true }, ...it.distractors.slice(0, 3)]);
    $('.b-main').innerHTML = `${head(team, 'Welche Form passt?')}
      <p class="b-sentence">${esc(it.before)}<span class="b-gap">&nbsp;</span>${esc(it.after)}</p>
      <div class="b-opts">${opts.map((o, i) => `<button class="b-opt" data-i="${i}">${esc(o.form)}</button>`).join('')}</div>`;
    foot('', '<button class="btn ghost" id="reveal">Auflösen</button>');
    $('#reveal').onclick = () => reveal();
    let firstTag = null;
    const reveal = (tagId) => {
      $$('.b-opt').forEach((x) => { x.disabled = true; if (opts[+x.dataset.i].ok) x.classList.add('right'); });
      $('.b-gap').textContent = it.correct; $('.b-gap').classList.add('filled');
      award(q, false, tagId || firstTag);
    };
    $$('.b-opt').forEach((b) => (b.onclick = () => {
      const o = opts[+b.dataset.i];
      if (o.ok) {
        b.classList.add('right'); $$('.b-opt').forEach((x) => (x.disabled = true));
        $('.b-gap').textContent = it.correct; $('.b-gap').classList.add('filled');
        return award(q, true, q.attempt ? firstTag : null);
      }
      b.classList.add('wrong'); b.disabled = true;
      if (q.attempt === 0) { q.attempt = 1; firstTag = o.tag; foot('<b>Noch ein Versuch.</b>', '<button class="btn ghost" id="reveal">Auflösen</button>'); $('#reveal').onclick = () => reveal(); }
      else reveal(o.tag);
    }));
  }

  function boardBuild(q, team) {
    const it = q.it;
    const { solution, chunks } = buildChunks(it);
    $('.b-main').innerHTML = `${head(team, 'Bau den Satz. Ein Baustein ist eine Falle.')}
      <div class="b-slots"></div><div class="b-pool">${chunks.map((c, i) => `<button class="b-chunk" data-i="${i}">${esc(c.w)}</button>`).join('')}</div>`;
    const placed = [];
    const draw = () => {
      $('.b-slots').innerHTML = placed.map((i, n) => `<button class="b-chunk in" data-n="${n}">${esc(chunks[i].w)}</button>`).join('');
      $$('.b-pool .b-chunk').forEach((b) => (b.style.visibility = placed.includes(+b.dataset.i) ? 'hidden' : 'visible'));
      $$('.b-slots .b-chunk').forEach((b) => (b.onclick = () => { placed.splice(+b.dataset.n, 1); draw(); }));
      const c = $('#chk'); if (c) c.disabled = placed.length !== solution.length;
    };
    $$('.b-pool .b-chunk').forEach((b) => (b.onclick = () => { if (!placed.includes(+b.dataset.i)) { placed.push(+b.dataset.i); draw(); } }));
    const buttons = () => foot(q.attempt ? '<b>Noch ein Versuch.</b>' : '', '<button class="btn ghost" id="reveal">Auflösen</button><button class="btn accb" id="chk" disabled>Prüfen</button>');
    buttons(); draw();
    let firstTag = null;
    const solve = (tagId) => { $('.b-slots').innerHTML = `<span class="b-solution">${esc(fullSentence(it))}</span>`; $('.b-pool').innerHTML = ''; award(q, false, tagId || firstTag); };
    const wire = () => {
      $('#reveal').onclick = () => solve();
      $('#chk').onclick = () => {
        const answer = placed.map((i) => chunks[i].w);
        const ok = answer.every((w, i) => norm(w) === norm(solution[i])) && answer.length === solution.length;
        if (ok) { $('.b-slots').classList.add('right'); $$('.b-chunk').forEach((x) => (x.disabled = true)); return award(q, true, q.attempt ? firstTag : null); }
        const tagId = placed.some((i) => chunks[i].k === 'trap') ? chunks.find((c) => c.k === 'trap').tag : 'wortstellung';
        if (q.attempt === 0) { q.attempt = 1; firstTag = tagId; buttons(); draw(); wire(); } else solve(tagId);
      };
    };
    wire();
  }

  function boardHunt(q, team) {
    const it = q.it;
    const { tokens, planted } = huntTokens(it);
    $('.b-main').innerHTML = `${head(team, 'Ein Wort ist falsch. Welches?')}
      <p class="b-sentence hunt">${tokens.map((t, i) => `<button class="b-tok" data-i="${i}">${esc(t.w)}</button>`).join(' ')}</p><div class="b-fix"></div>`;
    foot('', '<button class="btn ghost" id="reveal">Auflösen</button>');
    const solve = () => { $('.b-fix').innerHTML = `<p class="b-solution">${esc(fullSentence(it))}</p>`; $$('.b-tok').forEach((x) => (x.disabled = true)); award(q, false, planted.tag); };
    $('#reveal').onclick = solve;
    $$('.b-tok').forEach((b) => (b.onclick = () => {
      const t = tokens[+b.dataset.i];
      if (!t.bad) {
        b.classList.add('nope'); b.disabled = true;
        if (q.attempt === 0) { q.attempt = 1; foot('<b>Das stimmt. Noch ein Versuch.</b>', '<button class="btn ghost" id="reveal">Auflösen</button>'); $('#reveal').onclick = solve; return; }
        return solve();
      }
      $$('.b-tok').forEach((x) => (x.disabled = true)); b.classList.add('found');
      // verbessern: richtige Form auswählen (an der Tafel wird nicht getippt)
      const opts = shuffle([{ form: it.correct, ok: true }, ...it.distractors.slice(0, 2)]);
      $('.b-fix').innerHTML = `<p class="b-who">Gefunden. Wie heißt es richtig?</p><div class="b-opts">${opts.map((o, i) => `<button class="b-opt" data-i="${i}">${esc(o.form)}</button>`).join('')}</div>`;
      $$('.b-fix .b-opt').forEach((o) => (o.onclick = () => {
        const ok = opts[+o.dataset.i].ok;
        $$('.b-fix .b-opt').forEach((x) => { x.disabled = true; if (opts[+x.dataset.i].ok) x.classList.add('right'); });
        if (!ok) o.classList.add('wrong');
        award(q, ok, ok ? null : planted.tag);
      }));
    }));
  }

  function end() {
    const max = Math.max(...g.scores);
    const hard = Object.entries(g.tags).sort((a, b) => b[1] - a[1]).slice(0, 3);
    $('.b-main').innerHTML = `
      <div class="b-end">
        <h2>Geschafft.</h2>
        <div class="b-final">${s.teams.map((t, i) => `<div class="${g.scores[i] === max ? 'top' : ''}"><i style="background:${TEAM_COLORS[i]}"></i>${esc(t)}<b>${g.scores[i]}</b></div>`).join('')}</div>
        ${hard.length ? `<h3>Das fiel der Klasse schwer</h3>${hard.map(([t, n]) => `<div class="b-hard"><b>${esc(TAGS[t]?.label || t)}</b> (${n}×)<br><span>${esc(TAGS[t]?.hint || '')}</span></div>`).join('')}` : '<p class="b-who">Keine Regel hat der Klasse Probleme gemacht.</p>'}
      </div>`;
    foot('', '<a class="btn ghost" href="#/tafel">Einstellungen</a><button class="btn accb" id="again">Noch eine Runde</button>');
    $('#again').onclick = () => renderBoardGame();
  }
  step();
}
