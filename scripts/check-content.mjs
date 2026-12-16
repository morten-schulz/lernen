// Prüft jeden Satz der Satzbank: wird er verstanden, gibt es Fehlformen, sind sie wirklich falsch?
import { TOPICS, buildItem, classifyAnswer } from '../src/grammar.js';
import { SENTENCES } from '../src/content/sentences.js';
let bad = 0, n = 0;
const verbose = process.argv.includes('-v');
for (const t of TOPICS) {
  for (const [stufe, list] of Object.entries(SENTENCES[t.id] || {})) {
    for (const s of list) {
      n++;
      const it = buildItem(t, s, { stufe: +stufe });
      if (!it) { bad++; console.log(`✗ ${t.id} [${stufe}] nicht verstanden: ${s}`); continue; }
      if (classifyAnswer(it, it.correct).kind !== 'correct') { bad++; console.log(`✗ richtige Form wird nicht erkannt: ${s}`); }
      for (const d of it.distractors) if (classifyAnswer(it, d.form).kind === 'correct') { bad++; console.log(`✗ Fehlform gilt als richtig: ${d.form} in ${s}`); }
      if (verbose) console.log(`${t.id} [${it.cat}] ${it.correct} ← ${it.distractors.map((d) => `${d.form}(${d.tag})`).join(', ')}`);
    }
  }
}
console.log(`${n} Sätze geprüft, ${bad} Probleme.`);
process.exit(bad ? 1 : 0);
