// Turns the generated count tables (src/data/model.js) into the structures the core expects:
// the digit index for t9-decoder and the { unigrams, bigrams, total } model for bigram-ranker.
import { WORDS, PAIRS } from './model.js';
import { buildIndex } from '../core/t9-decoder.js';

export function loadModel() {
  const pairs = WORDS.split('\n').map((line) => {
    const [word, count] = line.split(' ');
    return [word, Number(count)];
  });
  const unigrams = new Map(pairs);
  const bigrams = new Map(PAIRS.split('\n').map((line) => {
    const cut = line.lastIndexOf(' ');
    return [line.slice(0, cut), Number(line.slice(cut + 1))];
  }));
  const total = pairs.reduce((sum, [, count]) => sum + count, 0);
  return { index: buildIndex(pairs), model: { unigrams, bigrams, total }, wordCount: pairs.length, pairCount: bigrams.size };
}
