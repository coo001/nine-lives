# Nine Lives — Technical Direction

## Architecture
- **Frontend**: Plain ES modules in the browser, no bundler
- **Core Logic**: Pure functions in `src/core/` for Node.js testability
- **UI**: Vanilla JavaScript + CSS (no frameworks)
- **Data**: Bundled as JSON/text files in `public/`; loaded at startup
- **Deployment**: Static files on GitHub Pages

## Technology Stack
- **Testing**: vitest + fast-check (property-based testing)
- **Language**: JavaScript (ES2020+)
- **Build**: None required (files served as-is during dev; static on deploy)
- **Data Sources**: Open-license frequency dictionaries and bigram models

## Testing Guidelines
- Check every expected value in a test by hand against the keypad table before writing it

## Constraints
- **No dependencies** at runtime; dev dependencies only
- **No build step** in production (HTML imports modules directly)
- **No API keys** or backend calls
- **Offline capable** — all data must be local
- **Fast startup** — data loading must not block UI

## Directory Structure
```
src/
  core/              # Pure functions, no DOM (Node-testable)
    t9-decoder.js
    bigram-ranker.js
    input-handler.js
    state.js
  ui/                # DOM manipulation, event handling
    keyboard.js
    display.js
    scanner.js
  data/              # Data loading and caching
    loader.js
    dictionary.js
public/
  data/              # Bundled frequency data
    dictionary.json
    bigrams.json
  index.html
  style.css
  app.js             # Entry point, ties ui/ and core/ together
tests/
  core/              # Vitest unit and property tests
    t9-decoder.test.js
    bigram-ranker.test.js
    input-handler.test.js
.kiro/
  steering/          # Product and tech direction
  specs/             # Feature specifications
```

## Data License Requirements
All bundled data must have:
- Clear open license (MIT, Apache 2.0, CC0, or equivalent)
- Attribution in a `DATA_SOURCES.md` file at repo root
- No GPL-only sources (to avoid license issues with static deployment)

**Open question**: Which frequency dictionary and bigram corpus to use? (See specs/t9-decoder/design.md)

## Performance Targets
- T9 decoding: < 10ms for typical input
- Viterbi re-ranking: < 50ms for 20-word sentences
- UI response time: < 100ms from keypress to screen update
- Initial page load: < 2s (including data)

## Accessibility-First Development
- Use keyboard scanning support as a constraint that drives architecture (simplifies state management)
- Build with high contrast and large touch targets from the start (not retrofitted)
- Test with actual users on assistive tech (not just checklist compliance)

## Lessons
- Do not invent config formats: copy the schema from the Kiro docs and say which doc page it came from.
- A property that never generates the disagreeing case proves nothing: generate the model as well as the input.
- Never work out a digit sequence, a candidate order, or a committed sentence by hand. Ask the keypad MCP server (encode_word, candidates, commit_sequence).
