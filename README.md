# Nine Lives

**T9 predictive text, back from the dead as an accessibility keyboard.** Write whole sentences with nine big keys: by touch, on a number pad, or with a single switch.

Kiroween 2026, category **Resurrection**. MIT licence. Built with Kiro (specs, steering, hooks and a custom agent are in [`.kiro/`](.kiro), the exact prompts are in [`docs/kiro-prompts/`](docs/kiro-prompts)).

![Typing "See you at home tonight" with nine keys](docs/screenshots/01-typing-desktop.png)

## Who it is for

On-screen keyboards have about thirty keys, each a few millimetres wide. If your hand shakes, if you type with one hand or a knuckle, or if you operate a computer with one switch, most of your effort goes into hitting the right key. T9 solved the "few keys" problem for phones in the 1990s and then disappeared with them. Nine Lives brings the idea back with the keys as large as the screen allows: twelve targets instead of thirty.

## What it does

- **One press per letter.** `4663` is "good", or "home", or "gone". The most likely word comes first; `*` moves to the next one.
- **Context decides.** Words are ordered by what came before ("at" + `4663` gives "home"). Each time you press space, the earlier words are read again as a whole sentence and may correct themselves. A corrected word is shown inverted and announced to screen readers.
- **Your choice wins.** A word you picked with `*` is locked and never changed again. The word under your finger is never swapped at the moment you commit it.
- **One-switch scanning.** Turn on scanning and the keypad lights up row by row; one switch (the big button or the space bar) picks the row, then the key.
- **Tremor filter.** Optional: ignore a repeat of the same key within 0.1 / 0.3 / 0.5 s.
- **Speak, copy, save phrases.** The sentence can be spoken by the browser, copied, or kept for later.
- **Private and offline.** A static page. No server, no account, no API key. Nothing you type leaves the page.

| | |
|---|---|
| ![Context rewrote two earlier words](docs/screenshots/02-context-corrects-earlier-words.png) Context changed "in good" to "go home" when "and" arrived. | ![Switch scanning](docs/screenshots/05-switch-scanning-row.png) One-switch scanning: a row is lit, the switch selects it. |
| ![High contrast](docs/screenshots/07-high-contrast.png) High-contrast display. | ![Phone layout](docs/screenshots/09-mobile.png) On a phone the keys are 96 x 88 px. |

## Measured effort

`node scripts/benchmark.mjs` types twenty everyday sentences (98 words, 419 characters counting spaces) through the same code the keypad uses. The "Effort" panel in the app runs the same measurement in your browser.

| Method | Keys | Presses | Presses per character | "next" presses | Wrong words left |
|---|---|---|---|---|---|
| Multi-tap (pre-T9 phones) | 9 | 775 | 1.85 | - | - |
| Classic T9 (word frequency only) | 9 | 429 | 1.02 | 10 | 0 |
| Nine Lives (frequency + context) | 9 | 423 | 1.01 | 4 | 0 |

What this does and does not show: a full keyboard needs 1.00 presses per character with about thirty small keys; Nine Lives needs 1.01 with nine large ones. Context removed 6 of the 10 "next" presses that classic T9 needed. The sentences are short, we wrote them ourselves, and twenty is a small sample. This is a count of key presses, not a study with users; nobody with a motor impairment has tested the app yet.

## How it works

```
keys ─▶ input-state ─▶ t9-decoder      digits → words sharing those digits, most frequent first
              │
              └──────▶ bigram-ranker   orders candidates by the previous word; on space, a Viterbi pass
                                        over the whole sentence re-picks every word that is not locked
switch ─▶ scanner     row/key scanning as a pure state machine (the page only owns the clock)
any press ─▶ press-filter   drops tremor double-hits
```

Everything under `src/core/` is pure functions with no DOM, so it runs in Node and is tested there: 163 tests, including property-based tests (fast-check) for the properties listed in the specs, for example "the Viterbi result scores at least as high as every path found by brute force", "a locked word never changes", "every key can be reached by scanning" and "what is highlighted is what gets committed".

The word and word-pair counts come from twelve public-domain books, counted by `scripts/build-data.mjs`. See [DATA_SOURCES.md](DATA_SOURCES.md).

## How Kiro was used

Kiro (CLI 2.37, non-interactive) wrote the specs, the steering docs, the hooks, the custom agent, every module in `src/core/` except `metrics.js`, and their tests. A second agent ran the shell, reviewed each result and wrote the next prompt; it also wrote the page (`src/ui/`), `metrics.js` and the data scripts by hand. Each prompt and what came back is in `docs/kiro-prompts/`.

| Kiro feature | Where | What it did for this project |
|---|---|---|
| Spec-driven development | `.kiro/specs/t9-decoder`, `.kiro/specs/switch-scanning` | EARS requirements, design with numbered correctness properties, task lists. The spec was changed three times after review (prompts 002, 004, 006) and the code followed. |
| Property-based testing | `tests/core/*.test.js` | Properties from the design docs became fast-check tests. Review showed one property passed without ever generating the disagreeing case (prompt 007), which led to a steering rule. |
| Steering | `.kiro/steering/` | Product, tech, structure and accessibility rules. Lessons from failed rounds were written back into `tech.md`. |
| Agent hooks | `.kiro/hooks/` | Re-derive expected values whenever a test file is saved; rebuild the language data and the README table when a source list changes. |
| Custom agent | `.kiro/agents/test-auditor.json` | A read-only reviewer. Its first run found two "property" tests that were single examples (prompt 008), fixed in prompt 009. |

What went wrong is in the prompt log too: wrong expected values in three rounds, a hook and an agent file in an invented format that `kiro-cli agent validate` rejected, and a commit rule the code did not follow.

## Limits

- English only. The books are from 1813 to 1925, so old-fashioned words rank higher than modern ones; 29 modern words ("email", "wifi", "okay" and so on) were added by hand with a guessed count.
- Context can also change a correct word into a wrong one (for example "be good to" becomes "be gone to"). Picking the word with `*` locks it.
- No capital letters beyond the start of a sentence and "I", no numbers, four punctuation marks.
- Speech uses the browser's built-in voice.

## Run

```
npm install
npm test
npm run serve        # http://localhost:4173
node scripts/benchmark.mjs
```

No build step: `index.html` loads ES modules from `src/` directly.
