// Aufgaben zusammenstellen: welche Sätze, welche Aufgabenart, je nach Stufe und Niveau.
import { TOPICS, topicById, buildItem } from './grammar.js';
import { SENTENCES } from './content/sentences.js';
import { itemWeight } from './stats.js';

export const STUFEN = { 1: '5/6', 2: '7/8', 3: '9/10' };
export const NIVEAUS = {
  leicht: { label: 'leicht', desc: 'Richtige Form auswählen, Hilfe sichtbar' },
  mittel: { label: 'mittel', desc: 'Selbst tippen, Sätze bauen' },
  schwer: { label: 'schwer', desc: 'Fehler finden und verbessern, Sätze bauen' },
};
export const TASK_NAMES = { choice: 'Richtige Form', type: 'Form einsetzen', hunt: 'Fehlerjagd', build: 'Satzbaustelle' };

let cache = null;
export function allItems() {
  if (cache) return cache;
  cache = [];
  for (const t of TOPICS) {
    for (const [st, list] of Object.entries(SENTENCES[t.id] || {})) {
      for (const s of list) { const it = buildItem(t, s, { stufe: +st }); if (it) cache.push(it); }
    }
  }
  return cache;
}
export function pool(topicIds, stufe) {
  const items = allItems().filter((i) => topicIds.includes(i.topic));
  const exact = items.filter((i) => i.stufe === stufe);
  if (exact.length >= 8) return exact;
  // zu wenige Sätze → Nachbarstufen dazunehmen
  return items.filter((i) => Math.abs(i.stufe - stufe) <= 1);
}
function weightedPick(list, n) {
  const bag = list.map((it) => ({ it, w: Math.max(0.3, itemWeight(it.id)) * (0.6 + Math.random()) }));
  bag.sort((a, b) => b.w - a.w);
  return bag.slice(0, n).map((b) => b.it);
}
const words = (s) => s.trim().split(/\s+/);
export function canBuild(it) {
  const n = words(it.before).length + words(it.after).length;
  return n <= 12 && it.distractors.length > 0;
}
export function pickType(niveau, it) {
  const r = Math.random();
  let t;
  if (niveau === 'leicht') t = 'choice';
  else if (niveau === 'mittel') t = r < 0.5 ? 'type' : r < 0.75 ? 'build' : 'choice';
  else t = r < 0.45 ? 'hunt' : r < 0.8 ? 'type' : 'build';
  if (t === 'build' && !canBuild(it)) t = niveau === 'leicht' ? 'choice' : 'type';
  // a/an tippen ist zu einfach zu raten → auswählen oder Fehlerjagd
  if (t === 'type' && (it.cat === 'a' || it.cat === 'an')) t = niveau === 'schwer' ? 'hunt' : 'choice';
  return t;
}
export function makeQueue(topicIds, stufe, niveau, n = 10) {
  const ids = niveau === 'schwer' && topicIds.length === 1 ? topicIds : topicIds;
  const picked = weightedPick(pool(ids, stufe), n);
  return picked.map((it) => ({ it, type: pickType(niveau, it) }));
}
export function similarItem(it, stufe, exclude) {
  const cands = allItems().filter((x) => x.topic === it.topic && x.cat === it.cat && x.id !== it.id && !exclude.has(x.id));
  const near = cands.filter((x) => x.stufe <= stufe);
  const list = near.length ? near : cands;
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

// Satzbaustelle: Bausteine = Wörter, die Zielform bleibt ein Baustein; dazu eine typische Fehlform als Falle
export function buildChunks(it) {
  const pre = words(it.before).filter(Boolean);
  const post = it.after.trim() ? it.after.trim().split(/\s+/) : [];
  let target = it.correct;
  // Satzzeichen direkt nach der Zielform am Baustein lassen
  if (post.length && /^[.,!?]$/.test(post[0])) target += post.shift();
  else if (it.after.match(/^[.,!?]/)) { target += it.after[0]; post[0] = post[0].slice(1); if (!post[0]) post.shift(); }
  const solution = [...pre, target, ...post];
  const trapForm = it.distractors[0].form + target.slice(it.correct.length);
  const chunks = [...solution.map((w, i) => ({ w, k: 's' + i })), { w: trapForm, k: 'trap', tag: it.distractors[0].tag }];
  for (let i = chunks.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [chunks[i], chunks[j]] = [chunks[j], chunks[i]]; }
  return { solution, chunks };
}
// Fehlerjagd: eine typische Fehlform wird eingebaut; Wörter einzeln antippbar
export function huntTokens(it) {
  const d = it.distractors[Math.floor(Math.random() * Math.min(2, it.distractors.length))];
  const pre = words(it.before).filter(Boolean).map((w) => ({ w, bad: false }));
  const m = it.after.match(/^([.,!?]?)(.*)$/);
  const post = m[2].trim() ? m[2].trim().split(/\s+/).map((w) => ({ w, bad: false })) : [];
  return { tokens: [...pre, { w: d.form + m[1], bad: true }, ...post], planted: d };
}
export function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function whyOptions(it) {
  const t = topicById(it.topic);
  const right = t.reasons[it.cat];
  if (!right) return null;
  const others = shuffle(Object.entries(t.reasons).filter(([k, v]) => k !== it.cat && v !== right).map(([, v]) => v)).slice(0, 2);
  return { right, options: shuffle([right, ...others]) };
}
export const sentenceOfDay = () => {
  const list = allItems().filter((i) => i.stufe <= 2);
  const d = Math.floor(Date.now() / 86400000);
  return list[d % list.length];
};
