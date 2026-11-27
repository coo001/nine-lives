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
  '6': 'mno', '7': 'pqrs', '8': 'tuv', '9': 'wxyz'
};

const CONTROL_KEYS = {
  '0': 'space', '1': 'punctuation', '*': 'next', '#': 'backspace'
};
```

**Error Handling:**
- `encodeWord()` skips characters not in a-z/A-Z (spaces, punctuation, digits, control keys)
- `decodeCandidates()` raises `Error("Digit sequence not found")` only if dictionary is null/undefined
- Invalid digit characters in the digit sequence are ignored (filtered out before lookup)

---

### `bigram-ranker.js`
Viterbi-based sentence re-ranking using bigrams. Pure functions; never mutate inputs.

**Model Shape:**
```javascript
{
  unigrams: Map<string, number>,        // word → frequency count
  bigrams: Map<string, number>,         // "word1 word2" → frequency count
  total: number                         // total unigram count (for normalization)
}
```

**Exports:**
- `pairScore(prev: string | null, word: string, model): number` — Log-probability of a bigram transition
  - If prev is null (sentence start), return `log(max(model.unigrams.get(word), 1) / model.total)`
  - If prev is a word and count("prev word") > 0, return `log(count("prev word") / count(prev))`
  - Otherwise (stupid backoff), return `log(0.4 * max(count(word), 1) / model.total)`
  - Ties are ordered by candidate index (lower index = higher priority)

- `viterbiRerank(lattice: string[][], model): string[]` — Compute highest-scoring path through candidate lattice
  - lattice[i] = list of candidates for position i (in unigram order)
  - locked position has exactly one candidate (do not reorder)
  - Return one word per position, maximizing sum of pairScore from position to position
  - Empty lattice returns []

- `pathScore(words: string[], model): number` — Sum of pairScore along a path (exported for testing)

**Algorithm (Viterbi):**
1. Initialize DP[0][j] = pairScore(null, lattice[0][j]) for each candidate j
2. For i = 1 to len(lattice)-1:
   - For each candidate j in lattice[i]:
     - For each candidate k in lattice[i-1]:
       - DP[i][j] = max(DP[i-1][k] + pairScore(lattice[i-1][k], lattice[i][j]))
3. Backtrack from highest DP[len-1][*] to reconstruct path
4. Return selected words in position order

**Error Handling:**
- If bigram or unigram missing, fall back per pairScore logic (no error)
- If lattice is empty, return []
- NaN or Infinity scores are treated as -Infinity (impossible)

---

### `input-state.js`
Pure functions for user input state: digit buffer, committed sentence, word selection. Never mutate the input state; always return a new object.

**State Shape:**
```javascript
{
  digits: string,                       // digits being typed for current word (e.g., "2663")
  selected: number,                     // index of selected candidate (0-based)
  picked: boolean,                      // true if user pressed next-candidate for the current word
  words: Array<{
    digits: string,                     // T9 encoding of this word
    word: string,                       // the committed word
    locked: boolean,                    // true if user explicitly selected it (never re-rank)
    punct: string                       // trailing punctuation: '', '.', ',', '?', '!'
  }>
}
```

**Exports:**
- `createInputState(): InputState` — Initialize empty state: `{ digits: '', selected: 0, picked: false, words: [] }`

- `currentCandidates(state: InputState, index: Map, model): string[]` — Return candidates for state.digits ordered by context
  - Call `decodeCandidates(state.digits, index)` to get base candidates
  - Apply stable sort by descending pairScore(previousWord, candidate, model), where previousWord is the last committed word (null if none)
  - Without a model (null/undefined), keep the index order
  - Return empty array if digits is empty
  - Always returns a permutation of decodeCandidates(state.digits, index)

- `pushDigit(state: InputState, digit: string, index: Map): InputState` — Add digit to buffer
  - If digit is not in '2'-'9', return state unchanged
  - Append digit to state.digits
  - Set selected = 0 and picked = false
  - Return new state with updated digits and candidates

- `nextCandidate(state: InputState, index: Map, model): InputState` — Rotate candidate selection
  - Get candidates = currentCandidates(state, index, model)
  - If no candidates, return state unchanged
  - Set selected = (selected + 1) % candidates.length
  - Set picked = true
  - Return new state

- `commitWord(state: InputState, index: Map, model, options = {}): InputState` — Finalize current word and re-rank
  - If digits is empty or currentCandidates is empty, return state unchanged
  - Get candidates = currentCandidates(state, index, model)
  - Append `{ digits: state.digits, word: candidates[selected], locked: picked, punct: '' }` to words
  - Clear digits to '' and set picked = false
  - If words.length >= 2, re-rank the sentence:
    - Build lattice: each word's lattice entry is [word] if locked, else top-8 candidates for its digits
    - Compute keepScore = pathScore(words exactly as they are, model)
    - Call viterbiRerank(lattice, model) to get ranked words
    - Compute viterbiScore = pathScore(rankedWords, model)
    - Only adopt Viterbi ranking if viterbiScore - keepScore >= reviseMargin (from options or DEFAULT_REVISE_MARGIN)
    - If adopted: replace each unlocked word with its Viterbi choice
    - If not adopted: keep words exactly as committed
  - Return new state

- `cyclePunctuation(state: InputState): InputState` — Cycle punctuation on last word
  - If digits is not empty or words is empty, return state unchanged
  - Cycle last word's punct: '' → '.' → ',' → '?' → '!' → ''
  - Return new state

- `backspace(state: InputState): InputState` — Delete last character or word
  - If digits is not empty: remove last digit, set selected = 0, return new state
  - Else if words is not empty:
    - If last word's punct is not empty: clear punct, return new state
    - Else remove last word from words array, return new state
  - Else no-op

- `getSentence(state: InputState): string` — Render full sentence
  - Join words by space, each followed by its punct
  - Example: `{ words: [{ word: 'hello', punct: '' }, { word: 'world', punct: '.' }] }` → "hello world."

**Revise Margin:**
- Export constant: `DEFAULT_REVISE_MARGIN = 1.0` (natural log units)
- Purpose: Threshold for adopting Viterbi re-ranking. Only adopt the Viterbi path if the improvement over keeping words unchanged exceeds this margin.
- Rationale: For users with limited control (e.g., one switch), the cost of discovering a silently broken word is high; each keypress to fix it is expensive. A margin requires clear evidence of improvement before rewriting.
- Configuration:
  - `reviseMargin = 1.0` (default): "1.0 nats of improvement required" ≈ 36% probability improvement
  - `reviseMargin = 0`: "any improvement is enough" (old aggressive behavior)
  - `reviseMargin = Infinity`: "never rewrite earlier words" (strict conservative mode)

**Correctness Properties:**
- A word is "locked" when picked = true at commitWord time (user made an explicit choice). Re-ranking never changes locked words.
- For every committed word w, encodeWord(w.word) === w.digits
- Backspace and pushDigit are inverses (within a word)
- currentCandidates(state, index, model) is a permutation of decodeCandidates(state.digits, index) (Property 14)
- When selected === 0 and sentence was empty, commitWord appends currentCandidates(state, index, model)[0] (Property 8 restated)
- A word committed after the user pressed next-candidate is locked; a word committed without it is not (Property 15)
- **Property 16** (new): With reviseMargin = Infinity, for any sequence of key presses, no committed word ever changes after it is committed (conservative correctness).
- **Property 17** (new): For any reachable state and any finite reviseMargin >= 0, if commitWord changed at least one earlier word then pathScore(viterbiPath) - pathScore(keepScore) >= reviseMargin - 1e-9 (evidence tracking: if a rewrite happened, the evidence met the threshold).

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
5. **Backspace is an inverse of pushDigit**: For any state S and digit D (where S.digits non-empty), `backspace(pushDigit(S, D)).digits === S.digits` and `backspace(pushDigit(S, D)).selected === 0`
6. **Viterbi preserves candidates**: Every word in viterbiRerank result appears in the corresponding lattice position
7. **Viterbi is deterministic**: For the same lattice and model, Viterbi always selects the same path
8. **First candidate is committed**: When selected === 0 and sentence was empty, commitWord appends candidates[0]
9. **Commit increases sentence**: commitWord increases words.length by 1 (unless no-op)
10. **Locked words never change**: A word with locked === true is never changed by any later keypress sequence other than backspace removing it (Property 11)
11. **Digits match committed words**: For any sequence of keypresses, encodeWord(w.word) === w.digits for every committed word (Property 12)
12. **Viterbi optimality**: For small random lattices, pathScore(viterbiRerank(lattice, model)) >= pathScore of every path found by brute-force (Property 13)
13. **Conservative: Infinity margin**: With reviseMargin = Infinity, for any sequence of key presses, no committed word ever changes after it is committed (Property 16)
14. **Evidence-based rewriting**: For any reachable state and any finite reviseMargin >= 0, if commitWord changed at least one earlier word then pathScore(viterbiPath) - pathScore(keepScore) >= reviseMargin - 1e-9 (Property 17)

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
| Viterbi path score meets reviseMargin | Adopt Viterbi ranking; replace unlocked words |
| Viterbi path score below reviseMargin | Keep words exactly as committed; skip rewriting |

---

## Performance Targets
- Encoding one word: < 1ms
- Decoding 100 candidates from dictionary: < 5ms
- Viterbi re-ranking 20 words: < 50ms
- Push digit (lookup + sorting): < 10ms
- Commit word (re-ranking + UI update): < 100ms

