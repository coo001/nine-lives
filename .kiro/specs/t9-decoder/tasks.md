# T9 Decoder — Implementation Tasks

## Phase 1: Core Encoding & Decoding

### 1.1 Implement `encodeWord()` and `decodeCandidates()`
- [x] **Code**: Write `src/core/t9-decoder.js` with:
  - `DIGIT_TO_LETTERS` constant
  - `encodeWord(word): string` — Maps each letter to its digit; returns digit sequence
  - `decodeCandidates(digits, dictionary): [string, ...]` — Linear search or trie lookup
  - Handle edge cases: empty string, non-alphabetic characters, uppercase/lowercase
- [x] **Tests**: `tests/core/t9-decoder.test.js`
  - Unit tests for `encodeWord()` (R1 accuracy)
  - Unit tests for `decodeCandidates()` (R1 coverage)
  - Property test: For every dictionary word, `decodeCandidates(encodeWord(word), dict)` includes that word (Property 2)
  - Property test: `encodeWord()` is deterministic (Property 1)
  - Ref: **Requirement 1** (Decode Digit Sequences)

### 1.2 Implement Frequency Sorting
- [x] **Code**: Extend `t9-decoder.js` with:
  - `decodeCandidatesWithFrequency(digits, dictionary, frequency): [string, ...]` — Sort by descending frequency
  - Fallback to alphabetical for tied frequencies
- [x] **Tests**: `tests/core/t9-decoder.test.js`
  - Unit test: Verify sorting by frequency (high → low)
  - Unit test: Tie-breaking (alphabetical order)
  - Property test: If freq(A) > freq(B), then A appears before B in results (Property 4)
  - Ref: **Requirement 2** (Rank by Frequency)

---

## Phase 2: Sentence State & Backspace

### 2.1 Implement `InputState` and `createInputState()`
- [x] **Code**: Write `src/core/input-state.js` with:
  - `createInputState(): InputState` — Initialize empty state: `{ digits: '', selected: 0, words: [] }`
  - State shape: `{ digits: string, selected: number, words: Array<{ digits, word, locked, punct }> }`
- [x] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Initial state is empty (no digits, no words)
  - Ref: **Requirement 4** (Backspace prerequisites)

### 2.2 Implement `pushDigit()` and `nextCandidate()`
- [x] **Code**: Extend `input-state.js` with:
  - `currentCandidates(state, index, model): string[]` — Return candidates for state.digits sorted by context (descending pairScore with previousWord)
  - `pushDigit(state, digit, index): InputState` — Add digit to buffer if '2'-'9', else no-op; resets selected to 0 and picked to false
  - `nextCandidate(state, index, model): InputState` — Rotate candidate: selected = (selected + 1) % candidates.length; sets picked = true; no-op if no candidates
- [x] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Push valid digit, candidates update (R1)
  - Unit test: Next candidate wraps around and sets picked (R6)
  - Unit test: Push invalid digit is no-op (R1 edge case)
  - Unit test: pushDigit clears picked flag (R1)
  - Property test: Property 5 — backspace(pushDigit(S, d)) === S with selected=0 (within-word case)
  - Ref: **Requirement 1, 6**

### 2.3 Implement `backspace()` and `cyclePunctuation()`
- [x] **Code**: Extend `input-state.js` with:
  - `cyclePunctuation(state): InputState` — Only when digits empty and words non-empty: last word punct cycles '' → '.' → ',' → '?' → '!' → ''
  - `backspace(state): InputState` — 
    - If digits non-empty: drop last digit, selected = 0
    - Else if words non-empty: if last word's punct non-empty, clear punct; else remove last word
    - Else no-op
- [x] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Backspace removes last digit (R4)
  - Unit test: Backspace on empty buffer removes last word (R4)
  - Unit test: Backspace with punct clears punct first (R4)
  - Unit test: Backspace at sentence start is no-op (R4)
  - Unit test: Cycle punctuation rotates through all five states (R4)
  - Property test: Property 5 — backspace(pushDigit(S, d)) deep-equals S with selected=0, for any reachable S and valid d
  - Ref: **Requirement 4** (Backspace)

---

## Phase 3: Sentence Commitment & Re-Ranking

### 3.1 Implement `commitWord()` and `getSentence()`
- [x] **Code**: Extend `input-state.js` with:
  - `getSentence(state): string` — Join words by space, each followed by its punct
  - `commitWord(state, index, model): InputState` — 
    - If digits empty or no candidates: no-op
    - Append `{ digits: state.digits, word: candidates[selected], locked: picked, punct: '' }` to words
    - Clear digits to '' and set picked = false
    - If words.length >= 2: re-rank via viterbiRerank (see 3.3)
- [x] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Commit selects currentCandidates[selected] (R5)
  - Unit test: Commit with no candidates is no-op (R5)
  - Unit test: Commit clears digit buffer (R5)
  - Unit test: Commit locks when picked = true (R5)
  - Unit test: Commit does not lock when picked = false (R5)
  - Unit test: Single-word sentence does not re-rank (R3)
  - Unit test: getSentence joins words correctly (R5)
  - Property test: Property 8 — when selected is 0 and sentence was empty, commitWord appends currentCandidates(state, index, model)[0]
  - Property test: Property 9 — commitWord increases words.length by exactly 1 or is a no-op
  - Property test: Property 14 — currentCandidates(state, index, model) is a permutation of decodeCandidates(state.digits, index)
  - Property test: Property 15 — a word committed after nextCandidate is locked; without is not
  - Property test: Property 9 — commitWord increases words.length by exactly 1 or is a no-op
  - Ref: **Requirement 5** (Commit Word)

### 3.2 Implement Viterbi Re-Ranking (`bigram-ranker.js`)
- [x] **Code**: Write `src/core/bigram-ranker.js` with:
  - Model shape: `{ unigrams: Map<string, number>, bigrams: Map<string, number> /* "w1 w2" */, total: number }`
  - `pairScore(prev: string | null, word: string, model): number` — Log-probability with stupid backoff
    - If prev === null: `log(max(count(word), 1) / total)`
    - Else if count("prev word") > 0: `log(count("prev word") / count(prev))`
    - Else (stupid backoff): `log(0.4 * max(count(word), 1) / total)`
  - `viterbiRerank(lattice: string[][], model): string[]` — DP-based path finding
    - lattice[i] = candidates for position i (locked position has exactly one candidate)
    - Return words maximizing sum of pairScore; ties broken by lower candidate index
    - Empty lattice returns []
  - `pathScore(words: string[], model): number` — Sum of pairScore along a path (exported for testing)
- [x] **Tests**: `tests/core/bigram-ranker.test.js`
  - Unit test: Hand-made model where context flips choice (digits 4663 after 'at' becomes 'home' not 'good')
  - Unit test: viterbiRerank returns correct number of words
  - Unit test: All returned words exist in lattice
  - Unit test: Locked positions stay locked
  - Property test: Property 6 — every word from viterbiRerank comes from its lattice position
  - Property test: Property 7 — viterbiRerank is deterministic
  - Property test: Property 13 — optimality for small random lattices (pathScore >= brute-force, 1e-9 tolerance)
  - Ref: **Requirement 3** (Re-Rank with Bigrams)

### 3.3 Integrate `commitWord()` with Viterbi
- [x] **Code**: Extend `commitWord()` in `input-state.js` to:
  - After appending word to words, if words.length >= 2:
    - Build lattice: each word's entry is [word] if locked, else top-8 candidates for its digits
    - Call `viterbiRerank(lattice, model)` to get ranked words
    - Replace each unlocked word with the Viterbi choice; keep locked words
  - Digits never change during re-ranking
- [x] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Multi-word commit triggers re-ranking (R3)
  - Unit test: Locked words never change after re-ranking (R3, Property 11)
  - Unit test: getSentence() returns top-ranked path (R3)
  - Integration test: Type "hello" (43556), commit, type "world" (96753), commit → see re-ranked sentence
  - Ref: **Requirement 3, 5**

### 3.1a Implement Revise Margin for Evidence-Based Rewriting
- [ ] **Code**: Extend `input-state.js` with:
  - Export constant: `DEFAULT_REVISE_MARGIN = 1.0` (natural log units)
  - Update `commitWord(state, index, model, options = {})` signature to accept options parameter
  - Read `options.reviseMargin` (default: DEFAULT_REVISE_MARGIN)
  - After appending word to words, if words.length >= 2:
    - Build lattice as before
    - Compute keepScore = pathScore(words exactly as they are—use the newly appended word unchanged, all earlier words unchanged, model)
    - Compute viterbiScore = pathScore(viterbiRerank(lattice, model), model)
    - Only adopt Viterbi ranking if `viterbiScore - keepScore >= reviseMargin`
    - If adopted: replace unlocked words with Viterbi choices
    - If not adopted: keep words exactly as committed (no rewriting)
  - Export DEFAULT_REVISE_MARGIN for testing
- [ ] **Tests**: `tests/core/input-state.test.js` (add two property-based and two hand-checked unit tests)
  - **Property 16**: With reviseMargin = Infinity, for any sequence of key presses (any reachable state, any sequence of digits pushed and committed), no committed word ever changes after it is committed (conservative correctness). Use fast-check to generate random key press sequences and verify no word mutation.
  - **Property 17**: For any reachable state and any finite reviseMargin >= 0, if commitWord changed at least one earlier word then pathScore(viterbiPath) - pathScore(keepScore) >= reviseMargin - 1e-9 (evidence tracking: if a rewrite happened, the evidence met or exceeded the threshold). Generate random states and margins; verify constraint holds.
  - **Hand-checked unit test 1 (below margin)**: Tiny model (3 words, hand-designed bigrams). Commit a third word such that the Viterbi path would rewrite an earlier word, but the score improvement is below the margin. Compute both keepScore and viterbiScore by hand; write them in comments. Assert that the earlier word is NOT changed.
  - **Hand-checked unit test 2 (above margin)**: Same tiny model. Commit a third word such that the Viterbi improvement is above the margin. Compute both scores by hand. Assert that the earlier word IS changed to the Viterbi choice.
  - Ref: **Requirement 5a** (Revise Only on Clear Evidence)

---

## Phase 4: Data Loading & Integration

### 4.1 Load Dictionary & Bigrams
- [ ] **Code**: Write `src/data/loader.js` with:
  - `loadDictionary(url): Promise<Map>` — Fetch and parse dictionary JSON
  - `loadBigrams(url): Promise<Map>` — Fetch and parse bigram JSON
  - Cache in memory after first load
  - Handle network errors gracefully
- [ ] **Tests**: `tests/core/data-loader.test.js`
  - Mock fetch; test load success and error handling
  - Ref: Design doc (Data Format)

### 4.2 Choose & Integrate Data Source
- [ ] **Data**: Decide on dictionary and bigram corpus (flagged as open question)
  - License check: Confirm CC0, MIT, Apache 2.0, or equivalent
  - Attribution in `DATA_SOURCES.md` at repo root
- [ ] **Build**: Create `public/data/dictionary.json` and `public/data/bigrams.json` with correct format
- [ ] **Tests**: Spot-check with a few known words (manual verification)
  - Ref: Design doc (Dictionary, Bigram, License Question)

---

## Phase 5: Property-Based Testing (Fast-Check)

### 5.1 Property Tests for Encoding/Decoding
- [ ] **Tests**: `tests/core/t9-decoder.properties.test.js`
  - **Property 1**: `forall(word: string), encodeWord(word) is deterministic`
  - **Property 2**: `forall(word ∈ dict), word ∈ decodeCandidates(encodeWord(word))`
  - **Property 3**: `forall(word ∉ dict), word ∉ decodeCandidates(encodeWord(word))`
  - Run with 100-1000 iterations; shrink on failure

### 5.2 Property Tests for Backspace & State
- [ ] **Tests**: `tests/core/input-state.properties.test.js`
  - **Property 5**: `pushDigit(S, D); backspace() ≈ S` (within-word case)
  - **Property 8**: `commitWord(S).sentence[-1] == S.candidates[0]`
  - **Property 9**: Sentence length increases by 1 after commit

### 5.3 Property Tests for Viterbi
- [ ] **Tests**: `tests/core/bigram-ranker.properties.test.js`
  - **Property 6**: Digit sequences unchanged post-Viterbi
  - **Property 7**: Viterbi is deterministic
  - **Property 10**: Dictionary size is immutable

---

## Phase 6: Integration & Documentation

### 6.1 End-to-End Test
- [ ] **Tests**: `tests/core/integration.test.js`
  - User flow: Type "hello" (43556), press space, next word "world" (96753), press space, see re-ranked sentence
  - User flow: Type digit, press backspace, type different digit, commit
  - User flow: Type ambiguous sequence (e.g., "2"), cycle candidates with `*`
  - Ref: All Requirements

### 6.2 Performance Profiling
- [ ] **Code**: Add timing markers in core functions (Dev notes, not production)
  - Verify encoding < 1ms, decoding < 5ms, Viterbi < 50ms per requirements
  - Profile with dictionary + bigrams of realistic size
- [ ] **Tests**: Perf benchmarks (Jest/vitest perf mode if available)

### 6.3 Final Documentation
- [ ] **Docs**: Update README.md with algorithm overview and examples
- [ ] **Docs**: Add inline comments to Viterbi and DP table (non-obvious parts only)
- [ ] **Docs**: Confirm all tasks reference requirement numbers

---

## Task Dependencies
1. 1.1 & 1.2 → 2.1 (need dict lookups)
2. 2.1 → 2.2 → 2.3 (sequential state building)
3. 2.3 → 3.1 (backspace must work before commit)
4. 3.1 → 3.2 → 3.3 (integrate Viterbi after basic commit works)
5. 3.3 → 3.1a (revise margin builds on integrated Viterbi)
6. 1.1 & 3.1a → 4.1 & 4.2 (data loading tested with real dict)
7. 4.2 → 5.1–5.3 (property tests use real data)
8. 5.3 → 6.1 (integration test validates all features)

---

## Verification Checklist
- [ ] All 17 Correctness Properties verified by tests (including Properties 16 & 17 for revise margin)
- [ ] All 6 Requirements + 5a satisfied by corresponding tasks
- [ ] Performance targets met (profile in 6.2)
- [ ] No runtime dependencies (only dev: vitest, fast-check)
- [ ] All errors described in Error Handling table tested
- [ ] Code review: naming, structure, error messages, comments
- [ ] Revise margin tested with Infinity (no rewrites), 0 (aggressive), and 1.0 (default)
- [ ] Hand-checked arithmetic for both above-margin and below-margin test cases

