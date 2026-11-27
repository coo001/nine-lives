// Checks the revise margin on sentences it was not tuned on. Usage: node scripts/holdout-experiment.mjs
// Same measures as context-experiment.mjs and margin-sweep.mjs, on src/data/holdout-sentences.js. Nothing here changes the app.
import { loadModel } from '../src/data/load-model.js';
import { HOLDOUT_SENTENCES } from '../src/data/holdout-sentences.js';
import { EXPERIMENT_SENTENCES } from '../src/data/experiment-sentences.js';
import { BENCH_SENTENCES } from '../src/data/bench-sentences.js';
import { encodeWord } from '../src/core/t9-decoder.js';
import { createInputState, pushDigit, nextCandidate, commitWord, currentCandidates, getSentence } from '../src/core/input-state.js';

const { index, model } = loadModel();
const seen = new Set([...EXPERIMENT_SENTENCES, ...BENCH_SENTENCES].map((s) => s.toLowerCase().replace(/[^a-z ]/g, '')));
const overlap = HOLDOUT_SENTENCES.filter((s) => seen.has(s));
const known = (w) => { let st = createInputState(); for (const d of encodeWord(w)) st = pushDigit(st, d, index); return currentCandidates(st, index, null).includes(w); };
const unknown = [...new Set(HOLDOUT_SENTENCES.flatMap((s) => s.split(' ')).filter((w) => !known(w)))];
function run(sentence, m, careful) {
  let st = createInputState(), nexts = 0, wrong = 0;
  const words = sentence.split(' ');
  words.forEach((w, i) => {
    for (const d of encodeWord(w)) st = pushDigit(st, d, index);
    if (careful) { const k = currentCandidates(st, index, m === null ? null : model).indexOf(w); for (let j = 0; j < k; j += 1) { st = nextCandidate(st, index, m === null ? null : model); nexts += 1; } }
    st = commitWord(st, index, m === null ? null : model, { reviseMargin: m ?? 0 });
  });
  const got = getSentence(st).split(' ');
  if (careful) wrong = words.filter((w, i) => got[i] !== w).length;
  return { ok: getSentence(st) === sentence, nexts, wrong };
}
const words = HOLDOUT_SENTENCES.reduce((n, s) => n + s.split(' ').length, 0);
if (overlap.length) console.log('overlap: ' + overlap.join(' / '));
console.log(`${HOLDOUT_SENTENCES.length} holdout sentences, ${words} words; overlap with the tuning/benchmark sets: ${overlap.length}`);
if (unknown.length) console.log('not in dictionary: ' + unknown.join(', '));
console.log('| Method | "next" presses (careful user) | Correct words later rewritten wrong | Sentences damaged | No "next" at all: sentences right |');
console.log('|---|---|---|---|---|');
for (const [name, m] of [['Classic T9 (frequency only)', null], ['Context, margin 0 (no rule)', 0], ['Nine Lives, margin 2.0 (as shipped)', 2]]) {
  const c = HOLDOUT_SENTENCES.map((s) => run(s, m, true)), l = HOLDOUT_SENTENCES.map((s) => run(s, m, false));
  console.log(`| ${name} | ${c.reduce((n, r) => n + r.nexts, 0)} | ${c.reduce((n, r) => n + r.wrong, 0)} | ${c.filter((r) => !r.ok).length} | ${l.filter((r) => r.ok).length} of ${HOLDOUT_SENTENCES.length} |`);
  if (m !== null) { const d = HOLDOUT_SENTENCES.filter((s, i) => !c[i].ok); if (d.length) console.log(`  damaged at margin ${m}: ${d.join(' / ')}`); }
}
