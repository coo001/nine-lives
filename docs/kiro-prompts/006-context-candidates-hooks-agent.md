Result of prompt 005: 155 of 156 tests pass. scanner.js and press-filter.js match the spec. The one failure is, for the third time, a hand-written expected value that is wrong:
  press-filter > acceptPress() > should accept same key after minGapMs   expected false to be true
The third press at 400 ms comes only 100 ms after the accepted press at 300 ms, so it must be rejected. Fix the test.

Write files only; do not run shell commands. Four parts.

PART 1 — spec change in .kiro/specs/t9-decoder (update requirements.md, design.md and tasks.md first, then the code and tests).
While wiring the UI I found a hole in the design I gave you: a word is locked only when selected > 0, so a user can never force the first candidate when context prefers another one, and the word shown while typing can differ from the word that lands after space. New rules:
  - State gains `picked: boolean` (false in createInputState). It becomes true when the user presses next-candidate for the current word. pushDigit and backspace set it back to false.
  - currentCandidates(state, index, model): the candidates for state.digits ordered by context: stable sort, descending pairScore(previousWord, candidate, model), where previousWord is the last committed word (null if none). Without a model (null/undefined) keep the index order. It is always a permutation of decodeCandidates(state.digits, index).
  - nextCandidate(state, index, model): same wrap-around as before over currentCandidates(state, index, model); sets picked = true.
  - commitWord(state, index, model): the new word is currentCandidates(state, index, model)[selected] — what is highlighted is what is committed. locked = picked. During this commit the new word is fixed (its lattice position has exactly that one candidate); viterbiRerank may only revise earlier unlocked words. On later commits the word can be revised unless it is locked. Without a model there is no re-ranking.
  - Keep everything else (cyclePunctuation, backspace on words, getSentence).
  Properties to add or restate in design.md and in tests/core/input-state.test.js (fast-check, one `it` each):
  - Property 8 (restated): for any reachable state with candidates, the last word after commitWord equals currentCandidates(state, index, model)[state.selected]
  - Property 14: currentCandidates(state, index, model) is a permutation of decodeCandidates(state.digits, index), for any model
  - Property 15: a word committed after the user pressed next-candidate is locked; a word committed without it is not
  Keep Properties 5, 9, 11, 12 passing (update them for the new field and the extra model argument).

PART 2 — steering. In .kiro/steering/accessibility.md:
  - Tremor filter: off by default, opt-in at 0.1 / 0.3 / 0.5 s. Reason: double letters ("hello" = 4-3-5-5-6) are legitimate fast repeats of one key, so a default-on filter eats real input. It rejects only a repeat of the same key.
  - Switch scanning: replace "Single press advances; long press selects" with what the switch-scanning spec says (automatic row scan on a timer, one press selects the row, then the key; two passes without a press returns to rows).

PART 3 — agent hooks. Create two hooks in .kiro/hooks/ in Kiro's hook file format:
  a) "audit-test-expectations": when a file matching tests/**/*.test.js is created or edited, ask the agent to re-derive every literal expected value in the changed tests by hand from the keypad table (2 abc, 3 def, 4 ghi, 5 jkl, 6 mno, 7 pqrs, 8 tuv, 9 wxyz) and from the test's own dictionary/timestamps, and to list every mismatch before anything else is done. This exists because the same kind of mistake came back in three rounds in a row (see docs/kiro-prompts/003, 005, 006).
  b) "rebuild-language-data": when scripts/sources.json, scripts/modern-words.txt or scripts/build-data.mjs is edited, ask the agent to run `node scripts/build-data.mjs` and `node scripts/benchmark.mjs`, then update the measurement table in README.md and the book list in DATA_SOURCES.md from the output, never by hand.

PART 4 — custom agent. Create .kiro/agents/test-auditor.json: a read-only reviewer (only the file-read tool allowed, no write, no shell) whose prompt is the audit from hook (a) plus: "also check that each test named 'Property N' really uses fc.assert with generated input and is not a single hand-written example". Give it the steering docs and both specs as resources. Use the Kiro CLI agent config format.
