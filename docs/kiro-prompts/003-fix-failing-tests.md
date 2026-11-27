I ran `npm test` on your work from tasks 1.1-1.2: 25 pass, 9 fail. The full failure list is in docs/kiro-prompts/002-result-test-failures.txt. Please read it, then fix both the code and the tests. Write files only; do not run shell commands (I run the tests and report back).

My diagnosis, please verify it against the spec before changing anything:

A. Bug in src/core/t9-decoder.js (code is wrong, spec is right). DIGIT_TO_LETTERS also contains '0', '1', '*' and '#', so LETTER_TO_DIGIT maps space and punctuation to digits and encodeWord("a b c") returns "21212" instead of skipping the spaces. A space is also listed under both '0' and '1', which breaks the bidirectional mapping. Fix: DIGIT_TO_LETTERS must contain only the letter keys 2-9 (a-z). Put the non-letter keys in a separate exported constant (for example CONTROL_KEYS = { '1': 'punctuation', '0': 'space', '*': 'next', '#': 'backspace' }). encodeWord must skip every character that is not a-z/A-Z. decodeCandidates must drop every character that is not 2-9 before the lookup.

B. Wrong expectations in tests/core/t9-decoder.test.js (tests are wrong):
   - encodeWord('a b c') and encodeWord('a1b2c') must equal '222' (a, b and c are all on key 2), not '212223'.
   - buildIndex: 'a', 'b', 'c' all encode to '2', so index.get('2') is ['a', 'b', 'c'] (count desc, then alphabetical); there is no '22' entry.
   - "break ties alphabetically": 'bad', 'ace', 'add' are three-letter words, so their key is '223', not '23'. Same for 'bat' (228), 'ant' (268), 'add' (233): pick words that really share one digit sequence, e.g. 'bat', 'cat', 'act' all = '228', and expect ['act', 'bat', 'cat'].
   - fast-check has no `fc.alpha`. Generate lowercase words with fc.stringMatching(/^[a-z]{1,8}$/). Also fc.integer takes an object: fc.integer({ min: 1, max: 100 }).

C. While you are there, make Properties 1-4 from design.md "Correctness Properties" explicit, one `it` per property, each named "Property N: ..." and each using fc.assert with a generated dictionary.

Then update .kiro/specs/t9-decoder/design.md if the DIGIT_TO_LETTERS change contradicts anything written there, and add one line to .kiro/steering/tech.md under testing: "Check every expected value in a test by hand against the keypad table before writing it."
