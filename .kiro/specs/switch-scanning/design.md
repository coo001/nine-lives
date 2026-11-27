# Switch Scanning — Design

## Architecture

### State Shape
```javascript
{
  phase: 'off' | 'rows' | 'keys',   // Current scanning phase
  row: number,                       // Current row index (0-based)
  col: number,                       // Current key index in row (0-based)
  passes: number                     // Full-loop pass count in 'keys' phase
}
```

### Layout Input
```javascript
layout: string[][]  // e.g. [['1','2','3'], ['4','5','6'], ['7','8','9'], ['*','0','#'], ['speak','copy','clear']]
```
Each row contains key IDs (strings). Rows may have different lengths; every row has at least one key.

## Core Operations

### createScanner()
Create initial scanner state in phase 'off'.

**Input**: None  
**Output**: `{ phase: 'off', row: 0, col: 0, passes: 0 }`

### startScan(state)
Transition from 'off' to 'rows', starting at row 0.

**Input**: state  
**Output**: New state with `phase: 'rows', row: 0`  
**Precondition**: Phase is 'off'

### stopScan(state)
Transition to 'off' from any phase.

**Input**: state  
**Output**: New state with `phase: 'off'`

### tick(state, layout)
Advance scanning position within current phase.

**Input**: state, layout  
**Output**: New state

**Behavior**:
- **Phase 'rows'**: Increment row; wrap to 0 at end of layout. Return position in same row (col and passes unchanged).
- **Phase 'keys'**: Increment col within current row. If col wraps (exceeds row length), reset col to 0 and increment passes. After 2 full passes with no selection, return to phase 'rows' at same row (passes → 0, col → 0).
- **Phase 'off'**: No-op; return same state.

**Row length constraint**: Current row length is `layout[row].length`. Col must always be < row length.

### select(state, layout): { state, pressed }
Handle a switch press in current phase.

**Input**: state, layout  
**Output**: Object with new state and pressed key ID

**Behavior**:
- **Phase 'rows'**: Enter 'keys' phase at col 0, passes 0. No key pressed (pressed = null).
- **Phase 'keys'**: Press the key at layout[row][col]. Return to phase 'rows', row 0 (col and passes reset). Pressed = key ID.
- **Phase 'off'**: No-op. Pressed = null.

### highlighted(state, layout): string[]
Return list of key IDs to highlight (outline) in the UI.

**Input**: state, layout  
**Output**: Array of key IDs

**Behavior**:
- **Phase 'rows'**: Return all keys in `layout[row]` (highlight entire row).
- **Phase 'keys'**: Return `[layout[row][col]]` (highlight single key).
- **Phase 'off'**: Return `[]` (highlight nothing).

## Correctness Properties

### S1: Reachability
For any generated layout and any key in it, the sequence of operations `tick(rowIndex) + select + tick(colIndex) + select` from startScan presses exactly that key.

**Formal**: 
```
∀ layout, ∀ r ∈ [0, numRows), ∀ c ∈ [0, layout[r].length):
  state = createScanner()
  state = startScan(state)
  for i in [0, r):
    state = tick(state, layout)
  {state, pressed} = select(state, layout)  // Enter keys phase
  for j in [0, c):
    state = tick(state, layout)
  {state, pressed: key} = select(state, layout)  // Press key
  key === layout[r][c]
```

### S2: Bounds Safety
For any random sequence of tick/select events, row and col indices always point to existing keys.

**Formal**:
```
∀ sequence of tick/select:
  state remains valid: 0 ≤ row < numRows, 0 ≤ col < layout[row].length
```

### S3: Select Semantics
- A select in phase 'rows' never presses a key (pressed = null).
- A select in phase 'keys' always presses exactly one key (pressed ≠ null).

**Formal**:
```
phase = 'rows' ⇒ {state, pressed} = select(state, layout) ⇒ pressed = null
phase = 'keys' ⇒ {state, pressed} = select(state, layout) ⇒ pressed ≠ null
```

### S4: No Escape Trap
From any reachable state, at most `2 * maxRowLength + 1` ticks with no select returns to phase 'rows'.

**Formal**:
```
∀ state in phase 'keys':
  numTicks = 0
  while state.phase ≠ 'rows' and numTicks ≤ (2 * max(layout[i].length) + 1):
    state = tick(state, layout)
    numTicks++
  state.phase = 'rows'
```

This ensures users cannot get stuck cycling keys indefinitely.

## State Transitions

```
        startScan()     select()
   off ─────────────► rows ◄──────── keys
           ▲           │               │
           │           │ select()      │
           │           └──────────────►│
           │                           │
           │        tick(pass ≥ 2)     │
           │        (auto return)      │
           └───────────────────────────┘
```

## Implementation Notes
- Pure functions; no timers, no DOM, no I/O
- Layout validation happens in UI layer, core assumes valid input
- UI layer owns the interval timer and calls tick at regular intervals
- Each tick represents one cell advancement (e.g., 800ms in real UI)
- Passes counter ensures exactly 2 full rows before auto-return to rows phase
