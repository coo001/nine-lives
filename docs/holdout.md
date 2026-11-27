# Holdout check of the revise margin (2026-11-28)

The revise margin (2.0) was chosen on the same sixty sentences it was first reported on. This is a second, separate check on sentences that were never used to choose anything.

- Sentences: `src/data/holdout-sentences.js`, sixty everyday sentences (292 words) written by hand on 2026-11-28, after the margin was fixed. sha256 of the file at the first run: `dd4b782ebb75525be9898c0830b7f0246a978b905b564cd3c9e11f2fcdb096f4`.
- Rule written before the first run: a sentence could be replaced only if a word was missing from the dictionary. None was. Before the first run, two sentences that also appear in the 20-sentence benchmark were replaced ("please open the door", "i will be there soon"); the script now checks this overlap and reports 0.
- Script: `node scripts/holdout-experiment.mjs` (hand-written, not by Kiro). The first run of the script had a bug in the classic-T9 row (it picked candidates with context but committed without it, which showed false damage); after the fix, the numbers below. Nothing in the app was changed.
- The margin was not re-tuned after seeing these results.

| Method | "next" presses (careful user) | Correct words later rewritten wrong | Sentences damaged | No "next" at all: sentences right |
|---|---|---|---|---|
| Classic T9 (frequency only) | 21 | 0 | 0 | 44 of 60 |
| Context, margin 0 (no rule) | 7 | 0 | 0 | 54 of 60 |
| Nine Lives, margin 2.0 (as shipped) | 7 | 0 | 0 | 53 of 60 |

What it shows:
- The main gain held on new text: context removed 14 of the 21 "next" presses classic T9 needed (on the tuning set: 36 of 57).
- No sentence was damaged, with or without the margin. So this set does not test whether the margin is needed; it only shows the margin did not break anything here.
- The margin has a cost: with no "next" presses at all, one sentence fewer comes out right (53 instead of 54). "let us go for a walk" stays "let us in for a walk" at margin 2.0, because the evidence for rewriting "in" to "go" was smaller than 2.0.
- Seven sentences still need "next" for a noun the word-pair counts from old books get wrong first, e.g. "gate"/"have", "soup"/"pots", "bus"/"cup", "phone"/"shone", "card"/"case". The modern vocabulary is the weak point, not the rewrite rule.

Limits: sixty sentences, written by the author, counted by script. Not a study with users.
