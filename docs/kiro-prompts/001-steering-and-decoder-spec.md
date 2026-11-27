We are starting a brand-new project in this empty repo for the Kiroween 2026 hackathon (Resurrection category).

Project: "Nine Lives" — T9 predictive text resurrected as an accessibility keyboard. A static web app (no backend, no API keys, works offline) where a user writes English sentences with only nine big letter keys (2-9) plus 1 (punctuation), 0 (space/commit), * (next candidate), # (backspace). Target users: people with hand tremor, one-handed users, and single-switch users. A digit sequence is decoded to word candidates from a frequency dictionary, and every time the user presses space the whole sentence so far is re-ranked with a bigram model (Viterbi over per-word candidates) so earlier ambiguous words can be corrected by context. Input methods: touch, physical digit keys/numpad, and single-switch row/column scanning. The page looks like an old phone LCD (high contrast).

Tech constraints: plain ES modules in the browser, no build step, no runtime dependencies. Core logic lives in pure functions under src/core/ so it can be tested in Node. Tests: vitest + fast-check (property-based tests are important to us). Deployed as static files (GitHub Pages). Language/frequency data must come from sources with a clear open license.

Please do the following by writing files only (do not run shell commands, do not write application code yet):

1. Create steering docs: .kiro/steering/product.md, .kiro/steering/tech.md, .kiro/steering/structure.md, and .kiro/steering/accessibility.md (rules for large targets, tremor debounce, switch scanning, contrast, reduced motion, screen-reader announcements).

2. Create the spec for the first feature, "t9-decoder", in Kiro's standard spec format:
   - .kiro/specs/t9-decoder/requirements.md — user stories with EARS acceptance criteria (WHEN/IF ... THEN the system SHALL ...).
   - .kiro/specs/t9-decoder/design.md — modules, data structures (digit-indexed dictionary, candidate lattice), the Viterbi re-ranking algorithm, data format for the dictionary/bigram files, error handling, and a "Correctness Properties" section listing properties suitable for property-based testing (e.g. any dictionary word encoded to digits must appear among the candidates for that digit sequence; decoding is deterministic; re-ranking never changes the digit sequence of any word; backspace is the inverse of a key press).
   - .kiro/specs/t9-decoder/tasks.md — a numbered checkbox implementation plan, each task referencing requirement numbers, with property-based test tasks next to the code they test.

Keep each file focused and concise. In design.md, flag any open question about the data source license instead of guessing.
