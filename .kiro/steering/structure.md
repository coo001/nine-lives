# Nine Lives — Project Structure & Conventions

## Code Organization
- **`src/core/`**: Pure, testable functions with no DOM or side effects
  - Each module exports a single primary function + helpers
  - Functions accept and return plain objects/arrays; no classes
  - No `console.log` in production code (use error boundaries)
  
- **`src/ui/`**: DOM interaction and event handlers
  - Each module manages one aspect (keyboard, display, input scanner)
  - Calls `src/core/` functions to compute state changes
  - Updates DOM in response to state; no mixed logic
  
- **`src/data/`**: Data loading and caching
  - Lazy-load dictionary and bigrams on first use
  - Cache in memory after load; no re-fetch
  - Return parsed structures ready for `core/` functions

- **`tests/`**: Vitest unit and property tests
  - Mirrored structure to `src/core/`
  - Property-based tests near unit tests for the same module
  - Integration tests only for multi-module interactions

## Naming Conventions
- Files: `kebab-case.js`
- Functions: `camelCase`
- Constants: `UPPER_SNAKE_CASE`
- Private/internal: Prefix `_` or use closures
- Exported: Always explicit (avoid `export *`)

## Import/Export Style
- Use named exports for functions and constants
- One default export per file only if it's the primary abstraction
- Always use full `.js` extensions in ES module imports (required in browsers)

## Error Handling
- `src/core/` functions throw descriptive errors; callers decide handling
- `src/ui/` catches errors, logs to console, displays fallback UI
- Never silently fail; at minimum, log and render an error message

## State Management
- State is immutable within a request cycle
- Core functions return new state objects, never mutate inputs
- UI module holds the "current sentence" and delegates updates to core

## Testing Strategy
- Unit tests for every function in `src/core/`
- Property-based tests for correctness properties (see spec)
- Integration tests for `src/ui/` → `src/core/` interactions only
- Accessibility tested manually + automated checks (axe-core in CI)

## Git Workflow
- Branch per feature (e.g., `feat/t9-decoder`)
- Commits reference task IDs from `.kiro/specs/*/tasks.md`
- PR descriptions link to spec requirements
- Merge to `main` requires passing tests + accessibility audit

## Documentation
- README.md: Overview, quick start, architecture diagram
- DATA_SOURCES.md: Attribution for bundled data
- Spec files in `.kiro/specs/*/` (not in-code docs)
- Inline comments only for non-obvious algorithms (Viterbi, etc.)
