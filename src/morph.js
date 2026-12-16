// Englische Wortformen: Regeln + Ausnahmelisten. Läuft komplett im Browser, ohne KI.

export const IRREGULAR_VERBS = {
  be: ['was/were', 'been'], become: ['became', 'become'], begin: ['began', 'begun'], bite: ['bit', 'bitten'],
  blow: ['blew', 'blown'], break: ['broke', 'broken'], bring: ['brought', 'brought'], build: ['built', 'built'],
  buy: ['bought', 'bought'], catch: ['caught', 'caught'], choose: ['chose', 'chosen'], come: ['came', 'come'],
  cost: ['cost', 'cost'], cut: ['cut', 'cut'], do: ['did', 'done'], draw: ['drew', 'drawn'], dream: ['dreamt', 'dreamt'],
  drink: ['drank', 'drunk'], drive: ['drove', 'driven'], eat: ['ate', 'eaten'], fall: ['fell', 'fallen'],
  feed: ['fed', 'fed'], feel: ['felt', 'felt'], fight: ['fought', 'fought'], find: ['found', 'found'], fly: ['flew', 'flown'],
  forget: ['forgot', 'forgotten'], forgive: ['forgave', 'forgiven'], freeze: ['froze', 'frozen'], get: ['got', 'got'],
  give: ['gave', 'given'], go: ['went', 'gone'], grow: ['grew', 'grown'], hang: ['hung', 'hung'], have: ['had', 'had'],
  hear: ['heard', 'heard'], hide: ['hid', 'hidden'], hit: ['hit', 'hit'], hold: ['held', 'held'], hurt: ['hurt', 'hurt'],
  keep: ['kept', 'kept'], know: ['knew', 'known'], lay: ['laid', 'laid'], lead: ['led', 'led'], learn: ['learnt', 'learnt'],
  leave: ['left', 'left'], lend: ['lent', 'lent'], let: ['let', 'let'], lie: ['lay', 'lain'], lose: ['lost', 'lost'],
  make: ['made', 'made'], mean: ['meant', 'meant'], meet: ['met', 'met'], pay: ['paid', 'paid'], put: ['put', 'put'],
  read: ['read', 'read'], ride: ['rode', 'ridden'], ring: ['rang', 'rung'], rise: ['rose', 'risen'], run: ['ran', 'run'],
  say: ['said', 'said'], see: ['saw', 'seen'], sell: ['sold', 'sold'], send: ['sent', 'sent'], set: ['set', 'set'],
  shake: ['shook', 'shaken'], shine: ['shone', 'shone'], shoot: ['shot', 'shot'], show: ['showed', 'shown'],
  shut: ['shut', 'shut'], sing: ['sang', 'sung'], sink: ['sank', 'sunk'], sit: ['sat', 'sat'], sleep: ['slept', 'slept'],
  speak: ['spoke', 'spoken'], spend: ['spent', 'spent'], stand: ['stood', 'stood'], steal: ['stole', 'stolen'],
  stick: ['stuck', 'stuck'], swim: ['swam', 'swum'], take: ['took', 'taken'], teach: ['taught', 'taught'],
  tear: ['tore', 'torn'], tell: ['told', 'told'], think: ['thought', 'thought'], throw: ['threw', 'thrown'],
  understand: ['understood', 'understood'], wake: ['woke', 'woken'], wear: ['wore', 'worn'], win: ['won', 'won'],
  write: ['wrote', 'written'],
};
// Verben, deren 2./3. Form regelmäßig UND unregelmäßig vorkommt (learned/learnt): beide gelten als richtig
export const ALSO_REGULAR = new Set(['dream', 'learn', 'burn', 'spell', 'smell']);
// Mehrsilbige Verben mit Verdopplung (betonte letzte Silbe; britisch auch travel)
const DOUBLE_MULTI = new Set(['admit', 'begin', 'prefer', 'refer', 'regret', 'occur', 'permit', 'control', 'travel', 'cancel', 'forget', 'upset', 'commit']);
const NO_DOUBLE_ENDINGS = /[wxy]$/;

const isVowel = (c) => 'aeiou'.includes(c);
export function syllables(w) {
  const m = w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g);
  return Math.max(1, m ? m.length : 1);
}
export function doublesFinal(base) {
  const w = base.toLowerCase();
  if (w.length < 3 || NO_DOUBLE_ENDINGS.test(w)) return false;
  const [a, b, c] = w.slice(-3);
  const cvc = !isVowel(a) && isVowel(b) && !isVowel(c) && !(a === 'q' && b === 'u');
  if (!cvc) return false;
  if (w.length >= 4 && isVowel(w[w.length - 4]) && w[w.length - 4] !== 'q') {
    // zwei Vokale vor dem Endkonsonanten (rain, cook) → nicht verdoppeln
    if (isVowel(w[w.length - 4])) return false;
  }
  return syllables(w) === 1 || DOUBLE_MULTI.has(w);
}
export function thirdPerson(base) {
  const w = base.toLowerCase();
  if (w === 'be') return 'is';
  if (w === 'have') return 'has';
  if (/(s|x|z|ch|sh|o)$/.test(w)) return base + 'es';
  if (/[^aeiou]y$/.test(w)) return base.slice(0, -1) + 'ies';
  return base + 's';
}
export function ingForm(base) {
  const w = base.toLowerCase();
  if (w === 'be') return 'being';
  if (/ie$/.test(w)) return base.slice(0, -2) + 'ying';
  if (/[^e]e$/.test(w) && w !== 'see') return base.slice(0, -1) + 'ing';
  if (doublesFinal(w)) return base + base.slice(-1) + 'ing';
  return base + 'ing';
}
export function pastRegular(base) {
  const w = base.toLowerCase();
  if (/e$/.test(w)) return base + 'd';
  if (/[^aeiou]y$/.test(w)) return base.slice(0, -1) + 'ied';
  if (doublesFinal(w)) return base + base.slice(-1) + 'ed';
  return base + 'ed';
}
export function pastForms(base) {
  const irr = IRREGULAR_VERBS[base.toLowerCase()];
  if (!irr) return [pastRegular(base)];
  const forms = irr[0].split('/');
  if (ALSO_REGULAR.has(base.toLowerCase())) forms.push(pastRegular(base));
  return forms;
}
export function participle(base) {
  const irr = IRREGULAR_VERBS[base.toLowerCase()];
  return irr ? irr[1] : pastRegular(base);
}
export const isIrregularVerb = (base) => !!IRREGULAR_VERBS[base.toLowerCase()];

export const IRREGULAR_PLURALS = {
  child: 'children', man: 'men', woman: 'women', person: 'people', foot: 'feet', tooth: 'teeth', mouse: 'mice',
  goose: 'geese', ox: 'oxen', sheep: 'sheep', fish: 'fish', deer: 'deer', policeman: 'policemen',
  policewoman: 'policewomen', fireman: 'firemen', businessman: 'businessmen',
};
const F_TO_VES = new Set(['knife', 'wife', 'life', 'leaf', 'half', 'wolf', 'shelf', 'thief', 'loaf', 'calf', 'scarf', 'self']);
const O_ES = new Set(['potato', 'tomato', 'hero', 'echo', 'volcano', 'mosquito']);
export function plural(base) {
  const w = base.toLowerCase();
  if (IRREGULAR_PLURALS[w]) return IRREGULAR_PLURALS[w];
  if (F_TO_VES.has(w)) return base.replace(/fe?$/, 'ves');
  if (O_ES.has(w)) return base + 'es';
  if (/(s|x|z|ch|sh)$/.test(w)) return base + 'es';
  if (/[^aeiou]y$/.test(w)) return base.slice(0, -1) + 'ies';
  return base + 's';
}
export function pluralCategory(base) {
  const w = base.toLowerCase();
  if (IRREGULAR_PLURALS[w]) return IRREGULAR_PLURALS[w] === w ? 'pl-same' : 'pl-irr';
  if (F_TO_VES.has(w)) return 'pl-ves';
  if (O_ES.has(w) || /(s|x|z|ch|sh)$/.test(w)) return 'pl-es';
  if (/[^aeiou]y$/.test(w)) return 'pl-ies';
  return 'pl-s';
}

export const IRREGULAR_ADJ = {
  good: ['better', 'best'], well: ['better', 'best'], bad: ['worse', 'worst'], far: ['further', 'furthest'],
  many: ['more', 'most'], much: ['more', 'most'], little: ['less', 'least'],
};
// zweisilbige Adjektive, die -er/-est nehmen (neben denen auf -y)
const TWO_SYLL_ER = new Set(['clever', 'quiet', 'narrow', 'simple', 'gentle', 'shallow']);
export function adjType(base) {
  const w = base.toLowerCase();
  if (IRREGULAR_ADJ[w]) return 'irr';
  const s = syllables(w);
  if (s === 1) {
    if (/[^aeiou]y$/.test(w)) return 'er-y';
    if (doublesFinal(w)) return 'er-double';
    return 'er';
  }
  if (s === 2 && /[^aeiou]y$/.test(w)) return 'er-y';
  if (TWO_SYLL_ER.has(w)) return 'er';
  return 'more';
}
export function comparative(base) {
  const w = base.toLowerCase();
  const t = adjType(w);
  if (t === 'irr') return IRREGULAR_ADJ[w][0];
  if (t === 'more') return 'more ' + base;
  if (t === 'er-y') return base.slice(0, -1) + 'ier';
  if (t === 'er-double') return base + base.slice(-1) + 'er';
  return /e$/.test(w) ? base + 'r' : base + 'er';
}
export function superlative(base) {
  const w = base.toLowerCase();
  const t = adjType(w);
  if (t === 'irr') return IRREGULAR_ADJ[w][1];
  if (t === 'more') return 'most ' + base;
  if (t === 'er-y') return base.slice(0, -1) + 'iest';
  if (t === 'er-double') return base + base.slice(-1) + 'est';
  return /e$/.test(w) ? base + 'st' : base + 'est';
}

// Damerau-Levenshtein (Vertauschung zählt als 1) – für die Tippfehler-Erkennung
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
export const norm = (s) => String(s).toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
