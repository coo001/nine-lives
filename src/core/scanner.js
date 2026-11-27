/**
 * Switch scanning state machine for single-switch input.
 * Pure functions; no timers, no DOM, no side effects.
 *
 * Supports row-major scanning: scan rows first, then keys within a selected row.
 * State flow: off → rows (via startScan) → keys (via select) → rows (via select or auto after 2 passes)
 *
 * @module scanner
 */

/**
 * Create initial scanner state.
 * @returns {Object} Initial state in phase 'off'
 */
export function createScanner() {
  return {
    phase: 'off',
    row: 0,
    col: 0,
    passes: 0
  };
}

/**
 * Transition scanner from 'off' to 'rows' phase.
 * @param {Object} state - Current scanner state
 * @returns {Object} New state with phase 'rows' at row 0
 */
export function startScan(state) {
  return {
    phase: 'rows',
    row: 0,
    col: 0,
    passes: 0
  };
}

/**
 * Stop scanning and return to 'off' phase.
 * @param {Object} state - Current scanner state
 * @returns {Object} New state with phase 'off'
 */
export function stopScan(state) {
  return {
    phase: 'off',
    row: 0,
    col: 0,
    passes: 0
  };
}

/**
 * Advance scanner position by one cell based on current phase.
 * @param {Object} state - Current scanner state
 * @param {string[][]} layout - Keypad layout (array of rows, each row is array of key IDs)
 * @returns {Object} New state at next position
 */
export function tick(state, layout) {
  if (state.phase === 'off') {
    return state;
  }

  if (state.phase === 'rows') {
    // In rows phase: cycle through rows
    const nextRow = (state.row + 1) % layout.length;
    return {
      phase: 'rows',
      row: nextRow,
      col: state.col,
      passes: state.passes
    };
  }

  // Phase is 'keys'
  const currentRowLength = layout[state.row].length;
  const nextCol = (state.col + 1) % currentRowLength;

  // If col wrapped to 0, increment passes
  const passIncrement = nextCol === 0 ? 1 : 0;
  const newPasses = state.passes + passIncrement;

  // After 2 full passes through keys, auto-return to rows phase
  if (newPasses >= 2) {
    return {
      phase: 'rows',
      row: state.row,
      col: 0,
      passes: 0
    };
  }

  return {
    phase: 'keys',
    row: state.row,
    col: nextCol,
    passes: newPasses
  };
}

/**
 * Handle a switch press in current phase.
 * @param {Object} state - Current scanner state
 * @param {string[][]} layout - Keypad layout
 * @returns {Object} { state: newState, pressed: keyIdOrNull }
 */
export function select(state, layout) {
  if (state.phase === 'off') {
    return {
      state,
      pressed: null
    };
  }

  if (state.phase === 'rows') {
    // Enter keys phase at first key in this row
    const newState = {
      phase: 'keys',
      row: state.row,
      col: 0,
      passes: 0
    };
    return {
      state: newState,
      pressed: null
    };
  }

  // Phase is 'keys': press the current key and return to rows at row 0
  const keyId = layout[state.row][state.col];
  const newState = {
    phase: 'rows',
    row: 0,
    col: 0,
    passes: 0
  };
  return {
    state: newState,
    pressed: keyId
  };
}

/**
 * Get list of key IDs to highlight in current state.
 * @param {Object} state - Current scanner state
 * @param {string[][]} layout - Keypad layout
 * @returns {string[]} Array of key IDs to highlight (highlight entire row in 'rows', single key in 'keys', empty in 'off')
 */
export function highlighted(state, layout) {
  if (state.phase === 'off') {
    return [];
  }

  if (state.phase === 'rows') {
    // Highlight entire row
    return layout[state.row];
  }

  // Phase is 'keys': highlight single key
  return [layout[state.row][state.col]];
}
