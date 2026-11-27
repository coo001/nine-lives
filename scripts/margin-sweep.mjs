// Compares revise margins on the 60 experiment sentences. Usage: node scripts/margin-sweep.mjs
// rescued = words the user did not have to fix because a later word's context rewrote them correctly is not modelled here:
// the careful user always fixes at commit time, so a margin can only change "damage" and nothing else in this table.
// The second table models a user who never presses "next": how many sentences come out right on their own.
import { loadModel } from '../src/data/load-model.js';
import { EXPERIMENT_SENTENCES } from '../src/data/experiment-sentences.js';
import { encodeWord } from '../src/core/t9-decoder.js';
import { createInputState, pushDigit, nextCandidate, commitWord, currentCandidates, getSentence } from '../src/core/input-state.js';

const { index, model } = loadModel();
function run(sentence, reviseMargin, careful) {
  let st = createInputState(), nexts = 0;
  for (const w of sentence.split(' ')) {
    for (const d of encodeWord(w)) st = pushDigit(st, d, index);
    if (careful) { const k = currentCandidates(st, index, model).indexOf(w); for (let i = 0; i < k; i += 1) { st = nextCandidate(st, index, model); nexts += 1; } }
    st = commitWord(st, index, model, { reviseMargin });
  }
  return { ok: getSentence(st) === sentence, nexts };
}
console.log('| Revise margin | Careful user: sentences damaged | No "next" at all: sentences right out of 60 |');
console.log('|---|---|---|');
for (const m of [0, 0.5, 1, 2, 3, Infinity]) {
  const careful = EXPERIMENT_SENTENCES.map((s) => run(s, m, true));
  const lazy = EXPERIMENT_SENTENCES.map((s) => run(s, m, false));
  console.log(`| ${m} | ${careful.filter((r) => !r.ok).length} | ${lazy.filter((r) => r.ok).length} |`);
}
