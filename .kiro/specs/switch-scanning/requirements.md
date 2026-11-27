# Switch Scanning — Requirements (EARS Format)

## Vision
Enable single-switch input for the Nine Lives T9 keyboard. A person with a single big button (or space bar) can operate a row-major scanner that highlights rows, then keys within rows, allowing selection via a single press or long press.

## Actors
- **Switch User**: Person with one switch (big button or space bar); can only press and release
- **System**: Scanner state machine that tracks phase (off/rows/keys), position, and pass count

## Scenarios

### GIVEN the keypad layout is [['1','2','3'],['4','5','6'],['7','8','9'],['*','0','#']]
(4 rows of 3 keys each)

### Scenario 1: Scanner starts in off state
**Given** a new scanner
**When** state is inspected
**Then** phase is 'off', row is 0, col is 0, passes is 0

### Scenario 2: User starts scanning rows
**Given** scanner in phase 'off'
**When** startScan is called
**Then** phase becomes 'rows', row becomes 0, highlighted is row 0 (all keys in that row)

### Scenario 3: User cycles through rows
**Given** scanner in phase 'rows' at row 0
**When** tick is called repeatedly
**Then** rows cycle 0 → 1 → 2 → 3 → 0, and highlighted shows the current row

### Scenario 4: User enters keys phase
**Given** scanner in phase 'rows' at row 0 (keys: 1, 2, 3)
**When** select is called
**Then** phase becomes 'keys', col becomes 0, passes becomes 0, pressed is null, highlighted is [key at col 0] = ['1']

### Scenario 5: User cycles through keys in a row
**Given** scanner in phase 'keys' at row 0, col 0 (keys: 1, 2, 3)
**When** tick is called repeatedly
**Then** col cycles 0 → 1 → 2 → 0, and passes increments to 1 when col wraps

### Scenario 6: Two full passes in keys phase returns to rows
**Given** scanner in phase 'keys', passes = 1 (after one full wrap)
**When** tick is called after a second full wrap
**Then** phase returns to 'rows' at the same row (row 0), col becomes 0, passes becomes 0

### Scenario 7: User selects a key
**Given** scanner in phase 'keys' at row 1, col 2 (the key '6')
**When** select is called
**Then** pressed becomes '6', phase returns to 'rows', row becomes 0, highlighted is row 0

### Scenario 8: Pressing key in rows phase does nothing
**Given** scanner in phase 'rows' at row 1
**When** select is called
**Then** pressed is null, phase and position unchanged

### Scenario 9: Pressing while off does nothing
**Given** scanner in phase 'off'
**When** select is called
**Then** pressed is null, state unchanged

### Scenario 10: Stop scanning returns to off state
**Given** scanner in any state
**When** stopScan is called
**Then** phase becomes 'off'

### Scenario 11: Tick in off state is a no-op
**Given** scanner in phase 'off'
**When** tick is called
**Then** state unchanged

### Scenario 12: Rows of different lengths
**Given** keypad layout [['1','2'],['3','4','5'],['*']]
**When** row 0 is scanned (2 keys), row 1 (3 keys), row 2 (1 key)
**Then** scanner respects actual row length, col never exceeds row length

### Scenario 13: Reachability in uneven layout
**Given** layout [['1','2'],['3','4','5'],['6']]
**When** scanning rows 0, 1, 2 and keys within each
**Then** every key in the layout is reachable

## Constraints
- State machine is pure (no timers, no DOM, no side effects)
- UI layer owns the interval timer and calls tick at regular intervals (e.g., 800ms per cell)
- Exactly 2 full passes through keys before returning to rows (no premature exit)
- col index always respects the current row's length (never out of bounds)
- After 2 passes with no select, state returns to 'rows' phase at same row

## Success Criteria
- Scanner correctly cycles through all rows and keys
- Every key is reachable from startScan
- State bounds are always valid (row < numRows, col < currentRowLength)
- Reachability holds for layouts with rows of different lengths
- No timer logic in core functions
