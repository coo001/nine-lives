// Prints the README measurement table. Usage: node scripts/benchmark.mjs
import { loadModel } from '../src/data/load-model.js';
import { BENCH_SENTENCES } from '../src/data/bench-sentences.js';
import { benchmark } from '../src/core/metrics.js';

const { index, model, wordCount, pairCount } = loadModel();
const r = benchmark(BENCH_SENTENCES, index, model);
console.log(`dictionary: ${wordCount} words, ${pairCount} word pairs`);
console.log(`${r.sentences} sentences, ${r.words} words, ${r.chars} characters (letters + spaces)`);
if (r.unknown.length) console.log(`not in dictionary: ${r.unknown.join(', ')}`);
console.log('| Method | Keys | Presses | Presses per character | "next" presses | Wrong words left |');
console.log('|---|---|---|---|---|---|');
for (const x of r.rows) console.log(`| ${x.name} | ${x.keys} | ${x.presses} | ${x.kspc.toFixed(2)} | ${x.nexts ?? '-'} | ${x.wrong ?? '-'} |`);
