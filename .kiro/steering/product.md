# Nine Lives — Product Direction

## Vision
Resurrect T9 predictive text as a modern accessibility keyboard for people with limited hand control. A static web app that works offline, using nine digit keys (2-9) as a primary input method, with sentence-level context re-ranking to improve accuracy.

## Core Users
- People with hand tremor or limited dexterity
- One-handed typists
- Single-switch (scanning) users
- Anyone who benefits from reduced fine motor coordination requirements

## Key Features
1. **T9 Digit Input** — Each digit (2-9) maps to a set of letters; sequences decode to word candidates. T9 uses one press per letter, never multi-tap (e.g., pressing 2 once gives "a", twice gives "b", three times gives "c", but the digit sequence is always one 2 per letter position).
2. **Context Re-ranking** — Bigram model re-ranks candidates after each space, correcting earlier ambiguous words
3. **Multiple Input Methods** — Touch, physical numpad, and single-switch row/column scanning
4. **Retro LCD Aesthetic** — High-contrast, large targets, low-motion design evoking classic phone interfaces
5. **Offline-First** — No backend, no API keys; works entirely in the browser with bundled data

## Non-Goals
- Cloud sync, authentication, or server components
- Multilingual support (English only, initially)
- Real-time collaboration
- Mobile app wrapper (web-first)

## Success Criteria
- Input latency < 100ms for core operations
- Accuracy within 2% of human-typed sentences for common text
- 100% accessibility compliance (WCAG 2.1 AA minimum)
- Zero external dependencies at runtime
