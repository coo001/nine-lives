// Counts context wins and context damage on 60 sentences. Usage: node scripts/context-experiment.mjs
// "careful" = the user presses "next" until the wanted word is highlighted, then never looks back.
// "wrong left" = words that were right when committed and were later rewritten to something else.
import { loadModel } from '../src/data/load-model.js';
import { EXPERIMENT_SENTENCES } from '../src/data/experiment-sentences.js';
import { simulate } from '../src/core/metrics.js';

const { index, model } = loadModel();
let rows = { classic: { nexts: 0, wrong: 0, presses: 0 }, context: { nexts: 0, wrong: 0, presses: 0 } };
const damaged = [];
for (const s of EXPERIMENT_SENTENCES) {
  const a = simulate(s, index, null), b = simulate(s, index, model);
  for (const [k, r] of [['classic', a], ['context', b]]) { rows[k].nexts += r.nexts; rows[k].wrong += r.wrong; rows[k].presses += r.presses; }
  if (b.wrong) damaged.push(s);
  if (b.unknown.length) console.log('not in dictionary:', b.unknown.join(', '));
}
const words = EXPERIMENT_SENTENCES.reduce((n, s) => n + s.split(' ').length, 0);
console.log(`${EXPERIMENT_SENTENCES.length} sentences, ${words} words`);
console.log('| Method | Presses | "next" presses | Correct words later rewritten wrong | Sentences damaged |');
console.log('|---|---|---|---|---|');
console.log(`| Classic T9 (frequency only) | ${rows.classic.presses} | ${rows.classic.nexts} | ${rows.classic.wrong} | 0 |`);
console.log(`| Nine Lives (frequency + context) | ${rows.context.presses} | ${rows.context.nexts} | ${rows.context.wrong} | ${damaged.length} |`);
if (damaged.length) console.log('damaged: ' + damaged.join(' / '));
