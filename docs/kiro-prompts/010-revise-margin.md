Spec change for .kiro/specs/t9-decoder, driven by a measurement. Write files only; do not run shell commands. Update requirements.md, design.md and tasks.md first, then code and tests.

Measurement (scripts/context-experiment.mjs, 60 everyday sentences, 269 words; output saved in docs/kiro-prompts/010-before-context-experiment.txt): context cut "next" presses from 57 to 21, but in 2 sentences it rewrote a word that was already right ("be good to her" became "be gone to her", "it is good to be home" likewise). For a person who types with one switch, silently breaking a correct word costs far more than one extra press. So rewriting an earlier word must need clear evidence.

New rule (Requirement: "Revise only on clear evidence"):
- src/core/input-state.js exports DEFAULT_REVISE_MARGIN = 1.0 (natural-log units).
- commitWord(state, index, model, options = {}) reads options.reviseMargin (default DEFAULT_REVISE_MARGIN).
- After appending the new word, compute keepScore = pathScore(the words exactly as they are, model) and the Viterbi path as before. Adopt the Viterbi path only if it differs and pathScore(viterbiPath) - keepScore >= reviseMargin. Otherwise keep every earlier word unchanged.
- reviseMargin = Infinity means earlier words are never rewritten; reviseMargin = 0 is the old behaviour.
- Everything else stays: the new word is what was highlighted, locked words never change, digits never change.

Tests in tests/core/input-state.test.js (fast-check, generate the model as well as the keys, one `it` per property):
- Property 16: with reviseMargin = Infinity, for any sequence of key presses, no committed word ever changes after it is committed.
- Property 17: for any reachable state and any finite reviseMargin >= 0, if commitWord changed at least one earlier word then pathScore(words after) - pathScore(earlier words as they were + the new word) >= reviseMargin - 1e-9.
- One hand-checked unit test with a tiny model where the gain is below the margin (word stays) and one where it is above (word changes). Write the arithmetic of both scores in a comment.
Add Properties 16 and 17 to design.md "Correctness Properties".
