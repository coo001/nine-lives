# Prompt log

Every prompt given to Kiro, in order, and what came back. Kiro ran as `kiro-cli chat --no-interactive` (CLI 2.37.1; agent engine v2 for 001-009, v3 from 010) with file tools only; a second agent ran the shell and wrote the next prompt.

| # | Prompt | What came back |
|---|---|---|
| 001 | steering docs + t9-decoder spec | 4 steering docs, requirements/design/tasks |
| 002 | fix the dictionary example (it described multi-tap), implement tasks 1.1-1.2 | decoder + tests; 9 of 34 tests failed |
| 003 | failure list + diagnosis | code bug fixed (space mapped to a digit), wrong expected values fixed; 33/34 |
| 004 | tighten the spec, implement sentence state + Viterbi | input-state, bigram-ranker, properties 5-13; 113/116 (3 wrong expectations) |
| 005 | fix tests; new spec switch-scanning; scanner + tremor filter | spec + code + properties S1-S6; 155/156 (1 wrong expectation) |
| 006 | spec change (context-ordered candidates, picked = locked), hooks, custom agent | 158/158, but: commit rule not implemented, hook and agent files in an invented format |
| 007 | the three problems above, with the documented schemas | fixed; `kiro-cli agent validate` passes |
| 008 | run the custom agent test-auditor | found two "property" tests that were single examples |
| 009 | fix the auditor's findings | fixed |
| 010 | spec change from a measurement: revise earlier words only on clear evidence | margin implemented, properties 16-17; the audit hook ran after the test file was saved (010-result-hook-audit.txt); 1 wrong test |
| 011 | set the margin from the sweep table, fix the test | margin 2.0 recorded in design.md; test wrong again (replaced by hand) |
| 012 | use the keypad MCP server instead of hand arithmetic | first run: MCP calls denied (no permission in non-interactive mode). After adding the `builder` agent with an MCP permission rule: tools called, values confirmed, steering updated |

Written by hand, not by Kiro: `src/ui/`, `src/core/metrics.js`, `scripts/`, `src/data/holdout-sentences.js`, `tools/keypad-mcp.mjs`, `.kiro/settings/mcp.json`, `.kiro/agents/builder.json`, the final prompts in the audit hook and in test-auditor.json (Kiro may not edit its own hook and agent files in this mode), one test in input-state.test.js (marked), a `timeout` field moved in one hook file.
