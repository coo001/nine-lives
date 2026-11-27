#!/usr/bin/env node
// Quick verification script using the actual functions
import { encodeWord, buildIndex, decodeCandidates } from './src/core/t9-decoder.js';
import { createInputState, pushDigit, nextCandidate, commitWord, currentCandidates, getSentence } from './src/core/input-state.js';

const toModel = (words = [], bigrams = []) => ({
  unigrams: new Map(words), bigrams: new Map(bigrams),
  total: words.reduce((sum, [, count]) => sum + count, 0),
});

console.log('=== TASK 1: Encode words ===');
console.log('encode_word("book"):', encodeWord('book'));
console.log('encode_word("at"):', encodeWord('at'));
console.log('encode_word("hello"):', encodeWord('hello'));

console.log('\n=== TASK 1: Get candidates for "4663" ===');
const testDict = buildIndex([
  ['a', 100],
  ['b', 50],
  ['c', 50],
  ['at', 200],
  ['good', 50],
  ['home', 100],
  ['gone', 75],
  ['hood', 100],
  ['hello', 200],
  ['help', 150],
  ['held', 50],
  ['world', 150],
  ['word', 100],
  ['work', 75],
  ['wore', 50]
]);
const cands = decodeCandidates('4663', testDict);
console.log('candidates("4663"):', cands);

console.log('\n=== TASK 2: Hand-checked test 1 (below margin) ===');
const tinyModel = {
  unigrams: new Map([
    ['a', 100],
    ['b', 90],
    ['good', 80]
  ]),
  bigrams: new Map([
    ['a good', 25],
    ['a b', 30]
  ]),
  total: 270
};
const tinyDict = buildIndex([
  ['a', 100],
  ['b', 90],
  ['good', 80]
]);
let state = createInputState();
state = pushDigit(state, '2', tinyDict);
state = commitWord(state, tinyDict, tinyModel);
console.log('After typing "2" and committing:', { word: state.words[0].word, locked: state.words[0].locked });

state = pushDigit(state, '4', tinyDict);
state = pushDigit(state, '6', tinyDict);
state = pushDigit(state, '6', tinyDict);
state = pushDigit(state, '3', tinyDict);
state = commitWord(state, tinyDict, tinyModel, { reviseMargin: 1.0 });
console.log('After typing "4663" with margin 1.0:', state.words.map(w => w.word));
console.log('Expected: ["a", "good"]');

console.log('\n=== TASK 2: Hand-checked test 2 (above margin) ===');
const words = [['the', 1000], ['in', 100], ['go', 60], ['home', 90], ['good', 80]];
const dict = buildIndex(words);
const model = { unigrams: new Map(words), bigrams: new Map([['go home', 50]]), total: 1330 };

console.log('Test with margin 2.0:');
let s = createInputState();
for (const d of '46') s = pushDigit(s, d, dict);
s = commitWord(s, dict, model, { reviseMargin: 2.0 });
console.log('  After "46":', { word: s.words[0].word, candidates: currentCandidates({ digits: '', selected: 0, picked: false, words: [] }, dict, model) });

for (const d of '4663') s = pushDigit(s, d, dict);
s = commitWord(s, dict, model, { reviseMargin: 2.0 });
console.log('  After "4663":', s.words.map(w => w.word));
console.log('  Expected: ["go", "home"]');

console.log('\nTest with margin 3.0:');
s = createInputState();
for (const d of '46') s = pushDigit(s, d, dict);
s = commitWord(s, dict, model, { reviseMargin: 3.0 });
console.log('  After "46":', { word: s.words[0].word });

for (const d of '4663') s = pushDigit(s, d, dict);
s = commitWord(s, dict, model, { reviseMargin: 3.0 });
console.log('  After "4663":', s.words.map(w => w.word));
console.log('  Expected: ["in", "home"]');

console.log('\n=== TASK 3: Commit sequence with margin 2 ===');
const words3 = [['the', 1000], ['in', 100], ['go', 60], ['home', 90], ['good', 80]];
const dict3 = buildIndex(words3);
const model3 = { unigrams: new Map(words3), bigrams: new Map([['go home', 50]]), total: 1330 };
const options3 = { reviseMargin: 2 };
let s3 = createInputState();
const steps3 = [];
for (const k of '46046630') {
  if (/[2-9]/.test(k)) s3 = pushDigit(s3, k, dict3);
  else if (k === '*') s3 = nextCandidate(s3, dict3, model3);
  else if (k === '0') s3 = commitWord(s3, dict3, model3, options3);
  steps3.push({ key: k, sentence: getSentence(s3), words: s3.words.map(w => w.word) });
}
console.log('Final result with reviseMargin 2:', s3.words.map(w => w.word));
console.log('Expected: ["go", "home"]');

console.log('\n=== TASK 3: Commit sequence with margin 3 ===');
const options3b = { reviseMargin: 3 };
let s3b = createInputState();
for (const k of '46046630') {
  if (/[2-9]/.test(k)) s3b = pushDigit(s3b, k, dict3);
  else if (k === '*') s3b = nextCandidate(s3b, dict3, model3);
  else if (k === '0') s3b = commitWord(s3b, dict3, model3, options3b);
}
console.log('Final result with reviseMargin 3:', s3b.words.map(w => w.word));
console.log('Expected: ["in", "home"]');
