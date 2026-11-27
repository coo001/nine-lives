# Nine Lives

**T9 predictive text, back from the dead as an accessibility keyboard.** Write whole sentences with nine big keys: by touch, on a number pad, or with a single switch.

**Try it: https://coo001.github.io/nine-lives/** (no install, no account).

Kiroween 2026, category **Resurrection**. MIT licence. Built with Kiro (specs, steering, hooks, custom agents and an MCP config are in [`.kiro/`](.kiro), the exact prompts are in [`docs/kiro-prompts/`](docs/kiro-prompts)).

![Typing "See you at home tonight" with nine keys](docs/screenshots/01-typing-desktop.png)

## Who it is for

A QWERTY keyboard gives each of the 26 letters its own key. Our guess, not yet tested with the people it is for: if your hand shakes, if you type with one hand or a knuckle, or if you operate a computer with one switch, fewer and larger targets with word prediction should be easier to hit. T9 was the predictive text of keypad phones and faded with them. Nine Lives brings the idea back with the keys as large as the screen allows: twelve targets.

## What it does

- **One press per letter.** `4663` is "good", or "home", or "gone". The most likely word comes first; `*` moves to the next one.
- **Context decides.** Words are ordered by what came before ("at" + `4663` gives "home"). Each time you press space, the earlier words are read again as a whole sentence and are rewritten only when the evidence is clear ("in good" becomes "go home" when "now" arrives). A rewritten word is shown inverted and announced to screen readers.
- **Your choice wins.** A word you picked with `*` is locked and never changed again. The word under your finger is never swapped at the moment you commit it.
- **One-switch scanning.** Turn on scanning and the keypad lights up row by row; one switch (the big button or the space bar) picks the row, then the key.
- **Tremor filter.** Optional: ignore a repeat of the same key within 0.1 / 0.3 / 0.5 s.
- **Speak, copy, save phrases.** The sentence can be spoken by the browser, copied, or kept for later.
- **Private and offline.** A static page. No server, no account, no API key. Nothing you type leaves the page.

| | |
|---|---|
| ![Context rewrote two earlier words](docs/screenshots/02-context-corrects-earlier-words.png) Context rewrote two earlier words when the next word arrived. | ![Switch scanning](docs/screenshots/05-switch-scanning-row.png) One-switch scanning: a row is lit, the switch selects it. |
| ![High contrast](docs/screenshots/07-high-contrast.png) High-contrast display. | ![Phone layout](docs/screenshots/09-mobile.png) On a phone the keys are 96 x 88 px. |

## Measured effort

`node scripts/benchmark.mjs` types twenty everyday sentences (98 words, 419 characters counting spaces) through the same code the keypad uses. The "Effort" panel in the app runs the same measurement in your browser.

| Method | Keys | Presses | Presses per character | "next" presses | Wrong words left |
|---|---|---|---|---|---|
| Multi-tap (pre-T9 phones) | 9 | 775 | 1.85 | - | - |
| Classic T9 (word frequency only) | 9 | 429 | 1.02 | 10 | 0 |
| Nine Lives (frequency + context) | 9 | 423 | 1.01 | 4 | 0 |

A larger run, `node scripts/context-experiment.mjs`, uses sixty more sentences (269 words) and also counts damage: words that were right when typed and were later rewritten wrong.

| Method | Presses | "next" presses | Correct words later rewritten wrong |
|---|---|---|---|
| Classic T9 (frequency only) | 1075 | 57 | 0 |
| Nine Lives, first version (always take the best-scoring sentence) | 1039 | 21 | 2 |
| Nine Lives, now (rewrite only on clear evidence, margin 2.0) | 1039 | 21 | 0 |

The margin was chosen from `node scripts/margin-sweep.mjs`: it is the smallest value tried that damaged no sentence. With it, 47 of the 60 sentences come out right without a single "next" press (42 with no rewriting at all, 50 with no margin).

A separate check on sixty new sentences that were never used for tuning ([docs/holdout.md](docs/holdout.md), `node scripts/holdout-experiment.mjs`): "next" presses 21 (classic T9) → 7, no sentence damaged with or without the margin, and the margin cost one sentence in the no-"next" count (54 → 53 of 60). The gain held; the need for the margin was not tested by this set.

What this does and does not show: typing on a full keyboard is one press per character, on one key per letter; Nine Lives needs about 1.01 presses per character on nine large keys, and context removed roughly six in ten of the "next" presses classic T9 needed (6 of 10 on the first set, 36 of 57 on the second). The sentences are short, we wrote them ourselves, and the margin was tuned on the first sixty sentences (the holdout set above was not used for tuning). This is a count of key presses by a script, not a study with users. Automated accessibility checks are in [docs/accessibility-audit.md](docs/accessibility-audit.md); nobody with a motor impairment has tested the app yet.

## How it works

```
keys ─▶ input-state ─▶ t9-decoder      digits → words sharing those digits, most frequent first
              │
              └──────▶ bigram-ranker   orders candidates by the previous word; on space, a Viterbi pass
                                        over the whole sentence re-picks every word that is not locked
switch ─▶ scanner     row/key scanning as a pure state machine (the page only owns the clock)
any press ─▶ press-filter   drops tremor double-hits
```

Everything under `src/core/` is pure functions with no DOM, so it runs in Node and is tested there: 167 tests, including property-based tests (fast-check) for the properties listed in the specs, for example "the Viterbi result scores at least as high as every path found by brute force", "a locked word never changes", "an earlier word is rewritten only when the gain is at least the margin", "every key can be reached by scanning" and "what is highlighted is what gets committed".

The word and word-pair counts come from twelve public-domain books, counted by `scripts/build-data.mjs`. See [DATA_SOURCES.md](DATA_SOURCES.md).

## How Kiro was used

Kiro (CLI 2.37, non-interactive, agent engine v2 and later v3) wrote the specs, the steering docs, the hook files, the first custom agent, every module in `src/core/` except `metrics.js`, and their tests. A second agent ran the shell, reviewed each result and wrote the next prompt; it also wrote the page (`src/ui/`), `metrics.js`, the scripts and the MCP server by hand. Every prompt and what came back is in [`docs/kiro-prompts/`](docs/kiro-prompts/README.md), with a list of what was hand-written.

| Kiro feature | Where | What it did for this project |
|---|---|---|
| Spec-driven development | `.kiro/specs/t9-decoder`, `.kiro/specs/switch-scanning` | EARS requirements, design with numbered correctness properties, task lists. The spec was changed four times after review or measurement (prompts 002, 004, 006, 010) and the code followed each time. |
| Property-based testing | `tests/core/*.test.js` | 22 numbered properties from the two design docs became fast-check tests, for example Viterbi against brute force. Review showed one property passed without ever generating the disagreeing case (prompt 007); that became a steering rule. |
| Steering | `.kiro/steering/` | Product, tech, structure and accessibility rules. Lessons from failed rounds were written back into `tech.md`. |
| Agent hooks | `.kiro/hooks/` | `audit-test-expectations` fires when a test file is saved and makes Kiro check its expected values. It ran during prompt 010 (log excerpt in `docs/kiro-prompts/010-result-hook-audit.txt`) and missed a wrong value, which led to the MCP server. `rebuild-language-data` is written but has not been triggered yet. |
| MCP | `tools/keypad-mcp.mjs`, `.kiro/settings/mcp.json` | Kiro worked out keypad digits by hand and got them wrong in five rounds ("book" on keys 2-8). The server lets it ask the real code: `encode_word`, `candidates`, `commit_sequence`. Used in prompt 012. |
| Custom agents | `.kiro/agents/` | `test-auditor` is a read-only reviewer; its first run found two "property" tests that were single examples (prompt 008). `builder` carries the permission rules that let Kiro call the MCP server without a prompt. |

Not used: Kiro IDE, Kiro Web, Kiro Crew and Kiro powers. Everything was done with the CLI on the free tier.

What went wrong is in the prompt log too: wrong expected values in five rounds, a hook and an agent file in an invented format that `kiro-cli agent validate` rejected, a commit rule the code did not follow, and MCP calls denied until a permission rule was added.

## Limits

- English only. The books are from 1813 to 1925, so old-fashioned words rank higher than modern ones; 29 modern words ("email", "wifi", "okay" and so on) were added by hand with a guessed count.
- Context can still pick the wrong word first ("it was me" offers "of" before "me"); `*` fixes it and locks the word. The rewrite margin was tuned on sixty sentences; on sixty new ones it damaged nothing but also had nothing to prevent ([docs/holdout.md](docs/holdout.md)).
- No capital letters beyond the start of a sentence and "I", no numbers, four punctuation marks.
- Speech uses the browser's built-in voice.

## Run

```
npm install
npm test
npm run serve        # http://localhost:4173
node scripts/benchmark.mjs
node scripts/context-experiment.mjs
```

No build step: `index.html` loads ES modules from `src/` directly.
