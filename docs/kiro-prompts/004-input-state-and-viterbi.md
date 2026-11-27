Result of prompt 003: 33 of 34 tests pass. One is left:
  buildIndex() > should create an index from word list with counts
  AssertionError: expected [ 'a', 'b', 'c' ] to deeply equal [ 'a' ]
The test still expects index.get('2') to be ['a']; it must be ['a', 'b', 'c'] (a has count 100, b and c tie at 50). Fix that test first.

Then implement Phase 2 and Phase 3 of .kiro/specs/t9-decoder/tasks.md (tasks 2.1-3.3). Write files only; do not run shell commands (I run the tests and report back). Follow the steering docs.

Before coding, tighten the spec, because the UI will be written against it. Update design.md (sections `bigram-ranker.js` and `input-state.js`) and tasks.md so they say exactly this, then implement it:

src/core/input-state.js — pure functions, never mutate the input state, always return a new object.
  State shape: { digits: string, selected: number, words: Array<{ digits: string, word: string, locked: boolean, punct: string }> }
  - createInputState()
  - currentCandidates(state, index): string[]            // decodeCandidates(state.digits, index), [] when digits is empty
  - pushDigit(state, digit, index)                        // only '2'-'9'; anything else returns the same state. Resets selected to 0.
  - nextCandidate(state, index)                           // selected = (selected + 1) % candidates.length; no-op when there are no candidates
  - commitWord(state, index, model)                       // no-op when digits is empty or there are no candidates. Appends { digits, word: candidates[selected], locked: selected > 0, punct: '' }, clears digits, then re-ranks (see below).
  - cyclePunctuation(state)                               // only when digits is empty and there is at least one word: last word punct cycles '' -> '.' -> ',' -> '?' -> '!' -> ''
  - backspace(state)                                      // digits non-empty: drop last digit, selected = 0. digits empty: if last word has punct, clear punct; else remove the last word. Empty state: no-op.
  - getSentence(state): string                            // words joined by one space, each followed by its punct
  A word is "locked" when the user picked it with the next-candidate key. The user's explicit choice always beats the model: re-ranking must never change a locked word.

src/core/bigram-ranker.js
  Model shape: { unigrams: Map<string, number>, bigrams: Map<string, number> /* key "w1 w2" */, total: number }
  - pairScore(prev, word, model): number                  // log probability with stupid backoff: if count("prev word") > 0 then log(count("prev word") / count(prev)) else log(0.4 * max(count(word), 1) / total). prev === null (sentence start) uses log(max(count(word), 1) / total).
  - viterbiRerank(lattice, model): string[]               // lattice: string[][], candidates per position in unigram order (a locked position has exactly one candidate). Returns one word per position maximising the sum of pairScore. Ties go to the lower candidate index. Empty lattice returns [].
  - pathScore(words, model): number                       // sum of pairScore along a path; exported so tests can compare paths
  commitWord builds the lattice from every committed word (top 8 candidates of its digits, or just [word] when locked) and replaces each unlocked word with the Viterbi choice. Digits never change.

Tests (vitest + fast-check), one `it` per property, named "Property N: ...":
  tests/core/input-state.test.js
  - unit tests for every function above, including each no-op case
  - Property 5: backspace(pushDigit(S, d)) deep-equals S with selected reset to 0, for any reachable S and valid d
  - Property 8: when selected is 0 and the sentence was empty, commitWord appends candidates[0]
  - Property 9: commitWord increases words.length by exactly 1 or is a no-op
  - Property 11 (new, add to design.md): a locked word is never changed by any later sequence of key presses other than backspace removing it
  - Property 12 (new): for any sequence of key presses, encodeWord(w.word) === w.digits for every committed word
  tests/core/bigram-ranker.test.js
  - unit test with a tiny hand-made model where context flips the choice: digits 4663 with candidates ['good', 'home'] after 'at' must become 'home' when the model has bigram "at home"
  - Property 6: every word returned by viterbiRerank comes from the candidate list at its position
  - Property 7: viterbiRerank is deterministic
  - Property 13 (new, add to design.md): optimality — for small random lattices (up to 4 positions, up to 3 candidates each) pathScore(viterbiRerank(lattice, model)) is >= the pathScore of every path found by brute-force enumeration (allow 1e-9 tolerance)
  Generate reachable states by folding a random array of key presses ('2'-'9', '*', '0', '#', '1') over createInputState() with a small generated dictionary.

Tick the finished checkboxes in tasks.md. Do not touch src/ui/.
