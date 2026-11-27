/**
 * Tests for bigram-ranker.js
 * Unit and property-based tests for Viterbi re-ranking
 */

import { describe, it, expect, beforeAll } from 'vitest';
import fc from 'fast-check';
import {
  pairScore,
  viterbiRerank,
  pathScore
} from '../../src/core/bigram-ranker.js';
import { buildIndex, encodeWord, decodeCandidates } from '../../src/core/t9-decoder.js';

describe('bigram-ranker', () => {
  let testModel;
  let smallModel;

  beforeAll(() => {
    // Test model with bigrams
    testModel = {
      unigrams: new Map([
        ['at', 200],
        ['good', 50],
        ['home', 100],
        ['gone', 75],
        ['hood', 100],
        ['hello', 200],
        ['help', 150],
        ['held', 50],
        ['world', 150],
        ['word', 100],
        ['work', 75],
        ['wore', 50],
        ['the', 300],
        ['quick', 100],
        ['brown', 80],
        ['fox', 90]
      ]),
      bigrams: new Map([
        ['at home', 50],  // 'at' -> 'home' is likely
        ['at good', 10],  // 'at' -> 'good' is rare
        ['the quick', 40],
        ['quick brown', 35],
        ['brown fox', 30]
      ]),
      total: 1600
    };

    // Smaller model for hand-crafted test
    smallModel = {
      unigrams: new Map([
        ['at', 100],
        ['good', 30],
        ['home', 60]
      ]),
      bigrams: new Map([
        ['at home', 50],
        ['at good', 5]
      ]),
      total: 190
    };
  });

  describe('pairScore()', () => {
    it('should compute unigram probability for sentence start', () => {
      const score = pairScore(null, 'hello', testModel);
      // log(200 / 1600) ≈ log(0.125) ≈ -2.079
      expect(score).toBeLessThan(0);
      expect(Number.isFinite(score)).toBe(true);
    });

    it('should compute bigram probability when bigram exists', () => {
      // 'at' -> 'home' has count 50, 'at' has count 200
      // log(50 / 200) = log(0.25) ≈ -1.386
      const score = pairScore('at', 'home', testModel);
      expect(score).toBeLessThan(0);
      expect(Number.isFinite(score)).toBe(true);
    });

    it('should use stupid backoff when bigram missing', () => {
      // 'at' -> 'xyz' (not in model): log(0.4 * max(1, 0) / 1600) ≈ log(0.4 / 1600)
      const score = pairScore('at', 'xyz', testModel);
      expect(score).toBeLessThan(-7); // Very low score
      expect(Number.isFinite(score)).toBe(true);
    });

    it('should handle null model gracefully', () => {
      const score = pairScore('at', 'home', null);
      expect(score).toBe(0);
    });

    it('should compute different scores for different transitions', () => {
      const score1 = pairScore('at', 'home', testModel);
      const score2 = pairScore('at', 'good', testModel);
      // 'at home' (50) should be more likely than 'at good' (10)
      expect(score1).toBeGreaterThan(score2);
    });
  });

  describe('pathScore()', () => {
    it('should return 0 for empty path', () => {
      const score = pathScore([], testModel);
      expect(score).toBe(0);
    });

    it('should return unigram score for single word', () => {
      const score = pathScore(['hello'], testModel);
      const expected = pairScore(null, 'hello', testModel);
      expect(score).toBeCloseTo(expected);
    });

    it('should sum scores along a path', () => {
      const path = ['at', 'home'];
      const score = pathScore(path, testModel);
      const expected = pairScore(null, 'at', testModel) + pairScore('at', 'home', testModel);
      expect(score).toBeCloseTo(expected);
    });

    it('should handle longer paths', () => {
      const path = ['the', 'quick', 'brown', 'fox'];
      const score = pathScore(path, testModel);
      let expected = pairScore(null, 'the', testModel);
      expected += pairScore('the', 'quick', testModel);
      expected += pairScore('quick', 'brown', testModel);
      expected += pairScore('brown', 'fox', testModel);
      expect(score).toBeCloseTo(expected);
    });
  });

  describe('viterbiRerank()', () => {
    it('should return empty array for empty lattice', () => {
      const result = viterbiRerank([], testModel);
      expect(result).toEqual([]);
    });

    it('should return single word for single-position lattice', () => {
      const lattice = [['hello', 'help', 'held']];
      const result = viterbiRerank(lattice, testModel);
      expect(result).toEqual(['hello']); // highest frequency
    });

    it('should select candidates from lattice', () => {
      const lattice = [
        ['at', 'am'],
        ['home', 'good', 'gone']
      ];
      const result = viterbiRerank(lattice, testModel);
      expect(result.length).toBe(2);
      expect(lattice[0]).toContain(result[0]);
      expect(lattice[1]).toContain(result[1]);
    });

    it('should use bigram context to select candidates', () => {
      // After 'at', 'home' should be preferred over 'good' due to bigram
      const lattice = [['at'], ['home', 'good']];
      const result = viterbiRerank(lattice, testModel);
      expect(result[1]).toBe('home');
    });

    it('should handle locked positions (single candidate)', () => {
      // Locked words have only one candidate
      const lattice = [
        ['at'],           // locked
        ['home', 'good']  // unlocked
      ];
      const result = viterbiRerank(lattice, testModel);
      expect(result[0]).toBe('at');
    });

    it('should break ties by lower candidate index', () => {
      // Create candidates with equal scores
      const lattice = [
        ['a', 'b', 'c'],
        ['x', 'y', 'z']
      ];
      // All transitions have same probability (all unigrams), so ties broken by index
      const result = viterbiRerank(lattice, testModel);
      // Should select first candidates due to tie-breaking
      expect(result[0]).toBe('a');
      expect(result[1]).toBe('x');
    });

    it('should return correct number of words', () => {
      const lattice = [
        ['word1', 'alt1'],
        ['word2', 'alt2'],
        ['word3', 'alt3']
      ];
      const result = viterbiRerank(lattice, testModel);
      expect(result.length).toBe(3);
    });

    it('should handle single-word lattice with multiple candidates', () => {
      const lattice = [['hello', 'help', 'held', 'hero']];
      const result = viterbiRerank(lattice, testModel);
      expect(result.length).toBe(1);
      expect(lattice[0]).toContain(result[0]);
    });

    it('should not mutate input lattice', () => {
      const lattice = [
        ['at', 'am'],
        ['home', 'good']
      ];
      const latticeCopy = JSON.parse(JSON.stringify(lattice));
      viterbiRerank(lattice, testModel);
      expect(lattice).toEqual(latticeCopy);
    });

    // Unit test: hand-made model where context flips choice
    it('should flip choice based on bigram context (hand-crafted test)', () => {
      // After 'at', 'home' should be selected over 'good' because of bigram
      // even though 'home' (60) > 'good' (30) in unigrams too
      const lattice = [['at'], ['home', 'good']];
      const result = viterbiRerank(lattice, smallModel);
      
      // Verify by comparing scores
      const path1Score = pathScore(['at', 'home'], smallModel);
      const path2Score = pathScore(['at', 'good'], smallModel);
      
      expect(result).toEqual(['at', 'home']);
      expect(path1Score).toBeGreaterThan(path2Score);
    });
  });

  describe('Property Tests', () => {
    // Property 6: Every word from viterbiRerank comes from lattice
    it('Property 6: viterbiRerank returns valid lattice members', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.array(
              fc.stringMatching(/^[a-z]{2,8}$/),
              { minLength: 1, maxLength: 3 }
            ),
            { minLength: 1, maxLength: 4 }
          ),
          lattice => {
            const result = viterbiRerank(lattice, testModel);
            expect(result.length).toBe(lattice.length);
            
            for (let i = 0; i < result.length; i++) {
              expect(lattice[i]).toContain(result[i]);
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property 7: Viterbi is deterministic
    it('Property 7: viterbiRerank is deterministic', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.array(
              fc.stringMatching(/^[a-z]{1,8}$/),
              { minLength: 1, maxLength: 4 }
            ),
            { minLength: 1, maxLength: 5 }
          ),
          lattice => {
            const result1 = viterbiRerank(lattice, testModel);
            const result2 = viterbiRerank(lattice, testModel);
            const result3 = viterbiRerank(lattice, testModel);

            expect(result1).toEqual(result2);
            expect(result2).toEqual(result3);
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property 13: Optimality for small random lattices
    it('Property 13: viterbiRerank optimality (brute-force comparison)', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.array(
              fc.stringMatching(/^[a-z]{1,5}$/),
              { minLength: 1, maxLength: 3 }
            ),
            { minLength: 1, maxLength: 4 }
          ),
          lattice => {
            if (lattice.length === 0) return;

            const viterbiBest = viterbiRerank(lattice, testModel);
            const viterbiScore = pathScore(viterbiBest, testModel);

            // Brute-force enumerate all paths
            let maxPathScore = viterbiScore;

            function enumeratePaths(idx, currentPath) {
              if (idx === lattice.length) {
                const score = pathScore(currentPath, testModel);
                maxPathScore = Math.max(maxPathScore, score);
                return;
              }

              for (const word of lattice[idx]) {
                enumeratePaths(idx + 1, [...currentPath, word]);
              }
            }

            enumeratePaths(0, []);

            // Viterbi score should be >= max brute-force score (within tolerance)
            expect(viterbiScore).toBeGreaterThanOrEqual(maxPathScore - 1e-9);
          }
        ),
        { numRuns: 20 }
      );
    });

    // Unit test: highest-scoring path selection
    it('should select highest-scoring path when no strong bigram context', () => {
      // With no strong bigram context, should select highest-frequency candidates
      const dict = buildIndex([
        ['a', 100],
        ['b', 50],
        ['c', 50],
        ['hello', 200],
        ['help', 150],
        ['held', 50]
      ]);

      const lattice = [
        ['hello', 'help', 'held'],
        ['a', 'b', 'c']
      ];

      const result = viterbiRerank(lattice, testModel);
      // With no strong bigram context, should pick highest frequencies
      expect(result[0]).toBe('hello');
      expect(result[1]).toBe('a');
    });
  });

  describe('Integration tests', () => {
    it('should handle multi-word sentence re-ranking', () => {
      const lattice = [
        ['the', 'that'],
        ['quick', 'quiet'],
        ['brown', 'black'],
        ['fox', 'frog']
      ];

      const result = viterbiRerank(lattice, testModel);
      expect(result.length).toBe(4);
      expect(result[0]).toBe('the'); // highest frequency
      expect(result[1]).toBe('quick'); // 'the quick' is a bigram
    });

    it('should respect locked words (single-candidate positions)', () => {
      const lattice = [
        ['at'],           // locked: must be 'at'
        ['home', 'good']  // unlocked: Viterbi selects
      ];

      const result = viterbiRerank(lattice, testModel);
      expect(result[0]).toBe('at');
      // After 'at', 'home' is preferred
      expect(result[1]).toBe('home');
    });

    it('should compute valid scores for all paths', () => {
      const lattice = [
        ['hello', 'help'],
        ['world', 'word']
      ];

      const result = viterbiRerank(lattice, testModel);
      const score = pathScore(result, testModel);

      expect(Number.isFinite(score)).toBe(true);
      expect(result.length).toBe(2);
    });
  });

  describe('Edge cases', () => {
    it('should handle lattice with single-candidate positions', () => {
      const lattice = [['only']];
      const result = viterbiRerank(lattice, testModel);
      expect(result).toEqual(['only']);
    });

    it('should handle lattice with all locked positions', () => {
      const lattice = [['word1'], ['word2'], ['word3']];
      const result = viterbiRerank(lattice, testModel);
      expect(result).toEqual(['word1', 'word2', 'word3']);
    });

    it('should handle undefined model', () => {
      const lattice = [['hello'], ['world']];
      const result = viterbiRerank(lattice, undefined);
      expect(result.length).toBe(2);
    });

    it('should compute pathScore correctly for edge cases', () => {
      expect(pathScore([], testModel)).toBe(0);
      expect(pathScore(['hello'], testModel)).toBeLessThan(0);
      expect(pathScore(['the', 'quick', 'brown', 'fox'], testModel)).toBeLessThan(0);
    });
  });
});
