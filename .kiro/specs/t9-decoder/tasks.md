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
- [ ] **Code**: Write `src/core/input-state.js` with:
  - `createInputState(): InputState` — Initialize empty state
  - Data structure: `{ currentDigits, candidates, selectedIndex, sentence, sentenceCandidates }`
- [ ] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Initial state is empty (R4)
  - Ref: **Requirement 4** (Backspace prerequisites)

### 2.2 Implement `pushDigit()` and `nextCandidate()`
- [ ] **Code**: Extend `input-state.js` with:
  - `pushDigit(state, digit, dictionary, frequency): InputState` — Add digit, update candidates
  - `nextCandidate(state): InputState` — Rotate candidate selection (R6)
  - Handle invalid digits silently (filter out)
- [ ] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Push valid digit, candidates update (R1)
  - Unit test: Next candidate wraps around (R6)
  - Unit test: Push invalid digit is no-op (R1 edge case)
  - Property test: After n `pushDigit()` calls, `state.currentDigits.length == n` (Property 5 precursor)
  - Ref: **Requirement 1, 6**

### 2.3 Implement `backspace()`
- [ ] **Code**: Extend `input-state.js` with:
  - `backspace(state): InputState` — Delete last digit; if empty, delete last committed word
  - Handle edge case: backspace at start of sentence is no-op (R4)
- [ ] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Backspace removes last digit (R4)
  - Unit test: Backspace on empty buffer removes last word (R4)
  - Unit test: Backspace at sentence start is no-op (R4)
  - Property test: `backspace()` is inverse of `pushDigit()` within a word (Property 5)
  - Ref: **Requirement 4** (Backspace)

---

## Phase 3: Sentence Commitment & Re-Ranking

### 3.1 Implement `commitWord()`
- [ ] **Code**: Extend `input-state.js` with:
  - `commitWord(state, bigrams?, frequency?): InputState` — Finalize current word, clear buffer
  - Add first candidate to sentence; raise error if no candidates (R5)
  - Single-word case: no re-ranking (R3)
- [ ] **Tests**: `tests/core/input-state.test.js`
  - Unit test: Commit selects first candidate (R5)
  - Unit test: Commit with no candidates raises error (R5)
  - Unit test: Commit clears digit buffer (R5)
  - Unit test: Single-word sentence does not re-rank (R3)
  - Property test: `getSentence(commitWord(S)).split(" ").length == S.sentence.length + 1` (Property 9)
  - Ref: **Requirement 5** (Commit Word)

### 3.2 Implement Viterbi Re-Ranking
- [ ] **Code**: Write `src/core/bigram-ranker.js` with:
  - `viterbiRerank(sentence, candidates, bigrams): [...]` — DP-based re-ranking (R3)
  - `computePairScore(word1, word2, bigrams, unigramFreq): number` — Bigram/unigram fallback (R3)
  - DP table: `dpTable[wordIdx][candidateIdx] = { score, prevCandidate }`
  - Backtracking to reconstruct path
- [ ] **Tests**: `tests/core/bigram-ranker.test.js`
  - Unit test: Viterbi returns same number of words as input (R3)
  - Unit test: Selected candidates are valid (exist in input lattice) (R3)
  - Unit test: Bigram fallback to unigram (R3)
  - Unit test: Score improves (or stays same) after re-ranking (R3)
  - Property test: Viterbi is deterministic (Property 7)
  - Property test: Digit sequences are preserved post-Viterbi (Property 6)
  - Property test: Viterbi score >= best unigram path (Property 7)
  - Ref: **Requirement 3** (Re-Rank with Bigrams)

### 3.3 Integrate `commitWord()` with Viterbi
- [ ] **Code**: Extend `input-state.js` `commitWord()` to call `viterbiRerank()` for multi-word sentences
  - Build candidates lattice from committed words
  - Apply Viterbi if sentence length ≥ 2
  - Update `sentenceCandidates` field
- [ ] **Tests**: `tests/core/input-state.test.js`
  - Integration test: Multi-word commit triggers re-ranking (R3)
  - Integration test: `getSentence()` returns top-ranked path (R3)
  - Ref: **Requirement 3, 5**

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
5. 1.1 & 3.3 → 4.1 & 4.2 (data loading tested with real dict)
6. 4.2 → 5.1–5.3 (property tests use real data)
7. 5.3 → 6.1 (integration test validates all features)

---

## Verification Checklist
- [ ] All 10 Correctness Properties verified by tests
- [ ] All 6 Requirements satisfied by corresponding tasks
- [ ] Performance targets met (profile in 6.2)
- [ ] No runtime dependencies (only dev: vitest, fast-check)
- [ ] All errors described in Error Handling table tested
- [ ] Code review: naming, structure, error messages, comments
