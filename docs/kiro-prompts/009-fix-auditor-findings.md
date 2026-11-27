The custom agent test-auditor (.kiro/agents/test-auditor.json) reviewed the tests; its full report is in docs/kiro-prompts/008-result-test-auditor.txt. Read the report and fix what it found. Write files only; do not run shell commands.

- tests/core/input-state.test.js "Property 12" is a hand-written example: make it a real fast-check property (fold random key presses over createInputState() with a generated dictionary; every committed word w satisfies encodeWord(w.word) === w.digits).
- tests/core/bigram-ranker.test.js "Property 7" is a single hard-coded lattice: generate random lattices and models, call viterbiRerank twice, expect equal results.
- tests/core/bigram-ranker.test.js has a test labelled "Property 8" that is not Property 8 of design.md: rename it to a plain unit test.
- Fix anything else the report lists as a mismatch.
Do not change files under src/.
