// Vokabeln: Liste einfügen (eine Zeile pro Vokabel), daraus Karteikarten, Zuordnen, Tippen und Formen-Training.
import { $, $$, esc, app, api, praise, pref, toast } from './ui.js';
import { IRREGULAR_VERBS, IRREGULAR_PLURALS, IRREGULAR_ADJ, editDistance, norm, pastForms, plural, comparative } from './morph.js';
import { topicById, TAGS } from './grammar.js';
import { shuffle } from './tasks.js';

// ---------- Einfügen & erkennen ----------
export function parseList(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.split(/\s*(?:\t| - | – | — |=|;|:|\|)\s*/);
    let parts = m;
    if (parts.length < 2) parts = (l.match(/-/g) || []).length === 1 ? l.split('-') : l.split(/\s*,\s*/);
    let [en, ...rest] = parts;
    const de = rest.join(', ').trim();
    en = (en || '').trim();
    return { en, de, type: guessType(en) };
  }).filter((i) => i.en && i.de);
}
const COMMON_ADJ = new Set(['big', 'small', 'old', 'young', 'new', 'nice', 'happy', 'sad', 'hot', 'cold', 'fast', 'slow', 'easy', 'difficult', 'expensive', 'cheap', 'beautiful', 'interesting', 'boring', 'tall', 'short', 'long', 'heavy', 'light', 'funny', 'dangerous', 'important', 'famous', 'strong', 'weak', 'loud', 'quiet', 'dark', 'clean', 'dirty', 'friendly', 'angry', 'tired', 'busy', 'lazy', 'rich', 'poor', 'high', 'low', 'deep', 'large', 'great', 'safe', 'warm', 'wet', 'dry', 'thin', 'fat', 'clever', 'popular', 'modern', 'healthy', 'hungry', 'early', 'late']);
export function guessType(en) {
  const w = norm(en);
  if (w.startsWith('to ')) return 'verb';
  if (IRREGULAR_VERBS[w]) return 'verb';
  if (IRREGULAR_PLURALS[w]) return 'noun';
  if (IRREGULAR_ADJ[w] || COMMON_ADJ.has(w)) return 'adj';
  if (w.startsWith('a ') || w.startsWith('an ') || w.startsWith('the ')) return 'noun';
  return 'other';
}
const bare = (en) => norm(en).replace(/^(to|a|an|the) /, '');
const TYPE_NAMES = { verb: 'Verb', noun: 'Nomen', adj: 'Adjektiv', other: 'anderes' };

// ---------- Übersicht ----------
export async function renderVocabIndex(me) {
  const lists = await api.get('/api/lists').catch(() => []);
  app().innerHTML = `
    <div class="page">
      <a href="#/" class="back">← Start</a>
      <div class="row between"><h1>Vokabeln</h1>${me.auth ? '<a class="btn pri" href="#/vokabeln/neu">+ Neue Liste</a>' : ''}</div>
      <p class="lead">Eine Liste eintragen, daraus entstehen Karteikarten, Zuordnen, Tippen und Formen-Training. Verben, Nomen und Adjektive fließen auch in die Grammatik ein.</p>
      <div class="grid3">${lists.length ? lists.map((l) => `
        <a class="tile" href="#/vokabeln/${l.id}"><div class="k" style="color:var(--acc)">Vokabeln · ${l.count} Wörter</div><b>${esc(l.title)}</b><small>${esc(l.note || '')}</small></a>`).join('')
        : `<div class="tile dashed"><b>Noch keine Listen.</b><small>${me.auth ? 'Leg oben rechts die erste an.' : 'Zum Eintragen bitte anmelden.'}</small></div>`}
      </div>
    </div>`;
}

// ---------- Eintragen ----------
export async function renderVocabEdit(id) {
  let list = { title: '', note: '', items: [] };
  if (id) list = await api.get('/api/lists/' + id);
  app().innerHTML = `
    <div class="page">
      <a href="#/vokabeln${id ? '/' + id : ''}" class="back">← zurück</a>
      <h1>${id ? 'Liste bearbeiten' : 'Neue Vokabelliste'}</h1>
      <div class="edit-grid">
        <div class="card">
          <label>Titel</label><input id="title" value="${esc(list.title)}" placeholder="z. B. Unit 3 · At the zoo">
          <label>Notiz <span class="muted">(optional, z. B. Buch und Seite)</span></label><input id="note" value="${esc(list.note)}">
          <label>Vokabeln einfügen <span class="muted">– eine pro Zeile, Trennzeichen egal (- = ; Tab)</span></label>
          <textarea id="paste" rows="12" placeholder="go - gehen&#10;child = Kind&#10;happy ; glücklich">${esc(list.items.map((i) => `${i.en} - ${i.de}`).join('\n'))}</textarea>
        </div>
        <div class="card">
          <div class="row between"><label>Erkannt</label><span class="ok-note" id="count"></span></div>
          <div id="preview"></div>
        </div>
      </div>
      <div class="row end gap">${id ? '<button class="btn sec" id="del">Liste löschen</button>' : ''}<button class="btn pri" id="save">Speichern</button></div>
    </div>`;
  let items = list.items.map((i) => ({ ...i }));
  const types = new Map(items.map((i) => [norm(i.en), i.type]));
  const refresh = () => {
    items = parseList($('#paste').value).map((i) => ({ ...i, type: types.get(norm(i.en)) || i.type }));
    $('#count').textContent = items.length ? `✓ ${items.length} erkannt` : '';
    $('#preview').innerHTML = items.length ? `<table class="vt">${items.map((i, n) => `<tr><td><b>${esc(i.en)}</b></td><td>${esc(i.de)}</td>
      <td><select data-n="${n}">${Object.entries(TYPE_NAMES).map(([k, v]) => `<option value="${k}" ${i.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
      <td class="muted">${esc(formsPreview(i))}</td></tr>`).join('')}</table>` : '<p class="muted">Links einfügen, hier erscheint die Vorschau.</p>';
    $$('#preview select').forEach((s) => (s.onchange = () => { const it = items[+s.dataset.n]; it.type = s.value; types.set(norm(it.en), s.value); refresh(); }));
  };
  $('#paste').oninput = refresh; refresh();
  $('#save').onclick = async () => {
    if (!items.length) return toast('Noch keine Vokabeln erkannt.');
    const body = { title: $('#title').value.trim() || 'Vokabeln', note: $('#note').value.trim(), items };
    try {
      if (id) await api.put('/api/lists/' + id, body); else id = (await api.post('/api/lists', body)).id;
      location.hash = '#/vokabeln/' + id;
    } catch (e) { toast(e.status === 401 ? 'Bitte erst anmelden.' : e.message); }
  };
  $('#del') && ($('#del').onclick = async () => { if (confirm('Liste wirklich löschen?')) { await api.del('/api/lists/' + id); location.hash = '#/vokabeln'; } });
}
function formsPreview(i) {
  const w = bare(i.en);
  if (w.includes(' ')) return '';
  if (i.type === 'verb') return `${pastForms(w)[0]} · ${(IRREGULAR_VERBS[w] || [])[1] || pastForms(w)[0]}`;
  if (i.type === 'noun') return `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w} · ${plural(w)}`;
  if (i.type === 'adj') return comparative(w);
  return '';
}

// ---------- Liste ansehen & spielen ----------
export async function renderVocabList(id, me, mode) {
  const list = await api.get('/api/lists/' + id).catch(() => null);
  if (!list) { app().innerHTML = '<div class="page"><p>Liste nicht gefunden.</p><a href="#/vokabeln">Zurück</a></div>'; return; }
  if (mode) return play(list, mode);
  const formable = list.items.filter((i) => ['verb', 'noun', 'adj'].includes(i.type) && !bare(i.en).includes(' ')).length;
  app().innerHTML = `
    <div class="page">
      <a href="#/vokabeln" class="back">← Vokabeln</a>
      <div class="row between"><h1>${esc(list.title)}</h1>${me.auth ? `<a class="btn sec" href="#/vokabeln/${id}/bearbeiten">Bearbeiten</a>` : ''}</div>
      ${list.note ? `<p class="lead">${esc(list.note)}</p>` : ''}
      <div class="grid4">
        <a class="mode-tile" href="#/vokabeln/${id}/karten"><b>Karteikarten</b><small>umdrehen, „gewusst“ oder „nochmal“</small></a>
        <a class="mode-tile" href="#/vokabeln/${id}/zuordnen"><b>Zuordnen</b><small>Paare finden, in Ruhe</small></a>
        <a class="mode-tile" href="#/vokabeln/${id}/tippen"><b>Tippen</b><small>Deutsch → Englisch</small></a>
        <a class="mode-tile ${formable ? '' : 'off'}" href="${formable ? `#/vokabeln/${id}/formen` : 'javascript:void 0'}"><b>Formen</b><small>${formable ? `${formable} Wörter: Vergangenheit, Plural, Steigerung` : 'Wortarten in der Liste festlegen'}</small></a>
      </div>
      <table class="vt list">${list.items.map((i) => `<tr><td><b>${esc(i.en)}</b></td><td>${esc(i.de)}</td><td class="muted">${TYPE_NAMES[i.type]}</td></tr>`).join('')}</table>
    </div>`;
}

function shell(list, title, body) {
  app().innerHTML = `<div class="practice"><div class="p-head"><a href="#/vokabeln/${list.id}" class="icon-btn">✕</a><div class="p-title"><b>${esc(title)}</b><span>${esc(list.title)}</span></div><div class="p-count"></div></div><div class="p-bar"><i></i></div><div class="p-card">${body}</div></div>`;
}
const setProgress = (n, total) => { $('.p-count').textContent = total ? `${Math.min(n + 1, total)} / ${total}` : ''; $('.p-bar i').style.width = `${(n / total) * 100}%`; };

function play(list, mode) {
  if (mode === 'karten') return cards(list);
  if (mode === 'zuordnen') return match(list);
  if (mode === 'tippen') return typing(list);
  if (mode === 'formen') return forms(list);
}

// Karteikarten mit Lernkästchen (Leitner): was man nicht wusste, kommt öfter
function cards(list) {
  const key = 'box.' + list.id;
  const boxes = pref.get(key, {});
  const order = shuffle(list.items).sort((a, b) => (boxes[a.en] || 1) - (boxes[b.en] || 1)).slice(0, 20);
  let i = 0;
  shell(list, 'Karteikarten', '');
  const show = () => {
    if (i >= order.length) {
      const known = order.filter((w) => (boxes[w.en] || 1) >= 3).length;
      $('.p-card').innerHTML = `<div class="finish"><h2>Stapel durch.</h2><p class="big-line">${known} von ${order.length} sitzen schon gut.</p><div class="row gap"><button class="btn pri" id="again">Noch einmal</button><a class="btn sec" href="#/vokabeln/${list.id}">Zur Liste</a></div></div>`;
      $('#again').onclick = () => cards(list); setProgress(order.length, order.length); return;
    }
    setProgress(i, order.length);
    const w = order[i]; const box = boxes[w.en] || 1;
    $('.p-card').innerHTML = `<div class="flash" tabindex="0"><span class="corner">${box >= 3 ? `schon ${box - 1}× gewusst` : ''}</span><div class="w1">${esc(w.en)}</div><div class="back-side"><div class="w2">${esc(w.de)}</div></div><small class="tap">Antippen zum Umdrehen</small></div>
      <div class="row two"><button class="btn sec" id="no" disabled>Nochmal</button><button class="btn pri" id="yes" disabled>Gewusst</button></div>`;
    const flip = () => { $('.flash').classList.add('turned'); $('#no').disabled = false; $('#yes').disabled = false; };
    $('.flash').onclick = flip; $('.flash').onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
    $('#no').onclick = () => { boxes[w.en] = 1; pref.set(key, boxes); order.push(w); i++; show(); };
    $('#yes').onclick = () => { boxes[w.en] = Math.min(5, box + 1); pref.set(key, boxes); i++; show(); };
  };
  show();
}

// Zuordnen: falsches Paar → kurz gesperrt, kein Durchklicken
function match(list) {
  const all = shuffle(list.items);
  let round = 0; const rounds = Math.ceil(Math.min(all.length, 20) / 5);
  shell(list, 'Zuordnen', '');
  const next = () => {
    if (round >= rounds) {
      $('.p-card').innerHTML = `<div class="finish"><h2>Alle Paare gefunden.</h2><div class="row gap"><button class="btn pri" id="again">Noch einmal</button><a class="btn sec" href="#/vokabeln/${list.id}">Zur Liste</a></div></div>`;
      $('#again').onclick = () => match(list); setProgress(rounds, rounds); return;
    }
    setProgress(round, rounds);
    const set = all.slice(round * 5, round * 5 + 5);
    const left = shuffle(set), right = shuffle(set);
    $('.p-card').innerHTML = `<div class="task-kind">Paare finden</div><div class="match"><div>${left.map((w) => `<button class="mt" data-s="en" data-w="${esc(w.en)}">${esc(w.en)}</button>`).join('')}</div><div>${right.map((w) => `<button class="mt" data-s="de" data-w="${esc(w.en)}">${esc(w.de)}</button>`).join('')}</div></div><div class="feedback"></div>`;
    let sel = null; let found = 0;
    $$('.mt').forEach((b) => (b.onclick = () => {
      if (b.classList.contains('done')) return;
      if (!sel || sel.dataset.s === b.dataset.s) { $$('.mt.sel').forEach((x) => x.classList.remove('sel')); sel = b; b.classList.add('sel'); return; }
      if (sel.dataset.w === b.dataset.w) {
        sel.classList.remove('sel'); sel.classList.add('done'); b.classList.add('done'); sel = null; found++;
        if (found === set.length) { round++; setTimeout(next, 600); }
      } else {
        const a = sel; sel = null;
        a.classList.add('wrong'); b.classList.add('wrong');
        $$('.mt').forEach((x) => (x.disabled = true));
        $('.feedback').textContent = 'Passt nicht. Lies beide noch einmal.';
        setTimeout(() => { $$('.mt').forEach((x) => { x.disabled = false; x.classList.remove('wrong', 'sel'); }); $('.feedback').textContent = ''; }, 1400);
      }
    }));
  };
  next();
}

// Tippen: Tippfehler werden erkannt und nicht als Fehler gezählt
function typing(list) {
  const order = shuffle(list.items).slice(0, 15);
  let i = 0, first = 0, typos = 0;
  shell(list, 'Tippen', '');
  const show = () => {
    if (i >= order.length) {
      $('.p-card').innerHTML = `<div class="finish"><h2>Fertig.</h2><p class="big-line">${first} von ${order.length} auf Anhieb.</p>${typos ? `<p class="calm">${typos}× nur vertippt.</p>` : ''}<div class="row gap"><button class="btn pri" id="again">Noch eine Runde</button><a class="btn sec" href="#/vokabeln/${list.id}">Zur Liste</a></div></div>`;
      $('#again').onclick = () => typing(list); setProgress(order.length, order.length); return;
    }
    setProgress(i, order.length);
    const w = order[i]; let tries = 0;
    $('.p-card').innerHTML = `<div class="task-kind">Auf Englisch?</div><p class="sentence">${esc(w.de)}</p><input class="big-input" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="feedback"></div><div class="p-actions"><button class="btn pri" id="chk">Prüfen</button></div>`;
    const inp = $('.big-input'); inp.focus();
    const goNext = () => { i++; show(); };
    const check = () => {
      if ($('#nx')) return goNext();
      const v = norm(inp.value); if (!v) return;
      const target = norm(w.en); const alt = bare(w.en);
      const ok = v === target || v === alt;
      const fb = $('.feedback');
      if (ok) { if (!tries) first++; inp.classList.add('right'); fb.className = 'feedback ok'; fb.textContent = praise(); }
      else if (!tries) { tries++; const typo = editDistance(v, alt) <= (alt.length >= 8 ? 2 : 1); fb.className = 'feedback retry'; fb.textContent = typo ? 'Fast. Schau auf die Schreibweise.' : 'Noch nicht. Noch ein Versuch.'; if (typo) w._typo = true; inp.select(); return; }
      else { fb.className = 'feedback err'; fb.innerHTML = `Richtig: <b>${esc(w.en)}</b>`; }
      if (tries && ok && w._typo) typos++;
      $('.p-actions').innerHTML = '<button class="btn pri" id="nx">Weiter</button>'; $('#nx').onclick = goNext; $('#nx').focus();
    };
    $('#chk').onclick = check;
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
  };
  show();
}

// Formen: eigene Wörter fließen in die Grammatik (Vergangenheit, Plural, Steigerung)
function forms(list) {
  const items = [];
  for (const w of shuffle(list.items)) {
    const b = bare(w.en);
    if (b.includes(' ')) continue;
    let it = null;
    if (w.type === 'verb') it = mk('past-simple', `${b} → simple past: `, pastForms(b)[0], b, 'Vergangenheit');
    if (w.type === 'noun') it = mk('nouns', `one ${b}, two `, plural(b), b, 'Mehrzahl');
    if (w.type === 'adj') it = mk('comparison', `${b} → `, comparative(b), b, 'Komparativ', ' than');
    if (it) items.push(it);
  }
  function mk(topicId, before, correct, base, label, after = '') {
    const a = topicById(topicId).analyze(correct, base);
    if (!a || !a.distractors.length) return null;
    return { topic: topicId, before, after, correct, base, label, distractors: a.distractors, cat: a.cat, id: `v|${topicId}|${base}` };
  }
  const order = items.slice(0, 12);
  let i = 0, first = 0;
  shell(list, 'Formen', '');
  const show = () => {
    if (i >= order.length) {
      $('.p-card').innerHTML = `<div class="finish"><h2>Fertig.</h2><p class="big-line">${first} von ${order.length} auf Anhieb.</p><div class="row gap"><button class="btn pri" id="again">Noch eine Runde</button><a class="btn sec" href="#/vokabeln/${list.id}">Zur Liste</a></div></div>`;
      $('#again').onclick = () => forms(list); setProgress(order.length, order.length); return;
    }
    setProgress(i, order.length);
    const it = order[i]; let tries = 0;
    const opts = shuffle([{ form: it.correct, ok: true }, ...it.distractors.slice(0, 3)]);
    $('.p-card').innerHTML = `<div class="task-kind">${esc(it.label)}</div><p class="sentence">${esc(it.before)}<span class="blank">&nbsp;</span>${esc(it.after)}</p><div class="opts">${opts.map((o, n) => `<button class="opt" data-n="${n}">${esc(o.form)}</button>`).join('')}</div><div class="feedback"></div><div class="p-actions"></div>`;
    $$('.opt').forEach((b) => (b.onclick = () => {
      const o = opts[+b.dataset.n];
      if (o.ok || tries) {
        $$('.opt').forEach((x) => { x.disabled = true; if (opts[+x.dataset.n].ok) x.classList.add('right'); });
        if (!o.ok) b.classList.add('wrong');
        if (o.ok && !tries) first++;
        $('.feedback').className = 'feedback ' + (o.ok ? 'ok' : 'err');
        $('.feedback').innerHTML = o.ok ? praise() : `Richtig: <b>${esc(it.correct)}</b><div class="rule-hint">${esc(TAGS[it.firstTag || o.tag]?.hint || '')}</div>`;
        $('.p-actions').innerHTML = '<button class="btn pri" id="nx">Weiter</button>'; $('#nx').onclick = () => { i++; show(); }; return;
      }
      tries++; it.firstTag = o.tag; b.classList.add('wrong'); b.disabled = true;
      $('.feedback').className = 'feedback retry'; $('.feedback').textContent = 'Schau noch einmal hin.';
    }));
  };
  show();
}
