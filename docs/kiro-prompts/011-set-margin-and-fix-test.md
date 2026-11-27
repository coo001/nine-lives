Result of prompt 010: 166 of 167 tests pass. Write files only; do not run shell commands.

1. One test is wrong, and the audit hook that ran after you saved the file reported "no mismatches" although it quoted the very line:
   input-state > Hand-checked: score improvement above margin allows rewrite — expected 'home' to be 'good'
   In that tiny model (at 100, good 80, home 90, bigram "at home" 60, "at good" 5) the candidates for 4663 after "at" are ordered by context, so the highlighted and committed word is 'home', not 'good'. Rewrite the test so it really shows a rewrite of an EARLIER word above the margin: first word ambiguous and committed as the frequency winner, second word whose bigram with the other candidate is strong enough that pathScore(viterbi) - keepScore > margin; assert the first word changed. Write both scores in a comment and check them by hand.

2. I ran scripts/margin-sweep.mjs on the 60 experiment sentences (output in docs/kiro-prompts/011-margin-sweep.txt):
   | Revise margin | Careful user: sentences damaged | No "next" at all: sentences right out of 60 |
   | 0 | 2 | 50 |
   | 0.5 | 1 | 51 |
   | 1 | 1 | 51 |
   | 2 | 0 | 47 |
   | 3 | 0 | 46 |
   | Infinity | 0 | 42 |
   Decision: DEFAULT_REVISE_MARGIN = 2.0. It is the smallest margin tried that damages no sentence, and it still gets 47 of 60 right with no "next" press (42 without any rewriting). Change the constant in src/core/input-state.js, and record this table and the decision in design.md under a heading "Revise margin: measured choice". Update any test that assumes 1.0.
