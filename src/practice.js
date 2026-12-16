// Allein üben: 10 Aufgaben, ohne Zeitdruck. Erster Fehler → "Schau noch einmal hin" (Selbstkorrektur = mistake),
// zweiter Fehler → Regel + Lösung (error). Typische Regelfehler und Tippfehler werden unterschieden.
import { $, $$, esc, app, praise } from './ui.js';
import { TOPICS, TAGS, topicById, classifyAnswer, fullSentence } from './grammar.js';
import { makeQueue, similarItem, buildChunks, huntTokens, whyOptions, shuffle, TASK_NAMES, STUFEN, NIVEAUS } from './tasks.js';
import { record, recordWhy } from './stats.js';
import { norm } from './morph.js';

export function renderPractice({ topic, stufe, niveau }) {
  const topicIds = topic === 'mix' ? TOPICS.map((t) => t.id) : [topic];
  const title = topic === 'mix' ? 'Gemischt' : topicById(topic).title;
  const st = {
    queue: makeQueue(topicIds, stufe, niveau, 10), idx: 0, results: [], extra: 0, used: new Set(),
    forceType: 0, wrongChoicesInRow: 0, fastWrong: 0, sessionTags: {},
  };
  st.queue.forEach((q) => st.used.add(q.it.id));

  app().innerHTML = `
    <div class="practice">
      <div class="p-head">
        <a href="#/" class="icon-btn" title="Beenden">✕</a>
        <div class="p-title"><b>${esc(title)}</b><span>Stufe ${STUFEN[stufe]} · ${NIVEAUS[niveau].label}</span></div>
        <div class="p-count"></div>
      </div>
      <div class="p-bar"><i></i></div>
      <div class="p-card"></div>
    </div>`;

  function next() {
    if (st.idx >= st.queue.length) return finish();
    const q = st.queue[st.idx];
    // nach zwei falschen Auswahl-Antworten hintereinander: selbst tippen statt raten
    if (q.type === 'choice' && st.forceType > 0 && !['a', 'an'].includes(q.it.cat)) { q.type = 'type'; st.forceType--; q.forced = true; }
    $('.p-count').textContent = `${st.idx + 1} / ${st.queue.length}`;
    $('.p-bar i').style.width = `${(st.idx / st.queue.length) * 100}%`;
    q.attempt = 0; q.t0 = performance.now(); q.firstTag = null;
    ({ choice: renderChoice, type: renderType, hunt: renderHunt, build: renderBuild })[q.type](q);
  }

  function card(q, body) {
    const it = q.it;
    $('.p-card').innerHTML = `
      <div class="task-kind">${TASK_NAMES[q.type]}${q.forced ? ' · <span class="calm">jetzt mal selbst tippen</span>' : ''}</div>
      ${body}
      <div class="feedback" aria-live="polite"></div>
      <div class="p-actions"></div>`;
    return it;
  }
  const gap = (it, inner = '<span class="blank">&nbsp;</span>') => `<p class="sentence">${esc(it.before)}${inner}${esc(it.after)}</p>`;
  const fb = (html, kind = '') => { const f = $('.feedback'); f.className = `feedback ${kind}`; f.innerHTML = html; };
  const actions = (html) => { $('.p-actions').innerHTML = html; };
  function ruleHint(tagId, it) {
    const t = TAGS[tagId];
    if (t) return `<div class="rule-hint"><b>${esc(t.label)}</b><br>${esc(t.hint)}</div>`;
    // kein typischer Fehler erkannt → die Regel hinter dieser Stelle zeigen
    const r = it && topicById(it.topic)?.reasons?.[it.cat];
    return r ? `<div class="rule-hint"><b>Regel</b><br>${esc(r)}</div>` : '';
  }
  function hurried(q, wrong) {
    const fast = performance.now() - q.t0 < 1800;
    if (wrong && fast) st.fastWrong++; else if (!wrong) st.fastWrong = 0;
    return st.fastWrong >= 2;
  }
  const calmNote = '<div class="calm-note">Lies den Satz ruhig noch einmal ganz. Du hast alle Zeit, die du brauchst.</div>';

  // Ergebnis einer Aufgabe festhalten und Folgeaufgaben planen
  function done(q, outcome, tagId) {
    record(q.it, q.type, outcome, tagId);
    st.results.push({ q, outcome, tagId });
    if (tagId && tagId !== 'tippfehler') st.sessionTags[tagId] = (st.sessionTags[tagId] || 0) + (outcome === 'error' ? 2 : 1);
    if (outcome === 'error' && st.extra < 3) {
      // gleiche Regel noch einmal, eine Stufe leichter (Auswahl), etwas später
      const sim = similarItem(q.it, stufe, st.used);
      if (sim) { st.used.add(sim.id); st.queue.splice(Math.min(st.idx + 3, st.queue.length), 0, { it: sim, type: 'choice', retry: true }); st.extra++; }
    } else if (outcome === 'mistake' && st.extra < 3 && q.type !== 'build') {
      st.queue.push({ it: q.it, type: q.type === 'choice' ? 'type' : 'choice', retry: true }); st.extra++;
    }
    if (q.type === 'choice') { st.wrongChoicesInRow = outcome === 'first' ? 0 : st.wrongChoicesInRow + 1; if (st.wrongChoicesInRow >= 2) { st.forceType = 2; st.wrongChoicesInRow = 0; } }
    if (outcome === 'first' && Math.random() < (niveau === 'leicht' ? 0.2 : 0.3) && q.type !== 'build') return askWhy(q);
    nextButton();
  }
  function nextButton() {
    actions('<button class="btn pri" id="nx">Weiter</button>');
    const b = $('#nx'); b.focus(); b.onclick = () => { st.idx++; next(); };
  }
  function askWhy(q) {
    const w = whyOptions(q.it);
    if (!w) return nextButton();
    actions('');
    $('.feedback').insertAdjacentHTML('beforeend', `<div class="why"><div class="why-q">Und warum?</div>${w.options.map((o) => `<button class="opt small" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`);
    $$('.why .opt').forEach((b) => (b.onclick = () => {
      const ok = b.dataset.o === w.right;
      recordWhy(q.it, ok);
      $$('.why .opt').forEach((x) => { x.disabled = true; if (x.dataset.o === w.right) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      $('.why').insertAdjacentHTML('beforeend', `<div class="why-r">${ok ? 'Genau.' : 'Die Antwort war richtig, der Grund ist ein anderer. Lohnt sich, das kurz anzuschauen.'}</div>`);
      nextButton();
    }));
  }

  // ---- Richtige Form auswählen ----
  function renderChoice(q) {
    const it = card(q, '');
    const opts = shuffle([{ form: it.correct, ok: true }, ...it.distractors.slice(0, 3)]);
    $('.task-kind').insertAdjacentHTML('afterend', `${gap(it)}<div class="opts">${opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o.form)}</button>`).join('')}</div>`);
    $$('.opts .opt').forEach((b) => (b.onclick = () => {
      const o = opts[+b.dataset.i];
      if (o.ok) {
        b.classList.add('right'); $$('.opts .opt').forEach((x) => (x.disabled = true));
        $('.blank').outerHTML = `<span class="blank filled">${esc(it.correct)}</span>`;
        if (q.attempt === 0) { fb(praise(), 'ok'); done(q, 'first'); } else { fb('Richtig, gut selbst verbessert.', 'ok'); done(q, 'mistake', q.firstTag); }
        return;
      }
      b.classList.add('wrong'); b.disabled = true;
      const h = hurried(q, true);
      if (q.attempt === 0) {
        q.attempt = 1; q.firstTag = o.tag;
        fb(`Schau noch einmal hin.${h ? calmNote : ''}`, 'retry');
      } else {
        $$('.opts .opt').forEach((x) => { x.disabled = true; if (opts[+x.dataset.i].ok) x.classList.add('right'); });
        fb(`Richtig wäre <b>${esc(it.correct)}</b>.${ruleHint(q.firstTag, it)}`, 'err');
        done(q, 'error', q.firstTag);
      }
    }));
  }

  // ---- Form einsetzen (tippen) ----
  function renderType(q) {
    const it = card(q, '');
    const hint = it.hint ? `<span class="base-hint">(${esc(it.hint)})</span>` : '';
    $('.task-kind').insertAdjacentHTML('afterend', gap(it, `<input class="gap-input" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Lücke">${hint}`));
    const inp = $('.gap-input');
    inp.style.width = Math.max(5, it.correct.length + 2) + 'ch';
    inp.focus();
    actions('<button class="btn pri" id="chk">Prüfen</button>');
    const check = () => {
      const v = inp.value.trim();
      if (!v) return inp.focus();
      const c = classifyAnswer(it, v);
      if (c.kind === 'correct') {
        inp.classList.add('right'); inp.disabled = true;
        if (q.attempt === 0) { fb(praise(), 'ok'); done(q, 'first'); }
        else { fb(q.firstKind === 'typo' ? 'Richtig – war nur ein Tippfehler.' : 'Richtig, gut selbst verbessert.', 'ok'); done(q, 'mistake', q.firstKind === 'typo' ? 'tippfehler' : q.firstTag); }
        return;
      }
      const h = hurried(q, true);
      if (q.attempt === 0) {
        q.attempt = 1; q.firstKind = c.kind; q.firstTag = c.tag || null;
        inp.classList.add('wrong');
        fb(c.kind === 'typo' ? 'Fast. Schau noch einmal auf die Schreibweise.' : `Schau noch einmal hin.${h ? calmNote : ''}`, 'retry');
        inp.select();
        return;
      }
      inp.disabled = true;
      const tagId = c.tag || q.firstTag || (q.firstKind === 'typo' && c.kind === 'typo' ? 'tippfehler' : null);
      fb(`Richtig wäre <b>${esc(it.correct)}</b>.${tagId !== 'tippfehler' ? ruleHint(tagId, it) : ''}`, 'err');
      done(q, tagId === 'tippfehler' ? 'mistake' : 'error', tagId);
    };
    $('#chk').onclick = check;
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if ($('#chk')) check(); else $('#nx')?.click(); } inp.classList.remove('wrong'); };
  }

  // ---- Fehlerjagd: falsches Wort antippen, dann verbessern ----
  function renderHunt(q) {
    const it = card(q, '');
    const { tokens, planted } = huntTokens(it);
    q.firstTag = planted.tag;
    $('.task-kind').insertAdjacentHTML('afterend', `<p class="hunt-q">Ein Wort ist falsch. Tippe darauf.</p>
      <p class="sentence hunt">${tokens.map((t, i) => `<button class="tok" data-i="${i}">${esc(t.w)}</button>`).join(' ')}</p>`);
    let missed = 0;
    $$('.tok').forEach((b) => (b.onclick = () => {
      const t = tokens[+b.dataset.i];
      if (!t.bad) { missed++; b.classList.add('nope'); b.disabled = true; fb(missed > 1 ? 'Das stimmt auch. Achte auf die Verbform bzw. das markierte Grammatikthema.' : 'Das Wort stimmt. Such weiter.', 'retry'); return; }
      $$('.tok').forEach((x) => (x.disabled = true));
      b.classList.add('found');
      fb('');
      const punct = (t.w.match(/[.,!?]$/) || [''])[0];
      $('.hunt-q').textContent = 'Gefunden. Wie heißt es richtig?';
      $('.hunt').insertAdjacentHTML('afterend', `<p class="fix-line">${esc(t.w.replace(/[.,!?]$/, ''))} → <input class="gap-input" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(punct)}</p>`);
      const inp = $('.fix-line input'); inp.style.width = Math.max(6, it.correct.length + 2) + 'ch'; inp.focus();
      actions('<button class="btn pri" id="chk">Prüfen</button>');
      let tries = 0;
      const check = () => {
        const v = inp.value.trim(); if (!v) return;
        const c = classifyAnswer(it, v);
        if (c.kind === 'correct') {
          inp.classList.add('right'); inp.disabled = true;
          const clean = missed === 0 && tries === 0;
          fb(clean ? praise() : 'Richtig verbessert.', 'ok');
          return done(q, clean ? 'first' : 'mistake', clean ? null : (tries && q.lastKind === 'typo' ? 'tippfehler' : planted.tag));
        }
        if (tries === 0) { tries = 1; q.lastKind = c.kind; inp.classList.add('wrong'); fb(c.kind === 'typo' ? 'Fast. Schau auf die Schreibweise.' : 'Noch nicht. Schau noch einmal hin.', 'retry'); inp.select(); return; }
        inp.disabled = true;
        fb(`Richtig wäre <b>${esc(it.correct)}</b>.${ruleHint(planted.tag)}`, 'err');
        done(q, c.kind === 'typo' ? 'mistake' : 'error', c.kind === 'typo' ? 'tippfehler' : planted.tag);
      };
      $('#chk').onclick = check;
      inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if ($('#chk')) check(); else $('#nx')?.click(); } };
    }));
  }

  // ---- Satzbaustelle ----
  function renderBuild(q) {
    const it = card(q, '');
    const { solution, chunks } = buildChunks(it);
    const hint = it.hint ? ` Gesucht ist eine Form von <b>${esc(it.hint)}</b>.` : '';
    $('.task-kind').insertAdjacentHTML('afterend', `<p class="hunt-q">Bau den Satz. Ein Baustein ist eine Falle.${hint}</p>
      <div class="slots"></div><div class="pool">${chunks.map((c, i) => `<button class="chunk" data-i="${i}">${esc(c.w)}</button>`).join('')}</div>`);
    const placed = [];
    const draw = () => {
      $('.slots').innerHTML = placed.map((i, n) => `<button class="chunk in" data-n="${n}">${esc(chunks[i].w)}</button>`).join('') || '<span class="slots-empty">Tippe die Bausteine in der richtigen Reihenfolge an.</span>';
      $$('.pool .chunk').forEach((b) => (b.style.visibility = placed.includes(+b.dataset.i) ? 'hidden' : 'visible'));
      $$('.slots .chunk').forEach((b) => (b.onclick = () => { placed.splice(+b.dataset.n, 1); draw(); }));
      $('#chk') && ($('#chk').disabled = placed.length !== solution.length);
    };
    $$('.pool .chunk').forEach((b) => (b.onclick = () => { if (!placed.includes(+b.dataset.i)) { placed.push(+b.dataset.i); draw(); } }));
    actions('<button class="btn pri" id="chk" disabled>Prüfen</button>');
    draw();
    $('#chk').onclick = () => {
      const answer = placed.map((i) => chunks[i].w);
      const usedTrap = placed.some((i) => chunks[i].k === 'trap');
      const ok = answer.length === solution.length && answer.every((w, i) => norm(w) === norm(solution[i]));
      if (ok) {
        $$('.chunk').forEach((x) => (x.disabled = true)); $('.slots').classList.add('right');
        fb(q.attempt === 0 ? praise() : 'Richtig, gut selbst verbessert.', 'ok');
        return done(q, q.attempt === 0 ? 'first' : 'mistake', q.firstTag);
      }
      const tagId = usedTrap ? chunks.find((c) => c.k === 'trap').tag : 'wortstellung';
      if (q.attempt === 0) {
        q.attempt = 1; q.firstTag = tagId;
        fb(usedTrap ? 'Da ist die Falle drin. Schau noch einmal hin.' : 'Die Reihenfolge stimmt noch nicht ganz.', 'retry');
        return;
      }
      $$('.chunk').forEach((x) => (x.disabled = true));
      fb(`Richtig wäre: <b>${esc(fullSentence(it))}</b>${ruleHint(tagId)}`, 'err');
      done(q, 'error', tagId);
    };
  }

  // ---- Abschluss: keine Punkte, sondern was gut lief und was sich lohnt ----
  function finish() {
    $('.p-bar i').style.width = '100%';
    const total = st.results.length;
    const first = st.results.filter((r) => r.outcome === 'first').length;
    const slips = st.results.filter((r) => r.outcome === 'mistake').length;
    const probs = Object.entries(st.sessionTags).filter(([, n]) => n >= 2).map(([t]) => t);
    const typos = st.results.filter((r) => r.tagId === 'tippfehler').length;
    $('.p-count').textContent = '';
    $('.p-card').innerHTML = `
      <div class="finish">
        <h2>Fertig.</h2>
        <p class="big-line">${first} von ${total} Aufgaben auf Anhieb richtig${slips ? `, ${slips} selbst verbessert` : ''}.</p>
        ${probs.length ? `<h3>Das lohnt sich anzuschauen</h3>${probs.map((t) => `<div class="rule-hint"><b>${esc(TAGS[t]?.label || t)}</b><br>${esc(TAGS[t]?.hint || '')}</div>`).join('')}`
          : '<p class="calm">Keine Regel hat dir Probleme gemacht.</p>'}
        ${typos ? `<p class="calm">${typos}× vertippt – das zählt nicht als Fehler, aber genaues Lesen lohnt sich.</p>` : ''}
        <div class="row gap">
          <button class="btn pri" id="again">Noch eine Runde</button>
          <a class="btn sec" href="#/thema/${topic}">Stufe oder Niveau ändern</a>
          <a class="btn sec" href="#/stand">Mein Stand</a>
        </div>
      </div>`;
    $('#again').onclick = () => renderPractice({ topic, stufe, niveau });
  }
  next();
}
