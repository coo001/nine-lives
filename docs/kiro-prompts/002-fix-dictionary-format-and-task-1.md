Two things, following the steering docs and the t9-decoder spec in this repo. Write files only; do not run shell commands (I will run the tests myself and report back).

1. Correction to .kiro/specs/t9-decoder/design.md: the Dictionary format example is wrong. It shows multi-tap entry ("22" -> "b", "222" -> "c"), but T9 is one key press per letter. The index must map the full digit sequence of a word to the words that share it, most frequent first, e.g. "43556" -> ["hello"], "4663" -> ["good", "home", "gone", "hood"], "2" -> ["a"]. Fix the example and any sentence that depends on it. Also add a short note in .kiro/steering/product.md: "T9 = one press per letter; never multi-tap."

2. Implement tasks 1.1 and 1.2 from .kiro/specs/t9-decoder/tasks.md:
   - src/core/t9-decoder.js: DIGIT_TO_LETTERS, LETTER_TO_DIGIT, encodeWord, buildIndex(words: [word, count][]) -> Map<digits, string[]> sorted by count desc then alphabetically, decodeCandidates(digits, index), decodeCandidatesWithFrequency as specified.
   - tests/core/t9-decoder.test.js: unit tests plus fast-check property tests for Properties 1-4 (generate random lowercase word lists with counts as the dictionary).
   - Tick the finished checkboxes in tasks.md.
