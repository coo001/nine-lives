Result of prompt 004: 113 of 116 tests pass. I reviewed src/core/input-state.js and src/core/bigram-ranker.js and the code matches the spec. The 3 failures are test mistakes again (same kind as last time: the expected value was not checked against the test dictionary):

  input-state > pushDigit() > should reset selected to 0 when pushing a digit      expected 0 to be greater than 0
  input-state > commitWord() > should mark as locked when selected > 0             expected false to be true
  input-state > Property Tests > Property 11: locked words persist through key presses   expected false to be true

Cause: in testDict the sequences used ('4', '43556') have only one candidate, so nextCandidate wraps back to 0. Use a sequence that has at least two candidates in testDict (add 'good' and 'home' for '4663' if needed). Also:
  - Property 11 is currently a single hand-written example. Make it a real fast-check property: fold a random array of key presses over a state that already holds a locked word; as long as words.length never drops below the locked word's position + 1, that word's `word` and `digits` are unchanged.
  - pushDigit accepts multi-character strings such as '23' because it compares strings with < and >. Accept only a single character matching /^[2-9]$/. Add a unit test.

Part 2 — new spec. Create .kiro/specs/switch-scanning/requirements.md (EARS), design.md (with a "Correctness Properties" section) and tasks.md, then implement it. Write files only; do not run shell commands. Follow .kiro/steering/accessibility.md.

Who it is for: a person who can only operate one switch (one big button, or the space bar). The keypad is scanned row by row; the switch selects.

src/core/scanner.js — pure functions, no timers, no DOM (the UI owns the interval and calls tick).
  layout: string[][]  (rows of key ids, e.g. [['1','2','3'],['4','5','6'],['7','8','9'],['*','0','#'],['speak','copy','clear']]); rows may have different lengths, every row has at least one key.
  State: { phase: 'off' | 'rows' | 'keys', row: number, col: number, passes: number }
  - createScanner()                       // phase 'off'
  - startScan(state)                      // phase 'rows', row 0
  - stopScan(state)                       // phase 'off'
  - tick(state, layout)                   // 'rows': next row, wrapping. 'keys': next key in the row; each time it wraps, passes += 1; after 2 full passes with no selection go back to 'rows' on the same row. 'off': no-op.
  - select(state, layout): { state, pressed: string | null }
                                          // 'rows': enter 'keys' at col 0, passes 0, pressed null. 'keys': pressed = that key id, then back to 'rows' at row 0. 'off': pressed null.
  - highlighted(state, layout): string[]  // ids to outline now: the whole row in 'rows', one key in 'keys', [] when off

src/core/press-filter.js — tremor filter, pure.
  - createPressFilter(minGapMs)
  - acceptPress(filter, key, timeMs): { filter, accepted: boolean }
    A press of the same key that arrives less than minGapMs after the last accepted press of that key is rejected (a tremor double-hit). A different key is always accepted. minGapMs 0 accepts everything.

Tests in tests/core/scanner.test.js and tests/core/press-filter.test.js, one `it` per property named "Property S<n>: ...":
  - S1 reachability: for any generated layout and any key in it, ticks(rowIndex) + select + ticks(colIndex) + select from startScan presses exactly that key
  - S2 bounds: for any random sequence of tick/select events, row and col always point at an existing key
  - S3 a select in 'rows' never presses a key; a select in 'keys' always presses exactly one
  - S4 no trap: from any reachable state, at most (2 * longest row + 1) ticks with no select returns to phase 'rows'
  - S5 for any time-ordered press sequence, two accepted presses of the same key are at least minGapMs apart
  - S6 with minGapMs = 0 every press is accepted
Check every expected value by hand against the layout before writing it (see the testing rule in .kiro/steering/tech.md).
