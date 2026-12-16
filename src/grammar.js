// Grammatik-Logik: aus einem Satz mit markierter Stelle entstehen richtige Form, typische Fehlformen
// (jede mit einem festen Fehlertyp) und die passende Begründung.
import {
  thirdPerson, ingForm, pastRegular, pastForms, participle, isIrregularVerb, plural, pluralCategory,
  comparative, superlative, adjType, norm, editDistance,
} from './morph.js';

// ---------- Fehlertypen (fest benannt, für Auswertung und Erklärung) ----------
export const TAGS = {
  's-vergessen': { label: '3.-Person-s vergessen', hint: 'Bei he, she, it (oder einer Person/Sache in der Einzahl) braucht das Verb im simple present ein -s.' },
  's-zu-viel': { label: '-s, obwohl nicht he/she/it', hint: 'Nur bei he, she, it bekommt das Verb ein -s. Bei I, you, we, they bleibt die Grundform.' },
  'es-regel': { label: '-es-Regel nicht beachtet', hint: 'Nach s, x, z, ch, sh und o kommt -es: watches, goes, fixes.' },
  'y-ies': { label: 'y → ies/ied nicht beachtet', hint: 'Konsonant + y: das y wird zu i: study → studies, studied. Vokal + y bleibt: plays.' },
  'ing-form': { label: '-ing-Form statt simple present', hint: 'Die -ing-Form gehört zum present progressive (am/is/are + -ing), nicht zum simple present.' },
  'falsche-zeit': { label: 'falsche Zeitform', hint: 'Achte auf die Signalwörter: every day/always → simple present, yesterday/last week/ago → simple past.' },
  'do-does': { label: "don't statt doesn't", hint: "Bei he, she, it heißt die Verneinung doesn't, die Frage Does." },
  'does-statt-do': { label: "doesn't statt don't", hint: "Bei I, you, we, they heißt die Verneinung don't, die Frage Do." },
  's-doppelt': { label: "-s nach doesn't/does", hint: "Das -s steckt schon in doesn't / does. Danach steht die Grundform: She doesn't like." },
  'neg-ohne-do': { label: 'Verneinung ohne do', hint: "Vollverben werden mit don't / doesn't / didn't verneint, nicht nur mit not." },
  'be-statt-do': { label: 'be statt do', hint: 'Fragen mit Vollverben bildet man mit do/does/did, nicht mit is/are/was.' },
  'be-form': { label: 'falsche Form von be', hint: 'I am, he/she/it is, you/we/they are.' },
  'unregelm-regelm': { label: 'unregelmäßiges Verb regelmäßig gebildet', hint: 'Unregelmäßige Verben muss man lernen: go – went, see – saw, buy – bought.' },
  'partizip-statt-past': { label: '3. Form statt 2. Form', hint: 'Im simple past steht die 2. Form (went, saw). Die 3. Form (gone, seen) braucht have/has oder had.' },
  'grundform': { label: 'Grundform statt Vergangenheit', hint: 'Im simple past braucht das Verb die Vergangenheitsform: -ed oder die 2. Form.' },
  'doppel-konsonant': { label: 'Konsonant nicht verdoppelt (oder zu viel)', hint: 'Kurzer betonter Vokal + ein Konsonant am Ende: Konsonant verdoppeln: stop → stopped, big → bigger.' },
  'e-regel': { label: 'stummes e nicht beachtet', hint: 'Endet das Wort auf -e, kommt nur -d / -r / -st dazu: like → liked, nice → nicer.' },
  'doppelte-vergangenheit': { label: "Vergangenheit nach didn't/did", hint: "Die Vergangenheit steckt schon in did / didn't. Danach steht die Grundform: I didn't go." },
  'was-were': { label: 'was / were verwechselt', hint: 'I/he/she/it was, you/we/they were.' },
  'a-an': { label: 'a / an verwechselt', hint: 'Es kommt auf den Laut an: an vor Vokal-Laut (an apple, an hour), a vor Konsonant-Laut (a dog, a university).' },
  'wortstellung': { label: 'Satzstellung', hint: 'Englisch: Subjekt – Verb – Objekt (S-V-O). Orts- und Zeitangaben stehen meist am Ende, Zeitangaben auch ganz am Anfang.' },
  'apostroph-plural': { label: 'Apostroph im Plural', hint: "Die Mehrzahl hat keinen Apostroph: teenagers, nicht teenager's. Der Apostroph zeigt Besitz: my sister's bike." },
  'plural-vergessen': { label: 'Plural vergessen', hint: 'Mehr als eins: das Nomen braucht die Mehrzahl.' },
  'unregelm-plural': { label: 'unregelmäßiger Plural regelmäßig gebildet', hint: 'Einige Nomen haben eine eigene Mehrzahl: child – children, mouse – mice, foot – feet.' },
  'doppel-plural': { label: 'Plural doppelt markiert', hint: 'children, men, feet sind schon Mehrzahl, sie bekommen kein zusätzliches -s.' },
  'f-ves': { label: 'f → ves nicht beachtet', hint: 'Einige Nomen auf -f/-fe bilden die Mehrzahl mit -ves: knife – knives, leaf – leaves.' },
  'more-bei-kurz': { label: 'more bei kurzem Adjektiv', hint: 'Kurze Adjektive (eine Silbe, oder zwei mit -y) steigert man mit -er/-est: bigger, happiest.' },
  'er-bei-lang': { label: '-er bei langem Adjektiv', hint: 'Lange Adjektive steigert man mit more/most: more interesting, most expensive.' },
  'doppelt-gesteigert': { label: 'doppelt gesteigert', hint: 'Entweder -er oder more, nie beides: bigger, nicht more bigger.' },
  'sup-statt-comp': { label: 'Superlativ statt Komparativ (oder umgekehrt)', hint: 'Zwei Dinge vergleichen (than) → Komparativ: bigger. Das Höchste von allen (the) → Superlativ: the biggest.' },
  'unregelm-steigerung': { label: 'unregelmäßige Steigerung regelmäßig gebildet', hint: 'good – better – best, bad – worse – worst, far – further – furthest.' },
};

// ---------- Hilfen ----------
const cap = (s, like) => (like && /^[A-Z]/.test(like) ? s[0].toUpperCase() + s.slice(1) : s);
function uniqDistractors(correct, list) {
  const seen = new Set([norm(correct)]);
  const out = [];
  for (const d of list) {
    if (!d || !d.form) continue;
    const k = norm(d.form);
    if (seen.has(k)) continue;
    seen.add(k); out.push(d);
  }
  return out;
}

// ---------- Themen ----------
export const TOPICS = [
  {
    id: 'present-simple', title: 'Simple present', area: 'Zeiten',
    short: 'he/she/it-s, Verneinung, Fragen',
    rule: `<p>Für Gewohnheiten, Regeln und Dinge, die immer gelten.</p>
      <ul><li><b>he, she, it</b> (oder eine Person/Sache): Verb + <b>-s</b> → <i>She plays.</i></li>
      <li>nach s, x, z, ch, sh, o: <b>-es</b> → <i>watches, goes</i>; Konsonant + y → <b>-ies</b> → <i>studies</i></li>
      <li>Verneinung: <b>don't / doesn't</b> + Grundform → <i>He doesn't like fish.</i></li>
      <li>Frage: <b>Do / Does</b> … + Grundform → <i>Does she play?</i></li></ul>
      <p class="sig">Signalwörter: always, usually, often, sometimes, never, every day, on Mondays</p>`,
    reasons: {
      '3s': 'he/she/it → Verb + s',
      '3es': 'he/she/it nach s, x, ch, sh, o → -es',
      '3ies': 'he/she/it, Konsonant + y → -ies',
      '3irr': 'he/she/it → Sonderform (has, does, is)',
      base: 'I/you/we/they → Grundform ohne s',
      neg3: "he/she/it verneint → doesn't + Grundform",
      neg: "I/you/we/they verneint → don't + Grundform",
      q3: 'Frage mit he/she/it → Does',
      q: 'Frage mit I/you/we/they → Do',
      be: 'Form von be: am / is / are',
    },
    analyze(correct, base) {
      const c = norm(correct); const b = norm(base);
      if (b === 'be') {
        const other = ['am', 'is', 'are'].filter((f) => f !== c).map((f) => ({ form: cap(f, correct), tag: 'be-form' }));
        return { cat: 'be', distractors: uniqDistractors(correct, [...other, { form: cap('be', correct), tag: 'be-form' }]) };
      }
      if (c.startsWith("doesn't ")) {
        const v = base;
        return { cat: 'neg3', hint: `not ${v}`, distractors: uniqDistractors(correct, [
          { form: cap(`don't ${v}`, correct), tag: 'do-does' }, { form: cap(`doesn't ${thirdPerson(v)}`, correct), tag: 's-doppelt' },
          { form: cap(`not ${thirdPerson(v)}`, correct), tag: 'neg-ohne-do' }]) };
      }
      if (c.startsWith("don't ")) {
        const v = base;
        return { cat: 'neg', hint: `not ${v}`, distractors: uniqDistractors(correct, [
          { form: cap(`doesn't ${v}`, correct), tag: 'does-statt-do' }, { form: cap(`don't ${thirdPerson(v)}`, correct), tag: 's-zu-viel' },
          { form: cap(`not ${v}`, correct), tag: 'neg-ohne-do' }]) };
      }
      if (b === 'do' && (c === 'does' || c === 'do') && /^[A-Z]/.test(correct)) {
        const q3 = c === 'does';
        return { cat: q3 ? 'q3' : 'q', hint: 'do', distractors: uniqDistractors(correct, [
          { form: q3 ? 'Do' : 'Does', tag: q3 ? 'do-does' : 'does-statt-do' }, { form: q3 ? 'Is' : 'Are', tag: 'be-statt-do' }, { form: 'Did', tag: 'falsche-zeit' }]) };
      }
      const third = thirdPerson(base);
      const past = pastForms(base)[0];
      if (c === norm(third) && c !== b) {
        const naive = base + 's';
        let cat = '3s';
        if (['has', 'does', 'is'].includes(c)) cat = '3irr';
        else if (/[^aeiou]y$/.test(b)) cat = '3ies';
        else if (c === b + 'es') cat = '3es';
        const naiveTag = cat === '3ies' ? 'y-ies' : cat === '3es' ? 'es-regel' : 's-vergessen';
        return { cat, distractors: uniqDistractors(correct, [
          { form: cap(base, correct), tag: 's-vergessen' }, cat === '3irr' ? null : { form: cap(naive, correct), tag: naiveTag },
          { form: cap(ingForm(base), correct), tag: 'ing-form' }, { form: cap(past, correct), tag: 'falsche-zeit' }]) };
      }
      if (c === b) {
        return { cat: 'base', distractors: uniqDistractors(correct, [
          { form: cap(third, correct), tag: 's-zu-viel' }, { form: cap(ingForm(base), correct), tag: 'ing-form' },
          { form: cap(past, correct), tag: 'falsche-zeit' }]) };
      }
      return null;
    },
  },
  {
    id: 'past-simple', title: 'Simple past', area: 'Zeiten',
    short: 'regelmäßig, unregelmäßig, did',
    rule: `<p>Für abgeschlossene Handlungen in der Vergangenheit, oft mit Zeitangabe.</p>
      <ul><li>regelmäßig: Grundform + <b>-ed</b> → <i>played</i>; auf -e nur <b>-d</b> → <i>liked</i>; Konsonant + y → <b>-ied</b> → <i>studied</i>; kurzer Vokal + Konsonant → verdoppeln → <i>stopped</i></li>
      <li>unregelmäßig: 2. Form lernen → <i>go – went, see – saw, buy – bought</i></li>
      <li>Verneinung: <b>didn't</b> + Grundform → <i>We didn't go.</i></li>
      <li>Frage: <b>Did</b> … + Grundform → <i>Did you see it?</i></li>
      <li>be: I/he/she/it <b>was</b>, you/we/they <b>were</b></li></ul>
      <p class="sig">Signalwörter: yesterday, last week, two days ago, in 2010, when I was young</p>`,
    reasons: {
      reg: 'regelmäßig → Grundform + ed',
      'reg-e': 'endet auf -e → nur -d',
      'reg-y': 'Konsonant + y → -ied',
      'reg-double': 'kurzer Vokal + Konsonant → verdoppeln + ed',
      irr: 'unregelmäßig → 2. Form',
      neg: "Verneinung → didn't + Grundform",
      q: 'Frage → Did + Grundform',
      be: 'be: was (I/he/she/it) oder were (you/we/they)',
    },
    analyze(correct, base) {
      const c = norm(correct); const b = norm(base);
      if (b === 'be') {
        const other = c === 'was' ? 'were' : 'was';
        return { cat: 'be', distractors: uniqDistractors(correct, [
          { form: cap(other, correct), tag: 'was-were' }, { form: cap(c === 'was' ? 'is' : 'are', correct), tag: 'falsche-zeit' },
          { form: cap('been', correct), tag: 'partizip-statt-past' }]) };
      }
      if (c.startsWith("didn't ")) {
        return { cat: 'neg', hint: `not ${base}`, distractors: uniqDistractors(correct, [
          { form: cap(`didn't ${pastForms(base)[0]}`, correct), tag: 'doppelte-vergangenheit' },
          { form: cap(`don't ${base}`, correct), tag: 'falsche-zeit' }, { form: cap(`not ${pastForms(base)[0]}`, correct), tag: 'neg-ohne-do' }]) };
      }
      if (b === 'do' && c === 'did' && /^[A-Z]/.test(correct)) {
        return { cat: 'q', hint: 'do', distractors: [{ form: 'Do', tag: 'falsche-zeit' }, { form: 'Was', tag: 'be-statt-do' }, { form: 'Does', tag: 'falsche-zeit' }] };
      }
      const forms = pastForms(base).map(norm);
      if (!forms.includes(c)) return null;
      if (isIrregularVerb(base) && c !== norm(pastRegular(base))) {
        const part = participle(base);
        return { cat: 'irr', distractors: uniqDistractors(correct, [
          { form: cap(pastRegular(base), correct), tag: 'unregelm-regelm' },
          part !== correct ? { form: cap(part, correct), tag: 'partizip-statt-past' } : null,
          { form: cap(base, correct), tag: 'grundform' },
          { form: cap(thirdPerson(base), correct), tag: 'falsche-zeit' }]) };
      }
      let cat = 'reg'; let naive = null; let naiveTag = null;
      if (/[^aeiou]y$/.test(b)) { cat = 'reg-y'; naive = base + 'ed'; naiveTag = 'y-ies'; }
      else if (/e$/.test(b)) { cat = 'reg-e'; naive = base + 'ed'; naiveTag = 'e-regel'; }
      else if (c === b + b.slice(-1) + 'ed') { cat = 'reg-double'; naive = base + 'ed'; naiveTag = 'doppel-konsonant'; }
      else if (/[^aeiou][aeiou][^aeiouwxy]$/.test(b)) { naive = base + b.slice(-1) + 'ed'; naiveTag = 'doppel-konsonant'; }
      return { cat, distractors: uniqDistractors(correct, [
        naive ? { form: cap(naive, correct), tag: naiveTag } : null,
        { form: cap(base, correct), tag: 'grundform' }, { form: cap(thirdPerson(base), correct), tag: 'falsche-zeit' },
        { form: cap(ingForm(base), correct), tag: 'falsche-zeit' }]) };
    },
  },
  {
    id: 'nouns', title: 'Plural und a/an', area: 'Wörter',
    short: 'Mehrzahl, unregelmäßige Plurale, a oder an',
    rule: `<p>Nomen in der Mehrzahl und der unbestimmte Artikel.</p>
      <ul><li>meist <b>-s</b> → <i>dogs</i>; nach s, x, z, ch, sh → <b>-es</b> → <i>boxes</i>; Konsonant + y → <b>-ies</b> → <i>babies</i></li>
      <li>einige -f/-fe → <b>-ves</b> → <i>knives, leaves</i></li>
      <li>unregelmäßig: <i>child – children, man – men, foot – feet, mouse – mice, sheep – sheep</i></li>
      <li><b>an</b> vor Vokal-Laut (<i>an apple, an hour</i>), <b>a</b> vor Konsonant-Laut (<i>a dog, a uniform</i>)</li></ul>`,
    reasons: {
      'pl-s': 'Mehrzahl → + s',
      'pl-es': 'nach s, x, ch, sh (o) → + es',
      'pl-ies': 'Konsonant + y → ies',
      'pl-ves': 'f/fe → ves',
      'pl-irr': 'unregelmäßige Mehrzahl',
      'pl-same': 'Mehrzahl = Einzahl (sheep, fish)',
      an: 'an vor Vokal-Laut',
      a: 'a vor Konsonant-Laut',
    },
    analyze(correct, base) {
      const c = norm(correct);
      if (c === 'a' || c === 'an') {
        return { cat: c, hint: 'a/an', distractors: [{ form: cap(c === 'a' ? 'an' : 'a', correct), tag: 'a-an' }] };
      }
      if (norm(plural(base)) !== c) return null;
      const cat = pluralCategory(base);
      const naive = base + 's';
      const list = [{ form: cap(base, correct), tag: 'plural-vergessen' }];
      if (cat === 'pl-irr') list.push({ form: cap(naive, correct), tag: 'unregelm-plural' }, { form: cap(correct + 's', correct), tag: 'doppel-plural' });
      if (cat === 'pl-same') list.push({ form: cap(naive, correct), tag: 'unregelm-plural' });
      if (cat === 'pl-es') list.push({ form: cap(naive, correct), tag: 'es-regel' });
      if (cat === 'pl-ies') list.push({ form: cap(naive, correct), tag: 'y-ies' }, { form: cap(base.slice(0, -1) + 'is', correct), tag: 'y-ies' });
      if (cat === 'pl-ves') list.push({ form: cap(naive, correct), tag: 'f-ves' });
      if (cat === 'pl-s') list.push({ form: cap(base + "'s", correct), tag: 'apostroph-plural' });
      return { cat, distractors: uniqDistractors(correct, list) };
    },
  },
  {
    id: 'comparison', title: 'Steigerung', area: 'Wörter',
    short: '-er/-est, more/most, good – better – best',
    rule: `<p>Adjektive steigern, um Dinge zu vergleichen.</p>
      <ul><li>kurze Adjektive: <b>-er / -est</b> → <i>old – older – the oldest</i>; auf -e: <i>nicer</i>; verdoppeln: <i>big – bigger</i>; -y → <i>happier</i></li>
      <li>lange Adjektive: <b>more / most</b> → <i>more interesting, the most expensive</i></li>
      <li>unregelmäßig: <i>good – better – best, bad – worse – worst</i></li>
      <li>Vergleich zweier Dinge mit <b>than</b>: <i>bigger than</i>; das Höchste mit <b>the</b>: <i>the biggest</i></li></ul>`,
    reasons: {
      er: 'kurzes Adjektiv → -er / -est',
      'er-double': 'kurz, ein Konsonant am Ende → verdoppeln',
      'er-y': 'endet auf -y → -ier / -iest',
      more: 'langes Adjektiv → more / most',
      irr: 'unregelmäßig (good, bad, far …)',
    },
    analyze(correct, base) {
      const c = norm(correct); const w = norm(base);
      const comp = norm(comparative(base)); const sup = norm(superlative(base));
      const isComp = c === comp; const isSup = c === sup;
      if (!isComp && !isSup) return null;
      const t = adjType(base);
      const list = [];
      const otherDegree = isComp ? superlative(base) : comparative(base);
      if (t === 'irr') {
        list.push({ form: isComp ? base + 'er' : base + 'est', tag: 'unregelm-steigerung' }, { form: (isComp ? 'more ' : 'most ') + base, tag: 'unregelm-steigerung' });
      } else if (t === 'more') {
        const e = /e$/.test(w);
        list.push({ form: base + (isComp ? (e ? 'r' : 'er') : (e ? 'st' : 'est')), tag: 'er-bei-lang' });
      } else {
        list.push({ form: (isComp ? 'more ' : 'most ') + base, tag: 'more-bei-kurz' });
        if (t === 'er-y') list.push({ form: base + (isComp ? 'er' : 'est'), tag: 'y-ies' });
        else if (t === 'er-double') list.push({ form: base + (isComp ? 'er' : 'est'), tag: 'doppel-konsonant' });
        else if (/e$/.test(w)) list.push({ form: base + (isComp ? 'er' : 'est'), tag: 'e-regel' });
        list.push({ form: (isComp ? 'more ' : 'most ') + correct, tag: 'doppelt-gesteigert' });
      }
      list.push({ form: otherDegree, tag: 'sup-statt-comp' });
      // "the" steht im Satz vor der Lücke; Superlativ-Distraktor ohne "the"
      return { cat: t, distractors: uniqDistractors(correct, list.map((d) => ({ ...d, form: cap(d.form, correct) }))) };
    },
  },
];
export const topicById = (id) => TOPICS.find((t) => t.id === id);

// ---------- Satz zerlegen ----------
// Format: "My sister always [gets:get] up at seven."  (Teil nach dem Doppelpunkt = Grundform/Hinweis)
export function parseSentence(src) {
  const m = src.match(/^(.*?)\[([^\]:]+)(?::([^\]]*))?\](.*)$/);
  if (!m) return null;
  return { before: m[1], correct: m[2].trim(), base: (m[3] ?? '').trim(), after: m[4], src };
}
export function buildItem(topic, src, extra = {}) {
  const p = parseSentence(src);
  if (!p) return null;
  const a = topic.analyze(p.correct, p.base);
  if (!a || !a.distractors.length) return null;
  return { ...p, ...extra, topic: topic.id, cat: a.cat, hint: a.hint ?? p.base, distractors: a.distractors, id: `${topic.id}|${src}` };
}
export const fullSentence = (it, form = it.correct) => `${it.before}${form}${it.after}`;

// Antwort einordnen: richtig / bekannter Regelfehler (Fehlertyp) / Tippfehler / sonstiges
export function classifyAnswer(item, answer) {
  const a = norm(answer);
  const ok = [norm(item.correct)];
  if (item.topic === 'past-simple' && item.base && norm(item.base) !== 'be' && !/\s/.test(item.correct) && /^(irr|reg)/.test(item.cat)) {
    for (const f of pastForms(item.base)) ok.push(norm(f));
  }
  if (ok.includes(a)) return { kind: 'correct' };
  const known = item.distractors.find((d) => norm(d.form) === a);
  if (known) return { kind: 'rule', tag: known.tag };
  const c = norm(item.correct);
  const dist = editDistance(a, c);
  const limit = c.length >= 8 ? 2 : 1;
  if (a.length >= 2 && dist <= limit) {
    // nah dran, aber kein typischer Regelfehler → wahrscheinlich vertippt
    return { kind: 'typo' };
  }
  return { kind: 'other' };
}
