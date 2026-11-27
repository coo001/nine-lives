/**
 * Tests for press-filter.js
 * Property-based tests for tremor debouncing
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { createPressFilter, acceptPress } from '../../src/core/press-filter.js';

describe('press-filter', () => {
  describe('createPressFilter()', () => {
    it('should create a filter with given minGapMs', () => {
      const filter = createPressFilter(300);
      expect(filter.minGapMs).toBe(300);
      expect(filter.lastAccepted).toEqual(new Map());
    });

    it('should handle minGapMs = 0 (no filtering)', () => {
      const filter = createPressFilter(0);
      expect(filter.minGapMs).toBe(0);
    });

    it('should return a new object each time', () => {
      const f1 = createPressFilter(300);
      const f2 = createPressFilter(300);
      expect(f1).not.toBe(f2);
    });
  });

  describe('acceptPress()', () => {
    it('should accept first press of a key', () => {
      let filter = createPressFilter(300);
      let result = acceptPress(filter, '2', 0);
      expect(result.accepted).toBe(true);
      filter = result.filter;
    });

    it('should reject same key within minGapMs', () => {
      let filter = createPressFilter(300);

      // First press at 0ms
      let result = acceptPress(filter, '2', 0);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      // Second press at 100ms (< 300ms gap)
      result = acceptPress(filter, '2', 100);
      expect(result.accepted).toBe(false);

      // Third press at 150ms (still < 300ms from first)
      result = acceptPress(filter, '2', 150);
      expect(result.accepted).toBe(false);
    });

    it('should accept same key after minGapMs', () => {
      let filter = createPressFilter(300);

      // First press at 0ms
      let result = acceptPress(filter, '2', 0);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      // Second press at 300ms (exactly at threshold)
      result = acceptPress(filter, '2', 300);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      // Third press at 600ms (300ms after the second accepted press)
      result = acceptPress(filter, '2', 600);
      expect(result.accepted).toBe(true);
    });

    it('should always accept different key', () => {
      let filter = createPressFilter(300);

      // Press '2' at 0ms
      let result = acceptPress(filter, '2', 0);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      // Press '3' at 50ms (different key, should accept despite time gap)
      result = acceptPress(filter, '3', 50);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      // Press '5' at 100ms (yet another key)
      result = acceptPress(filter, '5', 100);
      expect(result.accepted).toBe(true);
    });

    it('should track per-key timing independently', () => {
      let filter = createPressFilter(300);

      // Press '2' at 0ms
      let result = acceptPress(filter, '2', 0);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      // Press '3' at 100ms
      result = acceptPress(filter, '3', 100);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      // Press '2' again at 200ms (< 300ms from first '2', rejected)
      result = acceptPress(filter, '2', 200);
      expect(result.accepted).toBe(false);

      // Press '3' again at 150ms (< 300ms from first '3', rejected)
      result = acceptPress(filter, '3', 150);
      expect(result.accepted).toBe(false);

      // Press '2' at 300ms (>= 300ms from first '2', accepted; note: we're checking from time 0)
      result = acceptPress(filter, '2', 300);
      expect(result.accepted).toBe(true);
    });

    it('should accept everything when minGapMs = 0', () => {
      let filter = createPressFilter(0);

      // Rapid presses of same key
      let result = acceptPress(filter, '2', 0);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      result = acceptPress(filter, '2', 1);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      result = acceptPress(filter, '2', 2);
      expect(result.accepted).toBe(true);
    });

    it('should not mutate input filter', () => {
      const filter = createPressFilter(300);
      const result = acceptPress(filter, '2', 0);
      expect(filter.lastAccepted.size).toBe(0);
      expect(result.filter.lastAccepted.size).toBe(1);
    });

    it('should handle large time values', () => {
      let filter = createPressFilter(300);
      let result = acceptPress(filter, '2', 1000000);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      result = acceptPress(filter, '2', 1000100);
      expect(result.accepted).toBe(false);

      result = acceptPress(filter, '2', 1000300);
      expect(result.accepted).toBe(true);
    });

    it('should handle multi-digit key IDs', () => {
      let filter = createPressFilter(300);

      // 'digit' or 'sentence' or other multi-char keys
      let result = acceptPress(filter, 'sentence', 0);
      expect(result.accepted).toBe(true);
      filter = result.filter;

      result = acceptPress(filter, 'sentence', 100);
      expect(result.accepted).toBe(false);

      result = acceptPress(filter, 'sentence', 300);
      expect(result.accepted).toBe(true);
    });
  });

  describe('Property Tests', () => {
    // Property S5: Two accepted presses of the same key are at least minGapMs apart
    it('Property S5: Timing Gap Between Accepted Presses', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }),  // minGapMs
          fc.array(
            fc.tuple(
              fc.string({ minLength: 1, maxLength: 10 }),  // key
              fc.integer({ min: 0, max: 1000000 })         // time
            ),
            { minLength: 1, maxLength: 100 }
          ),
          (minGapMs, presses) => {
            // Sort presses by time (simulate time-ordered events)
            const sorted = [...presses].sort((a, b) => a[1] - b[1]);

            let filter = createPressFilter(minGapMs);
            const accepted = [];  // Track accepted presses: { key, time }

            for (const [key, time] of sorted) {
              const result = acceptPress(filter, key, time);
              if (result.accepted) {
                accepted.push({ key, time });
              }
              filter = result.filter;
            }

            // For each key, verify that consecutive accepted presses are at least minGapMs apart
            const perKey = new Map();
            for (const { key, time } of accepted) {
              if (!perKey.has(key)) {
                perKey.set(key, []);
              }
              perKey.get(key).push(time);
            }

            for (const [key, times] of perKey.entries()) {
              for (let i = 1; i < times.length; i++) {
                const gap = times[i] - times[i - 1];
                expect(gap).toBeGreaterThanOrEqual(minGapMs);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    // Property S6: With minGapMs = 0, every press is accepted
    it('Property S6: No Filtering When minGapMs = 0', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(
              fc.string({ minLength: 1, maxLength: 10 }),  // key
              fc.integer({ min: 0, max: 1000000 })         // time
            ),
            { minLength: 1, maxLength: 100 }
          ),
          (presses) => {
            let filter = createPressFilter(0);
            let acceptedCount = 0;

            for (const [key, time] of presses) {
              const result = acceptPress(filter, key, time);
              if (result.accepted) {
                acceptedCount++;
              }
              filter = result.filter;
            }

            // All presses should be accepted
            expect(acceptedCount).toBe(presses.length);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
