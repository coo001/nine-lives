// Key-press accounting. Pure functions: the browser panel and scripts/benchmark.mjs both use them,
// so the numbers in the README are produced by the same code the app runs.
import { encodeWord, DIGIT_TO_LETTERS } from './t9-decoder.js';
import { createInputState, pushDigit, nextCandidate, commitWord, currentCandidates } from './input-state.js';

const POSITION = Object.fromEntries(Object.values(DIGIT_TO_LETTERS).flatMap((letters) => [...letters].map((ch, i) => [ch, i + 1])));

export const tokens = (sentence) => sentence.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];

// Old multi-tap: "c" = press 2 three times. One press per space. Apostrophes are free (generous to multi-tap,
// and so is ignoring the pause multi-tap needs between two letters on the same key).
export function multitapPresses(sentence) {
  const words = tokens(sentence);
  return words.reduce((sum, w) => sum + [...w].reduce((s, ch) => s + (POSITION[ch] ?? 0), 0) + 1, 0);
}

// Characters produced: every word plus the space after it. Same denominator for every method.
export const producedChars = (sentence) => tokens(sentence).reduce((sum, w) => sum + w.length + 1, 0);

// Types a sentence the way a careful user would: digits, then "next" until the wanted word is highlighted, then space.
// model = null gives classic T9 (frequency order only). Returns presses and what went wrong, never throws.
export function simulate(sentence, index, model) {
  const targets = tokens(sentence);
  let state = createInputState();
  let presses = 0, nexts = 0;
  const unknown = [];
  for (const target of targets) {
    const before = state;
    for (const d of encodeWord(target)) { state = pushDigit(state, d, index); presses += 1; }
    const k = currentCandidates(state, index, model).indexOf(target);
    if (k < 0) { unknown.push(target); state = before; presses -= encodeWord(target).length; continue; }
    for (let i = 0; i < k; i += 1) { state = nextCandidate(state, index, model); presses += 1; nexts += 1; }
    state = commitWord(state, index, model);
    presses += 1;
  }
  const typed = state.words.map((w) => w.word);
  const wanted = targets.filter((t) => !unknown.includes(t));
  const wrong = typed.filter((w, i) => w !== wanted[i]).length;
  return { presses, nexts, unknown, wrong, words: targets.length, chars: producedChars(sentence) };
}

export function benchmark(sentences, index, model) {
  const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0);
  const classic = sentences.map((s) => simulate(s, index, null));
  const context = sentences.map((s) => simulate(s, index, model));
  const chars = sum(context, 'chars');
  const row = (name, keys, rows, presses) => ({
    name, keys, presses, kspc: presses / chars,
    nexts: rows ? sum(rows, 'nexts') : null, wrong: rows ? sum(rows, 'wrong') : null,
  });
  return {
    sentences: sentences.length, words: sum(context, 'words'), chars,
    unknown: [...new Set(context.flatMap((r) => r.unknown))],
    rows: [
      row('Multi-tap (pre-T9 phones)', 9, null, sentences.reduce((s, x) => s + multitapPresses(x), 0)),
      row('Classic T9 (word frequency only)', 9, classic, sum(classic, 'presses')),
      row('Nine Lives (frequency + context)', 9, context, sum(context, 'presses')),
    ],
  };
}
