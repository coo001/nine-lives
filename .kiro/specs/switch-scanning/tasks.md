# Switch Scanning — Implementation Tasks

## Overview
Implement switch scanning (single-switch row/column scanning) and tremor debouncing for Nine Lives.

## Core Implementation

### S1: Implement src/core/scanner.js
Implement pure state machine functions for row/column scanning.

**Functions**:
- `createScanner()`: Initialize state to `{ phase: 'off', row: 0, col: 0, passes: 0 }`
- `startScan(state)`: Transition to `{ phase: 'rows', row: 0, col: 0, passes: 0 }`
- `stopScan(state)`: Transition to `{ phase: 'off', row: 0, col: 0, passes: 0 }`
- `tick(state, layout)`: Advance position based on current phase
  - 'rows': Increment row, wrap at layout.length
  - 'keys': Increment col, wrap at currentRow.length; increment passes; after 2 passes, return to 'rows'
  - 'off': No-op
- `select(state, layout)`: Handle switch press
  - 'rows': Enter 'keys' phase, return { state, pressed: null }
  - 'keys': Press key at [row][col], return to 'rows' at row 0, return { state, pressed: keyId }
  - 'off': No-op, return { state, pressed: null }
- `highlighted(state, layout)`: Return array of key IDs to highlight
  - 'rows': All keys in current row
  - 'keys': Single key at [row][col]
  - 'off': Empty array

**Constraints**:
- Pure functions; no timers, no DOM, no side effects
- Always return new state objects (no mutations)
- Input validation: layout must be non-empty 2D array

### S2: Implement src/core/press-filter.js
Implement tremor filter for debouncing repeated key presses.

**Functions**:
- `createPressFilter(minGapMs)`: Initialize filter with debounce threshold
  - Input: minGapMs (number, milliseconds)
  - Output: filter object tracking last press time per key
- `acceptPress(filter, key, timeMs)`: Check if a press should be accepted
  - Input: filter, key (string), timeMs (number)
  - Output: { filter: newFilter, accepted: boolean }
  - Logic: If same key pressed within minGapMs of last accepted press, reject it (tremor spike). Different key always accepted.
  - minGapMs = 0 accepts everything

**Constraints**:
- Pure functions
- Filter is immutable; returns new filter object
- Track per-key timing (map of key → lastAcceptedTimeMs)

### S3: Create tests/core/scanner.test.js
Property-based tests for scanner correctness.

**Test Properties**:
1. **Property S1 (Reachability)**: For random layout and any key in it, `startScan → tick(rowIdx) → select → tick(colIdx) → select` presses exactly that key
2. **Property S2 (Bounds)**: After any sequence of tick/select, row and col always point to existing keys
3. **Property S3 (Select Semantics)**: A select in 'rows' never presses a key; a select in 'keys' always presses exactly one
4. **Property S4 (No Trap)**: From any reachable state, at most `2 * longestRow + 1` ticks returns to 'rows' phase

**Test Layout Examples**:
- Rectangular: [['1','2','3'],['4','5','6'],['7','8','9'],['*','0','#']]
- Uneven: [['1','2'],['3','4','5'],['6']]
- Single key: [['speak']]
- Large: 5 rows × 4 keys

### S4: Create tests/core/press-filter.test.js
Property-based tests for tremor filter.

**Test Properties**:
1. **Property S5**: For any time-ordered press sequence with minGapMs > 0, two accepted presses of the same key are at least minGapMs apart
2. **Property S6**: With minGapMs = 0, every press is accepted

**Test Scenarios**:
- Same key pressed < minGapMs → rejected
- Same key pressed ≥ minGapMs → accepted
- Different key → always accepted
- Multiple keys mixed (alternating)
- Edge case: timeMs = 0, 1, very large

## Success Criteria
- All tests pass (S1–S4 for scanner, S5–S6 for press-filter)
- No runtime errors on random inputs (1000+ property test runs)
- 100% code coverage for scanner.js and press-filter.js
- No external dependencies in core functions

## Notes
- Each test named "Property S<n>: ..." (e.g., "Property S1: Reachability")
- Check every expected value by hand against the layout before writing (see tech.md testing rule)
- Focus on edge cases: uneven layouts, single-key rows, large layouts
