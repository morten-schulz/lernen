// Lernstand – anonym im Browser gespeichert. Unterscheidet error (nicht verstanden) und mistake (Flüchtigkeit).
const KEY = 'lernen.stats.v1';
const today = () => new Date().toISOString().slice(0, 10);

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
let S = load();
S.topics ||= {}; S.tags ||= {}; S.items ||= {}; S.typos ||= 0;
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

const topic = (id) => (S.topics[id] ||= { seen: 0, firstOk: 0, days: {}, types: {}, whyWrong: 0, whyOk: 0 });
const tag = (id) => (S.tags[id] ||= { errors: 0, mistakes: 0, errorDays: [], mistakeDays: [] });
const item = (id) => (S.items[id] ||= { ok: 0, wrong: 0, last: '' });

// outcome: 'first' (auf Anhieb richtig) | 'mistake' (selbst korrigiert) | 'error' (auch im 2. Versuch falsch)
export function record(it, type, outcome, tagId) {
  const t = topic(it.topic);
  t.seen++;
  const i = item(it.id);
  i.last = today();
  if (outcome === 'first') {
    t.firstOk++; i.ok++;
    t.days[today()] = (t.days[today()] || 0) + 1;
    t.types[type] = (t.types[type] || 0) + 1;
  } else {
    i.wrong++;
    if (tagId === 'tippfehler') S.typos++;
    else if (tagId) {
      const g = tag(tagId);
      if (outcome === 'error') { g.errors++; g.errorDays = [...new Set([...g.errorDays, today()])].slice(-20); }
      else { g.mistakes++; g.mistakeDays = [...new Set([...g.mistakeDays, today()])].slice(-20); }
    }
  }
  save();
}
export function recordWhy(it, ok) {
  const t = topic(it.topic);
  if (ok) t.whyOk++; else t.whyWrong++;
  save();
}

// Einschätzung eines Fehlertyps
export function tagVerdict(id) {
  const g = S.tags[id];
  if (!g) return null;
  if (g.errors >= 2 || (g.errors >= 1 && g.mistakes >= 2) || (g.mistakes >= 4 && g.mistakeDays.length >= 2)) return 'problem';
  if (g.errors === 1) return 'watch';
  if (g.mistakes) return 'slip';
  return null;
}
export const allTags = () => S.tags;
export const typoCount = () => S.typos;

export function topicProgress(id) {
  const t = S.topics[id];
  if (!t || !t.seen) return { pct: 0, label: 'neu' };
  const goodDays = Object.values(t.days).filter((n) => n >= 3).length;
  const types = Object.keys(t.types).length;
  if (t.firstOk >= 15 && goodDays >= 2 && types >= 2) return { pct: 100, label: 'sicher' };
  return { pct: Math.min(90, Math.round(t.firstOk * 5)), label: 'im Aufbau' };
}
export const itemWeight = (id) => {
  const i = S.items[id];
  if (!i) return 2;
  return 1 + i.wrong * 2 - Math.min(i.ok, 3) * 0.3;
};
export function reset() { S = { topics: {}, tags: {}, items: {}, typos: 0 }; save(); }
export const raw = () => S;
