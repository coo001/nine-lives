# Accessibility checks (automated only)

Run on 2026-11-27 with axe-core 4.10.2 in headless Chromium at 1280 x 900, rule sets WCAG 2.0/2.1 A, AA, AAA and best-practice.

| Page state | Rules passed | Violations |
|---|---|---|
| Green LCD theme, while typing | 45 | 0 |
| Amber theme | 45 | 0 |
| High-contrast theme | 45 | 0 |
| One-switch scanning on, effort table shown | 49 | 0 |

The first run found one AAA contrast failure (the key letters on a key in its "pressed" colour were 6.78:1, the limit is 7:1). The pressed colour was darkened and the run above is after that fix.

Checked with a real keyboard in the same browser (Playwright key events, not synthetic DOM events):
- digit keys type, Tab moves to the next candidate, Backspace deletes, `1` adds punctuation ("See you at home.");
- Copy puts the sentence on the clipboard;
- a saved phrase is still there after a reload;
- with scanning on, the space bar selects the row and then the key.

Not checked: any screen reader (VoiceOver, NVDA, TalkBack), Speak (the browser voice was never played during development), real switch hardware, and above all people with tremor, one-handed typists or switch users. An automated audit finds only a part of real accessibility problems. Nobody from the intended audience has used this app yet.
