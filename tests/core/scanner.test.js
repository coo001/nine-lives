/**
 * Tests for scanner.js
 * Property-based and unit tests for switch scanning state machine
 */

import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import {
  createScanner,
  startScan,
  stopScan,
  tick,
  select,
  highlighted
} from '../../src/core/scanner.js';

describe('scanner', () => {
  describe('createScanner()', () => {
    it('should create an off scanner', () => {
      const state = createScanner();
      expect(state.phase).toBe('off');
      expect(state.row).toBe(0);
      expect(state.col).toBe(0);
      expect(state.passes).toBe(0);
    });

    it('should return a new object each time', () => {
      const s1 = createScanner();
      const s2 = createScanner();
      expect(s1).not.toBe(s2);
    });
  });

  describe('startScan()', () => {
    it('should transition from off to rows phase', () => {
      let state = createScanner();
      state = startScan(state);
      expect(state.phase).toBe('rows');
      expect(state.row).toBe(0);
      expect(state.col).toBe(0);
      expect(state.passes).toBe(0);
    });

    it('should not mutate input state', () => {
      const state = createScanner();
      const result = startScan(state);
      expect(state.phase).toBe('off');
      expect(result.phase).toBe('rows');
    });
  });

  describe('stopScan()', () => {
    it('should transition to off phase', () => {
      let state = createScanner();
      state = startScan(state);
      expect(state.phase).toBe('rows');
      state = stopScan(state);
      expect(state.phase).toBe('off');
    });

    it('should be callable from any phase', () => {
      let state = createScanner();
      state = startScan(state);
      state = tick(state, [['1','2','3'],['4','5','6']]);
      let result = stopScan(state);
      expect(result.phase).toBe('off');

      state = startScan(createScanner());
      const { state: keyState } = select(state, [['1','2','3'],['4','5','6']]);
      result = stopScan(keyState);
      expect(result.phase).toBe('off');
    });
  });

  describe('tick()', () => {
    const layout = [['1','2','3'],['4','5','6'],['7','8','9']];

    it('should cycle through rows in rows phase', () => {
      let state = startScan(createScanner());
      expect(state.row).toBe(0);
      state = tick(state, layout);
      expect(state.row).toBe(1);
      expect(state.phase).toBe('rows');
      state = tick(state, layout);
      expect(state.row).toBe(2);
      state = tick(state, layout);
      expect(state.row).toBe(0); // wrap
    });

    it('should cycle through keys in keys phase', () => {
      let state = startScan(createScanner());
      const { state: keyState } = select(state, layout);
      expect(keyState.phase).toBe('keys');
      expect(keyState.col).toBe(0);
      expect(keyState.row).toBe(0);

      let s = keyState;
      s = tick(s, layout);
      expect(s.col).toBe(1);
      expect(s.passes).toBe(0);
      s = tick(s, layout);
      expect(s.col).toBe(2);
      s = tick(s, layout);
      expect(s.col).toBe(0); // wrap
      expect(s.passes).toBe(1);
    });

    it('should increment passes when col wraps in keys phase', () => {
      let state = startScan(createScanner());
      const { state: keyState } = select(state, layout);
      let s = keyState;
      // Cycle through 3 keys: col 0 → 1 → 2 → 0 (wrap, passes becomes 1)
      s = tick(s, layout);
      s = tick(s, layout);
      s = tick(s, layout);
      expect(s.passes).toBe(1);
      expect(s.col).toBe(0);
    });

    it('should auto-return to rows after 2 full passes in keys phase', () => {
      let state = startScan(createScanner());
      const { state: keyState } = select(state, layout);
      let s = keyState;

      // First pass: cycle through all 3 keys
      s = tick(s, layout); // col 1, passes 0
      s = tick(s, layout); // col 2, passes 0
      s = tick(s, layout); // col 0, passes 1

      // Second pass: cycle again
      s = tick(s, layout); // col 1, passes 1
      s = tick(s, layout); // col 2, passes 1
      s = tick(s, layout); // col 0, passes 2 → auto-return to rows

      expect(s.phase).toBe('rows');
      expect(s.passes).toBe(0);
      expect(s.col).toBe(0);
      expect(s.row).toBe(0); // same row
    });

    it('should be a no-op when phase is off', () => {
      const state = createScanner();
      const result = tick(state, layout);
      expect(result).toBe(state);
    });

    it('should handle rows of different lengths', () => {
      const unevenLayout = [['1','2'], ['3','4','5'], ['6']];
      let state = startScan(createScanner());
      const { state: keyState } = select(state, unevenLayout);

      let s = keyState;
      s = tick(s, unevenLayout); // row 0, col 0→1
      expect(s.col).toBe(1);
      s = tick(s, unevenLayout); // row 0, col 1→0 (wrap to row 0 which has 2 keys), passes 1
      expect(s.col).toBe(0);
      expect(s.passes).toBe(1);
    });
  });

  describe('select()', () => {
    const layout = [['1','2','3'],['4','5','6'],['7','8','9'],['*','0','#']];

    it('should enter keys phase from rows phase', () => {
      let state = startScan(createScanner());
      const { state: result, pressed } = select(state, layout);
      expect(result.phase).toBe('keys');
      expect(result.col).toBe(0);
      expect(result.passes).toBe(0);
      expect(pressed).toBe(null);
    });

    it('should press the current key in keys phase', () => {
      let state = startScan(createScanner());
      let s = state;
      s = tick(s, layout); // row 1
      const { state: keyState } = select(s, layout); // enter keys at row 1, col 0 → '4'
      s = keyState;
      s = tick(s, layout); // col 1 → '5'
      s = tick(s, layout); // col 2 → '6'

      const { state: afterSelect, pressed } = select(s, layout);
      expect(pressed).toBe('6');
      expect(afterSelect.phase).toBe('rows');
      expect(afterSelect.row).toBe(0); // reset to row 0
    });

    it('should not press when phase is off', () => {
      const state = createScanner();
      const { pressed, state: result } = select(state, layout);
      expect(pressed).toBe(null);
      expect(result).toBe(state);
    });

    it('should not mutate input state', () => {
      let state = startScan(createScanner());
      const result = select(state, layout);
      expect(state.phase).toBe('rows');
      expect(result.state.phase).toBe('keys');
    });
  });

  describe('highlighted()', () => {
    const layout = [['1','2','3'],['4','5','6'],['7','8','9']];

    it('should highlight entire row in rows phase', () => {
      const state = startScan(createScanner());
      const keys = highlighted(state, layout);
      expect(keys).toEqual(['1','2','3']);
    });

    it('should highlight single key in keys phase', () => {
      let state = startScan(createScanner());
      const { state: keyState } = select(state, layout);
      let s = keyState;
      s = tick(s, layout);
      s = tick(s, layout);
      const keys = highlighted(s, layout);
      expect(keys).toEqual(['3']); // row 0, col 2
    });

    it('should highlight nothing in off phase', () => {
      const state = createScanner();
      const keys = highlighted(state, layout);
      expect(keys).toEqual([]);
    });

    it('should follow row changes', () => {
      let state = startScan(createScanner());
      state = tick(state, layout); // row 1
      const keys = highlighted(state, layout);
      expect(keys).toEqual(['4','5','6']);
    });
  });

  describe('Property Tests', () => {
    // Property S1: Reachability
    // For any layout and any key in it, tick(rowIndex) + select + tick(colIndex) + select presses exactly that key
    it('Property S1: Reachability', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.array(fc.string({ minLength: 1, maxLength: 10 }), { minLength: 1, maxLength: 5 }),
            { minLength: 1, maxLength: 5 }
          ),
          (layout) => {
            // For each key in layout, verify it's reachable
            for (let r = 0; r < layout.length; r++) {
              for (let c = 0; c < layout[r].length; c++) {
                const targetKey = layout[r][c];

                // Start scanning
                let state = createScanner();
                state = startScan(state);

                // Tick to reach row r
                for (let i = 0; i < r; i++) {
                  state = tick(state, layout);
                }

                // Enter keys phase
                let result = select(state, layout);
                state = result.state;
                expect(result.pressed).toBe(null);

                // Tick to reach col c
                for (let j = 0; j < c; j++) {
                  state = tick(state, layout);
                }

                // Press the key
                result = select(state, layout);
                expect(result.pressed).toBe(targetKey);
              }
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property S2: Bounds Safety
    // After any sequence of tick/select, row and col always point to existing keys
    it('Property S2: Bounds Safety', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.array(fc.string({ minLength: 1, maxLength: 10 }), { minLength: 1, maxLength: 5 }),
            { minLength: 1, maxLength: 5 }
          ),
          fc.integer({ min: 20, max: 100 }),
          (layout, numOps) => {
            let state = startScan(createScanner());

            for (let i = 0; i < numOps; i++) {
              // Random choice: tick or select
              const op = Math.random() < 0.7 ? 'tick' : 'select';
              if (op === 'tick') {
                state = tick(state, layout);
              } else {
                const result = select(state, layout);
                state = result.state;
              }

              // Verify bounds
              expect(state.row).toBeGreaterThanOrEqual(0);
              expect(state.row).toBeLessThan(layout.length);
              if (state.phase !== 'off') {
                expect(state.col).toBeGreaterThanOrEqual(0);
                expect(state.col).toBeLessThan(layout[state.row].length);
              }
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    // Property S3: Select Semantics
    // A select in 'rows' never presses a key; a select in 'keys' always presses exactly one
    it('Property S3: Select Semantics', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.array(fc.string({ minLength: 1, maxLength: 10 }), { minLength: 1, maxLength: 5 }),
            { minLength: 1, maxLength: 5 }
          ),
          (layout) => {
            // Test rows phase: select never presses
            let state = startScan(createScanner());
            let result = select(state, layout);
            expect(result.pressed).toBe(null);
            expect(result.state.phase).toBe('keys');

            // Test keys phase: select always presses one key
            result = select(result.state, layout);
            expect(result.pressed).not.toBe(null);
            expect(typeof result.pressed).toBe('string');

            // Test off phase: select never presses
            state = createScanner();
            result = select(state, layout);
            expect(result.pressed).toBe(null);
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property S4: No Escape Trap
    // From any reachable state, at most 2 * maxRowLength + 1 ticks returns to 'rows' phase
    it('Property S4: No Escape Trap', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.array(fc.string({ minLength: 1, maxLength: 10 }), { minLength: 1, maxLength: 5 }),
            { minLength: 1, maxLength: 5 }
          ),
          (layout) => {
            const maxRowLength = Math.max(...layout.map(r => r.length));
            const tickLimit = 2 * maxRowLength + 1;

            // Start in keys phase
            let state = startScan(createScanner());
            const result = select(state, layout);
            state = result.state;
            expect(state.phase).toBe('keys');

            // Tick up to tickLimit times without selecting
            let ticks = 0;
            while (state.phase === 'keys' && ticks <= tickLimit) {
              state = tick(state, layout);
              ticks++;
            }

            // Should be back in rows phase
            expect(state.phase).toBe('rows');
            expect(ticks).toBeLessThanOrEqual(tickLimit);
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
