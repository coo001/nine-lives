# T9 Decoder — Design

## Module Overview

### `t9-decoder.js`
Core module for T9 decoding and word candidacy.

**Exports:**
- `encodeWord(word: string): string` — Convert a word to its digit sequence (e.g., "hello" → "43556")
- `decodeCandidates(digits: string, dictionary: Map): [string, ...]` — Return all words matching digit sequence
- `decodeCandidatesWithFrequency(digits: string, dictionary: Map, frequency: Map): [string, ...]` — Return candidates sorted by frequency

**Key Constants:**
```javascript
const DIGIT_TO_LETTERS = {
  '2': 'abc', '3': 'def', '4': 'ghi', '5': 'jkl',
  '6': 'mno', '7': 'pqrs', '8': 'tuv', '9': 'wxyz',
  '0': ' ', '1': '.!?, ', '*': '*', '#': '#'
};
```

**Error Handling:**
- `encodeWord()` skips characters not in the T9 set (spaces, punctuation, digits)
- `decodeCandidates()` raises `Error("Digit sequence not found")` only if dictionary is null/undefined
- Invalid digit characters are ignored (no error; just filtered)

---

### `bigram-ranker.js`
Viterbi-based sentence re-ranking using bigrams.

**Exports:**
- `viterbiRerank(sentence: [string, ...], candidates: { word: string, candidates: [string, ...] }[], bigrams: Map): { word: string, selectedCandidate: string, score: number }[]` — Compute highest-scoring path through candidate lattice
- `computePairScore(word1: string, word2: string, bigrams: Map, unigramFreq: Map): number` — Log-probability of bigram (falls back to unigram if missing)

**Algorithm:**
1. For each word position, initialize DP table with log-unigram-frequency of each candidate
2. For each transition from word i to word i+1, add bigram log-probability (or unigram fallback) to DP value
3. Backtrack to find highest-scoring path
4. Return selected candidates in original order (never reorder candidates array itself)

**Data Structures:**
```javascript
// candidates input: { word: string, candidates: [string, ...] }[]
// bigramsMap: Map("word1:word2" => logProb) or similar keying

// dpTable[wordIdx][candidateIdx] = { score: number, prevCandidate: string }
```

**Error Handling:**
- If bigrams or frequency data is missing, fall back to unigram scores (no error)
- If sentence has fewer than 2 words, skip re-ranking and return unchanged

---

### `input-state.js`
Stateful wrapper for user input (digit buffer, committed sentence, current selection).

**Exports:**
- `createInputState(): InputState` — Initialize empty state
- `pushDigit(state: InputState, digit: string, dictionary: Map, frequency: Map): InputState` — Add digit to buffer, return updated state with new candidates
- `selectCandidate(state: InputState, index: number): InputState` — Set selected candidate index (for `*` key cycling)
- `nextCandidate(state: InputState): InputState` — Rotate to next candidate
- `commitWord(state: InputState, bigrams?: Map, frequency?: Map): InputState` — Finalize current word, apply re-ranking if multi-word
- `backspace(state: InputState): InputState` — Delete last digit or word
- `getSentence(state: InputState): string` — Return full sentence as text

**Data Structure:**
```javascript
{
  currentDigits: string,                 // digits being typed for current word
  candidates: [string, ...],             // possible words for currentDigits
  selectedIndex: number,                 // index of selected candidate (0-based)
  sentence: [string, ...],               // committed words so far
  sentenceCandidates: { word: string, candidates: [string, ...] }[]  // re-ranked per-word candidates
}
```

---

### Data Format

#### Dictionary
**Source**: Frequency-sorted English word list (e.g., from COCA, BERT vocab, or similar)  
**Format**: JSON map of digit sequences to word lists, sorted by descending frequency then alphabetically
```json
{
  "2": ["a"],
  "22": ["b", "c"],
  "222": ["d"],
  "43556": ["hello"],
  "4663": ["good", "home", "gone", "hood"],
  "96753": ["world"],
  ...
}
```
In this format, each digit is mapped once per letter (T9 = one press per letter, never multi-tap). For example, "hello" is 4(ghi)3(def)5(jkl)5(jkl)6(mno) = "43556". Candidates for a digit sequence are ordered by descending frequency, then alphabetically for ties.

**License**: Must be open (CC0, MIT, Apache 2.0, etc.)  
**Open Question**: Which English corpus? Candidates:
- COCA (Corpus of Contemporary American) — permissive license?
- BERT WordPiece vocab — Apache 2.0, includes subwords
- English Wikipedia word frequency — CC0 or similar
- Google Books 1-gram data — freely available but commercial use restrictions?
- Decision deferred to task 1 (data sourcing)

#### Bigram Model
**Source**: Conditional probabilities from corpus  
**Format**: JSON map of "word1:word2" pairs to log-probability (or frequency count)
```json
{
  "the:quick": -2.34,
  "quick:brown": -1.89,
  "brown:fox": -1.76,
  ...
}
```
**Size**: For efficiency, only include bigrams with frequency ≥ 2 (or configurable threshold)  
**License**: Same constraints as dictionary

---

## Correctness Properties (for Property-Based Testing)

1. **Encoding is deterministic**: For any English word, `encodeWord(word)` always returns the same digit sequence
2. **Decoding includes all matches**: If word W encodes to digits D, then W appears in `decodeCandidates(D, dictionary)`
3. **Decoding excludes non-matches**: If word W does NOT encode to digits D, then W does not appear in `decodeCandidates(D, dictionary)`
4. **Frequency ordering is total**: If two candidates have different frequencies, the higher-frequency word appears first
5. **Backspace is an inverse of pushDigit**: For any state S and digit D, `backspace(commitWord(pushDigit(S, D))) ≈ S` (modulo sentence changes)
6. **Re-ranking preserves digit sequences**: If word W is selected after Viterbi, `encodeWord(W)` equals the digit sequence that generated it
7. **Re-ranking is deterministic**: For the same sentence and bigram model, Viterbi always selects the same path
8. **Space commits the highest-ranked candidate**: `commitWord(S).sentence[-1]` equals `S.candidates[0]`
9. **Sentence is immutable after commit**: After `commitWord()`, the sentence array never shrinks (except via backspace on the last word)
10. **Dictionary size is preserved**: Loading a dictionary does not filter or modify words (only indexes them)

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Empty digit sequence | Return `[]` (no candidates) |
| Invalid digit (not 0-9, *, #) | Ignore (filter out) |
| Backspace on empty input | No-op (return same state) |
| Commit with no candidates | Raise `Error("No candidates for digit sequence")` |
| Load dictionary twice | Use most recent (or raise warning) |
| Bigram model missing word pair | Fall back to unigram frequency |
| NaN or Infinity scores in Viterbi | Clamp to -Infinity (treat as impossible transition) |

---

## Performance Targets
- Encoding one word: < 1ms
- Decoding 100 candidates from dictionary: < 5ms
- Viterbi re-ranking 20 words: < 50ms
- Push digit (lookup + sorting): < 10ms
- Commit word (re-ranking + UI update): < 100ms
