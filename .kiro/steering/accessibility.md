# Nine Lives — Accessibility Rules

## Target Users & Constraints
1. **Hand Tremor** — Need large targets, debounce input, stable UI
2. **One-Handed Users** — All controls reachable from one hand; consider thumb-friendly layouts
3. **Single-Switch Users** — Row/column scanning with predictable focus order; binary input (press/release)
4. **Screen Reader Users** — All text in HTML; dynamic updates announced; semantic structure

## Input & Target Design
- **Button Size**: Minimum 48x48 dp (CSS pixels) for touch; 64x64 dp preferred for tremor
- **Spacing**: At least 8 dp between targets to prevent mis-taps
- **Tremor Debounce**: Off by default; opt-in at 0.1 / 0.3 / 0.5 s
  - Only rejects repeat of the same key (e.g., 2-2 within window is rejected; 2-3 is always allowed)
  - Reason: double letters ("hello" = 4-3-5-5-6) are legitimate fast repeats of one key, so a default-on filter eats real input
  - Track input velocity; defer state change until stable
  - Visual feedback (highlight) during debounce window
- **Switch Scanning**: Row-major automatic row scan on a timer, one press selects the row, then the key; two passes without a press returns to rows
  - Configurable timing: 0.8–2.0 seconds per cell
  - Single press advances row scanning; selects cell in key scanning
  - Two full passes through all keys without selection auto-returns to row-scanning phase
  - Audio feedback per cell (optional beep)

## Visual Design
- **Contrast**: 7:1 minimum text-to-background (WCAG AAA)
- **Color**: Do not rely on color alone (use icons + text, patterns)
- **Font**: Sans-serif, minimum 16 px body; 24 px+ for key labels
- **Rendering**: 
  - No animations for users who prefer reduced motion (`prefers-reduced-motion`)
  - Static, stable layouts (no auto-scrolling or layout shifts)
  - High-contrast mode: Respects OS settings; thicker borders, bolder text

## Screen Reader & Keyboard
- **DOM Structure**: 
  - Semantic HTML (`<button>`, `<form>`, `<main>`, etc.)
  - Each key labeled: `aria-label="2 ABC"` and displayed text
  - Sentence display: `role="status"` with `aria-live="polite"`
- **Keyboard Navigation**:
  - Full keyboard support (no mouse-only actions)
  - Tab order follows visual row/column layout
  - Number keys (0-9, *, #) work directly when not scanning
- **Dynamic Updates**:
  - Candidates list: `aria-live="assertive"` to announce changes
  - User's sentence: `aria-live="polite"`, not chatty
  - Feedback (e.g., "word added") announced separately

## Motion & Cognitive
- **Reduced Motion**: 
  - Disable transitions, animations, auto-scroll
  - Respect `prefers-reduced-motion: reduce` media query
- **Clear Language**:
  - Tooltips and labels use short, active voice
  - Error messages concise and actionable
- **Focus**: 
  - Always visible, high-contrast indicator
  - Focus outline: 3px, respects contrast ratio
  - No invisible focus or focus traps

## Testing & Validation
- **Automated**: axe-core in CI; manual keyboard + screen reader testing per release
- **User Testing**: Include people with:
  - Hand tremor or limited dexterity
  - One-handed users
  - Screen reader users (NVDA, VoiceOver)
  - Switch users (single-switch scanning)
- **Checklists**:
  - WCAG 2.1 Level AA minimum (AAA preferred)
  - iOS VoiceOver + Android TalkBack testing
  - Keyboard-only navigation (no mouse)
  - High-contrast mode on Windows / macOS

## Implementation Rules
- Accessibility built in from start, not retrofitted
- All features have keyboard/switch input paths
- Data-driven touch targets (config file, not hardcoded)
- Debounce and scanning are core input methods, not extras
- When in doubt, test with real users
